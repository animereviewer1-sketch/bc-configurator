import { describe, it, expect } from 'vitest';
import { loadScript, evalIn, makeElementStub } from './helpers/loadScript.js';

// MBS Wheel: die Spieler-Blöcke entstehen portionsweise (_plStart in _renderMbsWheelTab) und der DOM wird beim Verlassen des Tabs
// freigegeben (_mbsDomFreigeben). Gezeichnet wird nur ein Ausschnitt – die DATEN, Suche, Filter, Sortierung, Favoriten und Zähler
// arbeiten weiter auf allem. Die Sandbox hat keinen echten DOM: hier stehen ein Fake-Container (Kinderliste aus Spieler-Blöcken und
// Platzhalter, liest Karten/Bilder aus dem HTML) und ein Fake-IntersectionObserver (zählt observe/disconnect, manuelles Auslösen).

// ── Fake-Beobachter ────────────────────────────────────────────────────────
function neuerBeobachter() {
  const alle = [];
  class FakeIO {
    constructor(cb, optionen) { this.cb = cb; this.optionen = optionen || {}; this.beobachtet = []; this.zaehler = { observe: 0, disconnect: 0 }; alle.push(this); }
    observe(el) { this.zaehler.observe++; if (!this.beobachtet.includes(el)) this.beobachtet.push(el); }
    unobserve(el) { this.beobachtet = this.beobachtet.filter((e) => e !== el); }
    disconnect() { this.zaehler.disconnect++; this.beobachtet = []; }
    // Wie der Browser: nur die gerade beobachteten Elemente melden sich
    ausloesen(sichtbar = true) { this.cb(this.beobachtet.map((el) => ({ isIntersecting: sichtbar, target: el }))); }
  }
  return { FakeIO, alle };
}
const istPlatzhalterIO = (io) => io.optionen.rootMargin === '1500px 0px';   // Beobachter am Listenende (_plBeobachten)
const istBildIO = (io) => io.optionen.rootMargin === '2000px 1200px';       // Lazy-Bilder (_lazyImgBeobachten)

// ── Fake-DOM ───────────────────────────────────────────────────────────────
// Das HTML zerfällt an jedem Spieler-Block und am Platzhalter in Knoten; Karten und Lazy-Bilder liest der Fake per Regex aus dem Text.
function knoten(html, eltern) {
  return html.split(/(?=<div class="os-member-block|<div class="liste-mehr")/).filter(Boolean).map((teil) => {
    if (teil.startsWith('<div class="liste-mehr"')) return neuerPlatzhalter(teil, eltern);
    if (!teil.startsWith('<div class="os-member-block')) return { sonstiges: true, html: teil, eltern, classList: { contains: () => false }, remove() { entfernen(this); } };   // z. B. die Leer-Meldung
    // Elemente mit stabiler Identität (wie im echten DOM): derselbe Beobachter bekommt dasselbe Bild nicht mehrfach
    const karten = [...teil.matchAll(/<div class="os-card" data-fp="([^"]*)" data-mn="(\d+)" data-oi="(\d+)"/g)].map((m) => ({ dataset: { fp: m[1], mn: m[2], oi: m[3] } }));
    const bilder = [...teil.matchAll(/<img data-lz="(\w+)" data-lk="([^"]*)"/g)].map((m) => ({ dataset: { lz: m[1], lk: m[2] }, getAttribute: () => null }));
    return {
      block: true, html: teil, eltern, id: (/id="(wm_\d+)"/.exec(teil) || [])[1], karten: karten.length, kartenEl: karten, bilderEl: bilder,
      classList: { contains: () => false }, remove() { entfernen(this); },
    };
  });
}
function neuerPlatzhalter(html, eltern) {
  const txt = { textContent: (/<span class="liste-mehr-txt">([\s\S]*?)<\/span>/.exec(html) || [])[1] };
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
      this.eltern.kinder.splice(i, 0, ...knoten(h, this.eltern));
    },
  };
  return p;
}
function entfernen(k) { const e = k.eltern; if (e) e.kinder = e.kinder.filter((x) => x !== k); k.eltern = null; }

