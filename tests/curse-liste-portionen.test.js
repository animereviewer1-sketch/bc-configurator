import { describe, it, expect, vi, afterEach } from 'vitest';
import { loadScript, evalIn, makeElementStub } from './helpers/loadScript.js';

// Craft & Curse nach dem Umbau (items.js): Delta-Scan ohne unnötiges Neuzeichnen (_handleCurseData, _curseSicht, _curseMetaAktualisieren),
// Besitzer-Blöcke portionsweise (renderCurseTab, _curseBlockHtml, _curseOffenMerk, _curseBehalten, CURSE_MAX_VORAB), DOM freigeben
// (_curseDomFreigeben), Notizen entprellt (_debounceCurseComment / _curseKommentareSichern) und die gedrosselten Zähler.
//
// Die Sandbox hat keinen echten DOM. Darum gibt es hier: eine Uhr mit echten Timer-Ids (clearTimeout bricht ab – _debounce und die Notiz-
// Timer hängen davon ab), einen Fake-IntersectionObserver und einen Fake-Container für #curseBody (Besitzer-Blöcke und Platzhalter werden
// aus dem echten HTML von _curseBlockHtml / _plPlatzhalterHtml herausgelesen; #curseEmpty liegt wie im echten Dokument INNERHALB von #curseBody).
// Die Entprell-Konstanten (_debouncedRenderCurseTab, _debouncedSaveCurseDB) sind top-level const und lassen sich nicht ersetzen: geprüft
// wird, was nach dem Ablaufen der Uhr bei renderCurseTab / _saveCurseDB ankommt.

// ── Uhr ────────────────────────────────────────────────────────────────────
function neueUhr() {
  const liste = [];
  let id = 0;
  return {
    liste,
    setTimeout(fn, ms) { const t = { id: ++id, fn, ms, aktiv: true }; liste.push(t); return t.id; },
    clearTimeout(i) { const t = liste.find((x) => x.id === i); if (t) t.aktiv = false; },
    offen: () => liste.filter((t) => t.aktiv),
    // Alle noch aktiven Timer ablaufen lassen (auch neu entstehende); gibt zurück, wie viele gelaufen sind
    ablaufen() {
      let n = 0;
      for (;;) {
        const t = liste.find((x) => x.aktiv);
        if (!t) return n;
        t.aktiv = false; t.fn();
        if (++n > 200) throw new Error('Timer-Endlosschleife');
      }
    },
  };
}

// ── Fake-Beobachter (wie in portionsliste.test.js) ─────────────────────────
function neuerBeobachter() {
  const alle = [];
  class FakeIO {
    constructor(cb, optionen) {
      this.cb = cb; this.optionen = optionen;
      this.beobachtet = [];
      this.zaehler = { observe: 0, unobserve: 0, disconnect: 0 };
      alle.push(this);
    }
    observe(el) { this.zaehler.observe++; if (!this.beobachtet.includes(el)) this.beobachtet.push(el); }
    unobserve(el) { this.zaehler.unobserve++; this.beobachtet = this.beobachtet.filter((e) => e !== el); }
    disconnect() { this.zaehler.disconnect++; this.beobachtet = []; }
    ausloesen(sichtbar = true) { this.cb(this.beobachtet.map((el) => ({ isIntersecting: sichtbar, target: el }))); }
  }
  return { FakeIO, alle };
}

// ── Fake-Container für #curseBody ──────────────────────────────────────────
// Knoten: Besitzer-Block { block, id, offen }, Platzhalter { platzhalter }, #curseEmpty { empty }
const BLOCK_ODER_PLATZHALTER = /<div class="curse-owner-block( open)?" id="([^"]*)">|<div class="liste-mehr"[^>]*>([\s\S]*?)<\/div>/g;

function entfernen(knoten) {
  const e = knoten.eltern;
  if (e) e.kinder = e.kinder.filter((k) => k !== knoten);
  knoten.eltern = null;
}
function knotenAus(html, eltern) {
  const knoten = [];
  const re = new RegExp(BLOCK_ODER_PLATZHALTER.source, 'g');
  let m;
  while ((m = re.exec(html))) {
    if (m[2] !== undefined) knoten.push(neuerBlock(m[2], !!m[1], eltern));
    else knoten.push(neuerPlatzhalter(m[0], m[3], eltern));
  }
  return knoten;
}
function neuerBlock(id, offen, eltern) {
  const b = {
    block: true, id, offen, eltern,
    classList: { contains: (k) => k === 'curse-owner-block' || (k === 'open' && b.offen) },
    remove() { entfernen(this); },
  };
  return b;
}
function neuerPlatzhalter(html, innen, eltern) {
  const txt = { textContent: (/<span class="liste-mehr-txt">([\s\S]*?)<\/span>/.exec(innen) || [])[1] };
  const p = {
    platzhalter: true, html, txt, eltern,
    classList: { contains: (k) => k === 'liste-mehr' },
    querySelector: (sel) => (sel === '.liste-mehr-txt' ? txt : null),
    closest: (sel) => (sel === '.liste-mehr' ? p : null),
    remove() { entfernen(this); },
    get parentElement() { return this.eltern; },
    insertAdjacentHTML(pos, h) {
      if (pos !== 'beforebegin') throw new Error('unerwartete Position am Platzhalter: ' + pos);
      const i = this.eltern.kinder.indexOf(this);
      this.eltern.kinder.splice(i, 0, ...knotenAus(h, this.eltern));
    },
  };
  p.knopf = { closest: (sel) => (sel === '.liste-mehr' ? p : null) };
  return p;
}
function neuerBody() {
  return {
    kinder: [],
    insertAdjacentHTML(pos, html) {
      if (pos !== 'beforeend') throw new Error('unerwartete Position am Container: ' + pos);
      this.kinder.push(...knotenAus(html, this));
    },
    get lastElementChild() { return this.kinder.length ? this.kinder[this.kinder.length - 1] : null; },
    querySelectorAll(sel) {
      if (sel === '.curse-owner-block.open') return this.kinder.filter((k) => k.block && k.offen);
      if (sel === '.curse-owner-block') return this.kinder.filter((k) => k.block);
      throw new Error('unerwarteter Selektor am Container: ' + sel);
    },
    finden(id) { return this.kinder.find((k) => k.id === id) || null; },
    oeffnen(id) { const b = this.finden(id); if (!b) throw new Error('Block nicht im DOM: ' + id); b.offen = true; },
  };
}
// #curseEmpty: im echten Dokument das erste Kind von #curseBody
function neuesEmpty(body) {
  const e = {
    empty: true, id: 'curseEmpty', eltern: body, style: { display: 'none' }, innerHTML: '',
    classList: { contains: () => false }, querySelector: () => null, remove() { entfernen(this); },
  };
  body.kinder.push(e);
  return e;
}
// #curseColHdr: der Spaltenkopf
function neuerKopf() {
  let html = '';
  return {
    kind: null,
    set innerHTML(h) { html = h; this.kind = null; },
    get innerHTML() { return this.kind ? '[Spaltenkopf]' : html; },
    appendChild(c) { this.kind = c; return c; },
  };
}
const bloecke = (c) => c.kinder.filter((k) => k.block).map((k) => k.id);
const platzhalter = (c) => c.kinder.filter((k) => k.platzhalter);
const zahl = (n) => n.toLocaleString('de-DE');

// ── Sandbox ────────────────────────────────────────────────────────────────
function boot({ observer = true } = {}) {
  const uhr = neueUhr();
  const beo = neuerBeobachter();
  const els = {};
  const ctx = loadScript(['items.js'], {
    setTimeout: uhr.setTimeout, clearTimeout: uhr.clearTimeout,
    ...(observer ? { IntersectionObserver: beo.FakeIO } : {}),
  });
  // Ein Element je Id bleibt erhalten (Tests lesen es später wieder aus)
  ctx.document.getElementById = (id) => (els[id] ||= makeElementStub());
  evalIn(ctx, '__idb = []; idbSet = function (k) { __idb.push(k); };');
  uhr.liste.length = 0;
  return { ctx, els, uhr, io: beo.alle };
}
const lies = (ctx, a) => evalIn(ctx, a);

// Sandbox mit Fake-Container für #curseBody; _renderCurseOwnerRows ist ein Spion (das echte braucht createDocumentFragment)
function bootListe({ ohneBody = false } = {}) {
  const t = boot();
  const body = neuerBody();
  const empty = neuesEmpty(body);
  const kopf = neuerKopf();
  t.els.curseEmpty = empty; t.els.curseColHdr = kopf;
  t.els.curseSearch = { value: '' }; t.els.slotFilter = { value: '' };
  t.ctx.document.getElementById = (id) => {
    if (id === 'curseBody') return ohneBody ? null : body;
    if (/^c[ob]_/.test(id)) return body.finden(id);   // Blöcke, die nicht im DOM sind: null (wie im Browser)
    return (t.els[id] ||= makeElementStub());
  };
  evalIn(t.ctx, '__zeilen = []; _renderCurseOwnerRows = function (num) { __zeilen.push(String(num)); };');
  return { ...t, body, empty, kopf };
}

// n Besitzer (Nummern ab ersteNummer), je `proBesitzer` Einträge – alle als Originale in CURSE_DB
function fuelleDb(ctx, besitzer, proBesitzer = 1, ersteNummer = 1000) {
  evalIn(ctx, `
    CURSE_DB = {};
    for (let i = 0; i < ${besitzer}; i++) for (let j = 0; j < ${proBesitzer}; j++) {
      const num = ${ersteNummer} + i;
      CURSE_DB[num + ':Item' + j + ':Craft'] = { Besitzer: { Nummer: num, Name: 'Besitzer ' + num }, ItemName: 'Item' + j, CraftName: 'Craft', Gruppe: 'ItemArms', IstCursed: false };
    }
  `);
}

// Delta-Tests: renderCurseTab & Co. sind Spione (das Ergebnis ist die Entscheidung, nicht das Zeichnen)
const DK = '5:Hose:Jeans';
const eintrag = (extra = {}, num = 5) => ({ Besitzer: { Nummer: num, Name: 'Mia' }, ItemName: 'Hose', CraftName: 'Jeans', Gruppe: 'ItemLegs', IstCursed: false, ZuletztGesehen: 't1', ...extra });
const delta = (eintraege, extra = {}) => ({ delta: eintraege, roomMembers: [5], room: 'Raum A', _auto: true, ...extra });
const VOR_2H = () => Date.now() - 2 * 3600 * 1000;

