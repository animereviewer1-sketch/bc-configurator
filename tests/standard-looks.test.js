import { describe, it, expect } from 'vitest';
import LZString from 'lz-string';
import { loadScript, evalIn } from './helpers/loadScript.js';

// Bis zu drei Standard-Looks (Haare + Körper): was unverändert in einem davon steckt, zählt beim Profil-Speichern nicht.

const bundle = (haar, farbe, extra = []) => [
  { Group: 'HairFront', Name: haar, ...(farbe ? { Color: farbe } : {}) },
  { Group: 'Mouth', Name: 'Regular', ...(farbe ? { Color: farbe } : {}) },
  { Group: 'Cloth', Name: 'Dress' },
  ...extra,
];
const code = (b) => LZString.compressToBase64(JSON.stringify(b));

function boot() {
  const eingaben = [];
  const ctx = loadScript(['items.js'], { LZString, prompt: () => eingaben.shift() ?? null, confirm: () => true });
  ctx.__m = []; ctx.__s = {};
  evalIn(ctx, `
    showStatus = function (m) { __m.push(m); };
    idbSet = function (k, v) { __s[k] = JSON.parse(JSON.stringify(v)); return Promise.resolve(true); };
    DEFAULT_LOOKS = [{}, {}, {}];
  `);
  const einfuegen = async (platz, text) => { eingaben.push(text); await evalIn(ctx, `importDefaultLook(${platz})`); };
  const filtern = (items) => JSON.parse(evalIn(ctx, `JSON.stringify(_applyHairBaseline(${JSON.stringify(items)}))`));
  return { ctx, einfuegen, filtern, gespeichert: ctx.__s, meldungen: ctx.__m };
}
const teil = (group, asset, colors, rest = {}) => ({ group, asset, colors, property: null, ...rest });

