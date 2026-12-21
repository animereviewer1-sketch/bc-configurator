// ═══════════════════════════════════════════════════════════════════
//  OUTFIT IMPORT MODULE  –  BC Konfigurator
//  Verwaltet importierte Outfit-Codes (LZString / roher JS-Code)
// ═══════════════════════════════════════════════════════════════════

'use strict';

// ── Storage ──────────────────────────────────────────────────────────
let OI_LIST = [];          // [{id, label, code, date}]
let _oiSeqRunning  = false;
let _oiSeqIdx      = 0;
let _oiSeqTimer    = null;
let _oiSeqPaused   = false;   // true = wegen BC-Server-DC angehalten (Spiel-Server-Wächter in items.js)
const OI_IDB_KEY        = 'BC_IMPORT_OUTFITS_v1';
const OI_BODY_BASE_KEY  = 'BC_OI_BODY_BASE_v1';

// Gespeicherter Körper-Standard [{Name, Group, Color, Property, Difficulty, Craft}]
let _oiBodyBase = null;

async function _oiLoad() {
  try {
    const d = await idbGet(OI_IDB_KEY);
    if (Array.isArray(d) && d.length) OI_LIST = d;
  } catch(e) { console.warn('[OI] Load error', e); }
}

async function _oiLoadBodyBase() {
  try {
    const d = await idbGet(OI_BODY_BASE_KEY);
    // Neues Format: { savedInBcContext: true }
    if (d && d.savedInBcContext) {
      _oiBodyBase = true;
      _oiRenderBodyStatus();
    }
  } catch(e) { console.warn('[OI] BodyBase load error', e); }
}

function _oiSave() {
  idbSet(OI_IDB_KEY, OI_LIST).catch(e => console.warn('[OI] Save error', e));
}

// ── Body Base Status ──────────────────────────────────────────────────
function _oiRenderBodyStatus() {
  const el = document.getElementById('oiBodyStatus');
  if (!el) return;
  if (_oiBodyBase) {
    el.textContent = '✓ aktiv';
    el.style.color  = 'var(--accent)';
    el.title        = 'Körper-Standard gespeichert (in BC localStorage)';
  } else {
    el.textContent = 'kein Standard';
    el.style.color  = 'var(--text3)';
    el.title        = 'Kein Körper-Standard – bei Outfit-Wechsel wird der letzte Körper benutzt';
  }
}

// ── Body Base speichern via EXEC ──────────────────────────────────────
// GET_CHAR_APPEARANCE gibt nur Curse-Items zurück, nicht die volle Appearance.
// Stattdessen: EXEC liest Player.Appearance direkt und speichert Körper-Gruppen
// in BCs eigenem localStorage + window.__OI_BODY_BASE (Session-Cache).
function oiSaveBodyBase() {
  if (!_connected) { showStatus('❌ Nicht mit BC verbunden', 'error'); return; }

  const bodyGrpList = [
    'BodyFull','BodyUpper','BodyLower',
    'Head','Blush','Fluids',
    'Eyes','Eyes2','Eyebrows','EyesShadow','Mouth',
    'HairFront','HairBack',
    'HairAccessory1','HairAccessory2','HairAccessory3',
    'Nails','TailStraps','AnimalEars','Wings',
  ];

  const execCode = `(function(){
  var _bg=${JSON.stringify(bodyGrpList.reduce((o,g)=>(o[g]=1,o),{}))};
  try {
    var _items = Player.Appearance
      .filter(function(item){
        return item.Asset && item.Asset.Group && _bg[item.Asset.Group.Name];
      })
      .map(function(item){
        return {
          Name:       item.Asset.Name,
          Group:      item.Asset.Group.Name,
          Color:      item.Color,
          Property:   item.Property   || undefined,
          Difficulty: item.Difficulty || undefined,
          Craft:      item.Craft      || undefined
        };
      });
    window.__OI_BODY_BASE = _items;
    try { localStorage.setItem('__OI_BODY_BASE_v1', JSON.stringify(_items)); } catch(e) {}
    console.log('[OI] Körper-Standard gespeichert:', _items.length, 'Gruppen');
  } catch(e) { console.error('[OI] Körper-Speichern fehlgeschlagen:', e.message); }
})();`;

  bcSend({ type: 'EXEC', code: execCode });

  // Optimistisches UI-Update (EXEC liefert keine Antwort zurück)
  _oiBodyBase = true;
  idbSet(OI_BODY_BASE_KEY, { savedInBcContext: true })
    .catch(e => console.warn('[OI] BodyBase flag save error', e));
  _oiRenderBodyStatus();
  showStatus('✅ Körper-Standard gespeichert', 'success');
}