function bootDelta(db = { [DK]: eintrag() }) {
  const t = boot();
  evalIn(t.ctx, `
    _activeTab = 'curse'; _curseLetzterRender = Date.now(); _curseBehalten = false;
    __spur = { render: [], meta: [], slot: 0, stats: [], save: 0 };
    renderCurseTab = function () { __spur.render.push(_curseBehalten); };
    _curseMetaAktualisieren = function (n) { __spur.meta.push(Array.from(n)); };
    _populateSlotFilter = function () { __spur.slot++; };
    _updateCurseStats = function (k) { __spur.stats.push(k ? 'klein' : 'voll'); };
    _saveCurseDB = function () { __spur.save++; };
    CURSE_DB = ${JSON.stringify(db)};
  `);
  return { ...t, spur: () => t.ctx.__spur, db: () => lies(t.ctx, 'CURSE_DB') };
}
// Wurde das entprellte Neuzeichnen / Speichern eingeplant? (220 ms / 1200 ms)
const renderGeplant = (t) => t.uhr.offen().some((x) => x.ms === 220);
const speichernGeplant = (t) => t.uhr.offen().some((x) => x.ms === 1200);

afterEach(() => { vi.restoreAllMocks(); });

// ═══════════════════════════════════════════════════════════════════════════
describe('_curseSicht: was an einem Eintrag in der Liste zu sehen ist', () => {
  const basis = () => ({
    CraftName: 'Jeans', ItemName: 'Hose', Gruppe: 'ItemLegs', IstCursed: false, IstLSCGCurse: false, Property: 'p', Private: false, Farbe: '#fff',
    Description: 'd', LSCGAusCache: false, LSCG: { Name: 'n', OutfitKey: 'k', Speed: 1, Enabled: true, Inexhaustable: false },
    Besitzer: { Nummer: 5, Name: 'Mia' }, ZuletztGesehen: 't1',
  });

  it('Zeitstempel zählen nicht: ZuletztGesehen und (ohne Neu-Wechsel) ZuletztGescannt ändern die Sicht nicht', () => {
    const { ctx } = boot();
    ctx.__a = basis(); ctx.__b = { ...basis(), ZuletztGesehen: 't2', ZuletztGescannt: 12345 };
    expect(lies(ctx, '_curseSicht(__a) === _curseSicht(__b)')).toBe(true);
    // gecurst, beide Zeitstempel veraltet (>1 h): kein Neu-Typ-Wechsel → gleiche Sicht
    ctx.__c = { ...basis(), IstCursed: true, ZuletztGescannt: VOR_2H() };
    ctx.__d = { ...basis(), IstCursed: true, ZuletztGescannt: VOR_2H() - 5000 };
    expect(lies(ctx, '_curseSicht(__c) === _curseSicht(__d)')).toBe(true);
  });

  it('der Neu-Typ gehört zur Sicht: gecurst und veraltet ≠ gecurst und frisch (und ohne Zeitstempel = veraltet)', () => {
    const { ctx } = boot();
    ctx.__alt = { ...basis(), IstCursed: true, ZuletztGescannt: VOR_2H() };
    ctx.__frisch = { ...basis(), IstCursed: true, ZuletztGescannt: Date.now() };
    ctx.__ohne = { ...basis(), IstCursed: true };
    expect(lies(ctx, '_curseSicht(__alt) !== _curseSicht(__frisch)')).toBe(true);
    expect(lies(ctx, '_curseSicht(__ohne) !== _curseSicht(__frisch)')).toBe(true);
    expect(lies(ctx, '_curseSicht(__ohne) === _curseSicht(__alt)')).toBe(true);
  });

  it.each([
    ['CraftName', (e) => { e.CraftName = 'Rock'; }],
    ['ItemName', (e) => { e.ItemName = 'Hut'; }],
    ['Gruppe', (e) => { e.Gruppe = 'ItemArms'; }],
    ['IstCursed', (e) => { e.IstCursed = true; }],
    ['IstLSCGCurse', (e) => { e.IstLSCGCurse = true; }],
    ['Property', (e) => { e.Property = 'q'; }],
    ['Private', (e) => { e.Private = true; }],
    ['Farbe', (e) => { e.Farbe = '#000'; }],
    ['Description', (e) => { e.Description = 'anders'; }],
    ['LSCGAusCache', (e) => { e.LSCGAusCache = true; }],
    ['LSCG.Name', (e) => { e.LSCG.Name = 'x'; }],
    ['LSCG.OutfitKey', (e) => { e.LSCG.OutfitKey = 'x'; }],
    ['LSCG.Speed', (e) => { e.LSCG.Speed = 2; }],
    ['LSCG.Enabled', (e) => { e.LSCG.Enabled = false; }],
    ['LSCG.Inexhaustable', (e) => { e.LSCG.Inexhaustable = true; }],
    ['Besitzer.Name', (e) => { e.Besitzer.Name = 'Anna'; }],
  ])('%s ändert die Sicht', (_, aendern) => {
    const { ctx } = boot();
    ctx.__a = basis(); ctx.__b = basis();
    aendern(ctx.__b);
    expect(lies(ctx, '_curseSicht(__a) !== _curseSicht(__b)')).toBe(true);
  });

  it('Einträge ohne Besitzer / ohne LSCG werfen nicht', () => {
    const { ctx } = boot();
    ctx.__e = { CraftName: 'x', ItemName: 'y' };
    expect(() => lies(ctx, '_curseSicht(__e)')).not.toThrow();
    expect(lies(ctx, '_curseSicht(__e)')).toBe(lies(ctx, '_curseSicht({ CraftName: "x", ItemName: "y" })'));
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe('Speichern nach einem Scan: sofort nur bei geändertem Inhalt', () => {
  const spaeter = (t) => t.uhr.offen().filter((x) => x.ms === 5 * 60 * 1000).length;

  it('mehrere Scans mit nur neuen Uhrzeiten sammeln sich zu einem einzigen späten Speichern', () => {
    const t = bootDelta();
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ ZuletztGesehen: 't2' }) }));
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ ZuletztGesehen: 't3' }) }));
    expect(speichernGeplant(t)).toBe(false);
    expect(spaeter(t)).toBe(1);
  });

  it('ein leeres Delta speichert gar nicht', () => {
    const t = bootDelta();
    t.ctx._handleCurseData(delta({}));
    expect(speichernGeplant(t)).toBe(false);
    expect(spaeter(t)).toBe(0);
  });

  it.each([
    ['neuer Eintrag', { '5:Seil:Seil': eintrag({ ItemName: 'Seil', CraftName: 'Seil' }) }],
    ['geändertes Craft (auch Unsichtbares)', { [DK]: eintrag({ Craft: { Lock: 'neu' } }) }],
    ['Curse entfernt oder gesetzt', { [DK]: eintrag({ IstCursed: true }) }],
  ])('%s → wird wie bisher gleich gespeichert', (_name, d) => {
    const t = bootDelta();
    t.ctx._handleCurseData(delta(d));
    expect(speichernGeplant(t)).toBe(true);
  });

  it('LSCG-Cache: nur neue Uhrzeit zählt nicht, neuer Inhalt schon', () => {
    const t = bootDelta();
    evalIn(t.ctx, "CURSE_CACHE_LSCG = { '5:a': { Name: 'a', _cachedAt: '1' } };");
    t.ctx._handleCurseData(delta({}, { lscgCache: { '5:a': { Name: 'a', _cachedAt: '2' } } }));
    expect(speichernGeplant(t)).toBe(false);
    t.ctx._handleCurseData(delta({}, { lscgCache: { '5:a': { Name: 'b', _cachedAt: '3' } } }));
    expect(speichernGeplant(t)).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe('_handleCurseData (Delta): a) nur Zeitstempel → kein Neuzeichnen, Daten werden trotzdem übernommen', () => {
  it('nicht gecursed, Besitzer im Raum: kein Neuzeichnen, Meta-Zeile wird mit dem gesehenen Besitzer nachgezogen, gespeichert wird erst später', () => {
    const t = bootDelta();
    const neu = eintrag({ ZuletztGesehen: 't2' });
    t.ctx._handleCurseData(delta({ [DK]: neu }));

    expect(t.spur().meta).toEqual([['5']]);
    expect(t.spur().stats).toEqual(['klein']);   // Delta ohne neue/geänderte Crafts: nur die kleinen Zähler
    expect(t.spur().slot).toBe(0);
    expect(renderGeplant(t)).toBe(false);
    expect(speichernGeplant(t)).toBe(false);      // nur Uhrzeiten: kein sofortiges Schreiben der ganzen Datenbank
    expect(lies(t.ctx, '_curseBehalten')).toBe(false);

    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([]);          // weder direkt noch entprellt
    expect(t.spur().save).toBe(1);                // die gesammelten Uhrzeiten (nach 5 Minuten)
    expect(t.db()[DK]).toBe(neu);                 // der neue Eintrag steckt in CURSE_DB (nicht der alte)
    expect(t.db()[DK].ZuletztGesehen).toBe('t2');
  });

  it('Raum und Zeit des Besitzers werden in CURSE_SCAN_META festgehalten (auch ohne Neuzeichnen)', () => {
    const t = bootDelta();
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ ZuletztGesehen: 't2' }) }));
    const meta = lies(t.ctx, 'CURSE_SCAN_META["5"]');
    expect(meta.room).toBe('Raum A');
    expect(typeof meta.time).toBe('string');
    expect(t.ctx.__idb).toContain('BC_CURSE_SCAN_META_v1');
    expect(t.spur().render).toEqual([]);
  });

  it('gecursed, Besitzer NICHT im Raum: der alte ZuletztGescannt-Wert bleibt, keine Sichtänderung → kein Neuzeichnen, Meta mit leerer Liste', () => {
    const alt = VOR_2H();
    const t = bootDelta({ [DK]: eintrag({ IstCursed: true, ZuletztGescannt: alt }) });
    const neu = eintrag({ IstCursed: true, ZuletztGesehen: 't2' });
    t.ctx._handleCurseData(delta({ [DK]: neu }, { roomMembers: [9] }));
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([]);
    expect(t.spur().meta).toEqual([[]]);
    expect(t.spur().stats).toEqual(['klein']);
    expect(t.db()[DK]).toBe(neu);
    expect(t.db()[DK].ZuletztGescannt).toBe(alt);   // aus dem alten Eintrag übernommen
    expect(t.spur().save).toBe(1);
  });

  it('gecursed, Besitzer im Raum, aber schon frisch (<1 h): der Zeitstempel wird erneuert, die Sicht bleibt gleich → kein Neuzeichnen', () => {
    const alt = Date.now() - 1000;
    const t = bootDelta({ [DK]: eintrag({ IstCursed: true, ZuletztGescannt: alt }) });
    const neu = eintrag({ IstCursed: true, ZuletztGesehen: 't2' });
    t.ctx._handleCurseData(delta({ [DK]: neu }));
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([]);
    expect(t.spur().meta).toEqual([['5']]);
    expect(t.db()[DK].ZuletztGescannt).toBeGreaterThan(alt);   // Zeitstempel übernommen
  });

  it('mehrere Besitzer: Meta bekommt genau die im Raum gesehenen (als Strings, in Delta-Reihenfolge)', () => {
    const t = bootDelta({ [DK]: eintrag(), '7:Hose:Jeans': eintrag({}, 7), '9:Hose:Jeans': eintrag({}, 9) });
    t.ctx._handleCurseData(delta({
      [DK]: eintrag({ ZuletztGesehen: 't2' }),
      '7:Hose:Jeans': eintrag({ ZuletztGesehen: 't2' }, 7),
      '9:Hose:Jeans': eintrag({ ZuletztGesehen: 't2' }, 9),
    }, { roomMembers: [5, 7] }));
    expect(t.spur().meta).toEqual([['5', '7']]);
    expect(lies(t.ctx, 'CURSE_SCAN_META["5"]').room).toBe('Raum A');
    expect(lies(t.ctx, 'CURSE_SCAN_META["7"]').room).toBe('Raum A');
    expect(lies(t.ctx, '"9" in CURSE_SCAN_META')).toBe(false);
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([]);
  });

  it('ohne Raumdaten (kein roomMembers, leerer _lastRoomMembers): niemand gesehen, nichts neu gezeichnet', () => {
    const t = bootDelta();
    evalIn(t.ctx, '_lastRoomMembers = [];');
    t.ctx._handleCurseData({ delta: { [DK]: eintrag({ ZuletztGesehen: 't2' }) }, _auto: true });
    t.uhr.ablaufen();
    expect(t.spur().meta).toEqual([[]]);
    expect(t.spur().render).toEqual([]);
    expect(lies(t.ctx, 'Object.keys(CURSE_SCAN_META).length')).toBe(0);
  });

  it('Raummitglieder kommen sonst aus _lastRoomMembers', () => {
    const t = bootDelta();
    evalIn(t.ctx, "_lastRoomMembers = [{ num: 5, name: 'Mia' }];");
    t.ctx._handleCurseData({ delta: { [DK]: eintrag({ ZuletztGesehen: 't2' }) }, room: 'Raum B', _auto: true });
    expect(t.spur().meta).toEqual([['5']]);
    expect(lies(t.ctx, 'CURSE_SCAN_META["5"]').room).toBe('Raum B');
  });

  it('ein anderer Tab ist aktiv: nie Neuzeichnen und keine Meta-Zeile, die Daten werden trotzdem gespeichert (auch bei sichtbarer Änderung)', () => {
    const t = bootDelta();
    evalIn(t.ctx, "_activeTab = 'items';");
    const neu = eintrag({ IstCursed: true });
    t.ctx._handleCurseData(delta({ [DK]: neu }));
    expect(renderGeplant(t)).toBe(false);
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([]);
    expect(t.spur().meta).toEqual([]);
    expect(t.spur().stats).toEqual(['voll']);   // Statistik läuft trotzdem
    expect(t.spur().save).toBe(1);
    expect(t.db()[DK]).toBe(neu);
  });

  it('Fehlermeldung von BC (data.err): Statusmeldung, sonst nichts – CURSE_DB und Flags bleiben', () => {
    const t = bootDelta();
    const vorher = lies(t.ctx, 'CURSE_DB');
    t.ctx._handleCurseData({ err: 'kaputt' });
    expect(t.els.statusMsg.textContent).toContain('Curse-Scan: kaputt');
    expect(lies(t.ctx, 'CURSE_DB')).toBe(vorher);
    expect(lies(t.ctx, '_curseDBFresh')).toBe(false);
    expect(t.uhr.offen().some((x) => x.ms === 220 || x.ms === 1200)).toBe(false);
    expect(t.spur()).toEqual({ render: [], meta: [], slot: 0, stats: [], save: 0 });
  });
});