describe('Standard-Looks', () => {
  it('Code einfügen übernimmt nur Haare und Körper, je Platz unter eigenem Schlüssel', async () => {
    const t = boot();
    await t.einfuegen(0, code(bundle('HairA', '#FFFFFF')));
    await t.einfuegen(2, code(bundle('HairC', null)));
    expect(Object.keys(t.gespeichert)).toEqual(['BC_DEFAULT_HAIR_v1', 'BC_DEFAULT_HAIR_3_v1']);
    expect(Object.keys(t.gespeichert.BC_DEFAULT_HAIR_v1)).toEqual(['HairFront', 'Mouth']);
  });

  it('ein unlesbarer Code ändert nichts', async () => {
    const t = boot();
    await t.einfuegen(0, 'kein code');
    await t.einfuegen(0, code([{ Group: 'Cloth', Name: 'Dress' }]));
    expect(t.gespeichert).toEqual({});
    expect(t.meldungen.filter((m) => m.startsWith('❌')).length).toBe(2);
  });

  it('jeder der drei Standards zählt nicht mit; Kleidung bleibt', async () => {
    const t = boot();
    await t.einfuegen(0, code(bundle('HairA', '#FFFFFF')));
    await t.einfuegen(1, code(bundle('HairB', '#D2CDCC')));
    await t.einfuegen(2, code(bundle('HairC', null)));
    for (const [haar, farbe] of [['HairA', '#ffffff'], ['HairB', ['#D2CDCC']], ['HairC', ['Default']]]) {
      const r = t.filtern([teil('HairFront', haar, farbe), teil('Cloth', 'Dress', ['Default'])]);
      expect(r.filteredItems.map((i) => i.group)).toEqual(['Cloth']);
      expect(r.keepHairGroups).toEqual(['HairFront']);
    }
  });

  it('verändertes Teil (Farbe, Modell oder Eigenschaft) kommt mit', async () => {
    const t = boot();
    await t.einfuegen(0, code(bundle('HairA', '#FFFFFF')));
    const r = t.filtern([
      teil('HairFront', 'HairA', '#000000'),
      teil('HairFront', 'HairB', '#FFFFFF'),
      teil('HairFront', 'HairA', '#FFFFFF', { property: { ScaleX: 2 } }),
      teil('Mouth', 'Regular', '#FFFFFF', { _bodyOnly: true, property: { OverridePriority: 5 } }),
    ]);
    expect(r.filteredItems.length).toBe(4);
  });

  it('nur ein anderer Gesichtsausdruck zählt nicht als Änderung', async () => {
    const t = boot();
    await t.einfuegen(0, code(bundle('HairA', '#FFFFFF')));
    const r = t.filtern([teil('Mouth', 'Regular', '#FFFFFF', { _bodyOnly: true, property: { Expression: 'Happy' } })]);
    expect(r.filteredItems).toEqual([]);
  });

  it('alte Standard-Haare (ohne Eigenschaften) gelten weiter nach Modell und Farbe', () => {
    const t = boot();
    evalIn(t.ctx, "DEFAULT_LOOKS[0] = { HairFront: { name: 'HairA', colors: ['#fff'] } }");
    const r = t.filtern([teil('HairFront', 'HairA', ['#fff'], { property: { ScaleX: 2 } })]);
    expect(r.keepHairGroups).toEqual(['HairFront']);
  });

  it('Rückfall nur für Haargruppen, die jeder gesetzte Standard hat', async () => {
    const t = boot();
    await t.einfuegen(0, code(bundle('HairA', null, [{ Group: 'HairExtra', Name: 'X' }])));
    await t.einfuegen(1, code(bundle('HairB', '#D2CDCC')));
    expect(JSON.parse(evalIn(t.ctx, 'JSON.stringify(_standardHaarRueckfall())'))).toEqual([['HairFront', 'HairA', null, ['HairA', 'HairB']]]);
  });

  it('Anwenden: das getragene Haar aus Standard 2 kommt zurück, nicht das aus Standard 1', async () => {
    const t = boot();
    await t.einfuegen(0, code(bundle('HairA', null, [{ Group: 'HairExtra', Name: 'X1' }])));
    await t.einfuegen(1, code(bundle('HairB', null, [{ Group: 'HairExtra', Name: 'X2' }])));
    const erzeugt = evalIn(t.ctx, "OUTFIT = [{ group: 'Cloth', asset: 'Dress', colors: ['#fff'] }]; _outfitTargetNum = null; _currentProfileKeepHairGroups = []; _outfitCodeBauen({})");
    const lauf = (getragen) => {
      const Player = { Appearance: getragen.map(([g, n]) => ({ Asset: { Name: n, Group: { Name: g, AllowNone: true } } })) };
      const hole = (c, g) => c.Appearance.find((i) => i.Asset.Group.Name === g) || null;
      const trage = (c, n, g) => c.Appearance.push({ Asset: { Name: n, Group: { Name: g } }, Property: {} });
      new Function('Player', 'InventoryGet', 'InventoryWear', 'CharacterRefresh', 'setTimeout', erzeugt)(Player, hole, trage, () => {}, () => {});
      return hole(Player, 'HairExtra').Asset.Name;
    };
    expect(lauf([['HairExtra', 'X2']])).toBe('X2');
    expect(lauf([['HairExtra', 'Fremd']])).toBe('X1');
    expect(lauf([])).toBe('X1');
  });

  it('Haarschmuck ist Kleidung und kommt in keinen Standard', async () => {
    const t = boot();
    await t.einfuegen(0, code(bundle('HairA', null, [{ Group: 'HairAccessory1', Name: 'Bow' }])));
    expect(Object.keys(t.gespeichert.BC_DEFAULT_HAIR_v1)).toEqual(['HairFront', 'Mouth']);
  });

  it('der Spiel-Loader meldet Körperteile als "koerper"', async () => {
    const t = boot();
    await evalIn(t.ctx, "_standardUebernehmen(1, [{ group: 'ModKoerper', asset: 'A', colors: 'Default', koerper: true }, { group: 'Cloth', asset: 'Dress', colors: 'Default' }])");
    expect(Object.keys(t.gespeichert.BC_DEFAULT_HAIR_2_v1)).toEqual(['ModKoerper']);
  });
});