// ── LZString decompression (self-contained subset) ───────────────────
// Benötigt für Preview und client-seitige Verarbeitung.
// Vollständige LZString-Bibliothek über CDN wird via index.html geladen.
function _oiDecompress(str) {
  try {
    if (typeof LZString !== 'undefined') {
      return LZString.decompressFromBase64(str);
    }
  } catch(e) {}
  return null;
}

function _oiPreview(code) {
  // Versuche LZString-Dekomprimierung für Preview
  const dec = _oiDecompress(code);
  if (dec) {
    try {
      const arr = JSON.parse(dec);
      if (Array.isArray(arr)) {
        const itemNames = arr.slice(0, 5).map(i => i?.Asset?.Name || i?.Name || '?');
        return '🗜️ ' + itemNames.join(', ') + (arr.length > 5 ? ` … +${arr.length - 5}` : '') + ` (${arr.length} Items)`;
      }
      if (typeof dec === 'string' && dec.length < 200) return '📄 ' + dec.slice(0, 100);
    } catch(e) {}
    return '🗜️ Komprimiert (' + dec.length + ' Zeichen nach Dekomprimierung)';
  }
  // Keine LZString-Dekomprimierung möglich – zeige rohen Code-Anfang
  return '📝 ' + code.slice(0, 80) + (code.length > 80 ? '…' : '');
}

// ── Duplikat-Erkennung ────────────────────────────────────────────────
function _oiDuplicateInfo() {
  // Gibt {dupIndices, orgIndices, count} zurück
  // orgIndices: erstes Vorkommen eines Codes der auch anderswo auftaucht
  // dupIndices: alle weiteren Vorkommen desselben Codes
  const codeMap = new Map(); // code → first index
  const dupIndices = new Set();
  OI_LIST.forEach((item, i) => {
    const key = item.code.trim();
    if (codeMap.has(key)) {
      dupIndices.add(i);
    } else {
      codeMap.set(key, i);
    }
  });
  // Originals = erste Vorkommen die mindestens ein Duplikat haben
  const orgIndices = new Set();
  dupIndices.forEach(i => {
    const firstIdx = codeMap.get(OI_LIST[i].code.trim());
    if (firstIdx !== undefined) orgIndices.add(firstIdx);
  });
  return { dupIndices, orgIndices, count: dupIndices.size };
}