describe('_handleCurseData (Delta): b) sichtbare Änderung → Statistik, Slot-Liste, entprelltes Neuzeichnen', () => {
  it('IstCursed ändert sich: volle Statistik + Neuzeichnen (mit _curseBehalten), aber keine neue Slot-Liste', () => {
    const t = bootDelta();
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ IstCursed: true }) }, { roomMembers: [9] }));
    expect(t.spur().stats).toEqual(['voll']);
    expect(t.spur().slot).toBe(0);
    expect(t.spur().render).toEqual([]);          // erst nach dem Entprellen
    expect(renderGeplant(t)).toBe(true);
    expect(lies(t.ctx, '_curseBehalten')).toBe(true);
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([true]);      // beim Zeichnen steht _curseBehalten (Scrollposition halten)
    expect(t.spur().meta).toEqual([]);            // gezeichnet statt Meta nachziehen
    expect(t.spur().save).toBe(1);
  });

  it('IstCursed wird zurückgenommen (true → false): ebenfalls volle Statistik + Neuzeichnen', () => {
    const t = bootDelta({ [DK]: eintrag({ IstCursed: true, ZuletztGescannt: VOR_2H() }) });
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ IstCursed: false }) }, { roomMembers: [9] }));
    expect(t.spur().stats).toEqual(['voll']);
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([true]);
  });

  it('Gruppe ändert sich: Slot-Liste + Neuzeichnen; die Zähler (Gesamt/Cursed) bleiben unverändert → nur die kleine Statistik', () => {
    const t = bootDelta();
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ Gruppe: 'ItemArms' }) }));
    expect(t.spur().slot).toBe(1);
    expect(t.spur().stats).toEqual(['klein']);
    expect(lies(t.ctx, '_curseBehalten')).toBe(true);
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([true]);
  });

  it('CraftName ändert sich (gleicher Schlüssel): Neuzeichnen, sonst nichts', () => {
    const t = bootDelta();
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ CraftName: 'Jeans neu' }) }));
    expect(t.spur().slot).toBe(0);
    expect(t.spur().stats).toEqual(['klein']);
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([true]);
  });

  it('neuer Schlüssel: volle Statistik, Slot-Liste und Neuzeichnen; Eintrag steht in CURSE_DB', () => {
    const t = bootDelta();
    const neu = eintrag({ ItemName: 'Hut', CraftName: 'Kappe' });
    t.ctx._handleCurseData(delta({ [DK]: eintrag(), '5:Hut:Kappe': neu }));
    expect(t.spur().stats).toEqual(['voll']);
    expect(t.spur().slot).toBe(1);
    expect(lies(t.ctx, '_curseBehalten')).toBe(true);
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([true]);
    expect(t.db()['5:Hut:Kappe']).toBe(neu);
    expect(lies(t.ctx, 'Object.keys(CURSE_DB).length')).toBe(2);
  });

  it.each([
    ['Property', { Property: 'neu' }],
    ['Farbe', { Farbe: '#123456' }],
    ['Beschreibung', { Description: 'neue Beschreibung' }],
    ['Private', { Private: true }],
    ['LSCG-Flag', { IstLSCGCurse: true }],
    ['LSCG-Daten', { LSCG: { Name: 'x', OutfitKey: 'k', Speed: 1, Enabled: true, Inexhaustable: false } }],
    ['Besitzername', { Besitzer: { Nummer: 5, Name: 'Anna' } }],
  ])('%s ändert sich: Neuzeichnen, aber keine Slot-Liste und nur kleine Statistik', (_, extra) => {
    const t = bootDelta();
    t.ctx._handleCurseData(delta({ [DK]: eintrag(extra) }, { roomMembers: [9] }));
    expect(t.spur().slot).toBe(0);
    expect(t.spur().stats).toEqual(['klein']);
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([true]);
  });

  it('ein Delta ohne sichtbare Änderung löst weder Slot-Liste noch Neuzeichnen aus (nur _updateCurseStats(true))', () => {
    const t = bootDelta();
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ ZuletztGesehen: 't9' }) }));
    expect(t.spur().stats).toEqual(['klein']);
    expect(t.spur().slot).toBe(0);
    expect(renderGeplant(t)).toBe(false);
    expect(lies(t.ctx, '_curseBehalten')).toBe(false);
  });

  it('mehrere Deltas kurz nacheinander: das Neuzeichnen und das Speichern sind entprellt (je einmal)', () => {
    const t = bootDelta();
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ IstCursed: true }) }, { roomMembers: [9] }));
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ IstCursed: false }) }, { roomMembers: [9] }));
    t.ctx._handleCurseData(delta({ '5:Hut:Kappe': eintrag({ ItemName: 'Hut', CraftName: 'Kappe' }) }, { roomMembers: [9] }));
    expect(t.uhr.offen().filter((x) => x.ms === 220)).toHaveLength(1);
    expect(t.uhr.offen().filter((x) => x.ms === 1200)).toHaveLength(1);
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([true]);
    expect(t.spur().save).toBe(1);
  });
});

describe('_handleCurseData (Delta): c) ein gecursed Eintrag wird zum ersten Mal "frisch"', () => {
  it('Besitzer im Raum, bisher veraltet (>1 h): der Neu-Typ wechselt → Neuzeichnen', () => {
    const t = bootDelta({ [DK]: eintrag({ IstCursed: true, ZuletztGescannt: VOR_2H() }) });
    const neu = eintrag({ IstCursed: true });
    t.ctx._handleCurseData(delta({ [DK]: neu }));
    expect(renderGeplant(t)).toBe(true);
    expect(lies(t.ctx, '_getNeuType')(neu)).toBe('cursed');
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([true]);
    expect(t.spur().stats).toEqual(['klein']);   // am Bestand ändert sich nichts
    expect(t.spur().slot).toBe(0);
  });

  it('Besitzer im Raum, vorher noch nie gescannt (kein ZuletztGescannt): ebenfalls Neuzeichnen', () => {
    const t = bootDelta({ [DK]: eintrag({ IstCursed: true }) });
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ IstCursed: true }) }));
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([true]);
  });

  it('Besitzer NICHT im Raum: bleibt veraltet, kein Wechsel → kein Neuzeichnen', () => {
    const t = bootDelta({ [DK]: eintrag({ IstCursed: true, ZuletztGescannt: VOR_2H() }) });
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ IstCursed: true }) }, { roomMembers: [9] }));
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([]);
  });

  it('nicht gecursed: der Raum-Besitzer erzeugt keinen Zeitstempel, also auch keinen Wechsel', () => {
    const t = bootDelta();
    const neu = eintrag({ ZuletztGesehen: 't2' });
    t.ctx._handleCurseData(delta({ [DK]: neu }));
    expect(neu.ZuletztGescannt).toBeUndefined();
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([]);
  });
});

