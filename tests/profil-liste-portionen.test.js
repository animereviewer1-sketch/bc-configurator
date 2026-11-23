import { describe, it, expect } from 'vitest';
import { loadScript, evalIn } from './helpers/loadScript.js';

// Outfit & Profile: die Liste (4.300 Profile in Besitzer-Blöcken) wird portionsweise gezeichnet – zuerst rund 150 Karten, der Rest beim
// Scrollen – und beim Verlassen des Tabs geleert. Geprüft wird, WAS gezeichnet wird; an den Daten (PROFILES, Bilder, Favoriten) ändert sich
// nichts, und Filter, Suche, Sortierung, Zähler und Duplikat-Erkennung arbeiten weiter auf ALLEN Profilen.
// Hier mit einem winzigen nachgebauten DOM (Kinder der Liste = Besitzer-Blöcke und Platzhalter, aus dem HTML zerlegt) und einem
// IntersectionObserver-Attrappe, die man von Hand auslöst ("hinscrollen").

// Oberste <div>…</div>-Teile eines HTML-Strings
function zerlege(html) {
  const teile = [];
  let tiefe = 0, start = -1, m;
  const re = /<div\b|<\/div>/g;
  while ((m = re.exec(html))) {
    if (m[0] === '</div>') { tiefe--; if (tiefe === 0) teile.push(html.slice(start, m.index + 6)); } else { if (tiefe === 0) start = m.index; tiefe++; }
  }
  return teile;
}