function oiRemoveDuplicates() {
  const before = OI_LIST.length;
  const doppelt = before - new Set(OI_LIST.map(item => item.code.trim())).size;
  if (!doppelt) { showStatus('ℹ️ Keine Duplikate vorhanden', 'info'); return; }
  if (!confirm(doppelt + ' doppelte(s) Outfit(s) endgültig löschen?\n\nVon jedem Code bleibt nur der erste Eintrag – die Namen der übrigen gehen verloren.')) return;
  const seen = new Set();
  OI_LIST = OI_LIST.filter(item => {
    const key = item.code.trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const removed = before - OI_LIST.length;
  _oiSave();
  renderOutfitImportTab();
  showStatus('🗑️ ' + removed + ' Duplikat' + (removed !== 1 ? 'e' : '') + ' entfernt', 'success');
}

// ── Rendering ─────────────────────────────────────────────────────────
function renderOutfitImportTab() {
  const el = document.getElementById('oiListEl');
  if (!el) return;

  if (!OI_LIST.length) {
    el.innerHTML = '<div class="oi-empty"><div style="font-size:2rem;margin-bottom:10px">📥</div>'
      + '<div>Noch keine Outfits importiert.</div>'
      + '<div style="font-size:.72rem;color:var(--text3);margin-top:6px">Lade eine <code>.txt</code>-Datei hoch – jede Zeile ein Outfit-Code.</div>'
      + '</div>';
    _oiUpdateProgress();
    _oiUpdateDupBtn(0);
    return;
  }

  const { dupIndices, orgIndices, count } = _oiDuplicateInfo();

  el.innerHTML = OI_LIST.map((item, i) => {
    const isActive = _oiSeqRunning && _oiSeqIdx === i;
    const isDone   = _oiSeqRunning && _oiSeqIdx > i;
    const isDup    = dupIndices.has(i);
    const isOrg    = orgIndices.has(i);
    const badge    = isDup ? ' <span class="oi-dup-badge">DUP</span>'
                   : isOrg ? ' <span class="oi-org-badge">ORG</span>'
                   : '';
    return `<div class="oi-row${isActive ? ' oi-active' : ''}${isDone ? ' oi-done' : ''}${isDup ? ' oi-dup' : ''}${isOrg ? ' oi-org' : ''}" id="oir_${i}">
      <div class="oi-row-num">${i + 1}</div>
      <div class="oi-row-body">
        <div class="oi-row-label" id="oilabel_${i}">${escHtml(item.label || 'Outfit ' + (i+1))}${badge}</div>
        <div class="oi-row-preview">${escHtml(_oiPreview(item.code))}</div>
        <div class="oi-row-meta">${item.date || ''} &nbsp;·&nbsp; ${item.code.length} Zeichen</div>
      </div>
      <div class="oi-row-actions">
        <button class="oi-btn oi-btn-exec" onclick="oiExecuteOne(${i})" title="Outfit anwenden">▶</button>
        <button class="oi-btn oi-btn-save" onclick="oiSaveAsProfile(${i})" title="Als Profil speichern">💾</button>
        <button class="oi-btn oi-btn-edit" onclick="oiEditLabel(${i})" title="Umbenennen">✏️</button>
        <button class="oi-btn oi-btn-del"  onclick="oiDelete(${i})" title="Löschen">✕</button>
      </div>
    </div>`;
  }).join('');

  _oiUpdateProgress();
  _oiUpdateDupBtn(count);
}

function _oiUpdateDupBtn(count) {
  const btn = document.getElementById('oiDupBtn');
  if (!btn) return;
  if (count > 0) {
    btn.textContent = '⚠️ ' + count + ' Duplikat' + (count !== 1 ? 'e' : '') + ' entfernen';
    btn.style.display = 'inline-flex';
  } else {
    btn.style.display = 'none';
  }
}

function _oiUpdateProgress() {
  const bar  = document.getElementById('oiProgressBar');
  const info = document.getElementById('oiProgressInfo');
  const stopBtn = document.getElementById('oiStopBtn');
  const seqBtn  = document.getElementById('oiSeqBtn');
  if (!bar) return;

  if (!OI_LIST.length) {
    bar.style.display = 'none';
    if (info) info.textContent = '';
    return;
  }

  bar.style.display = 'block';
  if (_oiSeqRunning) {
    const pct = Math.round((_oiSeqIdx / OI_LIST.length) * 100);
    bar.querySelector('.oi-bar-fill').style.width = pct + '%';
    if (info) info.textContent = _oiSeqIdx + ' / ' + OI_LIST.length + ' ausgeführt';
    if (stopBtn) stopBtn.style.display = 'inline-flex';
    if (seqBtn)  seqBtn.textContent = _oiSeqPaused ? '⏸ Pausiert (BC getrennt)' : '⏸ Läuft…';
  } else {
    bar.querySelector('.oi-bar-fill').style.width = '0%';
    if (info) info.textContent = OI_LIST.length + ' Einträge';
    if (stopBtn) stopBtn.style.display = 'none';
    if (seqBtn)  seqBtn.textContent = '▶▶ Sequenziell';
  }
}

// ── File Import ───────────────────────────────────────────────────────
function oiOpenFilePicker() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.txt,text/plain';
  inp.multiple = true;
  inp.onchange = e => {
    const files = [...e.target.files];
    if (!files.length) return;
    let loaded = 0;
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = ev => {
        const lines = (ev.target.result || '')
          .split(/\r?\n/)
          .map(l => l.trim())
          .filter(l => l.length > 10); // Leerzeilen und Kurzzeilen überspringen
        const newItems = lines.map(code => ({
          id:    'oi_' + Date.now() + '_' + Math.random().toString(36).slice(2),
          label: file.name.replace(/\.txt$/i, '') + (lines.length > 1 ? ' #' + (lines.indexOf(code) + 1) : ''),
          code,
          date:  new Date().toLocaleDateString('de-DE'),
        }));
        OI_LIST.push(...newItems);
        loaded++;
        if (loaded === files.length) {
          _oiSave();
          renderOutfitImportTab();
          showStatus('✅ ' + OI_LIST.length + ' Outfit-Codes geladen', 'success');
        }
      };
      reader.readAsText(file, 'utf-8');
    });
  };
  inp.click();
}