function neuerKoerper() {
  const c = makeElementStub();
  Object.assign(c, {
    kinder: [], gesetzt: 0,   // gesetzt = Anzahl innerHTML-Zuweisungen
    insertAdjacentHTML(pos, html) {
      if (pos !== 'beforeend') throw new Error('unerwartete Position am Container: ' + pos);
      this.kinder.push(...knoten(html, this));
    },
    querySelector(sel) { return sel === '.os-member-block' ? (this.kinder.find((k) => k.block) || null) : null; },
    querySelectorAll(sel) {
      const bl = this.kinder.filter((k) => k.block);
      if (sel.startsWith('img[data-lk]')) return bl.flatMap((b) => b.bilderEl);
      if (sel.startsWith('.os-card[data-')) return bl.flatMap((b) => b.kartenEl);
      return [];
    },
  });
  Object.defineProperty(c, 'lastElementChild', { get() { return this.kinder.length ? this.kinder[this.kinder.length - 1] : null; } });
  Object.defineProperty(c, 'innerHTML', {
    get() { return this.kinder.map((k) => k.html).join(''); },
    set(html) { this.gesetzt++; this.kinder.forEach((k) => { k.eltern = null; }); this.kinder = knoten(String(html), this); },
  });
  return c;
}
const bloecke = (k) => k.kinder.filter((x) => x.block);
const ids = (k) => bloecke(k).map((b) => b.id);
const kartenZahl = (k) => bloecke(k).reduce((s, b) => s + b.karten, 0);
const platzhalter = (k) => k.kinder.find((x) => x.platzhalter) || null;

// ── Daten ──────────────────────────────────────────────────────────────────
// n Spieler (nach Name sortiert = nach Index), je `je` Outfits mit eindeutigem Fingerabdruck
function spieler(n, je = 3) {
  return Array.from({ length: n }, (_, i) => ({
    memberNumber: 1000 + i, name: 'Spieler ' + String(i).padStart(4, '0'), ts: 1000 + i, room: 'Raum',
    outfits: Array.from({ length: je }, (_, j) => ({ name: 'Outfit ' + j, firstSeen: 1, items: [{ group: 'Cloth', asset: 'K' + i + '_' + j }] })),
  }));
}
const wm = (i) => 'wm_' + (1000 + i);

function start({ beobachter = true, daten = spieler(300) } = {}) {
  const beo = neuerBeobachter();
  const timer = [];
  const ctx = loadScript(['items.js'], {
    setTimeout: (fn, ms) => { timer.push({ fn, ms }); return timer.length; }, clearTimeout: () => {},
    ...(beobachter ? { IntersectionObserver: beo.FakeIO } : {}),
  });
  const els = {};
  ctx.document.getElementById = (id) => (els[id] ||= makeElementStub());
  ctx.__idb = 0;
  evalIn(ctx, 'idbSet = function () { __idb++; };');
  const body = neuerKoerper();
  els.wheelOutfitBody = body;
  ctx.__daten = daten;
  evalIn(ctx, `_mbsWheelData = __daten; _mbsWheelShots = {}; _mbsWheelFavs = new Set(); _mbsWheelOutfitFavs = new Set();
    _mbsWheelFilter = 'all'; _mbsWheelSearch = ''; _mbsWheelSort = 'name'; _activeTab = 'lscg-wheel';`);
  timer.length = 0;
  return { ctx, els, body, ios: beo.alle, timer, zeichne: () => ctx._renderMbsWheelTab() };
}
const lies = (t, a) => evalIn(t.ctx, a);
// Wie Scrollen: der Beobachter am Platzhalter meldet sich, bis alles gezeichnet ist (oder `max` Portionen)
function scrollen(t, max = 1000) {
  let n = 0;
  while (platzhalter(t.body) && n < max) {
    const io = t.ios.filter(istPlatzhalterIO).reverse().find((i) => i.beobachtet.length);
    if (!io) break;
    io.ausloesen();
    n++;
  }
  return n;
}
const budget = (t) => lies(t, 'PL_BUDGET');
// Spieler je erste Portion bei `gew` Gewicht je Spieler (Kopf + Karten): die Portion endet, sobald das Budget erreicht ist
const ersteAnzahl = (t, gew) => Math.ceil(budget(t) / gew);

