import { describe, it, expect, vi } from 'vitest';
import vm from 'node:vm';
import { loadScript, evalIn, dispatchMessage, makeElementStub } from './helpers/loadScript.js';

// Craft & Curse: nach dem Anziehen alle 5 s nachsehen, ob alles sitzt, sonst erneut anziehen. Dazu der 📋-Knopf.

const KEY = '5:Collar:Cursed Band';
const EINTRAG = {
  ItemName: 'Collar', CraftName: 'Cursed Band', Gruppe: 'ItemNeck', IstCursed: true, Besitzer: { Nummer: 5, Name: 'Mia' }, Farbe: '#fff',
  Craft: { Name: 'Cursed Band', Item: 'Collar', MemberNumber: 5 },
};

function boot() {
  const opener = { closed: false, postMessage: vi.fn() };
  const els = {};
  const timer = [];
  const ctx = loadScript(['items.js', 'outfit-import.js'], { opener, setTimeout: (fn, ms) => timer.push({ fn, ms }), clearTimeout: () => {} });
  ctx.document.getElementById = (id) => (els[id] ||= makeElementStub());
  ctx.LZString = {
    compressToBase64: (s) => Buffer.from(s, 'utf8').toString('base64'),
    decompressFromBase64: (s) => Buffer.from(s, 'base64').toString('utf8'),
  };
  const send = (d) => dispatchMessage(ctx, { app: 'BCKonfigurator', ...d }, { origin: 'https://bc.test', source: opener });
  send({ type: 'PONG' });
  evalIn(ctx, `CURSE_DB['${KEY}'] = ${JSON.stringify(EINTRAG)};`);
  opener.postMessage.mockClear();
  timer.length = 0;
  const msgs = () => opener.postMessage.mock.calls.map((c) => c[0]).filter((m) => m.type === 'EXEC' || m.type === 'WEAR_CURSE');
  const w = () => evalIn(ctx, '_curseWaechter');
  const antwort = (d) => send({ type: 'CURSE_PRUEF_DATA', reqId: w().id, bekannt: true, fehlt: [], fremd: [], itemDa: false, ...d });
  // den jüngsten 5-s-Timer auslösen
  const tick = () => timer.filter((t) => t.ms === 5000).pop().fn();
  const packe = (v) => ctx.LZString.compressToBase64(JSON.stringify(v));
  return { ctx, send, msgs, w, antwort, tick, packe, opener };
}

const starte = (t, extra = {}) => {
  const anwenden = vi.fn(() => true);
  t.ctx.__plan = { name: 'Test', soll: [['Cloth', 'Dress']], anwenden, ...extra };
  evalIn(t.ctx, '_curseWaechterStart(__plan)');
  return anwenden;
};