// Drag & Drop
function _oiDragOver(e) { e.preventDefault(); e.currentTarget.classList.add('oi-drag'); }
function _oiDragLeave(e) { e.currentTarget.classList.remove('oi-drag'); }
function _oiDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('oi-drag');
  const files = [...(e.dataTransfer?.files || [])].filter(f => f.name.endsWith('.txt') || f.type === 'text/plain');
  if (!files.length) { showStatus('⚠️ Nur .txt Dateien werden akzeptiert', 'info'); return; }
  // Simuliere File-Input-Event
  const fakeEvt = { target: { files } };
  oiOpenFilePicker.call(null);  // reuse logic via direct processing
  let loaded = 0;
  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = ev => {
      const lines = (ev.target.result || '').split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 10);
      const newItems = lines.map((code, i) => ({
        id:    'oi_' + Date.now() + '_' + Math.random().toString(36).slice(2),
        label: file.name.replace(/\.txt$/i, '') + (lines.length > 1 ? ' #' + (i + 1) : ''),
        code,
        date:  new Date().toLocaleDateString('de-DE'),
      }));
      OI_LIST.push(...newItems);
      loaded++;
      if (loaded === files.length) {
        _oiSave();
        renderOutfitImportTab();
        showStatus('✅ ' + newItems.length + ' Outfits aus ' + file.name + ' geladen', 'success');
      }
    };
    reader.readAsText(file, 'utf-8');
  });
}

// Manueller Code-Einfüge-Dialog
function oiAddManual() {
  const code = prompt('Outfit-Code einfügen (LZString oder JS):');
  if (!code?.trim() || code.trim().length < 10) return;
  const item = {
    id:    'oi_' + Date.now(),
    label: 'Manuell ' + new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
    code:  code.trim(),
    date:  new Date().toLocaleDateString('de-DE'),
  };
  OI_LIST.push(item);
  _oiSave();
  renderOutfitImportTab();
  showStatus('✅ Outfit-Code hinzugefügt', 'success');
}

// ── Execution ─────────────────────────────────────────────────────────
// Detektiert den Typ eines Outfit-Strings
function _oiDetectType(code) {
  // LZString base64: alphanumerisch + typische LZ-Endzeichen, kein Leerzeichen/Semikolon
  if (/^[A-Za-z0-9+/=]{20,}$/.test(code.trim())) return 'lzbase64';
  // LZString URI-encoded: Alphabet A-Z a-z 0-9 + - (ohne / und =)
  if (/^[A-Za-z0-9+\-_.~]{20,}$/.test(code.trim())) return 'lzuri';
  // Sieht nach JS-Code aus
  return 'js';
}

