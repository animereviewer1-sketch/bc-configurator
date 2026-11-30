import { describe, it, expect, vi } from 'vitest';
import vm from 'node:vm';
import { loadScript, evalIn, dispatchMessage, makeElementStub } from './helpers/loadScript.js';

// Craft & Curse: "🪄 Code" bei verbuggten Curses – Outfitcode von LSCG abfangen, Curse-Item nur ablegen, wenn es noch
// getragen wird, und den Code anziehen, ohne sonst etwas abzulegen.

const KEY = '5:Collar:Cursed Band';
const EINTRAG = {
  ItemName: 'Collar', CraftName: 'Cursed Band', Gruppe: 'ItemNeck', Besitzer: { Nummer: 5, Name: 'Mia' }, Farbe: '#fff',
  Craft: { Name: 'Cursed Band', Item: 'Collar', MemberNumber: 5 },
};

function boot() {
  const opener = { closed: false, postMessage: vi.fn() };
  const els = {};
  const ctx = loadScript(['items.js', 'outfit-import.js'], { opener, setTimeout: () => 0, clearTimeout: () => {} });
  ctx.document.getElementById = (id) => (els[id] ||= makeElementStub());
  // Platzhalter-Kompression: der Test braucht nur eine umkehrbare Abbildung im erlaubten Zeichensatz
  ctx.LZString = {
    compressToBase64: (s) => Buffer.from(s, 'utf8').toString('base64'),
    decompressFromBase64: (s) => Buffer.from(s, 'base64').toString('utf8'),
  };
  dispatchMessage(ctx, { app: 'BCKonfigurator', type: 'PONG' }, { origin: 'https://bc.test', source: opener });
  opener.postMessage.mockClear();
  evalIn(ctx, `CURSE_DB['${KEY}'] = ${JSON.stringify(EINTRAG)};`);
  const execs = () => opener.postMessage.mock.calls.map((c) => c[0]).filter((m) => m.type === 'EXEC').map((m) => m.code);
  const antwort = (d) => dispatchMessage(ctx, { app: 'BCKonfigurator', type: 'CURSE_OUTFIT_DATA', ...d }, { origin: 'https://bc.test', source: opener });
  return { ctx, execs, antwort, packe: (v) => ctx.LZString.compressToBase64(JSON.stringify(v)) };
}

// Nachgebautes Spiel: LSCG-Einstellungen, getragene Items, console.debug, Timer von Hand
function spiel({ lscg = { enabled: true, Vulnerable: true, Allowed: 'Self' }, anlegen = true } = {}) {
  const gesendet = [], entfernt = [], timer = [], debug = [];
  const item = (name, group, craft) => ({ Asset: { Name: name, Group: { Name: group } }, Craft: craft });
  const Player = { LSCG: { CursedItemModule: lscg }, Appearance: [item('Shirt', 'Cloth')] };
  const orig = (...a) => debug.push(a);
  const g = {
    Player, console: { debug: orig, warn: () => {} },
    setTimeout: (fn, ms) => timer.push({ fn, ms }), clearTimeout: () => {},
    InventoryRemove: (C, group) => { entfernt.push(group); C.Appearance = C.Appearance.filter((i) => i.Asset.Group.Name !== group); },
    CharacterRefresh: () => {}, ChatRoomCharacterUpdate: () => {},
    CurseScanner: { injectEntry: () => {}, wear: vi.fn(() => { if (anlegen) Player.Appearance.push(item('Collar', 'ItemNeck', { ...EINTRAG.Craft })); return { ok: true }; }) },
    __BCK_popupRef: { postMessage: (m) => gesendet.push(m) },
  };
  g.window = g;
  vm.createContext(g);
  const antwortLog = (sender, wert) => g.console.debug(`Receiving cursed item response: ${sender} -- ` + JSON.stringify({ args: [{ name: 'item', value: wert }] }));
  return { g, gesendet, entfernt, timer, debug, orig, antwortLog, item };
}

const ITEM = { ItemName: 'Cursed Band', CurseName: 'Band', OutfitCode: 'abc' };

function starte(s, nurKopieren) {
  const t = boot();
  t.ctx.curseOutfitHolen(KEY, nurKopieren);
  vm.runInContext(t.execs()[0], s.g);
  return t;
}

