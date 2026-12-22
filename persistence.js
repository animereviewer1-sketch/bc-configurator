// ══════════════════════════════════════════════════════
//  Persistenz-Modul (SPLIT-01) — IndexedDB-Helfer, einmalige
//  localStorage→IDB-Migration und _debounce. Wörtlich aus items.js
//  (Zeilen 5-96, Stand 9b41340) verschoben, ohne Verhaltensänderung.
//  Muss VOR bridge.js und items.js geladen werden (siehe docs/LOAD-ORDER.md).
//  Klassisches Skript: Funktionsdeklarationen sind implizite Globals;
//  der Schwanz unten exportiert zusätzlich für Vitest/CJS (Dual-Export,
//  RESEARCH Pattern 1). Kein type="module" — bricht unter file://.
//  v3 (SCAN-08): additiver Object-Store 'snapshots' für Spiel-Scans, add-only.
// ══════════════════════════════════════════════════════
const _IDB_NAME    = 'BCKonfigurator';
const _IDB_VERSION = 3; // v3: Object-Store 'snapshots' (SCAN-08). Nie senken – IDB kennt kein Downgrade.
const _IDB_STORE   = 'kv';
let   _IDB_DB      = null;
let   _IDB_OPENING = null;

// Screenshot-Store (SPLIT-05/06): ein Datensatz je Bild, id = '<kind>|<key>'.
const _IDB_SCREENSHOTS = 'screenshots';
const SCREENSHOT_KINDS = ['profile', 'lscg', 'wheel'];
// Alt-Blobs: nie geschrieben, nie von selbst gelöscht — eingefrorener Rollback-Stand, Kernwert. Entfernt wird er nur auf ausdrücklichen Wunsch mit Rückfrage
// (speicher.js, nach Prüfung, dass die Bilder im Screenshot-Store liegen).
const SCREENSHOT_LEGACY_KEYS = {
  profile: 'BC_PROFILE_SCREENSHOTS_v1',
  lscg:    'BC_LSCG_SCREENSHOTS_v1',
  wheel:   'BC_MBS_WHEEL_SS_v1',
};
const SCREENSHOT_MIGRATION_KEY = 'BC_SCREENSHOT_MIGRATION_v1';

// Snapshot-Store (SCAN-08): ein Datensatz je Spiel-Scan, id = Zeitstempel (Tool-Uhr).
// Add-only – nie überschreiben, nie automatisch löschen (Kernwert); Löschen mit
// Bestätigung folgt in Phase 6 (SCAN-11).
const _IDB_SNAPSHOTS = 'snapshots';

function _idbOpen() {
  if (_IDB_DB) return Promise.resolve(_IDB_DB);
  if (_IDB_OPENING) return _IDB_OPENING;
  _IDB_OPENING = new Promise((resolve, reject) => {
    const req = indexedDB.open(_IDB_NAME, _IDB_VERSION);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(_IDB_STORE)) db.createObjectStore(_IDB_STORE);
      if (!db.objectStoreNames.contains(_IDB_SCREENSHOTS)) db.createObjectStore(_IDB_SCREENSHOTS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(_IDB_SNAPSHOTS)) db.createObjectStore(_IDB_SNAPSHOTS, { keyPath: 'id' });
    };
    req.onblocked = () => {
      // SPLIT-06: sichtbar machen statt still zu haengen oder den anderen Tab
      // zu blockieren. Kein reject, kein resolve — das Open-Request bleibt
      // offen, bis der andere Tab seine Verbindung schliesst.
      console.warn('[IDB] Datenbank-Update blockiert – ein anderer Tab hält die alte Version offen');
      if (typeof showStatus === 'function') showStatus('❌ Datenbank-Update blockiert – bitte andere Tool-Tabs schließen', 'error');
    };
    req.onsuccess = e => {
      const db = e.target.result;
      db.onversionchange = () => {
        db.close();
        if (_IDB_DB === db) _IDB_DB = null;
        console.warn('[IDB] versionchange – Verbindung geschlossen');
        if (typeof showStatus === 'function') showStatus('⚠️ Datenbank wurde in einem anderen Tab aktualisiert – bitte dieses Fenster neu laden', 'error');
      };
      _IDB_DB = db;
      _IDB_OPENING = null;
      resolve(db);
    };
    req.onerror = e => { _IDB_OPENING = null; reject(e.target.error); };
  });
  return _IDB_OPENING;
}