describe('MBS Wheel: Spieler-Blöcke portionsweise', () => {
  it('mit Beobachter steht nur die erste Portion im DOM, dahinter der Platzhalter – der Zähler zählt trotzdem ALLE Daten', () => {
    const t = start();
    t.zeichne();
    const erste = ersteAnzahl(t, 4);                       // je Spieler Kopf + 3 Karten = Gewicht 4
    expect(bloecke(t.body).length).toBe(erste);
    expect(erste).toBeLessThan(300);
    expect(kartenZahl(t.body)).toBe(erste * 3);
    expect(t.body.lastElementChild.platzhalter).toBe(true);
    expect(platzhalter(t.body).txt.textContent).toContain(erste + ' von 300 Spielern gezeigt');
    expect(t.els.wheelScanStatus.textContent).toBe('300 Spieler · 900 Outfits');
    expect(t.els['tab-lscg-wheel-btn'].textContent).toBe('🎡 MBS Wheel (900)');
  });

  it('das Gewicht zählt die Karten: Spieler mit vielen Outfits ergeben kleinere Portionen; ein Riese wird nie zerteilt', () => {
    const t = start({ daten: [{ ...spieler(1, 200)[0], name: 'A Riese' }, ...spieler(40, 3).map((r) => ({ ...r, memberNumber: r.memberNumber + 5000, name: 'B ' + r.name }))] });
    t.zeichne();
    expect(bloecke(t.body).length).toBe(1);                // 201 ≥ Budget → ein Block, mit allen 200 Karten
    expect(kartenZahl(t.body)).toBe(200);
    scrollen(t, 1);
    expect(bloecke(t.body).length).toBe(1 + ersteAnzahl(t, 4));
  });

  it('ohne IntersectionObserver (alte Umgebung): alles auf einmal wie früher, kein Platzhalter', () => {
    const t = start({ beobachter: false });
    t.zeichne();
    expect(bloecke(t.body).length).toBe(300);
    expect(platzhalter(t.body)).toBeNull();
  });

  it('der Rest kommt beim Scrollen: Portion für Portion, jeder Spieler genau einmal, in der Reihenfolge der Sortierung', () => {
    const t = start();
    t.zeichne();
    const portionen = scrollen(t);
    expect(portionen).toBeGreaterThan(1);
    expect(ids(t.body)).toEqual(Array.from({ length: 300 }, (_, i) => wm(i)));
    expect(platzhalter(t.body)).toBeNull();
    expect(t.body.gesetzt).toBe(1);                         // nur die erste Portion ersetzt den Inhalt, der Rest wird angehängt
  });

  it('"Alle anzeigen" baut den Rest auf einmal (jeder Spieler genau einmal)', () => {
    const t = start();
    t.zeichne();
    t.ctx.__knopf = platzhalter(t.body);                    // der Fake-Platzhalter beantwortet closest('.liste-mehr')
    evalIn(t.ctx, '_plAlle({ closest: () => __knopf })');
    expect(ids(t.body)).toEqual(Array.from({ length: 300 }, (_, i) => wm(i)));
    expect(platzhalter(t.body)).toBeNull();
  });

  const SZENARIEN = {
    'alle, nach Name': '',
    'Favoriten-Filter mit Outfit-Sternen': "_mbsWheelFilter = 'fav'; _mbsWheelOutfitFavs.add(_mbsOutfitFavKey(1010, _mbsWheelData[10].outfits[1])); _mbsWheelOutfitFavs.add(_mbsOutfitFavKey(1250, _mbsWheelData[250].outfits[2])); _mbsWheelOutfitFavs.add(_mbsOutfitFavKey(1250, _mbsWheelData[250].outfits[0]));",
    'Spieler-Sterne (nach oben) + zuletzt gescannt': "_mbsWheelSort = 'ts'; _mbsWheelFavs.add(1299); _mbsWheelFavs.add(1005);",
    'Suche': "_mbsWheelSearch = '029'",
    'Neu-Filter': "_mbsWheelFilter = 'new'; _mbsWheelData[7].outfits[0].firstSeen = Date.now(); _mbsWheelData[200].outfits[2].firstSeen = Date.now();",
    'mit Bild': "_mbsWheelFilter = 'withshot'; _mbsWheelShots['Cloth:K3_1'] = 'data:x'; _mbsWheelShots['Cloth:K280_2'] = 'data:x';",
  };
  for (const [name, setup] of Object.entries(SZENARIEN)) {
    it('Portionen ergeben dasselbe HTML wie das Zeichnen ohne Beobachter – ' + name, () => {
      const mit = start(), ohne = start({ beobachter: false });
      for (const t of [mit, ohne]) { evalIn(t.ctx, setup); t.zeichne(); }
      scrollen(mit);
      expect(ohne.body.innerHTML.length).toBeGreaterThan(0);
      expect(mit.body.innerHTML).toBe(ohne.body.innerHTML);
      expect(mit.els.wheelScanStatus.textContent).toBe(ohne.els.wheelScanStatus.textContent);
    });
  }

  it('Suche und Filter arbeiten auf ALLEN Daten, nicht nur auf dem Gezeichneten: ein Treffer weit hinten steht sofort da', () => {
    const t = start();
    evalIn(t.ctx, "_mbsWheelSearch = 'spieler 0299'");
    t.zeichne();
    expect(ids(t.body)).toEqual([wm(299)]);
    expect(platzhalter(t.body)).toBeNull();
    expect(t.els.wheelScanStatus.textContent).toBe('300 Spieler · 900 Outfits (Filter: 3)');
    // Favoriten-Filter: das Outfit-Sternchen am letzten Spieler genügt
    evalIn(t.ctx, "_mbsWheelSearch = ''; _mbsWheelFilter = 'fav'; _mbsWheelOutfitFavs.add(_mbsOutfitFavKey(1299, _mbsWheelData[299].outfits[1]));");
    t.zeichne();
    expect(ids(t.body)).toEqual([wm(299)]);
    expect(kartenZahl(t.body)).toBe(1);
  });

  it('nichts am Datenbestand: Zeichnen, Scrollen und Neuzeichnen verändern weder Daten noch Favoriten noch Bilder und schreiben nicht in die Datenbank', () => {
    const t = start();
    evalIn(t.ctx, "_mbsWheelFavs.add(1003); _mbsWheelOutfitFavs.add(_mbsOutfitFavKey(1004, _mbsWheelData[4].outfits[0])); _mbsWheelShots['Cloth:K1_1'] = 'data:x';");
    const stand = () => JSON.stringify(lies(t, '[_mbsWheelData, [..._mbsWheelFavs], [..._mbsWheelOutfitFavs], _mbsWheelShots]'));
    const vorher = stand();
    t.zeichne(); scrollen(t); t.zeichne();
    t.ctx._mbsDomFreigeben(); t.zeichne();
    expect(stand()).toBe(vorher);
    expect(t.ctx.__idb).toBe(0);
  });
});