describe('Ablauf', () => {
  it('prüft erst nach 5 s; sitzt alles, ist Schluss', () => {
    const t = boot();
    const an = starte(t);
    expect(t.msgs()).toHaveLength(0);
    t.tick();
    expect(t.msgs()).toHaveLength(1);
    t.antwort({});
    expect(an).not.toHaveBeenCalled();
    expect(t.w()).toBe(null);
  });

  it('fehlt etwas: erneut anziehen und wieder 5 s warten, höchstens 5-mal', () => {
    const t = boot();
    const an = starte(t);
    for (let i = 0; i < 6; i++) { t.tick(); t.antwort({ fehlt: ['Dress'] }); }
    expect(an).toHaveBeenCalledTimes(5);
    expect(t.w()).toBe(null);
  });

  it('💾 Profil beendet die Prüfung', () => {
    const t = boot();
    starte(t);
    t.ctx.prompt = () => null;
    t.ctx.curseSaveAsProfile(KEY);
    expect(t.w()).toBe(null);
  });

  it('eine andere sichtbare Aktion im Spiel (z. B. Safewort) beendet sie, stille Hintergrund-Befehle nicht', () => {
    const t = boot();
    starte(t);
    evalIn(t.ctx, "bcSend({ type: 'EXEC', code: '1' }, true)");
    expect(t.w()).not.toBe(null);
    t.ctx.curseSafewordItem();
    expect(t.w()).toBe(null);
  });

  it('Befehle an laufende Bots beenden die Prüfung nicht', () => {
    const t = boot();
    starte(t);
    evalIn(t.ctx, `bcSend({ type: 'EXEC', code: "window['_BCBot_x']&&window['_BCBot_x'].stop();" })`);
    expect(t.w()).not.toBe(null);
  });

  it('während einer Aufnahme wird nicht geprüft', () => {
    const t = boot();
    starte(t);
    evalIn(t.ctx, '_osCaptureRunning = true');
    t.tick();
    expect(t.msgs()).toHaveLength(0);
    expect(t.w()).not.toBe(null);
  });

  it('👤: legt den Curse an und prüft; ohne bekannten Code wird erst gewartet, dann bei fehlendem Item neu angelegt', () => {
    const t = boot();
    evalIn(t.ctx, "_preCurseSnapshotCode = 'aktiv'");
    t.ctx.wearCurse(KEY, null);
    expect(t.msgs().map((m) => m.type)).toEqual(['EXEC', 'WEAR_CURSE']);   // erst mitlesen, dann anlegen
    t.tick(); t.antwort({ bekannt: false, itemDa: true });
    expect(t.msgs().filter((m) => m.type === 'WEAR_CURSE')).toHaveLength(1);
    t.tick(); t.antwort({ bekannt: false, itemDa: false });
    expect(t.msgs().filter((m) => m.type === 'WEAR_CURSE')).toHaveLength(2);
    expect(t.w()).not.toBe(null);
  });

  it('👤: mit bekanntem Code werden fehlende Teile direkt angezogen', () => {
    const t = boot();
    evalIn(t.ctx, "_preCurseSnapshotCode = 'aktiv'");
    t.ctx.wearCurse(KEY, null);
    t.tick();
    t.antwort({ fehlt: ['Rope'], code: t.packe([{ Group: 'ItemArms', Name: 'Rope' }]), soll: [['ItemArms', 'Rope']] });
    expect(t.msgs().at(-1).code).toContain('"Rope"');
    expect(t.msgs().filter((m) => m.type === 'WEAR_CURSE')).toHaveLength(1);
  });

  it('👤 auf andere Spieler wird nicht nachgeprüft', () => {
    const t = boot();
    evalIn(t.ctx, "_preCurseSnapshotCode = 'aktiv'");
    t.ctx.wearCurse(KEY, 77);
    expect(t.w()).toBe(null);
  });

  it('Ursprung: gilt immer dir, auch wenn im Outfit-Tab ein anderer Spieler gewählt ist, und wird nachgeprüft', () => {
    const t = boot();
    evalIn(t.ctx, `CACHE = { Cloth: { Dress: {} } }; _outfitTargetNum = 55; _preCurseSnapshotCode = 'x';
      PROFILES['__ursprung_temp__'] = { _temp: true, items: [{ group: 'Cloth', asset: 'Dress', colors: ['#fff'] }] };
      _autoOutfitCode = () => {};`);
    t.ctx.curseRestoreUrsprung();
    const code = t.msgs().at(-1).code;
    expect(code).toContain('const TARGET = Player;');
    expect(evalIn(t.ctx, '_outfitTargetNum')).toBe(55);
    expect(t.w()).toMatchObject({ ganz: true, soll: [['Cloth', 'Dress']] });
  });

  it('Ursprung ohne Item-Cache: nichts senden, Sicherung behalten', () => {
    const t = boot();
    evalIn(t.ctx, `CACHE = {}; _preCurseSnapshotCode = 'x'; PROFILES['__ursprung_temp__'] = { _temp: true, items: [] };`);
    t.ctx.curseRestoreUrsprung();
    expect(t.msgs()).toHaveLength(0);
    expect(evalIn(t.ctx, "!!PROFILES['__ursprung_temp__']")).toBe(true);
  });
});

