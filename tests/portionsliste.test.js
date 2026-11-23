import { describe, it, expect, vi, afterEach } from 'vitest';
import { loadScript, evalIn } from './helpers/loadScript.js';

// Lange Listen portionsweise zeichnen (items.js, Abschnitt "Lange Listen portionsweise zeichnen"):
// _plGrenze, _plStart, _plMehr, _plAlle, _plAbbauen, _plGezeigt. Die Sandbox hat keinen echten DOM – darum stehen hier ein kleiner
// Fake-Container (mit Kinderliste, Platzhalter-Stub und Protokoll der bauen-Aufrufe) und ein Fake-IntersectionObserver
// (Zähler für observe/unobserve/disconnect, manuelles Auslösen).

// ── Fake-Beobachter ────────────────────────────────────────────────────────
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
    // Wie der Browser: nur die gerade beobachteten Elemente melden sich
    ausloesen(sichtbar = true) { this.cb(this.beobachtet.map((el) => ({ isIntersecting: sichtbar, target: el }))); }
  }
  return { FakeIO, alle };
}

// ── Fake-DOM ───────────────────────────────────────────────────────────────
// Einträge kommen als <i data-n="K"></i> (siehe liste()), der Platzhalter als <div class="liste-mehr" …>…</div> aus items.js.
function einfuegenKnoten(html, eltern) {
  const knoten = [];
  const re = /<div class="liste-mehr"[^>]*>([\s\S]*?)<\/div>|<i data-n="(\d+)"><\/i>/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[2] !== undefined) knoten.push(neuerEintrag(Number(m[2]), eltern));
    else knoten.push(neuerPlatzhalter(m[0], m[1], eltern));
  }
  return knoten;
}
function neuerEintrag(n, eltern) {
  return {
    eintrag: true, n, eltern,
    classList: { contains: () => false },
    remove() { entfernen(this); },
    closest: () => null,
  };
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
      this.eltern.kinder.splice(i, 0, ...einfuegenKnoten(h, this.eltern));
    },
  };
  p.knopf = { closest: (sel) => (sel === '.liste-mehr' ? p : null) };
  return p;
}
function entfernen(knoten) {
  const e = knoten.eltern;
  if (e) e.kinder = e.kinder.filter((k) => k !== knoten);
  knoten.eltern = null;
}
function neuerContainer(vorhanden = []) {
  const c = {
    kinder: [],
    gesetzt: 0,   // Anzahl innerHTML-Zuweisungen
    set innerHTML(html) {
      this.gesetzt++;
      this.kinder.forEach((k) => { k.eltern = null; });
      this.kinder = einfuegenKnoten(html, this);
    },
    get innerHTML() { return this.kinder.map((k) => (k.platzhalter ? k.html : `<i data-n="${k.n}"></i>`)).join(''); },
    insertAdjacentHTML(pos, html) {
      if (pos !== 'beforeend') throw new Error('unerwartete Position am Container: ' + pos);
      this.kinder.push(...einfuegenKnoten(html, this));
    },
    get lastElementChild() { return this.kinder.length ? this.kinder[this.kinder.length - 1] : null; },
  };
  vorhanden.forEach((n) => c.kinder.push(neuerEintrag(n, c)));
  return c;
}

// Einträge im DOM (ohne Platzhalter) / Platzhalter im DOM
const eintraege = (c) => c.kinder.filter((k) => !k.platzhalter).map((k) => k.n);
const platzhalter = (c) => c.kinder.filter((k) => k.platzhalter);
const reihe = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);
const letzter = (c) => c.lastElementChild;
const zahl = (n) => n.toLocaleString('de-DE');

// Listen-Optionen mit Protokoll: jeder bauen(von, bis)-Aufruf landet in log
function liste(anzahl, extra = {}) {
  const log = [];
  const opt = {
    anzahl,
    bauen(von, bis) { log.push([von, bis]); let h = ''; for (let i = von; i < bis; i++) h += `<i data-n="${i}"></i>`; return h; },
    ...extra,
  };
  return { opt, log };
}

// Jeder Eintrag genau einmal gebaut, Portionen lückenlos: [0,a],[a,b],[b,c] …
function pruefeLueckenlos(log, bisHin) {
  let erwartet = 0;
  for (const [von, bis] of log) {
    expect(von).toBe(erwartet);
    expect(bis).toBeGreaterThan(von);
    erwartet = bis;
  }
  expect(erwartet).toBe(bisHin);
}