describe('MBS Wheel: Lazy-Bilder je Portion', () => {
  function mitBildern() {
    const t = start({ daten: spieler(200, 3) });
    // alle Outfits der Spieler 0 und 150 haben ein Bild (Schlüssel 'Cloth:K<i>_<j>')
    evalIn(t.ctx, "[0, 150].forEach(i => [0, 1, 2].forEach(j => { _mbsWheelShots['Cloth:K' + i + '_' + j] = 'data:x'; }))");
    return t;
  }

  it('jede Portion beobachtet ihre neuen Bilder; ein neues Zeichnen trennt den alten Bild-Beobachter', () => {
    const t = mitBildern();
    t.zeichne();
    const io1 = t.ios.filter(istBildIO).at(-1);
    expect(io1.beobachtet.length).toBe(3);                  // Spieler 0 ist in der ersten Portion, Spieler 150 noch nicht
    scrollen(t);
    expect(io1.beobachtet.length).toBe(6);                  // die späteren Portionen hängen sich an denselben Beobachter
    t.zeichne();                                            // neues Zeichnen (gleiche Ansicht → gleiche Tiefe)
    expect(io1.zaehler.disconnect).toBe(1);
    const io2 = t.ios.filter(istBildIO).at(-1);
    expect(io2).not.toBe(io1);
    expect(io2.beobachtet.length).toBe(6);
  });

  it('beim Freigeben ist der Bild-Beobachter getrennt und sein Eintrag entfernt', () => {
    const t = mitBildern();
    t.zeichne();
    t.ctx.__body = t.body;
    expect(evalIn(t.ctx, '_lazyImgIOs.has(__body)')).toBe(true);
    t.ctx._mbsDomFreigeben();
    expect(evalIn(t.ctx, '_lazyImgIOs.has(__body)')).toBe(false);
    t.ios.filter(istBildIO).forEach((io) => { expect(io.zaehler.disconnect).toBeGreaterThanOrEqual(1); expect(io.beobachtet).toEqual([]); });
  });
});