describe('Spiel-Tab', () => {
  it('ohne Vulnerable: Hinweis, nichts angelegt, console.debug unverändert', () => {
    const s = spiel({ lscg: { enabled: true, Vulnerable: false, Allowed: 'Public' } });
    starte(s);
    expect(s.gesendet[0].err).toMatch(/Vulnerable/);
    expect(s.g.CurseScanner.wear).not.toHaveBeenCalled();
    expect(s.g.console.debug).toBe(s.orig);
  });

  it('„Allowed crafter“ auf Everyone: läuft wie gewohnt', () => {
    const s = spiel({ lscg: { enabled: true, Vulnerable: true, Allowed: 'Public' } });
    starte(s);
    s.antwortLog(5, ITEM);
    expect(s.gesendet[0]).toMatchObject({ code: 'abc', abgelegt: true });
  });

  it('Code wird aufbereitet: ohne Ober-/Unterkörper, Standardfarbe nur für ungecraftete Teile ohne Farbe', () => {
    const s = spiel();
    s.g.LZString = { decompressFromBase64: (x) => x, compressToBase64: (x) => x };
    s.g.AssetGet = () => ({ DefaultColor: ['#123456'] });
    starte(s);
    s.antwortLog(5, { ...ITEM, OutfitCode: JSON.stringify([
      { Group: 'BodyUpper', Name: 'A' }, { Group: 'BodyLower', Name: 'B' },
      { Group: 'Cloth', Name: 'C', Color: 'Default' }, { Group: 'Hat', Name: 'D', Color: '#fff' },
      { Group: 'Shoes', Name: 'E', Craft: { Name: 'x' } },
    ]) });
    expect(JSON.parse(s.gesendet[0].code)).toEqual([
      { Group: 'Cloth', Name: 'C', Color: ['#123456'] }, { Group: 'Hat', Name: 'D', Color: '#fff' },
      { Group: 'Shoes', Name: 'E', Craft: { Name: 'x' } },
    ]);
  });

  it('Antwort verpasst, Curse läuft inzwischen: bei Zeitablauf kommt der Code aus LSCG', () => {
    const s = spiel();
    s.g.LZString = { decompressFromBase64: (x) => x };
    starte(s);
    s.g.Player.LSCG.StateModule = { states: [{ type: 'cursed-item', extensions: {
      outfits: JSON.stringify([{ Crafter: 5, ItemName: 'Cursed Band', CurseName: 'Band', OutfitCode: 'spaet' }]) } }] };
    s.timer.find((t) => t.ms === 25000).fn();
    expect(s.gesendet[0]).toMatchObject({ code: 'spaet', abgelegt: true });
  });

  it('legt das Item an, fängt die passende Antwort ab, legt das Curse-Item ab und räumt auf', () => {
    const s = spiel();
    starte(s);
    expect(s.g.CurseScanner.wear).toHaveBeenCalledTimes(1);
    s.antwortLog(99, ITEM);                                    // anderer Hersteller
    s.antwortLog(5, { ...ITEM, ItemName: 'Anderes Item' });    // anderer Curse
    expect(s.gesendet).toHaveLength(0);
    s.antwortLog(5, ITEM);
    expect(s.entfernt).toEqual(['ItemNeck']);
    expect(s.gesendet[0]).toMatchObject({ code: 'abc', abgelegt: true });
    expect(s.g.console.debug).toBe(s.orig);
    expect(s.debug).toHaveLength(3);                           // jede Meldung wird weitergereicht
  });

  it('Curse-Item nicht mehr getragen: nichts wird abgelegt', () => {
    const s = spiel();
    starte(s);
    s.g.Player.Appearance = [s.item('Collar', 'ItemNeck', { Name: 'Anderes Halsband', MemberNumber: 5 })];
    s.antwortLog(5, ITEM);
    expect(s.entfernt).toEqual([]);
    expect(s.gesendet[0]).toMatchObject({ code: 'abc', abgelegt: false });
  });

  it('nur kopieren, Curse läuft schon: nichts wird abgelegt oder angelegt', () => {
    const s = spiel();
    s.g.LZString = { decompressFromBase64: (x) => x };
    s.g.Player.LSCG.StateModule = { states: [{ type: 'cursed-item', extensions: {
      outfits: JSON.stringify([{ Crafter: 5, ItemName: 'Cursed Band', CurseName: 'Band', OutfitCode: 'aktiv' }]) } }] };
    s.g.Player.Appearance.push(s.item('Collar', 'ItemNeck', { ...EINTRAG.Craft }));
    starte(s, true);
    expect(s.gesendet[0]).toMatchObject({ code: 'aktiv', abgelegt: false });
    expect(s.entfernt).toEqual([]);
    expect(s.g.CurseScanner.wear).not.toHaveBeenCalled();
  });

  it('nur kopieren: das dafür angelegte Item geht wieder ab, das vorherige kommt zurück', () => {
    const s = spiel();
    s.g.Player.Appearance.push(s.item('Halsband', 'ItemNeck'));
    s.g.CurseScanner.wear = () => {
      s.g.Player.Appearance = s.g.Player.Appearance.filter((i) => i.Asset.Group.Name !== 'ItemNeck');
      s.g.Player.Appearance.push(s.item('Collar', 'ItemNeck', { ...EINTRAG.Craft }));
      return { ok: true };
    };
    starte(s, true);
    s.antwortLog(5, ITEM);
    expect(s.g.Player.Appearance.map((i) => i.Asset.Name)).toEqual(['Shirt', 'Halsband']);
  });

  it('Curse hängt schon aktiv in LSCG: Code direkt von dort, Item ablegen, nichts neu anlegen', () => {
    const s = spiel();
    s.g.LZString = { decompressFromBase64: (x) => x };
    s.g.Player.LSCG.StateModule = { states: [{ type: 'cursed-item', extensions: {
      outfits: JSON.stringify([{ Crafter: 5, ItemName: 'Cursed Band', CurseName: 'Band', OutfitCode: 'aktiv' }]) } }] };
    s.g.Player.Appearance.push(s.item('Collar', 'ItemNeck', { ...EINTRAG.Craft }));
    starte(s);
    expect(s.gesendet[0]).toMatchObject({ code: 'aktiv', abgelegt: true });
    expect(s.g.CurseScanner.wear).not.toHaveBeenCalled();
    expect(s.g.console.debug).toBe(s.orig);
  });

  it('keine Antwort: Zeitüberschreitung meldet sich und stellt console.debug wieder her', () => {
    const s = spiel();
    starte(s);
    s.timer.find((t) => t.ms === 25000).fn();
    expect(s.gesendet[0].err).toMatch(/Keine Antwort/);
    expect(s.g.console.debug).toBe(s.orig);
    expect(s.entfernt).toEqual([]);
  });

  it('Item lässt sich nicht anlegen: Fehler statt Warten', () => {
    const s = spiel({ anlegen: false });
    starte(s);
    expect(s.gesendet[0].err).toMatch(/nicht anlegen/);
    expect(s.g.console.debug).toBe(s.orig);
  });
});