// Zentrale Lesefehler-Sperre (Kernwert): Schlug das Lesen eines Schluessels fehl, kennt das Tool dessen gespeicherten
// Bestand nicht – der Arbeitsspeicher steht dann auf den Vorgaben. idbSet verweigert fuer solche Schluessel das Schreiben
// (sichtbar gemeldet), bis ein spaeteres Lesen gelingt bzw. das Tool neu geladen wird. So kann keine der vielen Ladestellen
// (Profile, Curse-DB, Bots, Favoriten, Tags …) den Bestand mit Vorgaben ueberschreiben, egal wie sie mit null umgeht.
const _idbLeseFehler = new Set();

async function idbGet(key) {
  try {
    return await idbGetStreng(key);
  } catch (err) { console.warn('[IDB] get:', err); return null; }
}

// Wie idbGet, aber ein Lesefehler WIRFT statt als null ("nichts gespeichert") durchzugehen. Fuer alle Stellen, die nach dem
// Laden wieder speichern: nur so laesst sich "Datenbank gestoert" von "noch nie gespeichert" unterscheiden – sonst
// ueberschreibt das naechste Speichern den Bestand mit den Vorgaben.
async function idbGetStreng(key) {
  try {
    const db = await _idbOpen();
    const wert = await new Promise((resolve, reject) => {
      const tx  = db.transaction(_IDB_STORE, 'readonly');
      const req = tx.objectStore(_IDB_STORE).get(key);
      req.onsuccess = e => resolve(e.target.result ?? null);
      req.onerror   = e => reject(e.target.error);
      tx.onabort    = e => reject(tx.error || e.target.error);
    });
    _idbLeseFehler.delete(key);
    return wert;
  } catch (err) {
    _idbLeseFehler.add(key);   // ab jetzt gesperrt fuer idbSet
    throw err;
  }
}

// Alle Schlüssel des Haupt-Speichers (kv) – ohne die Werte zu lesen (schnell, kaum Speicher)
// streng = true: ein Lesefehler wirft, statt wie "keine Schlüssel" auszusehen (Gesamt-Backup)
async function idbKvSchluessel(streng) {
  try {
    const db = await _idbOpen();
    return await new Promise((resolve, reject) => {
      const req = db.transaction(_IDB_STORE, 'readonly').objectStore(_IDB_STORE).getAllKeys();
      req.onsuccess = () => resolve((req.result || []).map(String));
      req.onerror   = e => reject(e.target.error);
    });
  } catch (err) { console.warn('[IDB] kvSchluessel:', err); if (streng) throw err; return []; }
}

// Alle Schlüssel und Werte des Haupt-Speichers (kv) – für das Gesamt-Backup. Liest nur.
// Die eingefrorenen Alt-Kopien der Bilder (SCREENSHOT_LEGACY_KEYS, zusammen leicht über 400 MB) werden NICHT gelesen: sie sind ohnehin nie Teil
// einer Sicherung, und sie vollständig in den Speicher zu holen, ließ den Tab abstürzen ("Out of Memory"). Mit { mitAltKopien: true } werden sie doch gelesen.
async function idbKvAlle(opt) {
  const mitAlt = !!(opt && opt.mitAltKopien);
  const alt = new Set(Object.values(SCREENSHOT_LEGACY_KEYS));
  try {
    const db = await _idbOpen();
    const keys = (await idbKvSchluessel()).filter(k => mitAlt || !alt.has(k));
    return await new Promise((resolve, reject) => {
      const out = {};
      const tx = db.transaction(_IDB_STORE, 'readonly');
      const st = tx.objectStore(_IDB_STORE);
      let offen = keys.length;
      if (!offen) { resolve(out); return; }
      for (const k of keys) {
        const req = st.get(k);
        req.onsuccess = () => { if (req.result !== undefined) out[k] = req.result; if (--offen === 0) resolve(out); };
        req.onerror   = e => reject(e.target.error);
      }
      tx.onabort = e => reject(tx.error || e.target.error);
    });
  } catch (err) { console.warn('[IDB] kvAlle:', err); return {}; }
}