// opts.ergaenzen = true: nur die Plätze des Codes belegen, alles andere Getragene bleibt (Curse-Outfitcode).
function _oiBuildExecCode(code, opts) {
  const ergaenzen = !!opts?.ergaenzen;
  // ── Strategie: Dekomprimierung HIER im Konfigurator-Kontext (LZString verfügbar),
  //    dann bereits dekodiertes Array als einfachen ServerPlayerInventoryLoad-Aufruf senden.
  //    BC selbst braucht kein LZString mehr.

  const trimmed = code.trim();
  const type = _oiDetectType(trimmed);

  // Versuche LZString.decompressFromBase64
  if ((type === 'lzbase64' || type === 'lzuri') && typeof LZString !== 'undefined') {
    let dec = null;
    // „-“ gibt es nur im URI-Alphabet; dort liefert der Base64-Decoder Datenmüll statt nichts
    if (!trimmed.includes('-')) { try { dec = LZString.decompressFromBase64(trimmed); } catch(e) {} }
    // Falls base64 scheitert, URI-Variante versuchen
    if (!dec) {
      try { dec = LZString.decompressFromEncodedURIComponent(trimmed); } catch(e) {}
    }

    if (dec) {
      try {
        const arr = JSON.parse(dec);
        if (Array.isArray(arr)) {
          // Optimaler Pfad: Array hier dekodiert → live Asset-Referenzen via AssetGet rekonstruieren.
          // Player.Appearance braucht echte Asset-Objekte aus BCs Asset-DB, keine serialisierten.
          const safeJson = JSON.stringify(arr);
          // Fremde Schlösser des ursprünglichen Trägers nicht mit anlegen (Filter in items.js)
          const lockPrelude = (typeof _lockFilterPrelude === 'function')
            ? _lockFilterPrelude(true)
            : 'var __bcuLockFix=function(g,n,p){return p;};';
          return `(function(){
  try {
    var _raw=${safeJson};
    ${lockPrelude}

    // ── 1. Outfit-Items resolven ───────────────────────────────────────
    var _incoming=[];
    for(var i=0;i<_raw.length;i++){
      var _it=_raw[i];
      var _rawGrp=_it.Group||(_it.Asset&&_it.Asset.Group);
      var _grp=(_rawGrp&&typeof _rawGrp==='object')?_rawGrp.Name:_rawGrp;
      var _nam=_it.Name||(_it.Asset&&_it.Asset.Name);
      if(!_grp||!_nam) continue;
      var _asset=AssetGet(Player.AssetFamily,_grp,_nam);
      if(!_asset||!_asset.Group) continue;
      var _ni={Asset:_asset};
      if(_it.Color!==undefined)      _ni.Color=_it.Color;
      if(_it.Difficulty!==undefined)  _ni.Difficulty=_it.Difficulty;
      if(_it.Property)                _ni.Property=__bcuLockFix(_grp,_nam,_it.Property);
      if(_it.Craft)                   _ni.Craft=_it.Craft;
      _incoming.push(_ni);
    }

    // ── 2. Outfit-Gruppen ermitteln ────────────────────────────────────
    var _outfitGrps={};
    for(var j=0;j<_incoming.length;j++){
      _outfitGrps[_incoming[j].Asset.Group.Name]=true;
    }

    // ── 3. Körper-Basis ermitteln ──────────────────────────────────────
    // Priorität: gespeicherter Standard (in BC localStorage / window) > aktueller Player.Appearance-Körper
    var _bodyGrps={'BodyFull':1,'BodyUpper':1,'BodyLower':1,
      'Head':1,'Blush':1,'Fluids':1,'Eyes':1,'Eyes2':1,
      'Eyebrows':1,'EyesShadow':1,'Mouth':1,
      'HairFront':1,'HairBack':1,'HairAccessory1':1,
      'HairAccessory2':1,'HairAccessory3':1,
      'Nails':1,'TailStraps':1,'AnimalEars':1,'Wings':1};

    // Session-Cache laden (window.__OI_BODY_BASE) oder aus localStorage
    var _savedBase = window.__OI_BODY_BASE || null;
    if (!_savedBase) {
      try {
        var _ls = localStorage.getItem('__OI_BODY_BASE_v1');
        if (_ls) { _savedBase = JSON.parse(_ls); window.__OI_BODY_BASE = _savedBase; }
      } catch(e) {}
    }

    var _baseItems=[];
    if (${ergaenzen}) {
      // Nur ergänzen: alles behalten, dessen Platz das Outfit nicht belegt
      _baseItems=Player.Appearance.filter(function(item){
        var g=item.Asset&&item.Asset.Group&&item.Asset.Group.Name;
        return g&&!_outfitGrps[g];
      });
    } else if (_savedBase && _savedBase.length) {
      // Gespeicherten Körper verwenden (konstante Basis für alle Outfits)
      for (var k=0; k<_savedBase.length; k++) {
        var _bb=_savedBase[k];
        if (_outfitGrps[_bb.Group]) continue;
        var _ba=AssetGet(Player.AssetFamily,_bb.Group,_bb.Name);
        if (!_ba||!_ba.Group) continue;
        var _bni={Asset:_ba};
        if (_bb.Color!==undefined)      _bni.Color=_bb.Color;
        if (_bb.Difficulty!==undefined)  _bni.Difficulty=_bb.Difficulty;
        if (_bb.Property)                _bni.Property=_bb.Property;
        if (_bb.Craft)                   _bni.Craft=_bb.Craft;
        _baseItems.push(_bni);
      }
    } else {
      // Fallback: Körper-Gruppen aus aktuellem Player.Appearance
      _baseItems=Player.Appearance.filter(function(item){
        var g=item.Asset&&item.Asset.Group&&item.Asset.Group.Name;
        return g&&_bodyGrps[g]&&!_outfitGrps[g];
      });
    }

    // ── 4. Zusammensetzen & rendern ────────────────────────────────────
    // BC-Pflichtgruppen (AllowNone:false – z. B. ArmsLeft/ArmsRight/HandsLeft/HandsRight)
    // und namenlose Körperteile nie verlieren: fehlen sie im Outfit, bleiben die aktuellen.
    // Sonst blockiert BC das ("Invalid removal … blocked"), der Server setzt das Aussehen
    // zurück und die Figur ist lokal kaputt.
    var _haben={};
    _baseItems.concat(_incoming).forEach(function(i){ if(i&&i.Asset&&i.Asset.Group) _haben[i.Asset.Group.Name]=true; });
    Player.Appearance.forEach(function(item){
      var grp=item&&item.Asset&&item.Asset.Group;
      if(!grp||_haben[grp.Name]) return;
      if(grp.AllowNone===false||!item.Asset.Name){ _baseItems.push(item); _haben[grp.Name]=true; }
    });
    // BC erwartet überall ein Property-Objekt (DialogInventoryBuild klont es)
    _baseItems.concat(_incoming).forEach(function(i){ if(i&&i.Property==null) i.Property={}; });
    Player.Appearance=_baseItems.concat(_incoming);
    // BC zeichnet type-abhängige Layer nur mit Property.TypeRecord (sonst fehlen Teile der Figur).
    // Direkt eingefügte Items haben keins – ExtendedItemInit setzt den Standardtyp, wie beim Laden durch BC/BCX.
    if(typeof ExtendedItemInit==="function") Player.Appearance.forEach(function(_xi){
      try{ if(_xi&&_xi.Asset&&_xi.Asset.Extended) ExtendedItemInit(Player,_xi,false,false); }catch(_xe){}
    });
    try{
      CharacterRefresh(Player,true,false);
    }catch(_re){
      console.warn('[OI] CharacterRefresh Warnung (Mod-Hook):',_re.message);
    }
  } catch(_e){ console.error('[OI] Apply fail:',_e.message); }
})();`;
        }
        // dec ist ein String aber kein Array – als JS ausführen
        if (typeof dec === 'string') {
          return `(function(){ try { ${dec} } catch(_e){ console.error('[OI] Exec fail:',_e.message); } })();`;
        }
      } catch(e) {
        console.warn('[OI] JSON.parse nach Dekomprimierung fehlgeschlagen:', e.message);
      }
    } else {
      console.warn('[OI] LZString-Dekomprimierung ergab null – Code wird als JS behandelt');
    }
  }

  // Fallback: als rohen JS-Code senden (nur sinnvoll wenn code wirklich JS ist)
  return `(function(){ try { ${trimmed} } catch(_e){ console.error('[OI] Exec fail:',_e.message); } })();`;
}