describe('MBS Wheel: _mbsDomFreigeben', () => {
  it('leert den DOM und trennt den Platzhalter-Beobachter; eine späte Meldung des Beobachters baut nichts mehr', () => {
    const t = start();
    t.zeichne();
    const io = t.ios.filter(istPlatzhalterIO).at(-1);
    expect(bloecke(t.body).length).toBeGreaterThan(0);
    t.ctx._mbsDomFreigeben();
    expect(t.body.kinder).toEqual([]);
    expect(io.zaehler.disconnect).toBeGreaterThanOrEqual(1);
    expect(t.ctx._plGezeigt(t.body)).toBe(0);
    io.ausloesen();                                         // hätte der Browser noch eine Meldung in der Warteschlange
    t.ctx._plMehr(t.body, false);
    expect(t.body.kinder).toEqual([]);
  });

  it('Daten, Favoriten und Bilder bleiben unberührt; nichts wird gespeichert', () => {
    const t = start();
    evalIn(t.ctx, "_mbsWheelFavs.add(1003); _mbsWheelOutfitFavs.add(_mbsOutfitFavKey(1004, _mbsWheelData[4].outfits[0])); _mbsWheelShots['Cloth:K1_1'] = 'data:x';");
    t.zeichne();
    const stand = () => JSON.stringify(lies(t, '[_mbsWheelData, [..._mbsWheelFavs], [..._mbsWheelOutfitFavs], _mbsWheelShots]'));
    const vorher = stand();
    t.ctx._mbsDomFreigeben();
    expect(stand()).toBe(vorher);
    expect(lies(t, '_mbsWheelData.length')).toBe(300);
    expect(t.ctx.__idb).toBe(0);
  });

  it('wieder im Tab: es entsteht nur die erste Portion, nichts doppelt, und das Scrollen läuft weiter', () => {
    const t = start();
    t.zeichne(); scrollen(t, 3);
    t.ctx._mbsDomFreigeben();
    t.zeichne();
    expect(bloecke(t.body).length).toBe(ersteAnzahl(t, 4));   // wieder von oben – die Tiefe von vorhin ist weg (das ist der Zweck)
    scrollen(t);
    expect(ids(t.body)).toEqual(Array.from({ length: 300 }, (_, i) => wm(i)));
  });

  it('die Leer-Meldung bleibt stehen (kein Block im DOM): switchTab zeichnet bei leeren Daten nicht neu', () => {
    const t = start({ daten: [] });
    t.zeichne();
    expect(t.body.innerHTML).toContain('Noch keine MBS Wheel-Outfits');
    t.ctx._mbsDomFreigeben();
    expect(t.body.innerHTML).toContain('Noch keine MBS Wheel-Outfits');
  });

  it('ohne Container (Seite noch nicht aufgebaut) kein Fehler', () => {
    const t = start();
    t.ctx.document.getElementById = () => null;
    expect(() => t.ctx._mbsDomFreigeben()).not.toThrow();
  });

  it('zweimal hintereinander ist harmlos', () => {
    const t = start();
    t.zeichne();
    t.ctx._mbsDomFreigeben();
    expect(() => t.ctx._mbsDomFreigeben()).not.toThrow();
    expect(t.body.kinder).toEqual([]);
  });
});

describe('MBS Wheel: Tiefe beim Neuzeichnen', () => {
  it('Zeichnen ohne neue Ansicht (Scan, Bild gelöscht, Stern …) behält die Tiefe – die Liste fällt nicht auf den Anfang zurück', () => {
    const t = start();
    t.zeichne();
    scrollen(t, 2);
    const tief = bloecke(t.body).length;
    expect(tief).toBeGreaterThan(ersteAnzahl(t, 4));
    t.zeichne();
    expect(bloecke(t.body).length).toBe(tief);
    expect(ids(t.body)).toEqual(Array.from({ length: tief }, (_, i) => wm(i)));
    expect(platzhalter(t.body)).not.toBeNull();             // der Rest kommt weiter beim Scrollen
  });

  it('neue Suche, neuer Filter oder neue Sortierung beginnen wieder oben', () => {
    const t = start();
    t.zeichne(); scrollen(t, 2);
    evalIn(t.ctx, "_mbsWheelSearch = 'spieler'");
    t.zeichne();
    expect(bloecke(t.body).length).toBe(ersteAnzahl(t, 4));
    scrollen(t, 2);
    evalIn(t.ctx, "_mbsWheelFilter = 'noshot'");
    t.zeichne();
    expect(bloecke(t.body).length).toBe(ersteAnzahl(t, 4));
    scrollen(t, 2);
    t.ctx.mbsWheelToggleSort();                             // schreibt nur die Sortierung in localStorage, nicht die Daten
    expect(bloecke(t.body).length).toBe(ersteAnzahl(t, 4));
  });

  it('die Tiefe ist gedeckelt: nach "Alle anzeigen" baut ein Neuzeichnen nicht wieder alles auf einmal', () => {
    const t = start({ daten: spieler(900, 3) });
    t.zeichne();
    t.ctx.__knopf = platzhalter(t.body);
    evalIn(t.ctx, '_plAlle({ closest: () => __knopf })');
    expect(bloecke(t.body).length).toBe(900);
    t.zeichne();
    const cap = lies(t, 'WHEEL_TIEFE_GEWICHT');
    expect(bloecke(t.body).length).toBe(Math.ceil(cap / 4));
    expect(platzhalter(t.body)).not.toBeNull();
  });
});