describe('_handleCurseData (Delta): d) Suchbegriff und Raumname', () => {
  // Der Eintrag ist schon frisch, damit allein die Suche den Ausschlag gibt
  const frisch = () => ({ [DK]: eintrag({ IstCursed: true, ZuletztGescannt: Date.now() - 1000 }) });
  const geaendert = () => delta({ [DK]: eintrag({ IstCursed: true, ZuletztGesehen: 't2' }) });

  it('Suchbegriff gesetzt + Besitzer im Raum → Neuzeichnen (der Raumname wird mitgesucht)', () => {
    const t = bootDelta(frisch());
    t.els.curseSearch = { value: 'raum' };
    t.ctx._handleCurseData(geaendert());
    expect(renderGeplant(t)).toBe(true);
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([true]);
    expect(t.spur().meta).toEqual([]);
  });

  it('ohne Suchbegriff → kein Neuzeichnen', () => {
    const t = bootDelta(frisch());
    t.els.curseSearch = { value: '' };
    t.ctx._handleCurseData(geaendert());
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([]);
    expect(t.spur().meta).toEqual([['5']]);
  });

  it('nur Leerzeichen im Suchfeld zählen nicht als Suchbegriff', () => {
    const t = bootDelta(frisch());
    t.els.curseSearch = { value: '   ' };
    t.ctx._handleCurseData(geaendert());
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([]);
  });

  it('Suchbegriff gesetzt, aber kein Besitzer im Raum gesehen → kein Neuzeichnen', () => {
    const t = bootDelta(frisch());
    t.els.curseSearch = { value: 'raum' };
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ IstCursed: true, ZuletztGesehen: 't2' }) }, { roomMembers: [9] }));
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([]);
    expect(t.spur().meta).toEqual([[]]);
  });
});

describe('_handleCurseData (Delta): e) höchstens einmal pro Minute neu zeichnen (die Neu-Markierungen laufen mit der Zeit ab)', () => {
  const ohneAenderung = () => delta({ [DK]: eintrag({ ZuletztGesehen: 't2' }) });

  it('letztes Zeichnen vor mehr als 60 s: Neuzeichnen auch ohne sichtbare Änderung (mit _curseBehalten)', () => {
    const t = bootDelta();
    evalIn(t.ctx, '_curseLetzterRender = Date.now() - 70000;');
    t.ctx._handleCurseData(ohneAenderung());
    expect(lies(t.ctx, '_curseBehalten')).toBe(true);
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([true]);
    expect(t.spur().meta).toEqual([]);
  });

  it('letztes Zeichnen vor weniger als 60 s: kein Neuzeichnen', () => {
    const t = bootDelta();
    evalIn(t.ctx, '_curseLetzterRender = Date.now() - 50000;');
    t.ctx._handleCurseData(ohneAenderung());
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([]);
    expect(t.spur().meta).toEqual([['5']]);
  });

  it('noch nie gezeichnet (Startwert 0): das erste Delta zeichnet', () => {
    const t = bootDelta();
    evalIn(t.ctx, '_curseLetzterRender = 0;');
    t.ctx._handleCurseData(ohneAenderung());
    t.uhr.ablaufen();
    expect(t.spur().render).toEqual([true]);
  });
});

describe('Verbinden ohne Hin-und-Her der ganzen Datenbank', () => {
  const sende = (t) => { evalIn(t.ctx, '__gesendet = []; bcSend = (m) => { __gesendet.push(m); return true; }; _connected = true; _curseDBLaedt = false;'); return () => t.ctx.__gesendet; };

  it('mit eigenem Bestand wird nur das Delta verlangt', () => {
    const t = bootDelta(); const g = sende(t);
    t.ctx._sendCurseScanRequest(true);
    expect(g()[0].full).toBe(false);
  });

  it('nach „Leeren“ holt der nächste Scan NICHT alles zurück', () => {
    const t = bootDelta(); const g = sende(t);
    t.ctx.confirm = () => true;
    evalIn(t.ctx, '_curseVollHolen = true; idbSet = () => {};');
    t.ctx.curseClear();
    t.ctx._sendCurseScanRequest(true);
    expect(g()[0].full).toBe(false);
  });

  it('auf Wunsch wird alles geholt', () => {
    const t = bootDelta(); const b = sende(t);
    evalIn(t.ctx, 'curseScan = () => _sendCurseScanRequest(false);');
    t.ctx.curseAllesHolen();
    expect(b()[0].full).toBe(true);
  });

  it('solange der eigene Bestand noch gelesen wird, geht kein Scan raus – danach schon', () => {
    const t = bootDelta(); const g = sende(t);
    evalIn(t.ctx, '_curseDBLaedt = true;');
    t.ctx._sendCurseScanRequest(true);
    expect(g()).toEqual([]);
    evalIn(t.ctx, '_curseDBLaedt = false;');
    t.uhr.ablaufen();
    expect(g().map((m) => m.type)).toEqual(['SCAN_CURSES']);
  });

  it('die Curse-Datenbank wird nicht mehr ins Spiel geschoben, nur der LSCG-Cache', () => {
    const t = bootDelta(); const g = sende(t);
    evalIn(t.ctx, "CURSE_CACHE_LSCG = { '5:a': { Name: 'a' } };");
    t.ctx._pushLscgCacheToBC();
    expect(g().map((m) => m.type)).toEqual(['LOAD_LSCG_CACHE']);
  });
});

