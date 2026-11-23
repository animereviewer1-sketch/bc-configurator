import { createRequire } from 'node:module';
import { describe, it, expect, vi } from 'vitest';
import { loadScript, evalIn, makeElementStub } from './helpers/loadScript.js';

// LSCG Outfits portionsweise: Spieler-Blöcke entstehen beim Scrollen (_plStart), Karten-Streifen füllen sich in der Nähe des
// Sichtbereichs (800px) und leeren sich weit weg wieder (ab 3000px). Kein Hintergrund-Füller mehr. Beim Verlassen des Tabs gibt
// _osDomFreigeben den DOM frei. Die DATEN (LSCG_DB) bleiben bei alldem unverändert.

const LZString = createRequire(import.meta.url)('lz-string');
const CODE = LZString.compressToBase64('[]');

// Nachgebauter IntersectionObserver: merkt sich Optionen, beobachtete und abgemeldete Ziele
function ioKlasse(alle) {
  return class IO {
    constructor(cb, opt) { this.cb = cb; this.opt = opt; this.beobachtet = []; this.abgemeldet = []; this.getrennt = false; alle.push(this); }
    observe(el) { this.beobachtet.push(el); }
    unobserve(el) { this.abgemeldet.push(el); }
    disconnect() { this.getrennt = true; }
  };
}

function boot({ anzahl = 5, mitIO = true } = {}) {
  const els = {};
  const ios = [];
  const leerlauf = vi.fn();
  const extra = { setTimeout: () => 0, clearTimeout: () => {}, requestIdleCallback: leerlauf };
  if (mitIO) extra.IntersectionObserver = ioKlasse(ios);
  const ctx = loadScript(['items.js'], extra);
  ctx.document.getElementById = (id) => (els[id] ||= makeElementStub());
  evalIn(ctx, `
    idbSet = function () {};
    Object.keys(LSCG_DB).forEach(k => delete LSCG_DB[k]);
    for (let m = 1; m <= ${anzahl}; m++) LSCG_DB[String(m)] = { name: 'Spieler ' + String(m).padStart(4, '0'), versions: [{ fingerprint: 'f' + m, code: ${JSON.stringify(CODE)}, ts: 1000 * m }] };
    _osFavs = new Set(); _osOutfitFavs = new Set(); _osFavFilter = false; _osBildFilter = ''; _osLockFilter = ''; _osSearchQuery = ''; _osSort = 'name';
  `);
  const body = makeElementStub();
  els.outfitScanBody = body;
  const daten = () => evalIn(ctx, 'JSON.stringify(LSCG_DB)');
  const fuellIO = () => ios.find((i) => i.opt && i.opt.rootMargin === '800px 0px');
  const freiIO = () => ios.find((i) => i.opt && i.opt.rootMargin === '3000px 0px');
  const bildIO = () => ios.find((i) => i.opt && i.opt.rootMargin === '2000px 1200px');
  return { ctx, els, ios, body, leerlauf, daten, fuellIO, freiIO, bildIO };
}
const zaehle = (html, s) => html.split(s).length - 1;

// Streifen/Block als einfache Objekte (data-os-lazy wie im DOM)
function streifen(mk, leer) {
  const attr = leer ? { 'data-os-lazy': mk } : {};
  const imgs = [{ bild: 1 }, { bild: 2 }];
  return {
    innerHTML: leer ? '' : '<div class="os-card">alt</div>', imgs,
    hasAttribute: (n) => n in attr, getAttribute: (n) => (n in attr ? attr[n] : null),
    removeAttribute: (n) => { delete attr[n]; }, setAttribute: (n, v) => { attr[n] = String(v); },
    querySelectorAll: (s) => (s === 'img' ? imgs : []),
  };
}
function block(mk, strip) {
  return { id: 'osm_' + mk, querySelector: (s) => (s === '.os-strip' || (s === '.os-strip[data-os-lazy]' && strip.hasAttribute('data-os-lazy')) ? strip : null) };
}