function boot({ observer = true } = {}) {
  const beo = neuerBeobachter();
  const timer = [];
  const ctx = loadScript(['items.js'], {
    setTimeout: (fn, ms) => { timer.push({ fn, ms }); return timer.length; }, clearTimeout: () => {},
    ...(observer ? { IntersectionObserver: beo.FakeIO } : {}),
  });
  evalIn(ctx, 'idbSet = function () {};');
  return { ctx, io: beo.alle };
}

afterEach(() => { vi.restoreAllMocks(); });

describe('_plGrenze: Ende (exklusiv) der Portion', () => {
  it('Standardgewicht 1: eine Portion hat PL_BUDGET Einträge', () => {
    const { ctx } = boot();
    const budget = evalIn(ctx, 'PL_BUDGET');
    expect(budget).toBeGreaterThan(0);
    const opt = { anzahl: budget * 5 };
    expect(ctx._plGrenze(0, opt)).toBe(budget);
    expect(ctx._plGrenze(budget, opt)).toBe(2 * budget);
    expect(ctx._plGrenze(7, opt)).toBe(7 + budget);
  });

  it('opt.budget überschreibt den Standard', () => {
    const { ctx } = boot();
    expect(ctx._plGrenze(0, { anzahl: 100, budget: 10 })).toBe(10);
    expect(ctx._plGrenze(10, { anzahl: 100, budget: 10 })).toBe(20);
  });

  it('eigenes Gewicht: die Portion endet, sobald ihr Gewicht das Budget erreicht (Besitzer mit vielen Karten)', () => {
    const { ctx } = boot();
    // Besitzer mit 30, 50, 40, 20, 100, 5, 5 Karten; Budget 100
    const karten = [30, 50, 40, 20, 100, 5, 5];
    const opt = { anzahl: karten.length, budget: 100, gewicht: (i) => karten[i] };
    expect(ctx._plGrenze(0, opt)).toBe(3);   // 30+50+40 = 120 ≥ 100
    expect(ctx._plGrenze(3, opt)).toBe(5);   // 20+100 = 120 ≥ 100
    expect(ctx._plGrenze(5, opt)).toBe(7);   // 5+5 = 10 < 100 → bis zum Ende
    // Wechselnde Gewichte 1/5, Budget 10: 1+5+1+5 = 12 → vier Einträge
    expect(ctx._plGrenze(0, { anzahl: 50, budget: 10, gewicht: (i) => (i % 2 ? 5 : 1) })).toBe(4);
  });

  it('Gewicht genau auf dem Budget beendet die Portion (Budget 10: zweimal 5, zehnmal 1)', () => {
    const { ctx } = boot();
    expect(ctx._plGrenze(0, { anzahl: 100, budget: 10, gewicht: () => 5 })).toBe(2);
    expect(ctx._plGrenze(0, { anzahl: 100, budget: 10, gewicht: () => 1 })).toBe(10);
  });

  it('mindestens ein Eintrag je Portion, auch wenn ein einzelnes Gewicht über dem Budget liegt', () => {
    const { ctx } = boot();
    const opt = { anzahl: 10, budget: 100, gewicht: () => 1000 };
    expect(ctx._plGrenze(0, opt)).toBe(1);
    expect(ctx._plGrenze(3, opt)).toBe(4);
    expect(ctx._plGrenze(9, opt)).toBe(10);
    // Budget kleiner als jedes Gewicht: trotzdem Fortschritt
    expect(ctx._plGrenze(4, { anzahl: 10, budget: 1, gewicht: () => 50 })).toBe(5);
  });

  it('endet bei anzahl (nie darüber hinaus)', () => {
    const { ctx } = boot();
    expect(ctx._plGrenze(0, { anzahl: 5 })).toBe(5);
    expect(ctx._plGrenze(3, { anzahl: 5 })).toBe(5);
    expect(ctx._plGrenze(0, { anzahl: 5, budget: 3 })).toBe(3);
    expect(ctx._plGrenze(3, { anzahl: 5, budget: 3 })).toBe(5);
    expect(ctx._plGrenze(0, { anzahl: 3, budget: 100, gewicht: () => 1 })).toBe(3);
  });

  it('von === anzahl liefert anzahl (nichts mehr zu bauen)', () => {
    const { ctx } = boot();
    expect(ctx._plGrenze(5, { anzahl: 5 })).toBe(5);
    expect(ctx._plGrenze(0, { anzahl: 0 })).toBe(0);
  });
});