function oiExecuteOne(idx) {
  if (!_connected) { showStatus('❌ Nicht mit BC verbunden', 'error'); return; }
  const item = OI_LIST[idx];
  if (!item) return;

  // Code im Konfigurator-Kontext aufbauen (LZString wird hier dekomprimiert)
  let execCode;
  try {
    execCode = _oiBuildExecCode(item.code);
  } catch(e) {
    showStatus('❌ Code-Fehler: ' + e.message, 'error');
    console.error('[OI] _oiBuildExecCode Fehler:', e);
    return;
  }

  bcSend({ type: 'EXEC', code: execCode });

  // Visuelles Feedback
  document.getElementById('oir_' + idx)?.classList.add('oi-flash');
  setTimeout(() => document.getElementById('oir_' + idx)?.classList.remove('oi-flash'), 600);
  showStatus('▶ Outfit "' + (item.label || '#' + (idx+1)) + '" wird angewendet…', 'info');
}

// ── Sequenzielle Ausführung ───────────────────────────────────────────
let _oiSeqDelay = 3000; // ms zwischen Ausführungen

function oiStartSequential() {
  if (!_connected) { showStatus('❌ Nicht mit BC verbunden', 'error'); return; }
  if (!OI_LIST.length) { showStatus('⚠️ Keine Outfits geladen', 'info'); return; }
  if (_oiSeqRunning) { oiStopSequential(); return; }

  _oiSeqRunning = true;
  _oiSeqPaused  = false;
  _oiSeqIdx     = 0;
  if (typeof _dcJobStart === 'function') _dcJobStart('oiSeq');
  _oiRunNext();
}