describe('LSCG Outfits: Spieler portionsweise', () => {
  it('erste Portion sofort, nur die ersten 8 Spieler mit Karten, Rest per Platzhalter – kein Hintergrund-Füller', () => {
    const t = boot({ anzahl: 300 });
    t.ctx.renderOutfitScanTab();
    const html = t.body.innerHTML;
    expect(zaehle(html, 'class="os-member-block')).toBe(120);               // PL_BUDGET
    expect(zaehle(html, 'class="os-card"') + zaehle(html, 'class="os-card ')).toBe(8);
    expect(zaehle(html, 'data-os-lazy=')).toBe(112);
    expect(html).toContain('class="liste-mehr"');
    expect(html).toContain('120 von 300 Spielern');
    expect(t.leerlauf).not.toHaveBeenCalled();
    expect(evalIn(t.ctx, '_plGezeigt(document.getElementById("outfitScanBody"))')).toBe(120);
  });

  it('beide Beobachter mit Abstand (800px füllen / 3000px leeren); jeder gezeichnete Block hängt an beiden', () => {
    const t = boot({ anzahl: 300 });
    t.ctx.renderOutfitScanTab();
    expect(t.fuellIO()).toBeTruthy();
    expect(t.freiIO()).toBeTruthy();
    expect(t.fuellIO().beobachtet.length).toBe(120);
    expect(t.freiIO().beobachtet.length).toBe(120);
    expect(t.fuellIO().beobachtet[0]).toBe(t.els.osm_1);                    // auch die sofort gefüllten
  });

  it('Scroll-Wurzel: scrollt der Body selbst (.os-body), messen beide Beobachter an ihm – sonst am Fenster', () => {
    const t = boot();
    t.ctx.getComputedStyle = () => ({ overflowY: 'auto' });
    t.ctx.renderOutfitScanTab();
    expect(t.fuellIO().opt.root).toBe(t.body);
    expect(t.freiIO().opt.root).toBe(t.body);
    const u = boot();
    u.ctx.getComputedStyle = () => ({ overflowY: 'visible' });
    u.ctx.renderOutfitScanTab();
    expect(u.fuellIO().opt.root).toBe(null);
    const v = boot();                                                        // ohne getComputedStyle (Tests, alte Umgebung)
    v.ctx.renderOutfitScanTab();
    expect(v.freiIO().opt.root).toBe(null);
  });

  it('ohne IntersectionObserver: alles auf einmal wie früher', () => {
    const t = boot({ anzahl: 300, mitIO: false });
    t.ctx.renderOutfitScanTab();
    expect(zaehle(t.body.innerHTML, 'class="os-member-block')).toBe(300);
    expect(t.body.innerHTML).not.toContain('liste-mehr');
  });

  it('Neuzeichnen zeigt mindestens so viele Spieler wie vorher (Scrollposition springt nicht)', () => {
    const t = boot({ anzahl: 300 });
    t.ctx.renderOutfitScanTab();
    evalIn(t.ctx, '_plZustand.get(document.getElementById("outfitScanBody")).bis = 200');   // weiter gescrollt
    t.ctx.renderOutfitScanTab();
    expect(zaehle(t.body.innerHTML, 'class="os-member-block')).toBe(200);
    const fuell = t.ios.filter((i) => i.opt.rootMargin === '800px 0px');
    expect(fuell.length).toBe(2);
    expect(fuell[0].getrennt).toBe(true);                                    // alter Beobachter getrennt
    expect(fuell[1].getrennt).toBe(false);
  });

  it('Filter/Suche arbeiten weiter auf allen Spielern (auch denen hinter der ersten Portion)', () => {
    const t = boot({ anzahl: 300 });
    evalIn(t.ctx, "_osSearchQuery = 'Spieler 0299'");
    t.ctx.renderOutfitScanTab();
    expect(zaehle(t.body.innerHTML, 'class="os-member-block')).toBe(1);
    expect(t.body.innerHTML).toContain('id="osm_299"');
  });
});