describe('_plStart ohne IntersectionObserver', () => {
  it('baut alles auf einmal und hinterlässt keinen Platzhalter', () => {
    const { ctx, io } = boot({ observer: false });
    const c = neuerContainer();
    const { opt, log } = liste(500);
    expect(ctx._plStart(c, opt, true)).toBe(500);
    expect(log).toEqual([[0, 500]]);
    expect(eintraege(c)).toEqual(reihe(0, 500));
    expect(platzhalter(c)).toHaveLength(0);
    expect(io).toHaveLength(0);
    expect(ctx._plGezeigt(c)).toBe(500);
  });

  it('ersetzen=true ersetzt den Inhalt, ersetzen=false hängt hinten an', () => {
    const { ctx } = boot({ observer: false });
    const a = neuerContainer([-1, -2]);
    ctx._plStart(a, liste(3).opt, true);
    expect(eintraege(a)).toEqual([0, 1, 2]);
    expect(a.gesetzt).toBe(1);

    const b = neuerContainer([-1, -2]);
    ctx._plStart(b, liste(3).opt, false);
    expect(eintraege(b)).toEqual([-1, -2, 0, 1, 2]);
    expect(b.gesetzt).toBe(0);
  });

  it('opt.mindestens ändert daran nichts (es ist ohnehin alles da)', () => {
    const { ctx } = boot({ observer: false });
    const c = neuerContainer();
    const { opt, log } = liste(300, { mindestens: 50 });
    expect(ctx._plStart(c, opt, true)).toBe(300);
    expect(log).toEqual([[0, 300]]);
  });
});

describe('_plStart mit Beobachter: erste Portion und Platzhalter', () => {
  it('baut nur die erste Portion; der Platzhalter ist das letzte Kind und zeigt "x von y"', () => {
    const { ctx, io } = boot();
    const budget = evalIn(ctx, 'PL_BUDGET');
    const c = neuerContainer();
    const gesamt = 2500;
    const { opt, log } = liste(gesamt, { name: 'Besitzern' });
    expect(ctx._plStart(c, opt, true)).toBe(budget);
    expect(log).toEqual([[0, budget]]);
    expect(eintraege(c)).toEqual(reihe(0, budget));
    expect(platzhalter(c)).toHaveLength(1);
    expect(letzter(c).platzhalter).toBe(true);
    expect(letzter(c).txt.textContent).toContain(`${zahl(budget)} von ${zahl(gesamt)} Besitzern gezeigt`);
    expect(ctx._plGezeigt(c)).toBe(budget);
    // Ein Beobachter, der genau den Platzhalter beobachtet
    expect(io).toHaveLength(1);
    expect(io[0].zaehler).toEqual({ observe: 1, unobserve: 0, disconnect: 0 });
    expect(io[0].beobachtet).toEqual([letzter(c)]);
  });

  it('ohne opt.name heißt es "Einträgen"; der Name wird HTML-escaped', () => {
    const { ctx } = boot();
    const a = neuerContainer();
    ctx._plStart(a, liste(500).opt, true);
    expect(letzter(a).txt.textContent).toContain('von 500 Einträgen gezeigt');

    const b = neuerContainer();
    ctx._plStart(b, liste(500, { name: '<b>X</b>' }).opt, true);
    expect(letzter(b).html).toContain('&lt;b&gt;X&lt;/b&gt;');
    expect(letzter(b).html).not.toContain('<b>X</b>');
  });

  it('der Platzhalter hat den Knopf "Alle anzeigen" mit onclick _plAlle(this) (globale Funktion)', () => {
    const { ctx } = boot();
    const c = neuerContainer();
    ctx._plStart(c, liste(500).opt, true);
    expect(letzter(c).html).toContain('class="liste-mehr-alle"');
    expect(letzter(c).html).toContain('onclick="_plAlle(this)"');
    expect(typeof ctx._plAlle).toBe('function');
  });

  it('Gewichte bestimmen die Größe der ersten Portion', () => {
    const { ctx } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(100, { budget: 100, gewicht: () => 40 });   // 40+40+40 = 120 → 3 Einträge
    expect(ctx._plStart(c, opt, true)).toBe(3);
    expect(log).toEqual([[0, 3]]);
    expect(eintraege(c)).toEqual([0, 1, 2]);
  });

  it('passt alles in die erste Portion, entsteht weder Platzhalter noch Beobachter', () => {
    const { ctx, io } = boot();
    const budget = evalIn(ctx, 'PL_BUDGET');
    for (const n of [1, 50, budget]) {
      const c = neuerContainer();
      const { opt, log } = liste(n);
      expect(ctx._plStart(c, opt, true)).toBe(n);
      expect(log).toEqual([[0, n]]);
      expect(platzhalter(c)).toHaveLength(0);
      expect(eintraege(c)).toEqual(reihe(0, n));
    }
    expect(io).toHaveLength(0);
  });

  it('ersetzen=false hängt die erste Portion samt Platzhalter hinten an; Vorhandenes bleibt davor', () => {
    const { ctx } = boot();
    const budget = evalIn(ctx, 'PL_BUDGET');
    const c = neuerContainer([-1, -2]);
    ctx._plStart(c, liste(500).opt, false);
    expect(eintraege(c)).toEqual([-1, -2, ...reihe(0, budget)]);
    expect(letzter(c).platzhalter).toBe(true);
    expect(c.gesetzt).toBe(0);
  });

  it('ohne Container: 0 und nichts passiert', () => {
    const { ctx } = boot();
    const { opt, log } = liste(500);
    expect(ctx._plStart(null, opt, true)).toBe(0);
    expect(log).toEqual([]);
    expect(ctx._plGezeigt(null)).toBe(0);
  });
});