class Knoten {
  constructor(liste, html) {
    this.liste = liste;
    this.html = html;
    const m = /^<div class="([^"]*)"(?: id="([^"]*)")?/.exec(html);
    this.className = m ? m[1] : '';
    this.id = (m && m[2]) || '';
    this.txt = null;
  }
  get classList() {
    const self = this;
    return {
      contains: (c) => self.className.split(/\s+/).includes(c),
      toggle(c, an) {
        const k = self.className.split(/\s+/).filter(Boolean).filter((x) => x !== c);
        if (an) k.push(c);
        self.className = k.join(' ');
        self.html = self.html.replace(/^<div class="[^"]*"/, '<div class="' + self.className + '"');
        return an;
      },
    };
  }
  get parentElement() { return this.liste; }
  get text() { return this.txt ? this.txt.textContent : ((/liste-mehr-txt">([^<]*)</.exec(this.html) || [])[1] || ''); }
  remove() { const i = this.liste.kinder.indexOf(this); if (i >= 0) this.liste.kinder.splice(i, 1); }
  insertAdjacentHTML(pos, html) {
    if (pos !== 'beforebegin') throw new Error('nur beforebegin nachgebaut');
    this.liste.kinder.splice(this.liste.kinder.indexOf(this), 0, ...zerlege(html).map((h) => new Knoten(this.liste, h)));
  }
  querySelector(sel) { return sel === '.liste-mehr-txt' ? (this.txt ||= { textContent: this.text }) : null; }
  closest() { return null; }
}

class Liste {
  constructor() { this.kinder = []; this.setzungen = 0; }
  set innerHTML(h) { this.setzungen++; this.roh = h; this.kinder = zerlege(h).map((x) => new Knoten(this, x)); }
  get innerHTML() { return this.kinder.map((k) => k.html).join(''); }
  get lastElementChild() { return this.kinder.at(-1) || null; }
  querySelectorAll() { return []; }
  querySelector(sel) { return sel === '.pc' && this.innerHTML.includes('class="pc') ? {} : null; }
}

function boot(extra = {}) {
  const ios = [];
  class IO {
    constructor(cb, opt) { this.cb = cb; this.opt = opt || {}; this.getrennt = false; ios.push(this); }
    observe() {} unobserve() {}
    disconnect() { this.getrennt = true; }
  }
  const ctx = loadScript(['items.js'], { setTimeout: () => 0, clearTimeout: () => {}, IntersectionObserver: IO, confirm: () => true, ...extra });
  const liste = new Liste();
  const eig = { suche: '' };
  const dupKnopf = { style: {}, textContent: '' };
  const stub = () => ({ style: {}, textContent: '', value: '', classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, querySelector: () => null, querySelectorAll: () => [] });
  ctx.document.getElementById = (id) => {
    if (id === 'profileListEl') return liste;
    if (id === 'profileSearch') return { value: eig.suche };
    if (id === 'profileDupBtn') return dupKnopf;
    if (/^pb_/.test(id)) return liste.kinder.find((k) => k.id === id) || null;
    const karte = /^prow_(\d+)$/.exec(id);
    if (karte) return liste.innerHTML.includes('id="' + id + '"') ? { id, closest: () => null, remove() {}, querySelector: () => null } : null;
    return stub();
  };
  evalIn(ctx, 'idbSet = function () {}; _saveProfiles = function () {}; _saveProfileScreenshots = function () {};');
  return { ctx, liste, ios, eig, dupKnopf };
}

const lies = (t, a) => evalIn(t.ctx, a);
const nm = (i) => 'B' + String(i).padStart(3, '0');

// besitzer Besitzer mit je `je` Profilen ("P1 - B000" …); alle übrigen Zustände zurücksetzen
function daten(t, besitzer, je = 3) {
  t.ctx.__n = besitzer; t.ctx.__je = je;
  evalIn(t.ctx, `
    Object.keys(PROFILES).forEach(k => delete PROFILES[k]);
    Object.keys(PROFILE_SCREENSHOTS).forEach(k => delete PROFILE_SCREENSHOTS[k]);
    PROFILE_FAVS.clear(); PROFILE_TAGS = {}; PROFILE_ALT_OWNERS.clear(); CURSE_DB = {}; _profilZu.clear();
    _profileTagFilter = null; _profileFilter = 'all'; _profileSort = 'name'; _profileEditMode = null;
    for (let i = 0; i < __n; i++) for (let j = 1; j <= __je; j++) PROFILES['P' + j + ' - B' + String(i).padStart(3, '0')] = { name: 'x', items: [] };
  `);
}
const bloecke = (t) => t.liste.kinder.filter((k) => k.className.includes('profile-owner-block'));
const blockIds = (t) => bloecke(t).map((k) => k.id);
const platzhalter = (t) => t.liste.kinder.find((k) => k.className.includes('liste-mehr')) || null;
const zaehler = (k) => +/profile-owner-count">(\d+)</.exec(k.html)[1];
const kartenIn = (t) => (t.liste.innerHTML.match(/class="pc[ "]/g) || []).length;
// Beobachter des Platzhalters ("noch 1500 px bis zum Ende") und der Lazy-Bilder
const platzhalterIO = (t) => t.ios.filter((i) => String(i.opt.rootMargin).startsWith('1500px') && !i.getrennt).at(-1);
const bildIOs = (t) => t.ios.filter((i) => String(i.opt.rootMargin).startsWith('2000px'));
// Der Nutzer scrollt ans Ende: der Platzhalter-Beobachter meldet sich
function weiter(t) { const io = platzhalterIO(t); if (!io) return false; io.cb([{ isIntersecting: true }]); return true; }
function alleZeichnen(t) { for (let n = 0; n < 500 && platzhalter(t); n++) weiter(t); }

describe('Portionen und Gruppierung', () => {
  it('zeichnet zuerst nur rund 150 Karten (Besitzer-Blöcke ganz), der Rest kommt beim Scrollen – alle Daten bleiben vollständig', () => {
    const t = boot();
    daten(t, 100);
    t.ctx.renderProfileList();
    expect(bloecke(t).length).toBe(50);                       // 50 Besitzer × 3 Karten = Budget 150
    expect(kartenIn(t)).toBe(150);
    expect(platzhalter(t).text).toMatch(/^50 von 100 Besitzern gezeigt/);
    // über ALLE Profile berechnet, nicht nur über das Gezeichnete
    expect(Object.keys(lies(t, '_profileNameMap')).length).toBe(300);
    expect(lies(t, "document.getElementById('profileListEl')._profileKeys.length")).toBe(300);
    expect(lies(t, "document.getElementById('profileListEl')._profilGruppen.length")).toBe(100);
    expect(lies(t, "_profileNameMap['p_299']")).toBe('P3 - B099');   // auch das Profil des letzten, noch nicht gezeichneten Besitzers ist erreichbar
  });

  it('Scrollen holt die nächste Portion; zuletzt steht jeder Besitzer genau einmal da und der Platzhalter ist weg', () => {
    const t = boot();
    daten(t, 120);
    t.ctx.renderProfileList();
    expect(weiter(t)).toBe(true);
    expect(bloecke(t).length).toBe(100);
    expect(platzhalter(t).text).toMatch(/^100 von 120 Besitzern/);
    alleZeichnen(t);
    expect(platzhalter(t)).toBeNull();
    expect(blockIds(t)).toEqual(Array.from({ length: 120 }, (_, i) => 'pb_' + nm(i)));
    expect(kartenIn(t)).toBe(360);
    expect(platzhalterIO(t)).toBeUndefined();                   // der Beobachter ist nach der letzten Portion getrennt
  });

  it('die Reihenfolge der Besitzer bleibt wie bisher (Object.entries: Zahlen-Namen zuerst)', () => {
    const t = boot();
    daten(t, 0);
    evalIn(t.ctx, "PROFILES['Kleid - Zed'] = { items: [] }; PROFILES['Hose - 12'] = { items: [] }; PROFILES['Rock - Abe'] = { items: [] };");
    t.ctx.renderProfileList();
    // wie vorher: nach Besitzer sortiert (12, Abe, Zed), dann in Object.entries-Reihenfolge – ganzzahlige Schlüssel kommen dort immer zuerst
    expect(blockIds(t)).toEqual(['pb_12', 'pb_Abe', 'pb_Zed']);
  });

  it('der Besitzer mit der Karte im Bearbeiten-Modus ist gleich dabei (samt Panel), auch weit hinten', () => {
    const t = boot();
    daten(t, 100);
    evalIn(t.ctx, "_profileEditMode = 'P2 - B090'");
    t.ctx.renderProfileList();
    expect(bloecke(t).length).toBe(91);                         // alles bis einschließlich Besitzer 90
    expect(platzhalter(t).text).toMatch(/^91 von 100/);
    expect((t.liste.innerHTML.match(/pc-edit-panel/g) || []).length).toBe(1);
    expect(t.liste.innerHTML).toContain('id="pedit_name_');
    expect(t.liste.innerHTML).toContain('pc-edit-active');
  });

  it('Gewicht = Kartenzahl: wenige Besitzer mit vielen Karten ergeben kleine Portionen (mindestens ein Besitzer je Portion)', () => {
    const t = boot();
    daten(t, 5, 200);                                           // 5 Besitzer × 200 Karten
    t.ctx.renderProfileList();
    expect(bloecke(t).length).toBe(1);                          // ein Besitzer übersteigt das Budget schon allein
    expect(platzhalter(t).text).toMatch(/^1 von 5 Besitzern/);
    alleZeichnen(t);
    expect(bloecke(t).length).toBe(5);
  });

  it('der Besitzer-Kopf ruft toggleProfileOwnerBlock auf (kein Inline-classList.toggle mehr)', () => {
    const t = boot();
    daten(t, 2);
    t.ctx.renderProfileList();
    expect(t.liste.innerHTML).toContain('onclick="toggleProfileOwnerBlock(\'pb_B000\')"');
    expect(t.liste.innerHTML).not.toContain('classList.toggle');
  });

  it('die Besitzer-ID aus Craft & Curse erscheint im Kopf (CURSE_DB per for…in gelesen)', () => {
    const t = boot();
    daten(t, 0);
    evalIn(t.ctx, "PROFILES['Kleid - Mia'] = { items: [] }; CURSE_DB = { a: { Besitzer: { Name: 'Mia', Nummer: 4711 } }, b: { Besitzer: { Name: 'Zoe', Nummer: 9 } } };");
    t.ctx.renderProfileList();
    expect(t.liste.innerHTML).toContain('#4711');
    expect(t.liste.innerHTML).not.toContain('#9<');
  });
});

describe('Filter, Suche und Duplikate arbeiten auf allen Profilen', () => {
  it('Favoriten-Filter: auch Favoriten weit hinten kommen in die Liste (nicht nur das Gezeichnete)', () => {
    const t = boot();
    daten(t, 100);
    evalIn(t.ctx, "PROFILE_FAVS.add('P1 - B010'); PROFILE_FAVS.add('P2 - B099'); _profileFilter = 'fav';");
    t.ctx.renderProfileList();
    expect(lies(t, "document.getElementById('profileListEl')._profileKeys")).toEqual(['P1 - B010', 'P2 - B099']);
    expect(blockIds(t)).toEqual(['pb_B010', 'pb_B099']);
    expect(platzhalter(t)).toBeNull();                          // klein genug: alles auf einmal
  });

  it('Suche findet Profile in noch nicht gezeichneten Besitzern', () => {
    const t = boot();
    daten(t, 100);
    t.eig.suche = 'b099';
    t.ctx.renderProfileList();
    expect(blockIds(t)).toEqual(['pb_B099']);
    expect(kartenIn(t)).toBe(3);
  });

  it('Duplikat-Zähler und ORG/DUP-Abzeichen kommen aus ALLEN Profilen, auch wenn die Kopie erst später gezeichnet wird', () => {
    const t = boot();
    daten(t, 100);
    evalIn(t.ctx, `
      PROFILES['Kleid - B000'] = { items: [{ group: 'G', asset: '1' }] };
      PROFILES['Kleid - B099 (old)'] = { items: [{ group: 'G', asset: '1' }] };
    `);
    t.ctx.renderProfileList();
    expect(platzhalter(t)).not.toBeNull();                       // die (old)-Kopie ist noch nicht gezeichnet …
    expect(t.liste.innerHTML).not.toContain('>DUP<');
    expect(t.dupKnopf.textContent).toMatch(/1 \(old\)\/v2-Duplikat entfernen/);   // … und wird trotzdem gezählt
    expect(t.dupKnopf.style.display).toBe('');
    expect(t.liste.innerHTML).toContain('>ORG<');
    alleZeichnen(t);
    expect(t.liste.innerHTML).toContain('>DUP<');
  });
});

describe('Auf-/Zu-Zustand der Besitzer-Blöcke (_profilZu)', () => {
  it('Klick auf den Kopf pflegt Klasse UND Set; Neuzeichnen, noch nicht gezeichnete Blöcke und das Leeren des Tabs überleben', () => {
    const t = boot();
    daten(t, 100);
    t.ctx.renderProfileList();
    const b0 = bloecke(t)[0];
    expect(b0.classList.contains('open')).toBe(true);           // Standard: offen
    t.ctx.toggleProfileOwnerBlock('pb_B000');
    expect(b0.classList.contains('open')).toBe(false);
    expect(lies(t, "_profilZu.has('pb_B000')")).toBe(true);
    t.ctx.toggleProfileOwnerBlock('pb_B080');                   // noch nicht gezeichnet: nur im Set
    expect(lies(t, "_profilZu.has('pb_B080')")).toBe(true);

    t.ctx.renderProfileList();                                  // Neuzeichnen: B000 bleibt zu
    expect(bloecke(t)[0].classList.contains('open')).toBe(false);
    alleZeichnen(t);
    const nachId = (id) => t.liste.kinder.find((k) => k.id === id);
    expect(nachId('pb_B080').classList.contains('open')).toBe(false);   // erst jetzt gezeichnet, aber zugeklappt
    expect(nachId('pb_B081').classList.contains('open')).toBe(true);

    t.ctx._profilDomFreigeben();                                // Tab verlassen
    expect(lies(t, '_profilZu.size')).toBe(2);
    t.ctx.renderProfileList();                                  // Tab wieder betreten
    expect(bloecke(t)[0].classList.contains('open')).toBe(false);
    t.ctx.toggleProfileOwnerBlock('pb_B000');                   // wieder aufklappen
    expect(lies(t, "_profilZu.has('pb_B000')")).toBe(false);
    expect(bloecke(t)[0].classList.contains('open')).toBe(true);
  });

  it('Block nicht im DOM (z. B. durch den Filter ausgeblendet): kein Fehler, das Set wird trotzdem gepflegt', () => {
    const t = boot();
    daten(t, 3);
    expect(() => t.ctx.toggleProfileOwnerBlock('pb_Gibtsnicht')).not.toThrow();
    expect(lies(t, "_profilZu.has('pb_Gibtsnicht')")).toBe(true);
  });
});

describe('_profilDomFreigeben (Tab verlassen)', () => {
  it('leert die Liste und trennt die Beobachter; alle Daten, _profileKeys, Namens-Zuordnung und Bearbeiten-Modus bleiben', () => {
    const t = boot();
    daten(t, 100);
    evalIn(t.ctx, "_profileEditMode = 'P1 - B005'; PROFILE_FAVS.add('P1 - B005')");
    t.ctx.renderProfileList();
    const lazy = bildIOs(t).at(-1);
    const mehr = platzhalterIO(t);
    expect(lazy.getrennt).toBe(false);
    expect(lies(t, "_lazyImgIOs.has(document.getElementById('profileListEl'))")).toBe(true);

    t.ctx._profilDomFreigeben();
    expect(t.liste.innerHTML).toBe('');
    expect(mehr.getrennt).toBe(true);
    expect(lazy.getrennt).toBe(true);
    expect(lies(t, "_lazyImgIOs.has(document.getElementById('profileListEl'))")).toBe(false);
    // Daten unberührt
    expect(lies(t, 'Object.keys(PROFILES).length')).toBe(300);
    expect(lies(t, "PROFILE_FAVS.has('P1 - B005')")).toBe(true);
    expect(lies(t, "document.getElementById('profileListEl')._profileKeys.length")).toBe(300);
    expect(lies(t, "_profileNameMap['p_0']")).toBe('P1 - B000');
    expect(lies(t, '_profileEditMode')).toBe('P1 - B005');

    // zurück im Tab: Liste und Bearbeiten-Panel entstehen wieder
    t.ctx.renderProfileList();
    expect(bloecke(t).length).toBe(50);
    expect(t.liste.innerHTML).toContain('id="pedit_name_');
    expect(platzhalterIO(t)).toBeTruthy();
  });

  it('ohne Liste im DOM oder vor dem ersten Zeichnen: kein Fehler', () => {
    const t = boot();
    expect(() => t.ctx._profilDomFreigeben()).not.toThrow();
    t.ctx.document.getElementById = () => null;
    expect(() => t.ctx._profilDomFreigeben()).not.toThrow();
  });

  it('solange der DOM leer ist, haben die Einzel-Updates nichts zu tun (kein Neuzeichnen im versteckten Tab)', () => {
    const t = boot();
    daten(t, 100);
    t.ctx.renderProfileList();
    t.ctx._profilDomFreigeben();
    const vorher = t.liste.setzungen;
    evalIn(t.ctx, "_profileFilter = 'withshot'; PROFILE_SCREENSHOTS['P1 - B010'] = 'data:x'");
    expect(evalIn(t.ctx, "_profilBildAktualisieren('P1 - B010')")).toBe(true);
    expect(evalIn(t.ctx, "_profilFavAktualisieren('P1 - B010')")).toBe(true);
    expect(evalIn(t.ctx, "_profilKarteAusListe('P1 - B010')")).toBe(true);
    expect(t.liste.setzungen).toBe(vorher);
    // nach dem nächsten Zeichnen gilt wieder die normale Prüfung
    t.ctx.renderProfileList();
    expect(lies(t, "document.getElementById('profileListEl')._profilFrei")).toBe(false);
  });
});

describe('Neuzeichnen behält den Umfang der Ansicht', () => {
  it('bei unveränderter Ansicht fällt die Liste nicht auf die erste Portion zurück; bei geänderter Ansicht schon', () => {
    const t = boot();
    daten(t, 200);
    t.ctx.renderProfileList();
    weiter(t); weiter(t);
    expect(bloecke(t).length).toBe(150);
    t.ctx.renderProfileList();                                   // z. B. Bearbeiten-Modus geschlossen
    expect(bloecke(t).length).toBe(150);
    evalIn(t.ctx, "PROFILE_FAVS.add('P1 - B010'); _profileFilter = 'fav';");   // andere Ansicht → zurück an den Anfang
    t.ctx.renderProfileList();
    expect(bloecke(t).length).toBe(1);
    evalIn(t.ctx, "_profileFilter = 'all'");
    t.ctx.renderProfileList();
    expect(bloecke(t).length).toBe(50);
    weiter(t);
    expect(bloecke(t).length).toBe(100);
    t.eig.suche = 'p1';                                          // neue Suche → ebenfalls zurück
    t.ctx.renderProfileList();
    expect(bloecke(t).length).toBe(150);                         // 200 Besitzer × 1 Treffer: Gewicht 1 → 150 Besitzer
  });

  it('nach dem Verlassen des Tabs beginnt die Liste wieder mit der ersten Portion', () => {
    const t = boot();
    daten(t, 200);
    t.ctx.renderProfileList();
    weiter(t); weiter(t);
    t.ctx._profilDomFreigeben();
    t.ctx.renderProfileList();
    expect(bloecke(t).length).toBe(50);
  });
});

describe('Lazy-Bilder beim portionsweisen Zeichnen', () => {
  it('erstes Zeichnen: neuer Beobachter, alter wird getrennt; spätere Portionen hängen sich an denselben', () => {
    const t = boot();
    daten(t, 200);
    t.ctx.renderProfileList();
    expect(bildIOs(t).length).toBe(1);
    const erster = bildIOs(t)[0];
    weiter(t);
    expect(bildIOs(t).length).toBe(1);                           // Portion: derselbe Beobachter
    expect(erster.getrennt).toBe(false);
    t.ctx.renderProfileList();                                   // komplett neu: der alte wird abgelöst
    expect(bildIOs(t).length).toBe(2);
    expect(erster.getrennt).toBe(true);
    expect(bildIOs(t)[1].getrennt).toBe(false);
  });
});

describe('Einzel-Updates bei noch nicht gezeichneten Besitzern (die Gruppierung stammt vom Zeichnen)', () => {
  // 200 Besitzer à 3 Profile: B000–B049 gezeichnet, ab B050 erst beim Scrollen
  function liste200() {
    const t = boot();
    daten(t, 200);
    return t;
  }
  const block = (t, i) => t.liste.kinder.find((k) => k.id === 'pb_' + nm(i));

  it('gelöschtes Profil in einem noch nicht gezeichneten Besitzer: kein Neuzeichnen, später keine Karte, kein Fehler', () => {
    const t = liste200();
    t.ctx.renderProfileList();
    const vorher = t.liste.setzungen;
    t.ctx.deleteProfile('P2 - B150');
    expect(t.liste.setzungen).toBe(vorher);                      // kein Neuzeichnen
    expect(lies(t, "'P2 - B150' in PROFILES")).toBe(false);
    expect(() => alleZeichnen(t)).not.toThrow();                 // früher: p.items auf undefined → Liste hing fest
    expect(platzhalter(t)).toBeNull();                           // und die Portionen liefen bis zum Ende durch
    expect(zaehler(block(t, 150))).toBe(2);
    expect(t.liste.innerHTML).not.toContain('title="P2 - B150"');
    expect(t.liste.innerHTML).toContain('title="P1 - B150"');
  });

  it('hat ein Besitzer nach dem Löschen keine Profile mehr, entsteht kein leerer Block', () => {
    const t = liste200();
    t.ctx.renderProfileList();
    for (const n of ['P1 - B160', 'P2 - B160', 'P3 - B160']) t.ctx.deleteProfile(n);
    alleZeichnen(t);
    expect(block(t, 160)).toBeUndefined();
    expect(bloecke(t).length).toBe(199);
  });

  it('Filter "ohne Bild": ein Auto-Screenshot für ein noch nicht gezeichnetes Profil lässt es später aus der Liste', () => {
    const t = liste200();
    evalIn(t.ctx, "_profileFilter = 'noshot'");
    t.ctx.renderProfileList();
    const vorher = t.liste.setzungen;
    evalIn(t.ctx, "PROFILE_SCREENSHOTS['P2 - B170'] = 'data:x'");
    expect(evalIn(t.ctx, "_profilBildAktualisieren('P2 - B170')")).toBe(true);   // kein Neuzeichnen nötig
    expect(t.liste.setzungen).toBe(vorher);
    alleZeichnen(t);
    expect(zaehler(block(t, 170))).toBe(2);
    expect(t.liste.innerHTML).not.toContain('title="P2 - B170"');
    // dasselbe Bild später wieder entfernt: das Profil gehört wieder in die Liste ("ohne Bild")
    evalIn(t.ctx, "delete PROFILE_SCREENSHOTS['P2 - B170']");
    t.ctx.renderProfileList();
    alleZeichnen(t);
    expect(zaehler(block(t, 170))).toBe(3);
  });

  it('Filter "mit Bild": Bild eines noch nicht gezeichneten Profils entfernt oder ersetzt – entfernt: später nicht mehr in der Liste, ersetzt: kein Neuzeichnen', () => {
    const t = liste200();
    evalIn(t.ctx, "for (const k of Object.keys(PROFILES)) PROFILE_SCREENSHOTS[k] = 'data:x'; _profileFilter = 'withshot';");
    t.ctx.renderProfileList();
    expect(bloecke(t).length).toBe(50);
    const vorher = t.liste.setzungen;
    // ersetzt (Profil schon in der Liste, nur noch nicht gezeichnet): nichts zu tun – früher wäre hier ein falscher Einfüge-Versuch gelaufen
    evalIn(t.ctx, "PROFILE_SCREENSHOTS['P1 - B180'] = 'data:neu'");
    expect(evalIn(t.ctx, "_profilBildAktualisieren('P1 - B180')")).toBe(true);
    // entfernt: gehört nicht mehr in die Liste, ohne dass neu gezeichnet werden muss
    evalIn(t.ctx, "delete PROFILE_SCREENSHOTS['P2 - B180']");
    expect(evalIn(t.ctx, "_profilBildAktualisieren('P2 - B180')")).toBe(true);
    expect(t.liste.setzungen).toBe(vorher);
    alleZeichnen(t);
    expect(zaehler(block(t, 180))).toBe(2);
    expect(t.liste.innerHTML).not.toContain('title="P2 - B180"');
  });

  it('Filter "mit Bild": neues Bild für ein Profil, das noch gar nicht in der Liste steht → Neuzeichnen verlangt (Block nicht im DOM)', () => {
    const t = liste200();
    evalIn(t.ctx, "for (const k of Object.keys(PROFILES)) if (!k.endsWith('B170')) PROFILE_SCREENSHOTS[k] = 'data:x'; _profileFilter = 'withshot';");
    t.ctx.renderProfileList();
    evalIn(t.ctx, "PROFILE_SCREENSHOTS['P1 - B170'] = 'data:neu'");
    expect(evalIn(t.ctx, "_profilBildAktualisieren('P1 - B170')")).toBe(false);   // der Aufrufer zeichnet neu
    t.ctx.renderProfileList();                                                    // … und danach steht es drin
    alleZeichnen(t);
    expect(zaehler(block(t, 170))).toBe(1);
  });

  it('Bild eines noch nicht gezeichneten Profils im Filter "Alle": nichts zu tun, die Karte zeigt das Bild, sobald sie gebaut wird', () => {
    const t = liste200();
    t.ctx.renderProfileList();
    const vorher = t.liste.setzungen;
    evalIn(t.ctx, "PROFILE_SCREENSHOTS['P1 - B190'] = 'data:x'");
    expect(evalIn(t.ctx, "_profilBildAktualisieren('P1 - B190')")).toBe(true);
    expect(t.liste.setzungen).toBe(vorher);
    alleZeichnen(t);
    expect(t.liste.innerHTML).toContain('data-lk="P1 - B190"');   // Lazy-Bild statt Platzhalter-Buchstabe
    expect(t.liste.innerHTML).not.toContain('data-lk="P2 - B190"');
  });

  it('Favorit bei einer gezeichneten und bei einer noch nicht gezeichneten Karte: kein Neuzeichnen, der Stern stimmt später', () => {
    const t = liste200();
    t.ctx.renderProfileList();
    const vorher = t.liste.setzungen;
    evalIn(t.ctx, "PROFILE_FAVS.add('P1 - B010'); PROFILE_FAVS.add('P1 - B190')");
    expect(evalIn(t.ctx, "_profilFavAktualisieren('P1 - B010')")).toBe(true);   // gezeichnet
    expect(evalIn(t.ctx, "_profilFavAktualisieren('P1 - B190')")).toBe(true);   // noch nicht gezeichnet
    expect(t.liste.setzungen).toBe(vorher);
    alleZeichnen(t);
    expect(t.liste.innerHTML).toContain('class="pc-fav on" data-pkey="570"');   // P1 - B190: erst jetzt gebaut, Stern gleich richtig
  });

  it('Filter "Favoriten": Karte nicht im DOM → komplett neu zeichnen (wie bisher)', () => {
    const t = liste200();
    evalIn(t.ctx, "for (let i = 0; i < 200; i++) PROFILE_FAVS.add('P1 - B' + String(i).padStart(3, '0')); _profileFilter = 'fav';");
    t.ctx.renderProfileList();
    evalIn(t.ctx, "PROFILE_FAVS.delete('P1 - B190')");
    expect(evalIn(t.ctx, "_profilFavAktualisieren('P1 - B190')")).toBe(false);
  });
});

describe('Leere Liste', () => {
  it('Leermeldung; Platzhalter-Beobachter und Lazy-Beobachter werden gelöst, die Daten (keine) bleiben unberührt', () => {
    const t = boot();
    daten(t, 100);
    t.ctx.renderProfileList();
    const mehr = platzhalterIO(t), lazy = bildIOs(t).at(-1);
    evalIn(t.ctx, "_profileFilter = 'fav'");                     // keine Favoriten → leer
    t.ctx.renderProfileList();
    expect(t.liste.roh).toContain('Noch keine Profile gespeichert');
    expect(t.liste.kinder.length).toBe(0);                       // keine Blöcke, kein Platzhalter mehr
    expect(mehr.getrennt).toBe(true);
    expect(lazy.getrennt).toBe(true);
    expect(lies(t, "document.getElementById('profileListEl')._profileKeys")).toEqual([]);
    expect(lies(t, 'Object.keys(PROFILES).length')).toBe(300);
  });
});