// Einen Schlüssel des Haupt-Speichers (kv) entfernen. NUR für das bestätigte Aufräumen (speicher.js) – nichts löscht von selbst.
async function idbKvLoeschen(key) {
  try {
    const db = await _idbOpen();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(_IDB_STORE, 'readwrite');
      tx.objectStore(_IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror    = e => reject(e.target.error);
      tx.onabort    = e => reject(tx.error || e.target.error);
    });
    return true;
  } catch (err) { console.warn('[IDB] kvLoeschen:', key, err); return false; }
}

/* Gibt true zurueck, wenn wirklich geschrieben wurde. Wirft nicht – die
   meisten Aufrufer speichern nebenbei und warten das Ergebnis nicht ab.
   Ein Fehler ist hier aber nichts zum Verschlucken: bei vollem Speicher
   (QuotaExceededError) laeuft das Tool sonst weiter, als waere gesichert,
   und der naechste Neustart faengt bei den Defaults an. Darum zusaetzlich
   ein sichtbarer Hinweis in der Statuszeile. */
let _idbFehlerGemeldet = 0;
function _idbSchreibfehler(label, err) {
  console.error('[IDB] Schreiben fehlgeschlagen:', label, err);
  const voll = err && (err.name === 'QuotaExceededError' || /quota/i.test(err.name || ''));
  // Nicht bei jedem Tastendruck erneut aufpoppen
  if (Date.now() - _idbFehlerGemeldet > 10000 && typeof showStatus === 'function') {
    _idbFehlerGemeldet = Date.now();
    showStatus(voll
      ? '❌ Speicher voll – "' + label + '" wurde NICHT gesichert. Backup anlegen und aufräumen!'
      : '❌ Speichern fehlgeschlagen (' + label + '): ' + (err?.message || err), 'error');
  }
}
async function idbSet(key, value) {
  if (_idbLeseFehler.has(key)) {
    _idbSchreibfehler(key, new Error('Laden war fehlgeschlagen – der gespeicherte Bestand wird nicht überschrieben. Bitte Tool neu laden'));
    return false;
  }
  try {
    const db = await _idbOpen();
    await new Promise((resolve, reject) => {
      const tx  = db.transaction(_IDB_STORE, 'readwrite');
      const req = tx.objectStore(_IDB_STORE).put(value, key);
      // FIX: erst der Abschluss der Transaktion heisst "liegt auf der Platte". req.onsuccess kam frueher – brach die
      // Transaktion danach ab (Speicher voll beim Commit, Tab geschlossen), galt der Wert faelschlich als gesichert.
      tx.oncomplete = () => resolve();
      req.onerror   = e => reject(e.target.error);
      tx.onerror    = e => reject(tx.error || e.target.error);
      tx.onabort    = e => reject(tx.error || e.target.error);
    });
    return true;
  } catch (err) {
    _idbSchreibfehler(key, err);
    return false;
  }
}

// ── Screenshot-Store: ein Datensatz je Bild (SPLIT-05/06) ──
function _screenshotId(kind, key) { return kind + '|' + key; }

async function idbScreenshotBatch(kind, puts, deletes) {
  if (!(puts && puts.length) && !(deletes && deletes.length)) return true;
  try {
    const db = await _idbOpen();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(_IDB_SCREENSHOTS, 'readwrite');
      const st = tx.objectStore(_IDB_SCREENSHOTS);
      try {
        for (const [key, img] of (puts || [])) {
          st.put({ id: _screenshotId(kind, key), img });
        }
        for (const key of (deletes || [])) {
          st.delete(_screenshotId(kind, key));
        }
      } catch (err) {
        try { tx.abort(); } catch (e) {}
        reject(err);
        return;
      }
      tx.oncomplete = () => resolve();
      tx.onerror    = e => reject(e.target.error);
      tx.onabort    = e => reject(tx.error || e.target.error);
    });
    return true;
  } catch (err) {
    _idbSchreibfehler(kind + '-Screenshots', err);
    return false;
  }
}
function idbScreenshotPut(kind, key, img) { return idbScreenshotBatch(kind, [[key, img]], []); }
function idbScreenshotDelete(kind, key) { return idbScreenshotBatch(kind, [], [key]); }