describe('_plStart: opt.mindestens', () => {
  it('erweitert die erste Portion, wenn mehr gebraucht wird; die nächste Portion schließt lückenlos an', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(500, { mindestens: 300 });
    expect(ctx._plStart(c, opt, true)).toBe(300);
    expect(log).toEqual([[0, 300]]);
    expect(eintraege(c)).toEqual(reihe(0, 300));
    expect(letzter(c).txt.textContent).toContain(`300 von 500`);
    expect(ctx._plGezeigt(c)).toBe(300);

    io[0].ausloesen();
    expect(log[1][0]).toBe(300);
    expect(eintraege(c)).toEqual(reihe(0, log[1][1]));
  });

  it('wird auf anzahl begrenzt; dann gibt es keinen Platzhalter', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(500, { mindestens: 1000 });
    expect(ctx._plStart(c, opt, true)).toBe(500);
    expect(log).toEqual([[0, 500]]);
    expect(platzhalter(c)).toHaveLength(0);
    expect(io).toHaveLength(0);
  });

  it('eine kleinere Zahl als die erste Portion ändert nichts', () => {
    const { ctx } = boot();
    const budget = evalIn(ctx, 'PL_BUDGET');
    const c = neuerContainer();
    const { opt, log } = liste(500, { mindestens: 5 });
    expect(ctx._plStart(c, opt, true)).toBe(budget);
    expect(log).toEqual([[0, budget]]);
  });
});

