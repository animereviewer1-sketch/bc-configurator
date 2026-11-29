import { describe, it, expect } from 'vitest';
import LZString from 'lz-string';
import { loadScript, evalIn } from './helpers/loadScript.js';

// Standard-Haare: einmalige Bereinigung eingeschriebener Standard-Frisuren und der Haar-Rückfall beim Anwenden.

const HELL = ['#D2CDCC', '#D2CDCC', '#D2CDCC'];
const STD1 = {
  HairFront: { name: 'HairFront58', colors: ['#FFFFFF', '#FFFFFF', '#FFFFFF'], property: null },
  HairBack: { name: 'HairNone', colors: 'Default', property: null },
  '新前发_Luzi': { name: '前发27', colors: ['Default', 'Default'], property: null },
};
const STD2 = {
  HairBack: { name: 'HairNone', colors: ['Default'], property: null },
  Mouth: { name: 'Regular', colors: ['#904850', '#904850'], property: null },
  HairFront: { name: 'HairFront58', colors: HELL, property: { ScaleX: 0.01 } },
  '新前发_Luzi': { name: '前发34B', colors: ['#D2CDCC', '#D2CDCC'], property: null },
};

const teil = (group, asset, colors, property = null) => ({ group, asset, colors, property });
const frisur = () => [
  teil('HairBack', 'HairNone', ['Default']),
  teil('Mouth', 'Regular', ['#904850', '#904850']),
  teil('HairFront', 'HairFront58', HELL, { ScaleX: 0.01 }),
  teil('新前发_Luzi', '前发34B', ['#D2CDCC', '#D2CDCC']),
  teil('Cloth', 'Dress', ['#000000']),
];
const kopie = (x) => JSON.parse(JSON.stringify(x));

function boot(profile, looks = [STD1, STD2, {}]) {
  const ctx = loadScript(['items.js'], { LZString });
  ctx.__db = new Map(); ctx.__m = []; ctx.__kaputt = new Set();
  evalIn(ctx, `
    showStatus = function (m) { __m.push(m); };
    renderProfileList = function () {};
    idbGetStreng = async function (k) { return __db.has(k) ? JSON.parse(__db.get(k)) : null; };
    idbSet = async function (k, v) { if (__kaputt.has(k)) return false; __db.set(k, JSON.stringify(v)); return true; };
    DEFAULT_LOOKS = ${JSON.stringify(looks)};
    PROFILES = ${JSON.stringify(profile)};
  `);
  return {
    ctx,
    lauf: () => evalIn(ctx, '_standardHaareEinmaligBereinigen()'),
    profile: () => JSON.parse(evalIn(ctx, 'JSON.stringify(PROFILES)')),
    db: (k) => (ctx.__db.has(k) ? JSON.parse(ctx.__db.get(k)) : null),
  };
}
const SICHERUNG = 'BC_PROFIL_HAARE_SICHERUNG_v1';