describe('Schieberegler „Nachprüfen“', () => {
  const speicher = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); } }; };

  it('Standard an; Ausschalten beendet die laufende Prüfung und verhindert neue; Einschalten wirkt wieder', () => {
    const t = boot();
    t.ctx.localStorage = speicher();
    expect(t.ctx.curseNachpruefenAn()).toBe(true);
    starte(t);
    t.ctx.curseNachpruefenUmschalten();
    expect(t.w()).toBe(null);
    starte(t);
    expect(t.w()).toBe(null);
    t.ctx.curseNachpruefenUmschalten();
    starte(t);
    expect(t.w()).not.toBe(null);
  });

  it('aus: 👤 legt nur an, ohne mitzulesen', () => {
    const t = boot();
    t.ctx.localStorage = speicher();
    t.ctx.curseNachpruefenUmschalten();
    evalIn(t.ctx, "_preCurseSnapshotCode = 'aktiv'");
    t.ctx.wearCurse(KEY, null);
    expect(t.msgs().map((m) => m.type)).toEqual(['WEAR_CURSE']);
  });
});

describe('📋 Outfitcode kopieren', () => {
  it('kopiert den Code und zieht nichts an', () => {
    const t = boot();
    const writeText = vi.fn(() => Promise.resolve());
    t.ctx.navigator = { clipboard: { writeText } };
    t.ctx.curseOutfitHolen(KEY, true);
    const code = t.packe([{ Group: 'ItemArms', Name: 'Rope' }]);
    t.send({ type: 'CURSE_OUTFIT_DATA', reqId: evalIn(t.ctx, '_pendingCurseOutfit.reqId'), code });
    expect(writeText).toHaveBeenCalledWith(code);
    expect(t.msgs()).toHaveLength(1);
    expect(t.w()).toBe(null);
  });
});

describe('Spiel-Tab: Vergleich', () => {
  function pruefe(cfg, appearance, player = {}) {
    const gesendet = [];
    const gruppen = {
      Cloth: { Category: 'Appearance', Clothing: true, AllowNone: true }, ItemArms: { Category: 'Item', AllowNone: true },
      HairFront: { Category: 'Appearance', Clothing: false, AllowNone: true },
    };
    const g = {
      Player: { Appearance: appearance.map(([gr, n, craft]) => ({ Asset: { Name: n, Group: { Name: gr, ...gruppen[gr] } }, Craft: craft })), ...player },
      AssetGet: (f, gr, n) => (n === 'Unbekannt' ? null : { Group: gruppen[gr] }),
      window: { __BCK_popupRef: { postMessage: (m) => gesendet.push(m) } },
      console: { warn: () => {} },
    };
    vm.createContext(g);
    const { ctx } = boot();
    vm.runInContext('(' + evalIn(ctx, '_curseOutfitPruefLogik.toString()') + ')(' + JSON.stringify(cfg) + ')', g);
    return gesendet[0];
  }

  it('meldet Fehlendes; Haare und unbekannte Teile zählen nicht', () => {
    const r = pruefe({ soll: [['Cloth', 'Dress'], ['ItemArms', 'Rope'], ['HairFront', 'H'], ['ItemArms', 'Unbekannt']] }, [['Cloth', 'Dress']]);
    expect(r.fehlt).toEqual(['Rope']);
    expect(r.fremd).toEqual([]);
  });

  it('beim ganzen Outfit zählt auch Übriggebliebenes', () => {
    const r = pruefe({ soll: [['Cloth', 'Dress']], ganz: true }, [['Cloth', 'Dress'], ['ItemArms', 'Rope'], ['HairFront', 'H']]);
    expect(r.fremd).toEqual(['Rope']);
  });

  it('LSCG „Vulnerable“ aus: Abbruch statt Nachziehen', () => {
    const r = pruefe({ soll: [], curse: { craftName: 'x', hersteller: 5 } }, [], { LSCG: { CursedItemModule: { Vulnerable: false } } });
    expect(r.abbruch).toMatch(/Vulnerable/);
  });
});