describe('LSCG Outfits: Streifen füllen und wieder leeren', () => {
  it('Füllen in der Nähe: Karten entstehen, Block bleibt beobachtet (kein unobserve)', () => {
    const t = boot();
    t.ctx.renderOutfitScanTab();
    const vor = t.daten();
    const s = streifen('3', true);
    const b = block('3', s);
    t.fuellIO().cb([{ isIntersecting: true, target: b }]);
    expect(s.innerHTML).toContain('class="os-card');
    expect(s.innerHTML).toContain('data-mk="3"');
    expect(s.hasAttribute('data-os-lazy')).toBe(false);
    expect(t.fuellIO().abgemeldet).toEqual([]);
    expect(t.daten()).toBe(vor);
  });

  it('Leeren weit weg: Inhalt weg, data-os-lazy wieder gesetzt, Bilder beim Bild-Beobachter abgemeldet – danach wieder füllbar', () => {
    const t = boot();
    t.ctx.renderOutfitScanTab();
    const vor = t.daten();
    const s = streifen('3', false);
    const b = block('3', s);
    t.freiIO().cb([{ isIntersecting: false, target: b }]);
    expect(s.innerHTML).toBe('');
    expect(s.getAttribute('data-os-lazy')).toBe('3');
    expect(t.bildIO().abgemeldet).toEqual(s.imgs);
    t.fuellIO().cb([{ isIntersecting: true, target: b }]);                 // zurückgescrollt
    expect(s.innerHTML).toContain('data-mk="3"');
    expect(t.daten()).toBe(vor);
  });

  it('im Bereich (isIntersecting) wird nichts geleert; ein noch leerer Streifen auch nicht', () => {
    const t = boot();
    t.ctx.renderOutfitScanTab();
    const s = streifen('3', false);
    t.freiIO().cb([{ isIntersecting: true, target: block('3', s) }]);
    expect(s.innerHTML).not.toBe('');
    const leer = streifen('4', true);
    leer.setAttribute = vi.fn();
    t.freiIO().cb([{ isIntersecting: false, target: block('4', leer) }]);
    expect(leer.setAttribute).not.toHaveBeenCalled();
  });

  it('nicht leeren, solange die Lightbox den Spieler zeigt oder gerade ein Bild von ihm aufgenommen wird', () => {
    const t = boot();
    t.ctx.renderOutfitScanTab();
    const s = streifen('3', false);
    evalIn(t.ctx, "_osLightboxMk = '3'");
    t.freiIO().cb([{ isIntersecting: false, target: block('3', s) }]);
    expect(s.innerHTML).not.toBe('');
    evalIn(t.ctx, "_osLightboxMk = null; _pendingOsCapture['os_1_3'] = { mk: '3', fp: 'f3', vIdx: 0 }");
    t.freiIO().cb([{ isIntersecting: false, target: block('3', s) }]);
    expect(s.innerHTML).not.toBe('');
    evalIn(t.ctx, "delete _pendingOsCapture['os_1_3']");
    expect(evalIn(t.ctx, "_osDarfLeeren('3')")).toBe(true);
    t.freiIO().cb([{ isIntersecting: false, target: block('3', s) }]);
    expect(s.innerHTML).toBe('');
  });
});