describe('Beobachter feuert: nächste Portion vor dem Platzhalter', () => {
  it('Portion kommt vor den Platzhalter, der letztes Kind bleibt; Text wird aktualisiert', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(300, { budget: 100, name: 'Karten' });
    ctx._plStart(c, opt, true);
    const sent = letzter(c);
    expect(log).toEqual([[0, 100]]);

    io[0].ausloesen();
    expect(log).toEqual([[0, 100], [100, 200]]);
    expect(eintraege(c)).toEqual(reihe(0, 200));
    expect(letzter(c)).toBe(sent);            // derselbe Platzhalter, weiter hinten
    expect(platzhalter(c)).toHaveLength(1);
    expect(sent.txt.textContent).toContain('200 von 300 Karten gezeigt');
    expect(ctx._plGezeigt(c)).toBe(200);
    // Danach wieder beobachten (noch im Blick → sofort die nächste Portion)
    expect(io[0].zaehler.unobserve).toBe(1);
    expect(io[0].zaehler.observe).toBe(2);
    expect(io[0].beobachtet).toEqual([sent]);
    expect(io[0].zaehler.disconnect).toBe(0);
  });

  it('nach der letzten Portion: Platzhalter weg, Beobachter getrennt, jeder Eintrag genau einmal', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(250, { budget: 100 });
    ctx._plStart(c, opt, true);
    io[0].ausloesen();                       // [100,200]
    expect(platzhalter(c)).toHaveLength(1);
    io[0].ausloesen();                       // [200,250] – Ende
    expect(log).toEqual([[0, 100], [100, 200], [200, 250]]);
    expect(eintraege(c)).toEqual(reihe(0, 250));
    expect(platzhalter(c)).toHaveLength(0);
    expect(letzter(c).platzhalter).toBeFalsy();
    expect(io[0].zaehler.disconnect).toBe(1);
    expect(ctx._plGezeigt(c)).toBe(250);
    pruefeLueckenlos(log, 250);

    // Weiteres Feuern (auch direkt am Callback) baut nichts mehr
    io[0].ausloesen();
    io[0].cb([{ isIntersecting: true, target: {} }]);
    expect(log).toHaveLength(3);
    expect(eintraege(c)).toEqual(reihe(0, 250));
  });

  it('meldet sich der Platzhalter ohne isIntersecting, passiert nichts', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(300, { budget: 100 });
    ctx._plStart(c, opt, true);
    io[0].ausloesen(false);
    expect(log).toEqual([[0, 100]]);
    expect(eintraege(c)).toEqual(reihe(0, 100));
  });

  it('mehrere Meldungen in einem Callback bauen nur eine Portion', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(300, { budget: 100 });
    ctx._plStart(c, opt, true);
    const sent = letzter(c);
    io[0].cb([{ isIntersecting: true, target: sent }, { isIntersecting: true, target: sent }]);
    expect(log).toEqual([[0, 100], [100, 200]]);
  });

  it('Durchlauf bis zum Ende mit krummen Gewichten: lückenlos, jeder Eintrag einmal, Platzhalter stets letztes Kind', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const n = 1000;
    const { opt, log } = liste(n, { budget: 50, gewicht: (i) => ((i * 7) % 13) + 1 });
    ctx._plStart(c, opt, true);
    let runden = 0;
    while (platzhalter(c).length) {
      // Invarianten vor jedem Feuern: genau ein Platzhalter, ganz hinten; davor 0..gezeigt-1 in Reihenfolge
      expect(platzhalter(c)).toHaveLength(1);
      expect(letzter(c).platzhalter).toBe(true);
      expect(eintraege(c)).toEqual(reihe(0, ctx._plGezeigt(c)));
      io[0].ausloesen();
      if (++runden > 5000) throw new Error('Endlosschleife');
    }
    expect(runden).toBeGreaterThan(1);
    expect(runden).toBe(log.length - 1);
    pruefeLueckenlos(log, n);
    expect(eintraege(c)).toEqual(reihe(0, n));
    expect(io[0].zaehler.disconnect).toBe(1);
    expect(io).toHaveLength(1);
  });

  it('steht der Platzhalter nicht mehr ganz hinten (Aufrufer hat etwas angehängt), tut _plMehr nichts', () => {
    const { ctx } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(300, { budget: 100 });
    ctx._plStart(c, opt, true);
    c.kinder.push(neuerEintrag(999, c));
    expect(ctx._plMehr(c, false)).toBe(false);
    expect(log).toEqual([[0, 100]]);
  });
});