// Alle Bilder einer Art. Ein einziges getAll über Hunderte MB hält die Oberfläche spürbar an – darum in Häppchen
// (IDB_BILD_HAEPPCHEN Datensätze) mit Luft dazwischen. onChunk(teil) bekommt jedes Häppchen sofort ({ schluessel: bild }), so können
// Bilder fortlaufend erscheinen; zurück kommt wie bisher das ganze Objekt. status (optional) bekommt .ok = true/false: nur bei true
// sind wirklich ALLE Bilder gelesen (ein Fehler liefert bisher {} – das darf keine Sicherung für vollständig halten).
const IDB_BILD_HAEPPCHEN = 100;
// Kurze Pause für die Oberfläche. Per MessageChannel statt setTimeout: Timer werden in verdeckten/minimierten Fenstern stark
// gedrosselt (bis zu einmal pro Sekunde oder weniger), Nachrichten nicht – sonst zöge sich das Laden bei verdecktem Fenster.
function _idbLuft() {
  if (typeof MessageChannel === 'function') {
    return new Promise(resolve => {
      const mc = new MessageChannel();
      mc.port1.onmessage = () => { mc.port1.close(); resolve(); };
      mc.port2.postMessage(0);
    });
  }
  return new Promise(resolve => setTimeout(resolve, 0));
}
async function idbScreenshotGetAll(kind, onChunk, status) {
  const prefix = kind + '|';
  const out = {};
  try {
    const db = await _idbOpen();
    let untere = prefix, offen = false;
    for (;;) {
      const records = await new Promise((resolve, reject) => {
        const tx  = db.transaction(_IDB_SCREENSHOTS, 'readonly');
        const req = tx.objectStore(_IDB_SCREENSHOTS).getAll(IDBKeyRange.bound(untere, prefix + '\uffff', offen, false), IDB_BILD_HAEPPCHEN);
        req.onsuccess = () => resolve(req.result || []);
        req.onerror   = e => reject(e.target.error);
      });
      if (!records.length) break;
      const teil = {};
      for (const rec of records) { const k = rec.id.slice(prefix.length); out[k] = rec.img; teil[k] = rec.img; }
      if (typeof onChunk === 'function') {
        try { onChunk(teil); } catch (err) { console.warn('[IDB] screenshots onChunk:', kind, err); }
      }
      if (records.length < IDB_BILD_HAEPPCHEN) break;
      untere = records[records.length - 1].id; offen = true;
      await _idbLuft();   // der Oberfläche Luft lassen
    }
    if (status) status.ok = true;
    return out;
  } catch (err) {
    console.warn('[IDB] screenshots getAll:', kind, err);
    if (status) status.ok = false;
    return out;
  }
}

// Nur die Schlüssel einer Art (ohne die Bilder zu lesen) – dauert Millisekunden. Damit weiß die Oberfläche sofort, welche Karten
// ein Bild haben, auch wenn die Bilder selbst noch laden.
async function idbScreenshotKeysOf(kind) {
  const prefix = kind + '|';
  try {
    const db = await _idbOpen();
    const ids = await new Promise((resolve, reject) => {
      const tx  = db.transaction(_IDB_SCREENSHOTS, 'readonly');
      const req = tx.objectStore(_IDB_SCREENSHOTS).getAllKeys(IDBKeyRange.bound(prefix, prefix + '\uffff'));
      req.onsuccess = () => resolve(req.result || []);
      req.onerror   = e => reject(e.target.error);
    });
    return ids.map(id => String(id).slice(prefix.length));
  } catch (err) { console.warn('[IDB] screenshots keysOf:', kind, err); return null; }
}

