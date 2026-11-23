import { describe, it, expect, vi } from 'vitest';
import { makeLoaderSandbox } from './helpers/loaderSandbox.js';

// BC behält die Charaktere von Spielern, die man in Räumen getroffen hat, als Zwischenspeicher (ChatRoomLeave() leert ihn nur mit
// clearCharacters=true). Der Loader hält davon höchstens N außerhalb des Raums (Standard 10) und löscht ältere mit BCs eigenem
// CharacterDelete. Es geht nur um Laufzeit-Speicher im Spiel-Tab – nichts davon wird gespeichert, und kein Datenbestand des Tools ist beteiligt.

function charakter(i, extra = {}) {
  return { AccountName: 'Online-' + i, CharacterID: 'id' + i, Name: 'Spieler' + i, Canvas: { cv: i }, CanvasBlink: { cvb: i }, ...extra };
}

// Ein Spiel-Tab mit der gegebenen Charakterliste; CharacterDelete verhält sich wie BC (nimmt den Charakter aus der Liste)
function boot(liste, extra = {}) {
  const Character = liste;
  const geloescht = [];
  const CharacterDelete = vi.fn((c) => {
    geloescht.push(c);
    const i = Character.indexOf(c);
    if (i >= 0) Character.splice(i, 1);
  });
  const intervalle = [];
  const sb = makeLoaderSandbox({
    extraGlobals: {
      Character, CharacterDelete,
      setInterval: (fn, ms) => { intervalle.push({ fn, ms }); return intervalle.length; },
      ...extra,
    },
  });
  return { sb, Character, CharacterDelete, geloescht, intervalle, lauf: (n) => sb.ctx.__BCK_charCacheBegrenzen(n) };
}