describe('Einmalige Bereinigung eingeschriebener Standard-Frisuren', () => {
  const bestand = () => ({
    'Keo - Meo': { name: 'Keo - Meo', date: '29.11.2026', items: frisur() },
    // dasselbe Modell in anderer Farbe: ein eigener Look
    'Bimbo': { name: 'Bimbo', items: [teil('HairBack', 'HairNone', ['Default']), teil('HairFront', 'HairFront2b', ['#81b1e7']), teil('新前发_Luzi', '前发34B', ['Default', 'Default'])] },
    // alte Profile mit nur einem Standard-Teil in Standardfarbe
    'Alt': { name: 'Alt', items: [teil('新前发_Luzi', '前发27', ['Default', 'Default']), teil('Cloth', 'Dress', ['#fff'])] },
    'Teilweise': { name: 'Teilweise', items: [teil('HairFront', 'HairFront1', ['#DED14C']), teil('新前发_Luzi', '前发34B', ['#D2CDCC', '#D2CDCC'])] },
  });

  it('nimmt nur komplette Standard-Frisuren heraus; Körper, Kleidung und andere Profile bleiben', async () => {
    const t = boot(bestand());
    expect(await t.lauf()).toBe(1);
    const p = t.profile();
    expect(p['Keo - Meo'].items.map((i) => i.group)).toEqual(['Mouth', 'Cloth']);
    expect([...p['Keo - Meo'].keepHairGroups].sort()).toEqual(['HairBack', 'HairFront', '新前发_Luzi']);
    expect(p['Keo - Meo'].date).toBe('29.11.2026');
    for (const n of ['Bimbo', 'Alt', 'Teilweise']) expect(p[n]).toEqual(bestand()[n]);
    expect(t.db('BC_PROFILES_v12')).toEqual(p);
  });

  it('sichert die Originale und läuft nur einmal', async () => {
    const t = boot(bestand());
    await t.lauf();
    expect(t.db(SICHERUNG).fertig).toBe(true);
    expect(t.db(SICHERUNG).profile).toEqual({ 'Keo - Meo': { items: frisur(), keepHairGroups: null } });
    evalIn(t.ctx, `PROFILES.Neu = { name: 'Neu', items: ${JSON.stringify(frisur())} }`);
    expect(await t.lauf()).toBe(0);
    expect(t.profile().Neu.items.length).toBe(5);
  });

  it('ohne gelungene Sicherung wird nichts verändert', async () => {
    const t = boot(bestand());
    t.ctx.__kaputt.add(SICHERUNG);
    expect(await t.lauf()).toBe(0);
    expect(t.profile()).toEqual(bestand());
    expect(t.db('BC_PROFILES_v12')).toBeNull();
  });

  it('scheitert das Speichern, bleibt sie offen und das erste Original erhalten', async () => {
    const t = boot(bestand());
    t.ctx.__kaputt.add('BC_PROFILES_v12');
    expect(await t.lauf()).toBe(0);
    expect(t.db(SICHERUNG).fertig).toBe(false);
    t.ctx.__kaputt.clear();
    evalIn(t.ctx, `PROFILES = ${JSON.stringify(bestand())}`);   // Neustart: Bestand wie vorher
    expect(await t.lauf()).toBe(1);
    expect(t.db(SICHERUNG).profile['Keo - Meo'].items).toEqual(frisur());
  });

  it('ohne passende Standards passiert nichts und es wird nichts abgehakt', async () => {
    const nurNone = { HairBack: { name: 'HairNone', colors: ['#ffffff'] }, '新前发_Luzi': { name: '前发27', colors: 'Default' } };
    const profile = { A: { name: 'A', items: [teil('HairBack', 'HairNone', ['#ffffff']), teil('新前发_Luzi', '前发27', ['Default'])] } };
    for (const looks of [[{}, {}, {}], [nurNone, {}, {}]]) {
      const t = boot(profile, looks);
      expect(await t.lauf()).toBe(0);
      expect(t.profile()).toEqual(profile);
      expect(t.db(SICHERUNG)).toBeNull();
    }
  });
});

describe('Haar-Rückfall beim Anwenden auf dich', () => {
  // Führt den erzeugten Code in einem nachgestellten Spiel aus; HairFront/HairBack sind dort Pflichtgruppen
  function anwenden(outfit, keep, getragen) {
    const t = boot({});
    const code = evalIn(t.ctx, `OUTFIT = ${JSON.stringify(outfit)}; _outfitTargetNum = null; _currentProfileKeepHairGroups = ${JSON.stringify(keep)}; _outfitCodeBauen({})`);
    const asset = (g, n) => ({ Asset: { Name: n, Group: { Name: g, AllowNone: !/^Hair(Front|Back)$/.test(g) } }, Property: {} });
    const Player = { Appearance: getragen.map(([g, n]) => asset(g, n)) };
    const hole = (c, g) => c.Appearance.find((i) => i.Asset.Group.Name === g) || null;
    const trage = (c, n, g) => { c.Appearance = c.Appearance.filter((i) => i.Asset.Group.Name !== g); c.Appearance.push(asset(g, n)); };
    new Function('Player', 'InventoryGet', 'InventoryWear', 'CharacterRefresh', 'setTimeout', code)(Player, hole, trage, () => {}, () => {});
    return Object.fromEntries(Player.Appearance.map((i) => [i.Asset.Group.Name, i.Asset.Name]));
  }
  const eigen = [teil('HairFront', 'HairFront1', ['#DED14C']), teil('HairBack', 'HairBack26', ['#CCC500'])];
  const standardAn = [['HairFront', 'HairFront58'], ['HairBack', 'HairNone'], ['新前发_Luzi', '前发34B']];

  it('ein Outfit mit eigenen Haaren bekommt kein Standard-Haar obendrauf', () => {
    expect(anwenden(eigen, [], standardAn)).toEqual({ HairFront: 'HairFront1', HairBack: 'HairBack26' });
  });

  it('beim Speichern herausgefallene Gruppen kommen weiter zurück', () => {
    expect(anwenden(eigen, ['新前发_Luzi'], standardAn)['新前发_Luzi']).toBe('前发34B');
    expect(anwenden(eigen, ['新前发_Luzi'], [])['新前发_Luzi']).toBe('前发27');
  });

  it('ein Outfit ohne eigene Haare bekommt das Standard-Haar wie bisher', () => {
    expect(anwenden([teil('Cloth', 'Dress', ['#fff'])], [], standardAn)['新前发_Luzi']).toBe('前发34B');
  });
});