describe('Tool', () => {
  const lauf = () => { const t = boot(); t.ctx.curseOutfitHolen(KEY); return { ...t, reqId: evalIn(t.ctx, '_pendingCurseOutfit.reqId') }; };

  it('zieht den Code ergänzend an und lässt das Curse-Item selbst weg', () => {
    const t = lauf();
    const code = t.packe([{ Group: 'ItemArms', Name: 'Rope' }, { Group: 'ItemNeck', Name: 'Collar', Craft: EINTRAG.Craft }]);
    t.antwort({ reqId: t.reqId, code, abgelegt: true });
    const exec = t.execs()[1];
    expect(exec).toContain('"Rope"');
    expect(exec).not.toContain('"Collar"');
    expect(exec).toContain('if (true) {');
    expect(() => new Function(exec)).not.toThrow();
  });

  it('JavaScript statt Item-Liste wird nie ausgeführt', () => {
    for (const code of ['alert(1)', Buffer.from(JSON.stringify('alert(1)')).toString('base64')]) {
      const t = lauf();
      t.antwort({ reqId: t.reqId, code });
      expect(t.execs()).toHaveLength(1);
    }
  });

  it('fremde reqId wird ignoriert', () => {
    const t = lauf();
    t.antwort({ reqId: 'falsch', code: t.packe([{ Group: 'ItemArms', Name: 'Rope' }]) });
    expect(t.execs()).toHaveLength(1);
  });

  it('der normale Run-Knopf ersetzt weiterhin das ganze Outfit', () => {
    const t = boot();
    expect(t.ctx._oiBuildExecCode(t.packe([{ Group: 'ItemArms', Name: 'Rope' }]))).toContain('if (false) {');
  });
});