function _oiRunNext() {
  if (_oiSeqPaused) return;
  if (!_oiSeqRunning || _oiSeqIdx >= OI_LIST.length) {
    oiStopSequential();
    if (_oiSeqIdx >= OI_LIST.length) showStatus('✅ Alle ' + OI_LIST.length + ' Outfits ausgeführt', 'success');
    return;
  }
  // BC-Server weg → anhalten; der Wächter setzt fort, sobald BC wieder stabil da ist
  if (typeof _dcHalt === 'function' && _dcHalt('oiSeq')) return;

  const item = OI_LIST[_oiSeqIdx];
  // Ein einzelner unbrauchbarer Eintrag darf den Stapellauf nicht abbrechen:
  // ohne diese Absicherung wirft _oiBuildExecCode mitten in der Schleife, der
  // Folge-Timer wird nie gesetzt und der Lauf haengt in "laeuft" fest.
  let _code = null;
  try {
    _code = _oiBuildExecCode(item.code);
  } catch (e) {
    console.error('[OI] Übersprungen – Code-Fehler bei #' + (_oiSeqIdx + 1) + ':', e);
  }
  if (_code) {
    bcSend({ type: 'EXEC', code: _code });
    showStatus('▶ [' + (_oiSeqIdx + 1) + '/' + OI_LIST.length + '] "' + (item.label || 'Outfit') + '"', 'info');
  } else {
    showStatus('⚠️ [' + (_oiSeqIdx + 1) + '/' + OI_LIST.length + '] "' + (item.label || 'Outfit')
      + '" übersprungen (fehlerhafter Code)', 'error');
  }

  // Scroll to current row
  const row = document.getElementById('oir_' + _oiSeqIdx);
  row?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  renderOutfitImportTab();  // Highlight aktualisieren

  _oiSeqIdx++;
  _oiSeqTimer = setTimeout(_oiRunNext, _oiSeqDelay);
}