describe('_plAlle: den Rest sofort bauen', () => {
  it('Knopf im Platzhalter baut alles bis zum Ende; Platzhalter weg, Beobachter getrennt', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(500, { budget: 100 });
    ctx._plStart(c, opt, true);
    ctx._plAlle(letzter(c).knopf);
    expect(log).toEqual([[0, 100], [100, 500]]);
    expect(eintraege(c)).toEqual(reihe(0, 500));
    expect(platzhalter(c)).toHaveLength(0);
    expect(io[0].zaehler.disconnect).toBe(1);
    expect(ctx._plGezeigt(c)).toBe(500);
  });

  it('nach mehreren Portionen: kein Eintrag doppelt oder ausgelassen', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(1000, { budget: 100 });
    ctx._plStart(c, opt, true);
    io[0].ausloesen();
    io[0].ausloesen();
    ctx._plAlle(letzter(c).knopf);
    expect(log).toEqual([[0, 100], [100, 200], [200, 300], [300, 1000]]);
    pruefeLueckenlos(log, 1000);
    expect(eintraege(c)).toEqual(reihe(0, 1000));
    expect(platzhalter(c)).toHaveLength(0);
  });

  it('ein zweites "Alle anzeigen" (alter Knopf) baut nichts mehr', () => {
    const { ctx } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(300, { budget: 100 });
    ctx._plStart(c, opt, true);
    const knopf = letzter(c).knopf;
    ctx._plAlle(knopf);
    ctx._plAlle(knopf);   // Platzhalter ist schon entfernt (eltern = null)
    expect(log).toEqual([[0, 100], [100, 300]]);
    expect(eintraege(c)).toEqual(reihe(0, 300));
  });

  it('ungültige Knöpfe werfen nicht', () => {
    const { ctx } = boot();
    expect(() => ctx._plAlle(null)).not.toThrow();
    expect(() => ctx._plAlle({})).not.toThrow();
    expect(() => ctx._plAlle({ closest: () => null })).not.toThrow();
    expect(() => ctx._plAlle({ closest: () => ({ parentElement: null }) })).not.toThrow();
  });

  it('_plMehr(c, true) direkt: baut ebenfalls den Rest und gibt true zurück', () => {
    const { ctx } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(300, { budget: 100 });
    ctx._plStart(c, opt, true);
    expect(ctx._plMehr(c, true)).toBe(true);
    expect(log).toEqual([[0, 100], [100, 300]]);
    expect(ctx._plMehr(c, true)).toBe(false);
  });
});

describe('_plAbbauen', () => {
  it('entfernt den Platzhalter und trennt den Beobachter; die Einträge bleiben stehen', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const { opt } = liste(300, { budget: 100 });
    ctx._plStart(c, opt, true);
    ctx._plAbbauen(c);
    expect(platzhalter(c)).toHaveLength(0);
    expect(eintraege(c)).toEqual(reihe(0, 100));
    expect(io[0].zaehler.disconnect).toBe(1);
    expect(ctx._plGezeigt(c)).toBe(0);
  });

  it('ein anschließendes _plMehr tut nichts und gibt false zurück', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const { opt, log } = liste(300, { budget: 100 });
    ctx._plStart(c, opt, true);
    ctx._plAbbauen(c);
    expect(ctx._plMehr(c, false)).toBe(false);
    expect(ctx._plMehr(c, true)).toBe(false);
    expect(log).toEqual([[0, 100]]);
    // Auch ein verspäteter Beobachter-Callback bewirkt nichts
    io[0].cb([{ isIntersecting: true, target: {} }]);
    expect(log).toEqual([[0, 100]]);
    expect(eintraege(c)).toEqual(reihe(0, 100));
  });

  it('ohne Zustand und ohne Platzhalter bleibt der Container unberührt; null und doppeltes Abbauen werfen nicht', () => {
    const { ctx, io } = boot();
    const c = neuerContainer([1, 2, 3]);
    ctx._plAbbauen(c);
    expect(eintraege(c)).toEqual([1, 2, 3]);
    expect(() => ctx._plAbbauen(null)).not.toThrow();

    const d = neuerContainer();
    ctx._plStart(d, liste(300, { budget: 100 }).opt, true);
    ctx._plAbbauen(d);
    ctx._plAbbauen(d);
    expect(io[0].zaehler.disconnect).toBe(1);   // zweites Abbauen findet keinen Zustand mehr
    expect(eintraege(d)).toEqual(reihe(0, 100));
  });

  it('wirft ein Beobachter beim Trennen, bricht das Abbauen nicht ab (Platzhalter wird trotzdem entfernt)', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    ctx._plStart(c, liste(300, { budget: 100 }).opt, true);
    io[0].disconnect = () => { throw new Error('kaputt'); };
    expect(() => ctx._plAbbauen(c)).not.toThrow();
    expect(platzhalter(c)).toHaveLength(0);
  });
});

