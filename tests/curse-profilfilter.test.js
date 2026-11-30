import { describe, it, expect, vi } from 'vitest';
import { loadScript, evalIn, makeElementStub } from './helpers/loadScript.js';

// Craft & Curse: Filter "Hat Outfit in Profile" / "Kein Outfit in Profile" – Abgleich mit dem Tab Outfit & Profile.

const eintrag = (craft, num = 5, name = 'Mia', item = 'Collar') => ({
  ItemName: item, CraftName: craft, Gruppe: 'ItemNeck', Besitzer: { Nummer: num, Name: name }, Craft: { Name: craft, MemberNumber: num },
});

function boot(eintraege) {
  const els = {};
  const ctx = loadScript(['items.js'], { setTimeout: () => 0, clearTimeout: () => {} });
  ctx.document.getElementById = (id) => (els[id] ||= makeElementStub());
  ctx.__db = Object.fromEntries(eintraege.map((e) => [e.Besitzer.Nummer + ':' + e.ItemName + ':' + e.CraftName, e]));
  evalIn(ctx, 'Object.keys(PROFILES).forEach(k => delete PROFILES[k]); CURSE_DB = __db;');
  const hat = (craft) => evalIn(ctx, `_curseProfilPruefer()(Object.values(CURSE_DB).find(e => e.CraftName === ${JSON.stringify(craft)}))`);
  const profil = (name, p = {}) => { ctx.__p = { name, items: [], ...p }; evalIn(ctx, `PROFILES[${JSON.stringify(name)}] = __p`); };
  return { ctx, hat, profil };
}

describe('Zuordnung Curse ↔ Profil', () => {
  it.each([
    'Band - Mia', 'band - MIA', 'Band - Miav2', 'Band - Mia (old)', 'Band - Mia #5', 'Band - Mia #5 (2)', 'Band - Früher #5', 'Band - #5',
  ])('Profilname „%s“ zählt', (name) => {
    const t = boot([eintrag('Band')]);
    t.profil(name);
    expect(t.hat('Band')).toBe(true);
  });

  it.each(['Band - Ada', 'Anderes - Mia', 'Band', 'Mia Outfit', 'Band - Früher #55', 'Band - Mia #55', 'Band - Mia #55 (old)'])('Profilname „%s“ zählt nicht', (name) => {
    const t = boot([eintrag('Band')]);
    t.profil(name);
    expect(t.hat('Band')).toBe(false);
  });

  it('Craft-Name mit Bindestrich und Zahl am Ende bleibt zuordenbar', () => {
    const t = boot([eintrag('Set - Teil v2')]);
    t.profil('Set - Teil v2 - Mia');
    expect(t.hat('Set - Teil v2')).toBe(true);
  });

  it('früherer Spitzname derselben Nummer aus der Datenbank zählt', () => {
    const t = boot([eintrag('Band', 5, 'Mia'), eintrag('Alt', 5, 'Mimi')]);
    t.profil('Band - Mimi');
    expect(t.hat('Band')).toBe(true);
  });

  it('der Kontoname aus dem Craft zählt auch', () => {
    const e = eintrag('Band', 5, 'Spitzname');
    e.Craft.MemberName = 'Konto';
    const t = boot([e]);
    t.profil('Band - Konto');
    expect(t.hat('Band')).toBe(true);
  });

  it('umbenannt: die gespeicherte Verknüpfung bleibt', () => {
    const t = boot([eintrag('Band')]);
    t.profil('Ganz anders', { curseKeys: ['5:Collar:Band'] });
    expect(t.hat('Band')).toBe(true);
  });

  it('Sammelprofil mit Datenbank-Item zählt; ein nur getragenes Craft-Item nicht', () => {
    const t = boot([eintrag('Band'), eintrag('Gurt')]);
    t.profil('Mia Outfit', { items: [
      { asset: 'Collar', craft: { MemberNumber: 5 }, _fromCurse: true, _craftName: 'Band' },
      { asset: 'Collar', craft: { Name: 'Gurt', MemberNumber: 5 } },
    ] });
    expect(t.hat('Band')).toBe(true);
    expect(t.hat('Gurt')).toBe(false);
  });

  it('das gesicherte Ursprungs-Outfit zählt nicht', () => {
    const t = boot([eintrag('Band')]);
    t.profil('Band - Mia', { _temp: true });
    expect(t.hat('Band')).toBe(false);
  });

  it('gelöschtes Profil: sofort wieder „kein Outfit“', () => {
    const t = boot([eintrag('Band')]);
    t.profil('Band - Mia');
    expect(t.hat('Band')).toBe(true);
    evalIn(t.ctx, "delete PROFILES['Band - Mia']");
    expect(t.hat('Band')).toBe(false);
  });

  it('ohne Verbindung gespeichert: das Profil bekommt die Verknüpfung', () => {
    const t = boot([eintrag('Band')]);
    t.ctx.prompt = vi.fn(() => 'Mein Name');
    t.ctx.curseSaveAsProfile('5:Collar:Band');
    expect(evalIn(t.ctx, "PROFILES['Mein Name'].curseKeys")).toEqual(['5:Collar:Band']);
    expect(t.hat('Band')).toBe(true);
  });
});

describe('Filter', () => {
  it('„hat“ und „kein“ schließen sich aus', () => {
    const t = boot([eintrag('Band')]);
    evalIn(t.ctx, "renderCurseTab = () => {}; _curseActiveFilters.clear(); toggleCurseFilter('hat-profil'); toggleCurseFilter('kein-profil')");
    expect(evalIn(t.ctx, '[..._curseActiveFilters]')).toEqual(['kein-profil']);
    expect(evalIn(t.ctx, "_sfNormieren({ curse: { filter: ['hat-profil', 'kein-profil'] } }).curse.filter")).toEqual(['hat-profil']);
  });
});
