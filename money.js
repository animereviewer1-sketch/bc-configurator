// ══════════════════════════════════════════════════════
//  MONEY SYSTEM
// ══════════════════════════════════════════════════════
const MONEY_KEY = 'BC_Money_v1';
let _money = {
  settings: { name: 'Gold', queryCmd: '!gold', queryTyp: 'whisper' },
  balances: {}
};

// Async load from IndexedDB on startup
// Ladesperre (Muster _lscgLoaded in items.js): vor dem Laden wird ein Speichern nur vorgemerkt, nach einem
// Lesefehler bleibt es gesperrt – sonst ueberschreiben die Vorgaben den gespeicherten Bestand.
let _moneyGeladen = false, _moneyLadeFehler = false, _moneySaveOffen = false;
(async () => {
  try {
    const saved = await (typeof idbGetStreng === 'function' ? idbGetStreng : idbGet)(MONEY_KEY);
    if (saved) {
      const pending = Object.assign({}, _money.balances);
      const std = { name: 'Gold', queryCmd: '!gold', queryTyp: 'whisper' };
      _money = Object.assign({ settings: std, balances: {} }, saved);
      _money.settings = Object.assign({}, std, _money.settings || {});
      for (const [id, e] of Object.entries(pending)) {
        if (!_money.balances[id]) _money.balances[id] = e;
      }
    }
    _moneyGeladen = true;
    if (_moneySaveOffen) { _moneySaveOffen = false; _saveMoney(); }
  } catch (err) {
    _moneyLadeFehler = true;
    console.warn('[Money] IDB load error:', err);
    if (typeof showStatus === 'function') showStatus('❌ Guthaben konnten nicht geladen werden – Speichern gesperrt, bitte Tool neu laden', 'error');
  }
  renderMoneyTab();
  // Update tab badge
  const btn = document.getElementById('tab-money-btn');
  if (btn) btn.textContent = '💰 Money (' + Object.keys(_money.balances).length + ')';
})();

function _saveMoney() {
  if (!_moneyGeladen) {
    _moneySaveOffen = true;
    if (_moneyLadeFehler && typeof showStatus === 'function') showStatus('❌ Guthaben NICHT gespeichert – Laden war fehlgeschlagen, bitte Tool neu laden', 'error');
    return;
  }
  idbSet(MONEY_KEY, _money); if(typeof _autoSync==='function')_autoSync();
}

function renderMoneyTab() {
  // Init UI values
  document.getElementById('money-name-inp').value = _money.settings.name ?? 'Gold';
  document.getElementById('money-cmd-inp').value  = _money.settings.queryCmd ?? '!gold';
  const typSel = document.getElementById('money-typ-inp');
  if (typSel) typSel.value = _money.settings.queryTyp ?? 'whisper';
  const entries = Object.entries(_money.balances);
  const cur = _money.settings.name || 'Gold';
  if (!entries.length) {
    document.getElementById('money-entries').innerHTML = `<div style="color:var(--text3);font-size:.8125rem;text-align:center;margin-top:40px">Noch keine Spieler – „+ Spieler hinzufügen" oder wird automatisch via Bot befüllt</div>`;
    return;
  }
  const html = entries.sort((a,b)=>b[1].balance-a[1].balance).map(([id, p]) => `
    <div class="money-card" id="mcrd-${id}">
      <span class="money-name">👤 ${escHtml(p.name||id)}</span>
      <span class="money-balance">${p.balance ?? 0}</span>
      <span style="font-size:.6875rem;color:var(--text3)">${escHtml(cur)}</span>
      <div class="money-adj">
        <input class="cf" type="number" id="madj-${id}" value="0" style="width:64px">
        <button class="money-plus" onclick="moneyAdj('${id}',+1)">+</button>
        <button class="money-minus" onclick="moneyAdj('${id}',-1)">−</button>
        <button onclick="moneyPromptSet('${id}')" style="font-size:.6875rem;padding:3px 7px;background:var(--bg3);border:1px solid var(--border2);color:var(--text3);border-radius:4px;cursor:pointer">= Setzen</button>
        <button onclick="moneyRemovePlayer('${id}')" style="background:none;border:none;color:var(--red);cursor:pointer;font-size:.8125rem;padding:2px 6px">✕</button>
      </div>
    </div>`).join('');
  document.getElementById('money-entries').innerHTML = html;
}

// PERF: Textfelder gesammelt speichern statt bei jedem Tastendruck (siehe _saveShopBald in shop.js)
function _saveMoneyBald() { if (typeof _sammelSpeicher !== 'undefined') _sammelSpeicher.plane('geld', _saveMoney); else _saveMoney(); }
function moneySetName(v) { _money.settings.name = v.trim()||'Gold'; _saveMoneyBald(); }
function moneySetCmd(v)  { _money.settings.queryCmd = v.trim(); _saveMoneyBald(); }
function moneySetTyp(v)  { _money.settings.queryTyp = v; _saveMoney(); }

function moneyAdj(id, sign) {
  const amt = +document.getElementById('madj-'+id)?.value || 0;
  if (!amt) return;
  const p = _money.balances[id]; if (!p) return;
  p.balance = (p.balance??0) + sign*amt;
  _saveMoney(); renderMoneyTab();
}

/* Den Namen nicht in ein verschachteltes JS-String-Literal im Attribut
   schreiben – ein Apostroph im Spielernamen hat den Button dort zerlegt.
   Der Prompt gehoert ohnehin in die Funktion, nicht ins onclick. */
function moneyPromptSet(id) {
  const p = _money.balances[id]; if (!p) return;
  const val = prompt('Genauen Wert setzen für ' + (p.name || id) + ':', p.balance ?? 0);
  moneySet(id, val);
}

function moneySet(id, val) {
  if (val === null || val === '') return;
  const p = _money.balances[id]; if (!p) return;
  p.balance = parseInt(val)||0;
  _saveMoney(); renderMoneyTab();
}

function moneyAddPlayer() {
  const name = prompt('Spielername oder MemberNumber:');
  if (!name?.trim()) return;
  const id = 'manual_'+Date.now();
  _money.balances[id] = { name: name.trim(), balance: 0 };
  _saveMoney(); renderMoneyTab();
}

function moneyRemovePlayer(id) {
  const p = _money.balances[id];
  if (!p) return;
  if (!confirm('„' + (p.name || id) + '“ mit Guthaben ' + (p.balance ?? 0) + ' endgültig entfernen?')) return;
  delete _money.balances[id]; _saveMoney(); renderMoneyTab();
}

function moneyResetAll() {
  if (!confirm('Alle Guthaben auf 0 zurücksetzen?')) return;
  Object.values(_money.balances).forEach(p => p.balance = 0);
  _saveMoney(); renderMoneyTab();
}

// Called by bot via postMessage
function _moneyApply(memberNum, name, delta, setVal) {
  const id = memberNum; // key = raw MemberNumber
  if (!_money.balances[id]) _money.balances[id] = { name: name||('#'+memberNum), balance: 0 };
  const p = _money.balances[id];
  p.name = name || p.name;
  if (setVal !== undefined) p.balance = parseInt(setVal)||0;
  else p.balance = (p.balance??0) + (parseInt(delta)||0);
  _saveMoney();
  // Live update if tab open
  if (document.getElementById('tab-money')?.classList.contains('active')) renderMoneyTab();
  // Update tab badge
  const btn = document.getElementById('tab-money-btn');
  if (btn) btn.textContent = '💰 Money (' + Object.keys(_money.balances).length + ')';
}


// ══════════════════════════════════════════════════════
//  RANG SYSTEM
// ══════════════════════════════════════════════════════