// Einzelne Bilder gezielt holen ({ schluessel: bild }, nur die gefundenen) – für alles, was gerade sichtbar ist.
async function idbScreenshotGetMany(kind, keys) {
  const out = {};
  if (!keys || !keys.length) return out;
  try {
    const db = await _idbOpen();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(_IDB_SCREENSHOTS, 'readonly');
      const st = tx.objectStore(_IDB_SCREENSHOTS);
      let offen = keys.length;
      const fertig = () => { if (--offen === 0) resolve(); };
      for (const k of keys) {
        const req = st.get(_screenshotId(kind, k));
        req.onsuccess = () => { if (req.result && req.result.img != null) out[k] = req.result.img; fertig(); };
        req.onerror   = e => reject(e.target.error);
      }
      tx.onabort = e => reject(tx.error || e.target.error);
    });
  } catch (err) { console.warn('[IDB] screenshots getMany:', kind, err); }
  return out;
}

async function idbScreenshotKeys() {
  try {
    const db = await _idbOpen();
    return await new Promise((resolve, reject) => {
      const tx  = db.transaction(_IDB_SCREENSHOTS, 'readonly');
      const req = tx.objectStore(_IDB_SCREENSHOTS).getAllKeys();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror   = e => reject(e.target.error);
    });
  } catch (err) { console.warn('[IDB] screenshots keys:', err); return []; }
}

// ── Snapshot-Store: ein Datensatz je Spiel-Scan (SCAN-08) ──
// Add-only: `add` statt `put` — ein zweiter Schreibversuch mit derselben id
// scheitert sichtbar (ConstraintError → _idbSchreibfehler), der erste
// Datensatz bleibt unverändert. Löschen eines einzelnen Snapshots ist
// ausschließlich über idbSnapshotDelete möglich, das nur aus dem
// bestätigten UI-Pfad deleteGameSnapshot (scan-tab.js) aufgerufen wird
// (Phase 6, SCAN-11) — keine Leer-/Sammellösch-Funktion (Kernwert „nie
// automatisch entfernt“).
async function idbSnapshotPut(record) {
  // id: Zahl (Zeitstempel) oder nicht-leerer String (Zeitstempel + reqId-Suffix, Review CR-01)
  const idOk = record && (typeof record.id === 'number' || (typeof record.id === 'string' && record.id.length > 0));
  if (!idOk) {
    _idbSchreibfehler('Spiel-Snapshot', new Error('ungültiger Snapshot-Datensatz'));
    return false;
  }
  try {
    const db = await _idbOpen();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(_IDB_SNAPSHOTS, 'readwrite');
      try {
        tx.objectStore(_IDB_SNAPSHOTS).add(record);
      } catch (err) {
        try { tx.abort(); } catch (e) {}
        reject(err);
        return;
      }
      tx.oncomplete = () => resolve();
      tx.onerror    = e => reject(e.target.error);
      tx.onabort    = e => reject(tx.error || e.target.error);
    });
    return true;
  } catch (err) {
    _idbSchreibfehler('Spiel-Snapshot', err);
    return false;
  }
}