describe('LSCG Outfits: fehlende Blöcke/Karten vertragen', () => {
  it('neues Bild für einen Spieler, der noch in einer späteren Portion steckt: nichts zu tun (kein Komplett-Neuzeichnen)', () => {
    const t = boot({ anzahl: 300 });
    t.ctx.renderOutfitScanTab();
    t.ctx.document.getElementById = (id) => (id === 'outfitScanBody' ? t.body : id === 'osm_250' ? null : makeElementStub());
    expect(evalIn(t.ctx, "_osBildAktualisieren('250|f250')")).toBe(true);
    evalIn(t.ctx, "LSCG_DB['999'] = { name: 'Neu', versions: [{ fingerprint: 'x', code: 'c', ts: 1 }] }");
    t.ctx.document.getElementById = (id) => (id === 'outfitScanBody' ? t.body : null);
    expect(evalIn(t.ctx, "_osBildAktualisieren('999|x')")).toBe(false);   // nicht in der Liste → komplett neu (wie bisher)
  });

  it('Favoriten-Filter: letzte Karte weg, aber noch andere (leere) Spieler-Blöcke da → kein Komplett-Neuzeichnen', () => {
    const t = boot();
    evalIn(t.ctx, "toggleOsOutfitFav('1', 0); _osFavFilter = true; var __neu = 0; renderOutfitScanTab = function () { __neu++; };");
    const karte = { remove: vi.fn(), querySelector: () => null };
    t.els.osm_1 = { remove: vi.fn(), querySelector: (s) => (s.startsWith('.os-card[data-vidx') ? karte : null) };
    t.els.outfitScanBody = { querySelector: (s) => (s === '.os-member-block' ? {} : null) };
    t.ctx.toggleOsOutfitFav('1', 0);
    expect(karte.remove).toHaveBeenCalled();
    expect(evalIn(t.ctx, '__neu')).toBe(0);
    t.els.outfitScanBody = { querySelector: () => null };                   // kein Spieler mehr → Leermeldung
    t.els.osm_1 = { remove: vi.fn(), querySelector: (s) => (s.startsWith('.os-card[data-vidx') ? karte : null) };
    evalIn(t.ctx, "_osOutfitFavs.add(_osOutfitFavKey('1', LSCG_DB['1'].versions[0], 0))");
    t.ctx.toggleOsOutfitFav('1', 0);
    expect(evalIn(t.ctx, '__neu')).toBe(1);
  });
});

describe('_osDomFreigeben', () => {
  it('trennt beide Beobachter und den Bild-Beobachter, leert den Body – die Daten bleiben', () => {
    const t = boot({ anzahl: 300 });
    t.ctx.renderOutfitScanTab();
    const vor = t.daten();
    const fuell = t.fuellIO(), frei = t.freiIO(), bild = t.bildIO();
    t.ctx._osDomFreigeben();
    expect(fuell.getrennt).toBe(true);
    expect(frei.getrennt).toBe(true);
    expect(bild.getrennt).toBe(true);
    expect(evalIn(t.ctx, '_lazyImgIOs.has(document.getElementById("outfitScanBody"))')).toBe(false);
    expect(evalIn(t.ctx, '_plGezeigt(document.getElementById("outfitScanBody"))')).toBe(0);
    expect(evalIn(t.ctx, '_osStripIO === null && _osFreiIO === null && _osGezeichnet === null')).toBe(true);
    expect(t.body.innerHTML).toBe('');
    expect(t.daten()).toBe(vor);
    expect(evalIn(t.ctx, 'Object.keys(LSCG_DB).length')).toBe(300);
  });

  it('danach zeichnet renderOutfitScanTab wieder ganz normal (erste Portion, neue Beobachter)', () => {
    const t = boot({ anzahl: 300 });
    t.ctx.renderOutfitScanTab();
    t.ctx._osDomFreigeben();
    t.ctx.renderOutfitScanTab();
    expect(zaehle(t.body.innerHTML, 'class="os-member-block')).toBe(120);   // nicht "mindestens wie vorher": der DOM war leer
    expect(t.fuellIO().getrennt).toBe(true);                                 // der erste (alte) …
    expect(t.ios.filter((i) => i.opt.rootMargin === '800px 0px').at(-1).getrennt).toBe(false); // … der neue läuft
  });

  it('ohne Body (Tab nie aufgebaut) passiert nichts', () => {
    const t = boot();
    t.ctx.document.getElementById = () => null;
    expect(() => t.ctx._osDomFreigeben()).not.toThrow();
  });

  it('ein spätes Bild nach dem Freigeben zeichnet nicht neu (nur im aktiven Tab)', () => {
    const t = boot();
    t.ctx.renderOutfitScanTab();
    t.ctx._osDomFreigeben();
    t.ctx.document.getElementById = (id) => (id === 'outfitScanBody' ? t.body : null);
    expect(evalIn(t.ctx, "_osBildAktualisieren('3|f3')")).toBe(false);       // Aufrufer prüft _activeTab === 'outfit-scan'
  });
});