describe('_plStart: leere Liste', () => {
  it('anzahl 0 mit ersetzen=true leert den Container', () => {
    const { ctx, io } = boot();
    const c = neuerContainer([1, 2, 3]);
    const { opt, log } = liste(0);
    expect(ctx._plStart(c, opt, true)).toBe(0);
    expect(c.kinder).toEqual([]);
    expect(c.innerHTML).toBe('');
    expect(log).toEqual([]);
    expect(io).toHaveLength(0);
    expect(ctx._plGezeigt(c)).toBe(0);
  });

  it('anzahl 0 mit ersetzen=false lässt den Inhalt stehen', () => {
    const { ctx } = boot();
    const c = neuerContainer([1, 2, 3]);
    expect(ctx._plStart(c, liste(0).opt, false)).toBe(0);
    expect(eintraege(c)).toEqual([1, 2, 3]);
  });

  it('nach einer langen Liste räumt eine leere Liste Platzhalter und Beobachter weg', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    ctx._plStart(c, liste(300, { budget: 100 }).opt, true);
    expect(platzhalter(c)).toHaveLength(1);
    ctx._plStart(c, liste(0).opt, true);
    expect(c.kinder).toEqual([]);
    expect(io[0].zaehler.disconnect).toBe(1);
  });
});

describe('_plStart zweimal auf demselben Container', () => {
  it('der alte Beobachter wird getrennt, die Liste beginnt von vorn', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const eins = liste(300, { budget: 100 });
    ctx._plStart(c, eins.opt, true);
    io[0].ausloesen();                       // erste Liste: schon [100,200] gebaut
    expect(eintraege(c)).toEqual(reihe(0, 200));

    const zwei = liste(500, { budget: 50 });
    expect(ctx._plStart(c, zwei.opt, true)).toBe(50);
    expect(io).toHaveLength(2);
    expect(io[0].zaehler.disconnect).toBe(1);
    expect(io[1].zaehler.disconnect).toBe(0);
    expect(zwei.log).toEqual([[0, 50]]);
    expect(eintraege(c)).toEqual(reihe(0, 50));
    expect(platzhalter(c)).toHaveLength(1);
    expect(letzter(c).txt.textContent).toContain('50 von 500');
    expect(io[1].beobachtet).toEqual([letzter(c)]);
    expect(ctx._plGezeigt(c)).toBe(50);

    // Der alte Beobachter ist stumm; der neue baut die zweite Liste weiter
    io[0].ausloesen();
    expect(zwei.log).toEqual([[0, 50]]);
    expect(eins.log).toEqual([[0, 100], [100, 200]]);
    io[1].ausloesen();
    expect(zwei.log).toEqual([[0, 50], [50, 100]]);
    expect(eintraege(c)).toEqual(reihe(0, 100));
  });

  it('ersetzen=false: der alte Platzhalter wird entfernt, danach steht genau ein neuer am Ende', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    ctx._plStart(c, liste(300, { budget: 100 }).opt, true);
    expect(platzhalter(c)).toHaveLength(1);
    const alt = letzter(c);

    const zwei = liste(300, { budget: 100 });
    ctx._plStart(c, zwei.opt, false);
    expect(platzhalter(c)).toHaveLength(1);
    expect(letzter(c)).not.toBe(alt);
    expect(letzter(c).platzhalter).toBe(true);
    expect(eintraege(c)).toEqual([...reihe(0, 100), ...reihe(0, 100)]);   // alte Einträge bleiben, neue folgen
    expect(io[0].zaehler.disconnect).toBe(1);
  });

  it('war die erste Liste schon vollständig, bleibt der Abbau folgenlos und die zweite startet normal', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    ctx._plStart(c, liste(150, { budget: 100 }).opt, true);
    io[0].ausloesen();   // fertig, disconnect = 1
    expect(io[0].zaehler.disconnect).toBe(1);
    const zwei = liste(10);
    expect(ctx._plStart(c, zwei.opt, true)).toBe(10);
    expect(io[0].zaehler.disconnect).toBe(1);   // nicht ein zweites Mal
    expect(eintraege(c)).toEqual(reihe(0, 10));
    expect(platzhalter(c)).toHaveLength(0);
  });
});