async function idbSnapshotGetAll() {
  try {
    const db = await _idbOpen();
    const records = await new Promise((resolve, reject) => {
      const tx  = db.transaction(_IDB_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(_IDB_SNAPSHOTS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror   = e => reject(e.target.error);
    });
    // FIX: id kann ein String sein (Zeitstempel + reqId-Suffix) – eine blosse Subtraktion ergab dann NaN und eine
    // beliebige Reihenfolge. parseFloat liest den fuehrenden Zeitstempel; bei Gleichstand entscheidet die id als Text.
    const zeit = r => { const n = typeof r.ts === 'number' ? r.ts : parseFloat(r.id); return Number.isFinite(n) ? n : 0; };
    return records.sort((a, b) => (zeit(a) - zeit(b)) || String(a.id).localeCompare(String(b.id)));
  } catch (err) { console.warn('[IDB] snapshots getAll:', err); return []; }
}

async function idbSnapshotGet(id) {
  try {
    const db = await _idbOpen();
    return await new Promise((resolve, reject) => {
      const tx  = db.transaction(_IDB_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(_IDB_SNAPSHOTS).get(id);
      req.onsuccess = e => resolve(e.target.result ?? null);
      req.onerror   = e => reject(e.target.error);
    });
  } catch (err) { console.warn('[IDB] snapshots get:', err); return null; }
}

async function idbSnapshotKeys() {
  try {
    const db = await _idbOpen();
    return await new Promise((resolve, reject) => {
      const tx  = db.transaction(_IDB_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(_IDB_SNAPSHOTS).getAllKeys();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror   = e => reject(e.target.error);
    });
  } catch (err) { console.warn('[IDB] snapshots keys:', err); return []; }
}

// Löscht genau einen Snapshot (SCAN-11). Einzige Lösch-Operation auf diesem
// Store im gesamten Repo — der Aufrufer (scan-tab.js, deleteGameSnapshot)
// bestätigt vorher per confirm(). Ungültige id: false, ohne IDB-Zugriff.
async function idbSnapshotDelete(id) {
  const idOk = typeof id === 'number' || (typeof id === 'string' && id.length > 0);
  if (!idOk) return false;
  try {
    const db = await _idbOpen();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(_IDB_SNAPSHOTS, 'readwrite');
      try {
        tx.objectStore(_IDB_SNAPSHOTS).delete(id);
      } catch (err) {
        try { tx.abort(); } catch (e) {}
        reject(err);
        return;
      }
      tx.oncomplete = () => resolve();
      tx.onerror    = e => reject(e.target.error);
      tx.onabort    = e => reject(tx.error || e.target.error);
    });
    return true;
  } catch (err) {
    console.warn('[IDB] snapshot delete:', err);
    return false;
  }
}

// Additive, verifizierte, idempotente Migration der drei Alt-Blobs in den
// Screenshot-Store. Alt-Blobs werden NUR gelesen — nie geschrieben, nie
// geloescht (Kernwert). Marker wird erst nach erfolgreicher Verifikation
// gesetzt; jeder Fehler (Quota, Verifikation) bricht die Transaktion ab,
// schreibt keinen Marker und wiederholt beim naechsten Start.
async function _migrateScreenshotsToStore() {
  try {
    const db = await _idbOpen();
    const marker = await idbGet(SCREENSHOT_MIGRATION_KEY);
    if (marker && marker.done) return { done: true, skipped: true, marker };

    const blobs = {};
    for (const kind of SCREENSHOT_KINDS) {
      const b = await idbGet(SCREENSHOT_LEGACY_KEYS[kind]);
      blobs[kind] = (b && typeof b === 'object') ? b : {};
    }

    // Kopie, Verifikation und Marker laufen in EINER Transaktion ueber beide
    // Stores: Entweder landen Bilder UND Marker, oder gar nichts. Ein Marker
    // ohne Bilder (oder Bilder ohne Marker) ist damit ausgeschlossen — sonst
    // koennte ein Wiederholungslauf zwischenzeitlich vom Nutzer geloeschte
    // Bilder aus dem eingefrorenen Alt-Blob wiederbeleben (Review CR-02).
    const counts = {};
    let total = 0;
    for (const kind of SCREENSHOT_KINDS) { counts[kind] = Object.keys(blobs[kind]).length; total += counts[kind]; }
    const m = { done: true, count: total, counts, ts: Date.now() };

    const written = await new Promise((resolve, reject) => {
      const tx = db.transaction([_IDB_SCREENSHOTS, _IDB_STORE], 'readwrite');
      const st = tx.objectStore(_IDB_SCREENSHOTS);
      const kv = tx.objectStore(_IDB_STORE);
      let count = 0;
      const fail = err => { try { tx.abort(); } catch (e) {} reject(err); };
      const keysReq = st.getAllKeys();
      keysReq.onsuccess = () => {
        try {
          const have = new Set(keysReq.result);
          for (const kind of SCREENSHOT_KINDS) {
            for (const key of Object.keys(blobs[kind])) {
              const id = _screenshotId(kind, key);
              if (!have.has(id)) {
                st.put({ id, img: blobs[kind][key] }); // add-if-absent: nie ueberschreiben
                count++;
              }
            }
          }
          // Verifikation in derselben Transaktion: Requests laufen in Reihenfolge,
          // die puts oben sind hier bereits sichtbar.
          const verifyReq = st.getAllKeys();
          verifyReq.onsuccess = () => {
            try {
              const ids = new Set(verifyReq.result);
              for (const kind of SCREENSHOT_KINDS) {
                for (const key of Object.keys(blobs[kind])) {
                  if (!ids.has(_screenshotId(kind, key))) throw new Error('Verifikation fehlgeschlagen: ' + kind + '|' + key + ' fehlt im Store');
                }
              }
              kv.put(m, SCREENSHOT_MIGRATION_KEY); // Marker nur zusammen mit den Bildern
            } catch (err) { fail(err); }
          };
          verifyReq.onerror = e => fail(e.target.error);
        } catch (err) { fail(err); }
      };
      keysReq.onerror = e => fail(e.target.error);
      tx.oncomplete   = () => resolve(count);
      tx.onerror      = e => reject(e.target.error);
      tx.onabort      = e => reject(tx.error || e.target.error);
    });

    console.info('[IDB] Screenshot-Migration abgeschlossen:', m);
    return { done: true, migrated: written, marker: m };
  } catch (err) {
    console.warn('[IDB] Screenshot-Migration verschoben – Alt-Bestände bleiben unverändert:', err);
    if (typeof showStatus === 'function') {
      showStatus('⚠️ Screenshot-Migration nicht abgeschlossen – wird beim nächsten Start wiederholt (' + (err && err.message ? err.message : err) + ')', 'error');
    }
    return { done: false, error: err };
  }
}

let _screenshotStoreReadyPromise = null;
function _screenshotStoreReady() {
  if (!_screenshotStoreReadyPromise) _screenshotStoreReadyPromise = _migrateScreenshotsToStore();
  return _screenshotStoreReadyPromise;
}

// Migration localStorage → IDB (einmalig)
(async function() {
  const keys = ['BC_Money_v1','BC_Rank_v1','BC_Shop_v1','BC_Bots_v2','BC_BotGroups_v1',
                 'BCBot_Logs','BC_CURSE_DB_v1','BC_CURSE_COMMENTS_v1','BC_CURSE_FAV_v1'];
  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      // FIX: streng lesen – ein Lesefehler darf nicht wie "Schluessel leer" aussehen, sonst wuerde der alte
      // localStorage-Stand ueber neuere Datenbank-Daten geschrieben. Bei Fehler: catch unten, localStorage bleibt.
      if ((await idbGetStreng(key)) === null) {
        // Die Quelle erst loeschen, wenn die Kopie wirklich liegt – sonst
        // vernichtet ein fehlgeschlagener Schreibvorgang die Daten.
        if (!(await idbSet(key, JSON.parse(raw)))) {
          console.warn('[IDB] Migration verschoben, localStorage bleibt:', key);
          continue;
        }
        console.info('[IDB] Migriert:', key);
      }
      localStorage.removeItem(key);
    } catch(e) { console.warn('[IDB] Migration:', key, e); }
  }
})();

// ── Utility: Debounce ─────────────────────────────────────────
function _debounce(fn, delay) {
  let timer = null;
  return function(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; fn.apply(this, args); }, delay);
  };
}

// Dual-Export für Vitest (CJS-Require); im Browser ist `module` undefined.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    idbGet, idbGetStreng, idbSet, idbKvAlle, idbKvSchluessel, idbKvLoeschen, _idbOpen, _debounce,
    idbScreenshotBatch, idbScreenshotPut, idbScreenshotDelete, idbScreenshotGetAll, idbScreenshotKeys, idbScreenshotKeysOf, idbScreenshotGetMany,
    idbSnapshotPut, idbSnapshotGetAll, idbSnapshotGet, idbSnapshotKeys, idbSnapshotDelete,
    _screenshotStoreReady, _migrateScreenshotsToStore,
    SCREENSHOT_KINDS, SCREENSHOT_LEGACY_KEYS, SCREENSHOT_MIGRATION_KEY,
  };
}