function oiStopSequential() {
  _oiSeqRunning = false;
  _oiSeqPaused  = false;
  if (_oiSeqTimer) { clearTimeout(_oiSeqTimer); _oiSeqTimer = null; }
  renderOutfitImportTab();
}

// DC-Pause: Ein DC fällt oft erst Sekunden später auf – das zuletzt gesendete
// Outfit ist dann womöglich nie beim Server angekommen. Es wird nach der
// Rückkehr wiederholt (Anlegen desselben Outfits ist unschädlich).
function _oiSeqPause() {
  _oiSeqPaused = true;
  if (_oiSeqTimer) { clearTimeout(_oiSeqTimer); _oiSeqTimer = null; }
  if (_oiSeqIdx > 0) _oiSeqIdx--;
  renderOutfitImportTab();
}

function _oiSeqResume() {
  _oiSeqPaused = false;
  renderOutfitImportTab();
  _oiRunNext();
}

if (typeof _dcRegisterJob === 'function') {
  _dcRegisterJob('oiSeq', {
    label: 'Outfit-Import-Serie',
    active: () => _oiSeqRunning,
    pause: _oiSeqPause,
    resume: _oiSeqResume,
  });
}

function oiSetDelay(ms) {
  _oiSeqDelay = Math.max(500, parseInt(ms) || 3000);
}

// ── Profil speichern ─────────────────────────────────────────────────
function oiSaveAsProfile(idx) {
  const item = OI_LIST[idx];
  if (!item) return;
  const defaultName = item.label || ('Outfit Import ' + (idx + 1));
  const name = prompt('Profilname:', defaultName);
  if (!name?.trim()) return;
  const trimmed = name.trim();
  if (PROFILES[trimmed] && !confirm('Profil "' + trimmed + '" existiert bereits. Überschreiben?')) return;

  PROFILES[trimmed] = {
    name:        trimmed,
    date:        new Date().toLocaleDateString('de-DE'),
    _outfitCode: item.code,   // Direkt-Ausführungs-Flag
    items:       [],          // Kompatibilitäts-Stub
  };
  _saveProfiles();
  showStatus('✅ Als Profil "' + trimmed + '" gespeichert', 'success');
}

// ── Bearbeiten / Löschen ─────────────────────────────────────────────
function oiEditLabel(idx) {
  const item = OI_LIST[idx];
  if (!item) return;
  const newLabel = prompt('Neuer Name:', item.label || '');
  if (!newLabel?.trim()) return;
  OI_LIST[idx].label = newLabel.trim();
  _oiSave();
  renderOutfitImportTab();
}

function oiDelete(idx) {
  const item = OI_LIST[idx];
  if (!item) return;
  if (!confirm('Outfit „' + (item.label || ('#' + (idx + 1))) + '“ endgültig aus der Import-Liste löschen?')) return;
  OI_LIST.splice(idx, 1);
  _oiSave();
  renderOutfitImportTab();
}

// ── Init ─────────────────────────────────────────────────────────────
Promise.all([_oiLoad(), _oiLoadBodyBase()]).then(() => {
  if (typeof renderOutfitImportTab === 'function') renderOutfitImportTab();
  _oiRenderBodyStatus();
});