describe('MBS Wheel: leere Ergebnisse und fehlende Elemente', () => {
  it('keine Treffer: Beobachter getrennt, Platzhalter weg, "Keine Ergebnisse" – und der Zustand ist zurückgesetzt', () => {
    const t = start();
    t.zeichne();
    const io = t.ios.filter(istPlatzhalterIO).at(-1);
    evalIn(t.ctx, "_mbsWheelSearch = 'gibt es nicht'");
    t.zeichne();
    expect(t.body.innerHTML).toContain('Keine Ergebnisse');
    expect(io.zaehler.disconnect).toBeGreaterThanOrEqual(1);
    expect(t.ctx._plGezeigt(t.body)).toBe(0);
    io.ausloesen();
    expect(t.body.innerHTML).toContain('Keine Ergebnisse');
    // danach wieder normal
    evalIn(t.ctx, "_mbsWheelSearch = ''");
    t.zeichne();
    expect(bloecke(t.body).length).toBe(ersteAnzahl(t, 4));
  });

  it('eine späte Meldung eines alten Beobachters hängt nichts doppelt an die neue Zeichnung', () => {
    const t = start();
    t.zeichne();
    const alt = t.ios.filter(istPlatzhalterIO).at(-1);
    evalIn(t.ctx, "_mbsWheelSearch = '0'");                 // trifft (fast) alle: mehrere Portionen
    t.zeichne();                                            // alter Beobachter wird getrennt
    alt.ausloesen();
    scrollen(t);
    const alle = ids(t.body);
    expect(new Set(alle).size).toBe(alle.length);
    expect(alle.length).toBe(300);
  });

  it('Karten, die (noch) nicht im DOM stehen: neues Bild → nichts zu tun; Stern → genau EIN Neuzeichnen, keine Schleife', () => {
    const t = start();
    t.zeichne();
    // Spieler 250 ist noch nicht gezeichnet
    expect(bloecke(t.body).some((b) => b.id === wm(250))).toBe(false);
    ctxZaehlen(t);
    expect(t.ctx._wheelBildAktualisieren('Cloth:K250_1')).toBe(true);
    expect(lies(t, '__neu')).toBe(0);
    t.ctx.mbsWheelToggleOutfitFav(1250, 1);
    expect(lies(t, '__neu')).toBe(1);
    expect(lies(t, "_mbsWheelOutfitFavs.has(_mbsOutfitFavKey(1250, _mbsWheelData[250].outfits[1]))")).toBe(true);
  });

  it('Spieler-Block, Lightbox-Blättern und Item-Liste einer nicht gezeichneten Karte: kein Fehler', () => {
    const t = start();
    t.zeichne();
    expect(() => t.ctx.mbsWheelToggleMember(1250)).not.toThrow();
    expect(() => t.ctx.mbsWheelToggleItems(1250, 0)).not.toThrow();
    expect(() => evalIn(t.ctx, "_osLbNavSetzen('wm_1250', 'oi', (i) => () => i, 0)")).not.toThrow();
    expect(lies(t, '_osLbNav.pos')).toBe(-1);
  });
});

function ctxZaehlen(t) {
  t.ctx.__neu = 0;
  evalIn(t.ctx, '__orig = _renderMbsWheelTab; _renderMbsWheelTab = function () { __neu++; return __orig(); };');
}