describe('_handleCurseData (Vollabgleich): zeichnet sofort und lässt lokale Einträge stehen', () => {
  it('Vollabgleich: Statistik, Slot-Liste und renderCurseTab SOFORT (nicht entprellt); der Wunsch nach allem ist damit erfüllt', () => {
    const t = bootDelta({});
    evalIn(t.ctx, '_curseVollHolen = true;');
    t.ctx._handleCurseData({ database: { [DK]: eintrag() }, lscgTable: {}, lscgCache: {}, roomMembers: [5], room: 'Raum A', _auto: true });
    expect(t.spur().render).toEqual([false]);    // synchron, ohne Timer
    expect(t.spur().stats).toEqual(['voll']);
    expect(t.spur().slot).toBe(1);
    expect(lies(t.ctx, '_curseVollHolen')).toBe(false);
    expect(t.uhr.offen().some((x) => x.ms === 220)).toBe(false);
    t.uhr.ablaufen();
    expect(t.spur().save).toBe(1);
  });

  it('Einträge, die BC nicht kennt, bleiben stehen; ZuletztGescannt abwesender Besitzer wird gerettet, der des Raum-Besitzers erneuert', () => {
    const alt = VOR_2H();
    const t = bootDelta({
      '8:Hut:Alt': eintrag({ ItemName: 'Hut', CraftName: 'Alt' }, 8),                                   // nur lokal
      '9:Hose:Jeans': eintrag({ IstCursed: true, ZuletztGescannt: alt }, 9),                            // Besitzer abwesend
      [DK]: eintrag({ IstCursed: true, ZuletztGescannt: alt }),                                         // Besitzer im Raum
    });
    t.ctx._handleCurseData({
      database: { '9:Hose:Jeans': eintrag({ IstCursed: true }, 9), [DK]: eintrag({ IstCursed: true }) },
      roomMembers: [5], room: 'Raum A', _auto: true,
    });
    const db = t.db();
    expect(Object.keys(db).sort()).toEqual(['5:Hose:Jeans', '8:Hut:Alt', '9:Hose:Jeans']);
    expect(db['9:Hose:Jeans'].ZuletztGescannt).toBe(alt);
    expect(db[DK].ZuletztGescannt).toBeGreaterThan(alt);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe('_updateCurseStats / Zähler: i) gedrosselt und ohne Array', () => {
  function statsBoot() {
    const t = boot();
    for (const id of ['csStat-lscg', 'csStat-cache', 'csStat-total', 'csStat-cursed']) t.els[id] = { textContent: 'X' };
    return t;
  }

  it('_curseZaehlen zählt exakt wie Object.keys(CURSE_DB).length (leer, normal, Nullwerte, numerische Schlüssel, nicht aufzählbare und Symbol-Schlüssel)', () => {
    const { ctx } = boot();
    const viele = {}; for (let i = 0; i < 5000; i++) viele[i + ':A:B'] = { IstCursed: i % 2 === 0 };
    const versteckt = { a: 1, b: 2 };
    Object.defineProperty(versteckt, 'unsichtbar', { value: 3, enumerable: false });
    versteckt[Symbol('s')] = 4;
    const faelle = [{}, { a: 1 }, { '1:x:y': {}, '2:x:y': null, '3:x:y': undefined, 4: 'n', 10: 'n' }, viele, versteckt];
    for (const db of faelle) {
      ctx.__db = db;
      evalIn(ctx, 'CURSE_DB = __db;');
      expect(evalIn(ctx, '_curseZaehlen()')).toBe(Object.keys(db).length);
    }
  });

  it('_curseAnzahlGedrosselt rechnet höchstens alle 15 s neu', () => {
    const { ctx } = boot();
    evalIn(ctx, 'CURSE_DB = { a: 1, b: 2 }; _curseZaehlStand.ts = 0; _curseZaehlStand.n = 0;');
    expect(evalIn(ctx, '_curseAnzahlGedrosselt()')).toBe(2);               // erster Aufruf zählt
    expect(evalIn(ctx, 'Date.now() - _curseZaehlStand.ts')).toBeLessThan(2000);
    evalIn(ctx, 'CURSE_DB.c = 3;');
    expect(evalIn(ctx, '_curseAnzahlGedrosselt()')).toBe(2);               // gleich danach: gemerkt
    evalIn(ctx, '_curseZaehlStand.ts = Date.now() - 14000;');
    expect(evalIn(ctx, '_curseAnzahlGedrosselt()')).toBe(2);               // 14 s: immer noch gemerkt
    evalIn(ctx, '_curseZaehlStand.ts = Date.now() - 16000;');
    expect(evalIn(ctx, '_curseAnzahlGedrosselt()')).toBe(3);               // 16 s: neu gezählt
    expect(evalIn(ctx, 'Date.now() - _curseZaehlStand.ts')).toBeLessThan(2000);   // Zeitstempel erneuert
    evalIn(ctx, 'CURSE_DB.d = 4;');
    expect(evalIn(ctx, '_curseAnzahlGedrosselt()')).toBe(3);               // wieder gemerkt
  });

  it('_updateCurseStats setzt den Zeitstempel zurück: der Zähler rechnet beim nächsten Aufruf neu (auch bei nurKlein)', () => {
    for (const klein of [false, true]) {
      const t = statsBoot();
      evalIn(t.ctx, 'CURSE_DB = { a: {}, b: {} }; _curseZaehlStand.ts = 0;');
      expect(evalIn(t.ctx, '_curseAnzahlGedrosselt()')).toBe(2);
      evalIn(t.ctx, 'CURSE_DB.c = {};');
      expect(evalIn(t.ctx, '_curseAnzahlGedrosselt()')).toBe(2);           // gedrosselt
      evalIn(t.ctx, klein ? '_updateCurseStats(true)' : '_updateCurseStats()');
      expect(evalIn(t.ctx, '_curseZaehlStand.ts')).toBe(0);
      expect(evalIn(t.ctx, '_curseAnzahlGedrosselt()')).toBe(3);
    }
  });

  it('_updateCurseStats() setzt alle vier Zähler (Gesamt, Cursed, LSCG, Cache); Nullwerte in CURSE_DB werfen nicht', () => {
    const t = statsBoot();
    evalIn(t.ctx, 'CURSE_DB = { a: { IstCursed: true }, b: { IstCursed: false }, c: null, d: { IstCursed: 1 } }; CURSE_LSCG = { x: 1, y: 2 }; CURSE_CACHE_LSCG = { z: 1 };');
    expect(() => evalIn(t.ctx, '_updateCurseStats()')).not.toThrow();
    expect(t.els['csStat-total'].textContent).toBe(4);
    expect(t.els['csStat-cursed'].textContent).toBe(2);
    expect(t.els['csStat-lscg'].textContent).toBe(2);
    expect(t.els['csStat-cache'].textContent).toBe(1);
  });

  it('_updateCurseStats(true) fasst csStat-total und csStat-cursed nicht an, aktualisiert aber LSCG und Cache', () => {
    const t = statsBoot();
    evalIn(t.ctx, 'CURSE_DB = { a: { IstCursed: true }, b: {} }; CURSE_LSCG = { x: 1 }; CURSE_CACHE_LSCG = { y: 1, z: 2 };');
    evalIn(t.ctx, '_updateCurseStats(true)');
    expect(t.els['csStat-total'].textContent).toBe('X');
    expect(t.els['csStat-cursed'].textContent).toBe('X');
    expect(t.els['csStat-lscg'].textContent).toBe(1);
    expect(t.els['csStat-cache'].textContent).toBe(2);
  });

  it('Delta ohne Änderung ruft die kleine Statistik (Gesamt/Cursed unverändert), mit neuem Schlüssel die große – mit der echten Funktion', () => {
    const t = statsBoot();
    evalIn(t.ctx, `_activeTab = 'items'; CURSE_DB = ${JSON.stringify({ [DK]: eintrag({ IstCursed: true, ZuletztGescannt: 1 }) })};`);
    t.ctx._handleCurseData(delta({ [DK]: eintrag({ IstCursed: true, ZuletztGesehen: 't2' }) }, { roomMembers: [9] }));
    expect(t.els['csStat-total'].textContent).toBe('X');
    expect(t.els['csStat-cursed'].textContent).toBe('X');
    expect(evalIn(t.ctx, '_curseZaehlStand.ts')).toBe(0);
    t.ctx._handleCurseData(delta({ '5:Hut:Kappe': eintrag({ ItemName: 'Hut', CraftName: 'Kappe', IstCursed: true }) }, { roomMembers: [9] }));
    expect(t.els['csStat-total'].textContent).toBe(2);
    expect(t.els['csStat-cursed'].textContent).toBe(2);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe('Notizen entprellt: f) _debounceCurseComment / _curseKommentareSichern', () => {
  const textfeld = (rowId, value) => ({ dataset: { rowid: rowId }, value });
  function bootNotiz() {
    const t = boot();
    evalIn(t.ctx, "_curseEntryMap = { cr_5_0: '5:Hose:Jeans', cr_5_1: '5:Rock:Guertel' }; CURSE_COMMENTS = {};");
    return t;
  }
  const kommentare = (t) => lies(t.ctx, 'CURSE_COMMENTS');
  const wartende = (t) => lies(t.ctx, 'Object.keys(_commentDebounceTimers)');
  const speicherungen = (t) => t.ctx.__idb.filter((k) => k === 'BC_CURSE_COMMENTS_v1').length;

  it('der dbKey wird SOFORT beim Tippen aufgelöst: wird _curseEntryMap danach umbelegt, landet die Notiz trotzdem beim ursprünglichen Eintrag', () => {
    const t = bootNotiz();
    t.ctx._debounceCurseComment(textfeld('cr_5_0', 'Hallo'));
    expect(t.uhr.offen().map((x) => x.ms)).toEqual([500]);
    // Neuzeichnen (Filter, Suche, Scan): dieselbe rowId zeigt jetzt auf einen anderen Eintrag
    evalIn(t.ctx, "_curseEntryMap = { cr_5_0: '9:Anderes:Ding' };");
    t.uhr.ablaufen();
    expect(kommentare(t)).toEqual({ '5:Hose:Jeans': 'Hallo' });
    expect(lies(t.ctx, '"9:Anderes:Ding" in CURSE_COMMENTS')).toBe(false);
    expect(speicherungen(t)).toBe(1);
    expect(wartende(t)).toEqual([]);
  });

  it('auch bei komplett geleerter Zuordnung (wie nach _curseDomFreigeben) landet die Notiz beim ursprünglichen Eintrag', () => {
    const t = bootNotiz();
    t.ctx._debounceCurseComment(textfeld('cr_5_0', 'Hallo'));
    evalIn(t.ctx, '_curseEntryMap = {};');
    t.uhr.ablaufen();
    expect(kommentare(t)).toEqual({ '5:Hose:Jeans': 'Hallo' });
  });

  it('erneutes Tippen setzt den Timer zurück: nur ein Schreiben, mit dem letzten Text', () => {
    const t = bootNotiz();
    const el = textfeld('cr_5_0', 'A');
    t.ctx._debounceCurseComment(el);
    el.value = 'AB';
    t.ctx._debounceCurseComment(el);
    expect(t.uhr.offen()).toHaveLength(1);
    el.value = 'ABC';                                   // noch später getippt, ohne dass die Funktion nochmal gerufen wird
    t.uhr.ablaufen();
    expect(kommentare(t)).toEqual({ '5:Hose:Jeans': 'ABC' });
    expect(speicherungen(t)).toBe(1);
  });

  it('zwei Zeilen haben getrennte Timer', () => {
    const t = bootNotiz();
    t.ctx._debounceCurseComment(textfeld('cr_5_0', 'Eins'));
    t.ctx._debounceCurseComment(textfeld('cr_5_1', 'Zwei'));
    expect(t.uhr.offen()).toHaveLength(2);
    expect(wartende(t).sort()).toEqual(['cr_5_0', 'cr_5_1']);
    t.uhr.ablaufen();
    expect(kommentare(t)).toEqual({ '5:Hose:Jeans': 'Eins', '5:Rock:Guertel': 'Zwei' });
  });

  it('fehlende rowId in der Zuordnung → kein Timer, nichts wird geschrieben', () => {
    const t = bootNotiz();
    t.ctx._debounceCurseComment(textfeld('cr_gibts_nicht', 'x'));
    t.ctx._debounceCurseComment({ dataset: {}, value: 'x' });   // Textfeld ohne data-rowid
    expect(t.uhr.liste).toHaveLength(0);
    expect(wartende(t)).toEqual([]);
    expect(kommentare(t)).toEqual({});
    expect(speicherungen(t)).toBe(0);
  });

  it('_curseKommentareSichern schreibt wartende Notizen sofort (mit dem aktuellen Text) und leert die Timer', () => {
    const t = bootNotiz();
    const a = textfeld('cr_5_0', 'Eins'), b = textfeld('cr_5_1', 'Zwei');
    t.ctx._debounceCurseComment(a);
    t.ctx._debounceCurseComment(b);
    b.value = 'Zwei!';
    t.ctx._curseKommentareSichern();
    expect(kommentare(t)).toEqual({ '5:Hose:Jeans': 'Eins', '5:Rock:Guertel': 'Zwei!' });
    expect(speicherungen(t)).toBe(2);
    expect(wartende(t)).toEqual([]);
    expect(t.uhr.offen()).toHaveLength(0);              // die Timer sind abgebrochen
    t.uhr.ablaufen();
    expect(speicherungen(t)).toBe(2);                   // nichts wird doppelt geschrieben
    t.ctx._curseKommentareSichern();                    // zweiter Aufruf: nichts mehr zu tun
    expect(speicherungen(t)).toBe(2);
  });

  it('ein Text nur aus Leerzeichen löscht die Notiz (wie saveCurseComment es vorsieht)', () => {
    const t = bootNotiz();
    evalIn(t.ctx, "CURSE_COMMENTS['5:Hose:Jeans'] = 'alt';");
    t.ctx._debounceCurseComment(textfeld('cr_5_0', '   '));
    t.uhr.ablaufen();
    expect(kommentare(t)).toEqual({});
    t.ctx._debounceCurseComment(textfeld('cr_5_0', '  Neu  '));
    t.uhr.ablaufen();
    expect(kommentare(t)).toEqual({ '5:Hose:Jeans': 'Neu' });   // getrimmt
  });

  it('schlägt das Schreiben einer Notiz fehl, werden die übrigen trotzdem gesichert (Warnung statt Abbruch)', () => {
    const t = bootNotiz();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    t.ctx._debounceCurseComment(textfeld('cr_5_0', 'Kaputt'));
    t.ctx._debounceCurseComment(textfeld('cr_5_1', 'Heil'));
    evalIn(t.ctx, "const orig = saveCurseComment; saveCurseComment = function (k, v) { if (k === '5:Hose:Jeans') throw new Error('kaputt'); return orig(k, v); };");
    expect(() => t.ctx._curseKommentareSichern()).not.toThrow();
    expect(kommentare(t)).toEqual({ '5:Rock:Guertel': 'Heil' });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toBe('[Curse] Kommentar sichern:');
    expect(wartende(t)).toEqual([]);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe('_curseMetaHtml / _curseMetaAktualisieren: Raum und Zeit im Besitzer-Kopf', () => {
  it('_curseMetaHtml: Raum und Zeit (HTML-escaped), "?" ohne Raumnamen, leer ohne Meta; Nummer als Zahl oder String', () => {
    const { ctx } = boot();
    evalIn(ctx, `CURSE_SCAN_META = { '5': { room: 'Raum <A>', time: '01.01., 10:00' }, '6': { room: '', time: '02.02., 11:00' } };`);
    const h = ctx._curseMetaHtml(5);
    expect(h).toContain('class="curse-owner-meta"');
    expect(h).toContain('Raum &lt;A&gt;');
    expect(h).not.toContain('<A>');
    expect(h).toContain('01.01., 10:00');
    expect(ctx._curseMetaHtml('5')).toBe(h);
    expect(ctx._curseMetaHtml(6)).toContain('\u{1F4CD}?');
    expect(ctx._curseMetaHtml(7)).toBe('');
  });

  // Ein Besitzer-Kopf mit/ohne vorhandener Meta-Zeile
  function kopf(mitMeta) {
    const spur = { ersetzt: null, eingefuegt: null };
    const alt = mitMeta ? { set outerHTML(h) { spur.ersetzt = h; } } : null;
    const nr = { insertAdjacentHTML(pos, h) { spur.eingefuegt = [pos, h]; } };
    const hdr = { querySelector: (s) => (s === '.curse-owner-meta' ? alt : s === '.curse-owner-num' ? nr : null) };
    const block = { querySelector: (s) => (s === '.curse-owner-hdr' ? hdr : null) };
    return { block, spur };
  }

  it('vorhandene Meta-Zeile wird ersetzt', () => {
    const t = boot();
    const k = kopf(true);
    t.els.co_5 = k.block;
    evalIn(t.ctx, `CURSE_SCAN_META = { '5': { room: 'Raum A', time: '01.01., 10:00' } };`);
    t.ctx._curseMetaAktualisieren(['5']);
    expect(k.spur.ersetzt).toContain('Raum A');
    expect(k.spur.eingefuegt).toBeNull();
  });

  it('fehlt die Meta-Zeile noch, wird sie hinter der Besitzer-Nummer eingefügt', () => {
    const t = boot();
    const k = kopf(false);
    t.els.co_5 = k.block;
    evalIn(t.ctx, `CURSE_SCAN_META = { '5': { room: 'Raum A', time: '01.01., 10:00' } };`);
    t.ctx._curseMetaAktualisieren(['5']);
    expect(k.spur.ersetzt).toBeNull();
    expect(k.spur.eingefuegt[0]).toBe('afterend');
    expect(k.spur.eingefuegt[1]).toContain('Raum A');
  });

  it('Besitzer nicht im DOM, ohne Meta oder ohne Kopf: nichts passiert, nichts wirft', () => {
    const t = boot();
    const k = kopf(true);
    t.els.co_5 = k.block;
    t.els.co_6 = { querySelector: () => null };              // Block ohne Kopf
    t.ctx.document.getElementById = (id) => (id === 'co_5' ? k.block : id === 'co_6' ? t.els.co_6 : null);
    evalIn(t.ctx, 'CURSE_SCAN_META = {};');                    // keine Meta bekannt
    expect(() => t.ctx._curseMetaAktualisieren(['5', '6', '7'])).not.toThrow();
    expect(k.spur.ersetzt).toBeNull();
    // Meta für alle bekannt: Block 6 hat keinen Kopf, Block 7 ist nicht im DOM → überspringen statt werfen; nur Block 5 wird angefasst
    evalIn(t.ctx, `CURSE_SCAN_META = { '5': { room: 'Raum A', time: 'x' }, '6': { room: 'Raum A', time: 'x' }, '7': { room: 'Raum A', time: 'x' } };`);
    expect(() => t.ctx._curseMetaAktualisieren(['6', '7', '5'])).not.toThrow();
    expect(k.spur.ersetzt).toContain('Raum A');
    expect(() => t.ctx._curseMetaAktualisieren([])).not.toThrow();
    expect(() => t.ctx._curseMetaAktualisieren(undefined)).not.toThrow();
    expect(() => t.ctx._curseMetaAktualisieren(null)).not.toThrow();
  });
});

describe('_curseBlockHtml: Kopf eines Besitzer-Blocks', () => {
  const owner = () => ({
    name: 'Mia <b>', num: 5,
    items: [
      { Besitzer: { Nummer: 5 }, ItemName: 'Hose', CraftName: 'Jeans', IstCursed: true, IstLSCGCurse: true },
      { Besitzer: { Nummer: 5 }, ItemName: 'Rock', CraftName: 'Guertel', IstCursed: true },
      { Besitzer: { Nummer: 5 }, ItemName: 'Hut', CraftName: 'Kappe' },
    ],
  });

  it('Block-Id, Kopf mit escaptem Namen und Nummer, leerer Zeilenkörper (die Zeilen entstehen erst beim Aufklappen)', () => {
    const { ctx } = boot();
    const h = ctx._curseBlockHtml(owner(), false);
    expect(h.startsWith('<div class="curse-owner-block" id="co_5">')).toBe(true);
    expect(h).toContain("onclick=\"toggleCurseOwner('co_5')\"");
    expect(h).toContain('Mia &lt;b&gt;');
    expect(h).not.toContain('Mia <b>');
    expect(h).toContain('<span class="curse-owner-num">#5</span>');
    expect(h).toContain('<div class="curse-rows-body" id="cb_5"></div>');
    expect(h).toContain("curseSaveAllAsProfile('5')");
  });

  it('wasOpen setzt die Klasse "open"', () => {
    const { ctx } = boot();
    expect(ctx._curseBlockHtml(owner(), true).startsWith('<div class="curse-owner-block open" id="co_5">')).toBe(true);
  });

  it('Abzeichen: LSCG-, Cursed- und Gesamtzahl, Favoriten und Outfit-Markierungen', () => {
    const { ctx } = boot();
    evalIn(ctx, "CURSE_FAVOURITES.add('5:Hose:Jeans'); CURSE_OUTFIT_FLAGS['5:Rock:Guertel'] = 1; CURSE_OUTFIT_FLAGS['5:Hut:Kappe'] = 2;");
    const h = ctx._curseBlockHtml(owner(), false);
    expect(h).toContain('\u{1F9FF} 1</span>');                          // 1 LSCG
    expect(h).toContain('\u{1F52E} 2</span>');                          // 2 gecurst
    expect(h).toContain('color:var(--text2)">3</span>');                // 3 Einträge insgesamt
    expect(h).toMatch(/curse-owner-fav-badge" style="[^"]*">⭐ 1<\/span>/);
    const outfit = /curse-owner-outfit-badge" style="([^"]*)"[^>]*>\u{1F457} (\d+)<\/span>/u.exec(h);
    expect(outfit[2]).toBe('2');
    expect(outfit[1]).not.toContain('display:none');
  });

  it('ohne Favoriten/Outfits: verstecktes Fav-Abzeichen und verstecktes Outfit-Abzeichen; ohne LSCG/Cursed keine Zähler', () => {
    const { ctx } = boot();
    const h = ctx._curseBlockHtml({ name: 'Ben', num: 7, items: [{ Besitzer: { Nummer: 7 }, ItemName: 'Hut', CraftName: 'Kappe' }] }, false);
    expect(h).toContain('<span class="curse-owner-fav-badge" style="display:none"></span>');
    const outfit = /curse-owner-outfit-badge" style="([^"]*)"/.exec(h);
    expect(outfit[1]).toContain('display:none');
    expect(h).not.toContain('\u{1F9FF}');
    expect(h).not.toContain('\u{1F52E}');
  });

  it('Raum/Zeit des Besitzers stehen im Kopf, wenn bekannt', () => {
    const { ctx } = boot();
    expect(ctx._curseBlockHtml(owner(), false)).not.toContain('curse-owner-meta');
    evalIn(ctx, `CURSE_SCAN_META['5'] = { room: 'Raum A', time: '01.01., 10:00' };`);
    expect(ctx._curseBlockHtml(owner(), false)).toContain('curse-owner-meta');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe('renderCurseTab: g) Gruppierung ohne Kopien', () => {
  const seed = (t) => evalIn(t.ctx, `CURSE_DB = ${JSON.stringify({
    '5:Hose:A': eintrag({ ItemName: 'Hose', CraftName: 'A' }),
    '7:Hut:B': eintrag({ ItemName: 'Hut', CraftName: 'B' }, 7),
    '5:Rock:C': eintrag({ ItemName: 'Rock', CraftName: 'C' }),
    'x:Y:Z': { ItemName: 'Y', CraftName: 'Z' },                                   // ohne Besitzer
    'n:Y:Z': { ItemName: 'Y', CraftName: 'Z', Besitzer: { Name: 'Nummerlos' } },   // Besitzer ohne Nummer
  })};`);

  it('Einträge desselben Besitzers (gleiche Nummer) landen in EINEM Block; Einträge ohne Besitzer werden übersprungen', () => {
    const t = bootListe();
    seed(t);
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toEqual(['co_5', 'co_7']);
    expect(lies(t.ctx, 'Object.keys(_curseOwnerData)')).toEqual(['5', '7']);
    expect(lies(t.ctx, '_curseOwnerData[5].items.map(e => e.ItemName)')).toEqual(['Hose', 'Rock']);
    expect(lies(t.ctx, '_curseOwnerData[7].items.map(e => e.ItemName)')).toEqual(['Hut']);
    expect(lies(t.ctx, '_curseOwnerData[5].name')).toBe('Mia');
    expect(lies(t.ctx, '_curseOwnerData[5].num')).toBe(5);
  });

  it('die items sind die ORIGINALE aus CURSE_DB (keine Kopien, kein _idx)', () => {
    const t = bootListe();
    seed(t);
    t.ctx.renderCurseTab();
    expect(lies(t.ctx, '_curseOwnerData[5].items[0] === CURSE_DB["5:Hose:A"]')).toBe(true);
    expect(lies(t.ctx, '_curseOwnerData[5].items[1] === CURSE_DB["5:Rock:C"]')).toBe(true);
    expect(lies(t.ctx, '_curseOwnerData[7].items[0] === CURSE_DB["7:Hut:B"]')).toBe(true);
    expect(lies(t.ctx, '_curseOwnerData[5].items.some(e => "_idx" in e)')).toBe(false);
    expect(lies(t.ctx, 'Object.keys(CURSE_DB).every(k => !("_idx" in CURSE_DB[k]))')).toBe(true);
    expect(lies(t.ctx, 'Object.keys(CURSE_DB["5:Hose:A"]).sort().join()')).toBe(Object.keys(eintrag()).sort().join());
  });

  it('der Lazy-Cache und die Zeilen-Zuordnung werden bei jedem Zeichnen neu aufgebaut', () => {
    const t = bootListe();
    seed(t);
    evalIn(t.ctx, "_curseOwnerData = { 99: {} }; _curseEntryMap = { cr_99_0: 'x' };");
    t.ctx.renderCurseTab();
    expect(lies(t.ctx, '"99" in _curseOwnerData')).toBe(false);
    expect(lies(t.ctx, 'Object.keys(_curseEntryMap).length')).toBe(0);   // die Zeilen (und ihre rowIds) entstehen erst beim Aufklappen
  });

  it('wartende Notizen werden vor dem Zeichnen geschrieben – sonst gäbe die neue Zuordnung sie an den falschen Eintrag', () => {
    const t = bootListe();
    seed(t);
    evalIn(t.ctx, "_curseEntryMap = { cr_5_0: '5:Hose:A' }; CURSE_COMMENTS = {};");
    t.ctx._debounceCurseComment({ dataset: { rowid: 'cr_5_0' }, value: 'Notiz' });
    t.ctx.renderCurseTab();
    expect(lies(t.ctx, 'CURSE_COMMENTS')).toEqual({ '5:Hose:A': 'Notiz' });
    expect(lies(t.ctx, 'Object.keys(_commentDebounceTimers)')).toEqual([]);
    expect(t.uhr.offen()).toHaveLength(0);
  });

  it('Spaltenkopf und Zeitpunkt des letzten Zeichnens werden gesetzt', () => {
    const t = bootListe();
    seed(t);
    evalIn(t.ctx, '_curseLetzterRender = 0;');
    t.ctx.renderCurseTab();
    expect(t.kopf.kind).not.toBeNull();
    expect(lies(t.ctx, 'Date.now() - _curseLetzterRender')).toBeLessThan(2000);
    expect(t.empty.style.display).toBe('none');
  });

  it('Filter: der Suchbegriff findet auch Raumnamen und Notizen; nur passende Besitzer werden gezeichnet', () => {
    const t = bootListe();
    seed(t);
    evalIn(t.ctx, `CURSE_SCAN_META = { '5': { room: 'Raum A', time: 'x' }, '7': { room: 'Keller', time: 'x' } }; CURSE_COMMENTS = { '5:Hose:A': 'Outfit fuer die Gala' };`);
    t.els.curseSearch.value = 'KELLER';
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toEqual(['co_7']);
    t.els.curseSearch.value = 'gala';
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toEqual(['co_5']);
    expect(lies(t.ctx, '_curseOwnerData[5].items.map(e => e.ItemName)')).toEqual(['Hose']);   // nur die Treffer, nicht der ganze Besitzer
  });

  it('die Filter-Auswahl "cursed" lässt nur gecurste Einträge durch', () => {
    const t = bootListe();
    evalIn(t.ctx, `CURSE_DB = ${JSON.stringify({
      '5:Hose:A': eintrag({ ItemName: 'Hose', CraftName: 'A', IstCursed: true }),
      '7:Hut:B': eintrag({ ItemName: 'Hut', CraftName: 'B' }, 7),
    })}; _curseActiveFilters.add('cursed');`);
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toEqual(['co_5']);
  });
});

describe('renderCurseTab: g) portionsweise, _curseBehalten, aufgeklappte Besitzer', () => {
  const MAX = 1500;

  it('zuerst nur die erste Portion (PL_BUDGET Blöcke) und ein Platzhalter "x von y Besitzern" am Ende; #curseEmpty bleibt davor', () => {
    const t = bootListe();
    fuelleDb(t.ctx, 600);
    const budget = lies(t.ctx, 'PL_BUDGET');
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toHaveLength(budget);
    expect(bloecke(t.body)[0]).toBe('co_1000');
    expect(platzhalter(t.body)).toHaveLength(1);
    expect(t.body.lastElementChild.platzhalter).toBe(true);
    expect(t.body.lastElementChild.txt.textContent).toContain(`${zahl(budget)} von ${zahl(600)} Besitzern gezeigt`);
    expect(t.body.kinder[0]).toBe(t.empty);
    expect(lies(t.ctx, '_plGezeigt(document.getElementById("curseBody"))')).toBe(budget);
    expect(lies(t.ctx, 'Object.keys(_curseOwnerData).length')).toBe(600);   // die DATEN sind vollständig, nur das DOM ist portioniert
  });

  it('der Beobachter holt den Rest in Portionen; Reihenfolge und Zahl stimmen, am Ende kein Platzhalter mehr', () => {
    const t = bootListe();
    fuelleDb(t.ctx, 400);
    t.ctx.renderCurseTab();
    let runden = 0;
    while (platzhalter(t.body).length) { t.io.at(-1).ausloesen(); if (++runden > 50) throw new Error('Endlosschleife'); }
    expect(bloecke(t.body)).toEqual(Array.from({ length: 400 }, (_, i) => 'co_' + (1000 + i)));
    expect(t.io).toHaveLength(1);
    expect(t.io[0].zaehler.disconnect).toBe(1);
  });

  it('_curseBehalten=true übernimmt die bisher gezeigte Länge (Scrollposition bleibt) und setzt das Flag zurück', () => {
    const t = bootListe();
    fuelleDb(t.ctx, 1000);
    const budget = lies(t.ctx, 'PL_BUDGET');
    t.ctx.renderCurseTab();
    t.io.at(-1).ausloesen();
    t.io.at(-1).ausloesen();
    const gezeigt = lies(t.ctx, '_plGezeigt(document.getElementById("curseBody"))');
    expect(gezeigt).toBeGreaterThan(budget);
    expect(bloecke(t.body)).toHaveLength(gezeigt);

    evalIn(t.ctx, '_curseBehalten = true;');
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toHaveLength(gezeigt);
    expect(lies(t.ctx, '_plGezeigt(document.getElementById("curseBody"))')).toBe(gezeigt);
    expect(lies(t.ctx, '_curseBehalten')).toBe(false);
    expect(t.body.lastElementChild.txt.textContent).toContain(`${zahl(gezeigt)} von ${zahl(1000)}`);
    expect(platzhalter(t.body)).toHaveLength(1);
  });

  it('_curseBehalten=false beginnt von vorn (Filter/Suche), auch wenn vorher mehr gezeigt wurde', () => {
    const t = bootListe();
    fuelleDb(t.ctx, 1000);
    const budget = lies(t.ctx, 'PL_BUDGET');
    t.ctx.renderCurseTab();
    t.io.at(-1).ausloesen();
    t.io.at(-1).ausloesen();
    expect(lies(t.ctx, '_curseBehalten')).toBe(false);
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toHaveLength(budget);
    expect(lies(t.ctx, '_curseBehalten')).toBe(false);
  });

  it('_curseBehalten=true wird auf CURSE_MAX_VORAB begrenzt', () => {
    const t = bootListe();
    expect(lies(t.ctx, 'CURSE_MAX_VORAB')).toBe(MAX);
    fuelleDb(t.ctx, 1600);
    t.ctx.renderCurseTab();
    let runden = 0;
    while (platzhalter(t.body).length) { t.io.at(-1).ausloesen(); if (++runden > 50) throw new Error('Endlosschleife'); }
    expect(bloecke(t.body)).toHaveLength(1600);
    evalIn(t.ctx, '_curseBehalten = true;');
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toHaveLength(MAX);
    expect(t.body.lastElementChild.txt.textContent).toContain(`${zahl(MAX)} von ${zahl(1600)}`);
  });

  it('_curseBehalten=true ohne vorherige Liste (nichts gezeigt) beginnt normal', () => {
    const t = bootListe();
    fuelleDb(t.ctx, 400);
    evalIn(t.ctx, '_curseBehalten = true;');
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toHaveLength(lies(t.ctx, 'PL_BUDGET'));
    expect(lies(t.ctx, '_curseBehalten')).toBe(false);
  });

  it('ein aufgeklappter Besitzer VOR der Grenze (Index 1499) zieht die Liste bis dahin vor und wird gleich gezeichnet', () => {
    const t = bootListe();
    fuelleDb(t.ctx, 1600);
    evalIn(t.ctx, "_curseOffenMerk.add('co_2499');");   // Index 1499
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toHaveLength(MAX);
    expect(t.body.finden('co_2499').offen).toBe(true);
    expect(lies(t.ctx, '__zeilen')).toEqual(['2499']);
    expect(lies(t.ctx, '[..._curseOffenMerk]')).toEqual([]);
  });

  it('ein aufgeklappter Besitzer HINTER CURSE_MAX_VORAB (Index 1500) zieht die Liste NICHT vor, bleibt in _curseOffenMerk und öffnet sich nach dem Nachladen', () => {
    const t = bootListe();
    fuelleDb(t.ctx, 1600);
    const budget = lies(t.ctx, 'PL_BUDGET');
    evalIn(t.ctx, "_curseOffenMerk.add('co_2500');");   // Index 1500 = erster Besitzer jenseits der Grenze
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toHaveLength(budget);       // nur die erste Portion
    expect(t.body.finden('co_2500')).toBeNull();
    expect(lies(t.ctx, '[..._curseOffenMerk]')).toEqual(['co_2500']);
    expect(lies(t.ctx, '__zeilen')).toEqual([]);

    let runden = 0;
    while (!t.body.finden('co_2500')) {
      expect(lies(t.ctx, '__zeilen')).toEqual([]);       // bis ihre Portion kommt, wird nichts gezeichnet
      expect(lies(t.ctx, '[..._curseOffenMerk]')).toEqual(['co_2500']);
      t.io.at(-1).ausloesen();
      if (++runden > 50) throw new Error('Endlosschleife');
    }
    expect(t.body.finden('co_2500').offen).toBe(true);   // mit der Klasse "open" gebaut
    expect(lies(t.ctx, '__zeilen')).toEqual(['2500']);   // Zeilen gezeichnet (nachher-Callback)
    expect(lies(t.ctx, '[..._curseOffenMerk]')).toEqual([]);   // und nicht mehr gemerkt
    expect(bloecke(t.body).length).toBeLessThan(1600);   // der Rest wird weiterhin nur beim Scrollen geholt
  });

  it('ein im DOM aufgeklappter Block bleibt beim Neuzeichnen offen (Zeilen werden neu gezeichnet); nichts bleibt gemerkt', () => {
    const t = bootListe();
    fuelleDb(t.ctx, 300);
    t.ctx.renderCurseTab();
    t.body.oeffnen('co_1003');
    t.ctx.renderCurseTab();
    expect(t.body.finden('co_1003').offen).toBe(true);
    expect(t.body.finden('co_1004').offen).toBe(false);
    expect(lies(t.ctx, '__zeilen')).toEqual(['1003']);
    expect(lies(t.ctx, '[..._curseOffenMerk]')).toEqual([]);
  });

  it('ein offener Besitzer, der durch einen Filter gerade nicht gezeichnet wird, wird gemerkt und ist danach wieder offen', () => {
    const t = bootListe();
    fuelleDb(t.ctx, 300);
    t.ctx.renderCurseTab();
    t.body.oeffnen('co_1003');
    t.els.curseSearch.value = 'Besitzer 1100';
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toEqual(['co_1100']);
    expect(lies(t.ctx, '[..._curseOffenMerk]')).toEqual(['co_1003']);
    t.els.curseSearch.value = '';
    t.ctx.renderCurseTab();
    expect(t.body.finden('co_1003').offen).toBe(true);
    expect(lies(t.ctx, '[..._curseOffenMerk]')).toEqual([]);
    expect(lies(t.ctx, '__zeilen')).toEqual(['1003']);
  });

  it('der alte Beobachter wird beim Neuzeichnen getrennt, es gibt genau einen Platzhalter', () => {
    const t = bootListe();
    fuelleDb(t.ctx, 600);
    t.ctx.renderCurseTab();
    t.ctx.renderCurseTab();
    t.ctx.renderCurseTab();
    expect(t.io).toHaveLength(3);
    expect(t.io.map((o) => o.zaehler.disconnect)).toEqual([1, 1, 0]);
    expect(platzhalter(t.body)).toHaveLength(1);
    expect(bloecke(t.body)).toHaveLength(lies(t.ctx, 'PL_BUDGET'));
    expect(t.io[2].beobachtet).toEqual([t.body.lastElementChild]);
  });
});

describe('renderCurseTab: j) #curseEmpty liegt innerhalb von #curseBody', () => {
  it('Treffer → leerer Filter → wieder Treffer: kein doppelter/verwaister Platzhalter, #curseEmpty genau einmal, Beobachter sauber', () => {
    const t = bootListe();
    fuelleDb(t.ctx, 600);
    const budget = lies(t.ctx, 'PL_BUDGET');

    t.ctx.renderCurseTab();
    expect(t.empty.style.display).toBe('none');
    expect(bloecke(t.body)).toHaveLength(budget);
    expect(platzhalter(t.body)).toHaveLength(1);
    expect(t.kopf.kind).not.toBeNull();

    // leerer Filter
    t.els.curseSearch.value = 'gibt es nicht';
    evalIn(t.ctx, '_curseBehalten = true;');
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toHaveLength(0);
    expect(platzhalter(t.body)).toHaveLength(0);          // der Platzhalter ist mit weg
    expect(t.body.kinder).toEqual([t.empty]);             // übrig bleibt nur #curseEmpty
    expect(t.empty.style.display).toBe('');
    expect(t.empty.innerHTML).toContain('Keine Treffer');
    expect(t.kopf.innerHTML).toBe('');                    // kein verwaister Spaltenkopf
    expect(t.io[0].zaehler.disconnect).toBe(1);
    expect(lies(t.ctx, '_plGezeigt(document.getElementById("curseBody"))')).toBe(0);
    expect(lies(t.ctx, '_curseBehalten')).toBe(false);    // das Flag wird auch hier verbraucht

    // wieder Treffer
    t.els.curseSearch.value = '';
    t.ctx.renderCurseTab();
    expect(t.empty.style.display).toBe('none');
    expect(t.body.kinder.filter((k) => k === t.empty)).toHaveLength(1);
    expect(t.body.kinder[0]).toBe(t.empty);
    expect(bloecke(t.body)).toHaveLength(budget);
    expect(new Set(bloecke(t.body)).size).toBe(budget);   // keine doppelten Blöcke
    expect(platzhalter(t.body)).toHaveLength(1);
    expect(t.body.lastElementChild.platzhalter).toBe(true);
    expect(t.io).toHaveLength(2);
    expect(t.io[1].zaehler.disconnect).toBe(0);
    expect(t.io[1].beobachtet).toEqual([t.body.lastElementChild]);
    expect(t.kopf.kind).not.toBeNull();
  });

  it('leere Datenbank: "Noch kein Scan", sonst "Keine Treffer"; mehrfaches Zeichnen der leeren Liste hinterlässt nichts', () => {
    const t = bootListe();
    evalIn(t.ctx, 'CURSE_DB = {};');
    t.ctx.renderCurseTab();
    t.ctx.renderCurseTab();
    expect(t.empty.innerHTML).toContain('Noch kein Scan');
    expect(t.empty.style.display).toBe('');
    expect(t.body.kinder).toEqual([t.empty]);
    fuelleDb(t.ctx, 3);
    t.els.curseSearch.value = 'nix';
    t.ctx.renderCurseTab();
    expect(t.empty.innerHTML).toContain('Keine Treffer');
    t.els.curseSearch.value = '';
    t.ctx.renderCurseTab();
    expect(bloecke(t.body)).toEqual(['co_1000', 'co_1001', 'co_1002']);
    expect(platzhalter(t.body)).toHaveLength(0);          // alles passt in die erste Portion
    expect(t.empty.style.display).toBe('none');
  });

  it('ohne #curseBody tut renderCurseTab nichts (und wirft nicht)', () => {
    const t = bootListe({ ohneBody: true });
    fuelleDb(t.ctx, 5);
    expect(() => t.ctx.renderCurseTab()).not.toThrow();
    expect(t.io).toHaveLength(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe('_curseDomFreigeben: h) DOM weg, Daten bleiben', () => {
  function mitListe(besitzer = 300) {
    const t = bootListe();
    fuelleDb(t.ctx, besitzer);
    evalIn(t.ctx, `
      CURSE_COMMENTS = { '1000:Item0:Craft': 'alt' };
      CURSE_OUTFIT_FLAGS = { '1001:Item0:Craft': 12345 };
      CURSE_FAVOURITES = new Set(['1002:Item0:Craft']);
      __vor = { db: CURSE_DB, kom: CURSE_COMMENTS, flags: CURSE_OUTFIT_FLAGS, fav: CURSE_FAVOURITES,
                json: JSON.stringify([CURSE_DB, CURSE_COMMENTS, CURSE_OUTFIT_FLAGS, [...CURSE_FAVOURITES]]) };
    `);
    t.ctx.renderCurseTab();
    t.io.at(-1).ausloesen();   // eine Portion nachladen: der Beobachter ist aktiv
    return t;
  }

  it('merkt die aufgeklappten Blöcke, räumt Blöcke/Platzhalter/Beobachter ab und leert Lazy-Cache und Zeilen-Zuordnung; #curseEmpty bleibt', () => {
    const t = mitListe();
    t.body.oeffnen('co_1003');
    t.body.oeffnen('co_1150');
    evalIn(t.ctx, "_curseEntryMap = { cr_1003_0: '1003:Item0:Craft' };");
    expect(bloecke(t.body).length).toBeGreaterThan(0);

    t.ctx._curseDomFreigeben();

    expect(lies(t.ctx, '[..._curseOffenMerk].sort()')).toEqual(['co_1003', 'co_1150']);
    expect(bloecke(t.body)).toEqual([]);
    expect(platzhalter(t.body)).toHaveLength(0);
    expect(t.body.kinder).toEqual([t.empty]);
    expect(t.io).toHaveLength(1);
    expect(t.io[0].zaehler.disconnect).toBe(1);
    expect(lies(t.ctx, '_plGezeigt(document.getElementById("curseBody"))')).toBe(0);
    expect(lies(t.ctx, 'Object.keys(_curseOwnerData).length')).toBe(0);
    expect(lies(t.ctx, 'Object.keys(_curseEntryMap).length')).toBe(0);
  });

  it('CURSE_DB, CURSE_COMMENTS, CURSE_OUTFIT_FLAGS und CURSE_FAVOURITES bleiben unverändert (gleiche Referenz, gleicher Inhalt)', () => {
    const t = mitListe();
    t.body.oeffnen('co_1003');
    t.ctx._curseDomFreigeben();
    expect(lies(t.ctx, 'CURSE_DB === __vor.db')).toBe(true);
    expect(lies(t.ctx, 'CURSE_COMMENTS === __vor.kom')).toBe(true);
    expect(lies(t.ctx, 'CURSE_OUTFIT_FLAGS === __vor.flags')).toBe(true);
    expect(lies(t.ctx, 'CURSE_FAVOURITES === __vor.fav')).toBe(true);
    expect(lies(t.ctx, 'JSON.stringify([CURSE_DB, CURSE_COMMENTS, CURSE_OUTFIT_FLAGS, [...CURSE_FAVOURITES]]) === __vor.json')).toBe(true);
    expect(lies(t.ctx, 'Object.keys(CURSE_DB).length')).toBe(300);
  });

  it('noch wartende Notizen werden vorher geschrieben (und nur diese Änderung betrifft CURSE_COMMENTS)', () => {
    const t = mitListe();
    evalIn(t.ctx, "_curseEntryMap = { cr_1003_0: '1003:Item0:Craft' };");
    t.ctx._debounceCurseComment({ dataset: { rowid: 'cr_1003_0' }, value: 'Neu getippt' });
    expect(t.uhr.offen().some((x) => x.ms === 500)).toBe(true);
    t.ctx._curseDomFreigeben();
    expect(lies(t.ctx, 'CURSE_COMMENTS')).toEqual({ '1000:Item0:Craft': 'alt', '1003:Item0:Craft': 'Neu getippt' });
    expect(lies(t.ctx, 'CURSE_COMMENTS === __vor.kom')).toBe(true);
    expect(lies(t.ctx, 'Object.keys(_commentDebounceTimers)')).toEqual([]);
    expect(t.uhr.offen().some((x) => x.ms === 500)).toBe(false);
  });

  it('zurück im Tab: renderCurseTab klappt die gemerkten Besitzer wieder auf und verbraucht den Merker', () => {
    const t = mitListe();
    t.body.oeffnen('co_1003');
    t.body.oeffnen('co_1150');
    t.ctx._curseDomFreigeben();
    evalIn(t.ctx, '__zeilen = [];');
    t.ctx.renderCurseTab();
    expect(t.body.finden('co_1003').offen).toBe(true);
    expect(t.body.finden('co_1150').offen).toBe(true);       // Index 150 liegt unter CURSE_MAX_VORAB: kommt gleich mit
    expect(lies(t.ctx, '__zeilen.slice().sort()')).toEqual(['1003', '1150']);
    expect(lies(t.ctx, '[..._curseOffenMerk]')).toEqual([]);
    expect(t.io.at(-1).zaehler.disconnect).toBe(0);
  });

  it('ohne #curseBody werden nur die Notizen gesichert; nichts wirft', () => {
    const t = bootListe({ ohneBody: true });
    evalIn(t.ctx, "_curseEntryMap = { cr_5_0: '5:Hose:Jeans' }; CURSE_COMMENTS = {};");
    t.ctx._debounceCurseComment({ dataset: { rowid: 'cr_5_0' }, value: 'Hallo' });
    expect(() => t.ctx._curseDomFreigeben()).not.toThrow();
    expect(lies(t.ctx, 'CURSE_COMMENTS')).toEqual({ '5:Hose:Jeans': 'Hallo' });
  });

  it('zweimal hintereinander ist harmlos (der Merker bleibt, nichts wird doppelt)', () => {
    const t = mitListe();
    t.body.oeffnen('co_1003');
    t.ctx._curseDomFreigeben();
    expect(() => t.ctx._curseDomFreigeben()).not.toThrow();
    expect(lies(t.ctx, '[..._curseOffenMerk]')).toEqual(['co_1003']);
    expect(t.io[0].zaehler.disconnect).toBe(1);
  });
});