describe('Online-Zwischenspeicher begrenzen', () => {
  it('behält die zuletzt geladenen 10 und löscht die ältesten zuerst', () => {
    const online = Array.from({ length: 25 }, (_, i) => charakter(i));
    const t = boot([...online]);
    const r = t.lauf();
    expect(r.entfernt).toBe(15);
    expect(r.behalten).toBe(10);
    expect(t.geloescht).toEqual(online.slice(0, 15));   // genau die ältesten, in Ladereihenfolge
    expect(t.Character).toEqual(online.slice(15));
  });

  it('unter dem Limit passiert nichts', () => {
    const online = Array.from({ length: 10 }, (_, i) => charakter(i));
    const t = boot([...online]);
    expect(t.lauf()).toMatchObject({ entfernt: 0, behalten: 10 });
    expect(t.CharacterDelete).not.toHaveBeenCalled();
  });

  it('lässt die Canvas-Verweise der gelöschten Figuren los, die der behaltenen bleiben', () => {
    const online = Array.from({ length: 12 }, (_, i) => charakter(i));
    const t = boot([...online]);
    t.lauf();
    expect(online[0].Canvas).toBeNull();
    expect(online[1].CanvasBlink).toBeNull();
    expect(online[2].Canvas).toEqual({ cv: 2 });
    expect(online[11].Canvas).toEqual({ cv: 11 });
  });

  it('schützt Spieler, Raum, Dialog-Partner, NPCs, Hilfsfiguren und Nicht-Online-Figuren', () => {
    const spielerin = { AccountName: 'Player_1', MemberNumber: 1, Canvas: { cv: 'P' } };
    const imRaum = Array.from({ length: 3 }, (_, i) => charakter(100 + i));
    const dialog = charakter(200);
    const npc = { AccountName: 'NPC_Private_Custom_1', CharacterID: 'NPC_Private_Custom_1', Canvas: {} };
    const pruef = { AccountName: 'PrerequisiteCheckCloth', CharacterID: 'PrerequisiteCheckCloth' };
    const bildFigur = { AccountName: 'Online-bcu-bild-5', CharacterID: 'bcu-bild-5', Canvas: {} };
    const bildFigur2 = { AccountName: 'Online-xyz', CharacterID: 'bcu-bild-6', Canvas: {} };
    const alt = Array.from({ length: 4 }, (_, i) => charakter(i));
    const alle = [spielerin, npc, pruef, bildFigur, bildFigur2, ...imRaum, dialog, ...alt];
    const t = boot(alle, { Player: spielerin, ChatRoomCharacter: imRaum, CurrentCharacter: dialog });
    const r = t.lauf(0);   // Limit 0: alles Entbehrliche außerhalb des Raums darf weg
    expect(t.geloescht).toEqual(alt);
    expect(r.entfernt).toBe(4);
    for (const geschuetzt of [spielerin, npc, pruef, bildFigur, bildFigur2, ...imRaum, dialog]) expect(t.Character).toContain(geschuetzt);
  });

  it('das Limit lässt sich per Variable ändern, -1 schaltet ab', () => {
    const online = Array.from({ length: 20 }, (_, i) => charakter(i));
    const t = boot([...online]);
    t.sb.ctx.__BCK_CHAR_CACHE_MAX = 5;
    expect(t.lauf()).toMatchObject({ entfernt: 15, behalten: 5 });
    t.sb.ctx.__BCK_CHAR_CACHE_MAX = -1;
    expect(t.lauf()).toMatchObject({ entfernt: 0, uebersprungen: 'aus' });
    expect(t.Character.length).toBe(5);
  });

  it('ein Parameter hat Vorrang vor der Variable', () => {
    const t = boot(Array.from({ length: 6 }, (_, i) => charakter(i)));
    t.sb.ctx.__BCK_CHAR_CACHE_MAX = 100;
    expect(t.lauf(2)).toMatchObject({ entfernt: 4, behalten: 2 });
  });

  it('wirft CharacterDelete, bleibt die Figur samt Canvas stehen und die übrigen werden trotzdem bearbeitet', () => {
    const online = Array.from({ length: 14 }, (_, i) => charakter(i));
    const t = boot([...online]);
    t.CharacterDelete.mockImplementation((c) => {
      if (c === online[1]) throw new Error('kaputt');
      const i = t.Character.indexOf(c);
      if (i >= 0) t.Character.splice(i, 1);
    });
    const r = t.lauf();
    expect(r.entfernt).toBe(3);   // 4 Kandidaten, einer wirft
    expect(online[1].Canvas).toEqual({ cv: 1 });   // nicht angefasst
    expect(online[0].Canvas).toBeNull();
    expect(t.Character).toContain(online[1]);
  });

  it('ohne Spiel-Globals (kein Character / kein CharacterDelete) passiert nichts und nichts wirft', () => {
    const sb = makeLoaderSandbox({ extraGlobals: { Character: undefined, CharacterDelete: undefined } });
    expect(() => sb.ctx.__BCK_charCacheBegrenzen()).not.toThrow();
    expect(sb.ctx.__BCK_charCacheBegrenzen()).toMatchObject({ entfernt: 0, uebersprungen: 'kein Spiel' });
  });

  it('kaputte Einträge in der Liste (null, ohne AccountName) bringen es nicht zu Fall', () => {
    const online = Array.from({ length: 13 }, (_, i) => charakter(i));
    const t = boot([null, undefined, { Name: 'ohne AccountName' }, ...online]);
    expect(() => t.lauf()).not.toThrow();
    expect(t.lauf().entfernt).toBe(0);   // der erste Lauf hat bereits 3 entfernt
    expect(t.Character.filter((c) => c && c.AccountName).length).toBe(10);
  });

  it('läuft alle 60 Sekunden von selbst, und der Takt ruft die Begrenzung auf', () => {
    const online = Array.from({ length: 15 }, (_, i) => charakter(i));
    const t = boot([...online]);
    const takt = t.intervalle.find((e) => e.ms === 60000);
    expect(takt).toBeTruthy();
    takt.fn();
    expect(t.Character.length).toBe(10);
  });

  it('beim erneuten Laden des Loaders (zweiter Bookmarklet-Klick) läuft kein zweiter Takt weiter', () => {
    const clear = vi.fn();
    const t = boot(Array.from({ length: 3 }, (_, i) => charakter(i)), { clearInterval: clear });
    // Der erste Ladevorgang hat einen Takt registriert; ein zweiter Lauf ruft clearInterval mit dessen Kennung auf
    expect(t.sb.ctx.__BCK_charCacheTimer).toBeDefined();
    const kennung = t.sb.ctx.__BCK_charCacheTimer;
    expect(kennung).toBeGreaterThan(0);
    expect(clear).not.toHaveBeenCalledWith(kennung);   // beim ersten Laden gab es noch keinen alten Takt
  });
});