describe('opt.nachher', () => {
  it('wird nach dem Start und nach jeder Portion aufgerufen – jeweils NACH dem Einfügen', () => {
    const { ctx, io } = boot();
    const c = neuerContainer();
    const stand = [];
    const aufrufe = [];
    const { opt } = liste(250, {
      budget: 100,
      nachher(cont) { aufrufe.push(cont); stand.push({ n: eintraege(cont).length, platzhalterHinten: !!(letzter(cont) && letzter(cont).platzhalter) }); },
    });
    ctx._plStart(c, opt, true);
    expect(aufrufe).toEqual([c]);
    expect(stand).toEqual([{ n: 100, platzhalterHinten: true }]);
    io[0].ausloesen();
    expect(stand[1]).toEqual({ n: 200, platzhalterHinten: true });
    io[0].ausloesen();
    expect(stand[2]).toEqual({ n: 250, platzhalterHinten: false });
    expect(aufrufe).toHaveLength(3);
  });

  it('wird auch nach _plAlle aufgerufen, aber nicht, wenn nichts gebaut wurde', () => {
    const { ctx } = boot();
    const c = neuerContainer();
    const nachher = vi.fn();
    ctx._plStart(c, liste(300, { budget: 100, nachher }).opt, true);
    expect(nachher).toHaveBeenCalledTimes(1);
    ctx._plAlle(letzter(c).knopf);
    expect(nachher).toHaveBeenCalledTimes(2);
    expect(ctx._plMehr(c, false)).toBe(false);   // nichts mehr da
    expect(nachher).toHaveBeenCalledTimes(2);
  });

  it('wird ohne Beobachter genau einmal aufgerufen (alles auf einmal)', () => {
    const { ctx } = boot({ observer: false });
    const nachher = vi.fn();
    ctx._plStart(neuerContainer(), liste(300, { nachher }).opt, true);
    expect(nachher).toHaveBeenCalledTimes(1);
  });

  it('bei leerer Liste wird nichts nachbearbeitet', () => {
    const { ctx } = boot();
    const nachher = vi.fn();
    ctx._plStart(neuerContainer([1]), liste(0, { nachher }).opt, true);
    expect(nachher).not.toHaveBeenCalled();
  });

  it('ein werfender Callback bricht nichts ab: Warnung, Liste und Platzhalter laufen normal weiter', () => {
    const { ctx, io } = boot();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const c = neuerContainer();
    const { opt, log } = liste(250, { budget: 100, nachher() { throw new Error('Lazy-Bilder kaputt'); } });
    expect(() => ctx._plStart(c, opt, true)).not.toThrow();
    expect(ctx._plGezeigt(c)).toBe(100);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toBe('[Liste] nachher:');
    expect(platzhalter(c)).toHaveLength(1);

    expect(() => io[0].ausloesen()).not.toThrow();
    expect(ctx._plGezeigt(c)).toBe(200);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(letzter(c).platzhalter).toBe(true);

    expect(ctx._plMehr(c, false)).toBe(true);   // Rückgabe bleibt true, auch wenn nachher wirft
    expect(log).toEqual([[0, 100], [100, 200], [200, 250]]);
    expect(eintraege(c)).toEqual(reihe(0, 250));
    expect(platzhalter(c)).toHaveLength(0);
    expect(io[0].zaehler.disconnect).toBe(1);
  });
});

describe('_plGezeigt', () => {
  it('0 für unbekannte Container und null; sonst die Zahl der gebauten Einträge', () => {
    const { ctx, io } = boot();
    expect(ctx._plGezeigt(null)).toBe(0);
    expect(ctx._plGezeigt(undefined)).toBe(0);
    expect(ctx._plGezeigt(neuerContainer())).toBe(0);
    const c = neuerContainer();
    ctx._plStart(c, liste(300, { budget: 100 }).opt, true);
    expect(ctx._plGezeigt(c)).toBe(100);
    io[0].ausloesen();
    expect(ctx._plGezeigt(c)).toBe(200);
    io[0].ausloesen();
    expect(ctx._plGezeigt(c)).toBe(300);
  });

  it('zwei Container sind unabhängig voneinander', () => {
    const { ctx, io } = boot();
    const a = neuerContainer();
    const b = neuerContainer();
    const la = liste(300, { budget: 100 });
    const lb = liste(300, { budget: 100 });
    ctx._plStart(a, la.opt, true);
    ctx._plStart(b, lb.opt, true);
    io[0].ausloesen();   // nur a
    expect(ctx._plGezeigt(a)).toBe(200);
    expect(ctx._plGezeigt(b)).toBe(100);
    ctx._plAbbauen(a);
    expect(ctx._plGezeigt(b)).toBe(100);
    expect(platzhalter(b)).toHaveLength(1);
    expect(io[1].zaehler.disconnect).toBe(0);
  });
});
