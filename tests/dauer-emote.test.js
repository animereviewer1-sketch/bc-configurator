import vm from 'node:vm';
import { describe, it, expect, vi } from 'vitest';
import { loadScript, evalIn, dispatchMessage, makeElementStub } from './helpers/loadScript.js';

// Dauer-Emote: Ein Wächter im Spiel-Tab hält ein Symbol der Gruppe "Emoticon" dauerhaft an. Auswahl und Ein/Aus werden
// gespeichert und nach dem Verbinden (erst nach der Spieler-Prüfung) neu gesetzt. Während einer Aufnahme tut er nichts.

const BC = 'https://bc.test';
const APP = 'BCKonfigurator';
const KEY = 'BC_DauerEmote_v1';
const ROOM = { online: true, loggedIn: true, screen: 'ChatRoom', inRoom: true, room: 'Testraum' };

function boot(speicher, extra = {}) {
  const opener = { closed: false, postMessage: vi.fn() };
  const els = {};
  const ctx = loadScript(['items.js'], { opener, setTimeout: () => 0, clearTimeout: () => {}, ...extra });
  ctx.document.getElementById = (id) => (els[id] ||= makeElementStub());
  if (speicher !== undefined) ctx.localStorage.setItem(KEY, typeof speicher === 'string' ? speicher : JSON.stringify(speicher));
  const msg = (data) => dispatchMessage(ctx, { app: APP, ...data }, { origin: BC, source: opener });
  const pong = () => msg({ type: 'PONG', game: ROOM });
  const player = (memberNumber = 111) => msg({ type: 'PLAYER_DATA', memberNumber, name: 'Ich', members: [], game: ROOM });
  const execs = () => opener.postMessage.mock.calls.map((c) => c[0]).filter((m) => m.type === 'EXEC').map((m) => m.code);
  const emoteExecs = () => execs().filter((c) => /__BCU_emoteTimer|DAUEREMOTE_LISTE/.test(c));
  const gespeichert = () => JSON.parse(ctx.localStorage.getItem(KEY));
  const handshake = () => evalIn(ctx, `_bcOrigin='${BC}';_connected=true;`);
  return { ctx, els, opener, msg, pong, player, execs, emoteExecs, gespeichert, handshake };
}

// Ein "Spiel-Tab" mit steuerbarer Uhr und BCs Verhalten: unbekannte Namen lehnt CharacterSetFacialExpression still ab
function spiel({ erlaubt = ['Afk', 'Lock', 'Hearts'], ausdruck = null, mitItem = true } = {}) {
  const z = { jetzt: 1_000_000, takt: null, wartend: [], gesetzt: [], direkt: 0, gestoppt: [] };
  const gruppe = { Family: 'Female3DCG', Name: 'Emoticon', AllowExpression: erlaubt, Asset: [{ Name: 'Emoticon' }] };
  const item = () => ({ Asset: { Name: 'Emoticon', Group: gruppe }, Property: { Expression: ausdruck } });
  const g = {
    console: { warn() {}, log() {}, error() {} },
    Date: { now: () => z.jetzt },
    AssetGroup: [{ Family: 'Female3DCG', Name: 'Cloth', Asset: [] }, gruppe],
    Player: { MemberNumber: 111, AssetFamily: 'Female3DCG', Appearance: mitItem ? [item()] : [] },
    CurrentScreen: 'ChatRoom',
    setInterval: (fn) => { z.takt = fn; return 7; },
    clearInterval: (id) => { z.gestoppt.push(id); if (id === 7) z.takt = null; },
    setTimeout: (fn) => { z.wartend.push(fn); return 1; },
    InventoryGet: (c, n) => c.Appearance.find((i) => i.Asset.Group.Name === n) || null,
    InventoryWear: (c) => { c.Appearance.push({ Asset: { Name: 'Emoticon', Group: gruppe }, Property: {} }); },
    CharacterRefresh: () => { z.direkt++; },
    ChatRoomCharacterExpressionUpdate: () => {},
    CharacterSetFacialExpression: (c, n, wert) => {
      const i = c.Appearance.find((x) => x.Asset.Group.Name === n);
      if (!i || (wert != null && !erlaubt.includes(wert))) return;
      z.gesetzt.push(wert);
      i.Property.Expression = wert;
    },
  };
  g.window = g;
  vm.createContext(g);
  const lauf = (code) => vm.runInContext(code, g);
  const ist = () => g.InventoryGet(g.Player, 'Emoticon')?.Property.Expression ?? null;
  const setze = (wert) => { g.InventoryGet(g.Player, 'Emoticon').Property.Expression = wert; };
  const warte = (ms) => { z.jetzt += ms; z.takt?.(); };
  return { g, z, lauf, ist, setze, warte };
}

const an = (ctx, name = 'Lock') => evalIn(ctx, `_dauerEmoteCode(${JSON.stringify(name)})`);
const aus = (ctx, direkt) => evalIn(ctx, `_dauerEmoteAusCode(${direkt})`);

describe('Dauer-Emote: Einstellung', () => {
  it('Standard: aus, nichts gewählt; kaputter Eintrag ebenso', () => {
    const leer = { an: false, emote: '', liste: [], raus: false };
    expect(evalIn(boot().ctx, 'dauerEmoteLesen()')).toEqual(leer);
    expect(evalIn(boot('{kaputt').ctx, 'dauerEmoteLesen()')).toEqual(leer);
  });

  it('"an" ohne Namen zählt nicht; unbrauchbare Listeneinträge fliegen raus', () => {
    const d = evalIn(boot({ an: true, emote: '', liste: ['Afk', 5, '', 'x'.repeat(61)] }).ctx, 'dauerEmoteLesen()');
    expect(d.an).toBe(false);
    expect(d.liste).toEqual(['Afk']);
  });

  it('Vorschlag ist das Schloss, sonst der erste Eintrag', () => {
    const { ctx } = boot();
    expect(evalIn(ctx, "_dauerEmoteVorschlag(['Afk','Lock'])")).toBe('Lock');
    expect(evalIn(ctx, "_dauerEmoteVorschlag(['Afk','Sleep'])")).toBe('Afk');
    expect(evalIn(ctx, '_dauerEmoteVorschlag([])')).toBe('');
  });

  it('ohne Verbindung stehen alle BC-Emotes zur Wahl, mit deutschem Namen; Vorschlag ist das Schloss', () => {
    const t = boot();
    t.ctx._dauerEmoteZeigen();
    const html = t.els.dauerEmoteSelect.innerHTML;
    expect(html.match(/<option /g)).toHaveLength(36);
    expect(html).toContain('<option value="Afk">Abwesend (Afk)</option>');
    expect(html).toContain('<option value="Bathing">Baden (Bathing)</option>');
    expect(t.els.dauerEmoteSelect.value).toBe('LoveLock');
  });

  it('Mod-Emotes aus dem Spiel kommen dahinter, nichts doppelt', () => {
    const t = boot();
    t.handshake();
    t.msg({ type: 'DAUEREMOTE_LISTE', liste: ['Afk', 'Lock', 'PS_Luzi'] });
    const html = t.els.dauerEmoteSelect.innerHTML;
    expect(html.match(/<option /g)).toHaveLength(38);
    expect(html.indexOf('value="Bathing"')).toBeLessThan(html.indexOf('value="PS_Luzi"'));
    expect(html).toContain('<option value="PS_Luzi">PS_Luzi</option>');
  });

  it('ein Name wie "constructor" aus dem Spiel bekommt keinen fremden Anzeigetext', () => {
    expect(evalIn(boot().ctx, "_dauerEmoteText('constructor')")).toBe('constructor');
  });

  it('Einschalten ohne vorherige Wahl nimmt das Schloss; der Schieberegler zeigt den Stand', () => {
    const t = boot();
    t.handshake();
    const attrs = {};
    t.els.dauerEmoteSchalter = Object.assign(makeElementStub(), { setAttribute: (k, v) => { attrs[k] = v; } });
    t.ctx.dauerEmoteUmschalten();
    expect(t.gespeichert()).toMatchObject({ an: true, emote: 'LoveLock' });
    expect(attrs['aria-checked']).toBe('true');
    t.ctx.dauerEmoteUmschalten();
    expect(attrs['aria-checked']).toBe('false');
  });

  it('Ein und Aus werden gespeichert und sofort geschickt', () => {
    const t = boot({ an: false, emote: 'Lock', liste: ['Lock'] });
    t.handshake();
    t.ctx.dauerEmoteUmschalten();
    expect(t.gespeichert()).toMatchObject({ an: true, emote: 'Lock', raus: false });
    expect(t.emoteExecs().at(-1)).toContain('setInterval(_pruefen,800)');
    t.ctx.dauerEmoteUmschalten();
    expect(t.gespeichert()).toMatchObject({ an: false, emote: 'Lock', raus: false });
    expect(t.emoteExecs().at(-1)).not.toContain('setInterval');
  });

  it('Auswahl wechseln: bei "an" sofort neu gesetzt, bei "aus" nur gemerkt', () => {
    const t = boot({ an: false, emote: 'Lock', liste: ['Lock', 'Afk'] });
    t.handshake();
    t.ctx.dauerEmoteWaehlen('Afk');
    expect(t.gespeichert().emote).toBe('Afk');
    expect(t.emoteExecs()).toEqual([]);
    t.ctx.dauerEmoteUmschalten();
    t.ctx.dauerEmoteWaehlen('Lock');
    expect(t.emoteExecs().at(-1)).toContain('var W="Lock";');
  });

  it('Liste aus dem Spiel wird gespeichert und escaped angezeigt', () => {
    const t = boot();
    t.handshake();
    t.msg({ type: 'DAUEREMOTE_LISTE', liste: ['Afk', '<b>"x', 7] });
    expect(t.gespeichert().liste).toEqual(['Afk', '<b>"x']);
    expect(t.els.dauerEmoteSelect.innerHTML).toContain('&lt;b&gt;');
    expect(t.els.dauerEmoteSelect.innerHTML).not.toContain('<b>');
  });
});

describe('Dauer-Emote: nach dem Verbinden', () => {
  it('erst PLAYER_DATA (Spieler geprüft) setzt das Emote, genau einmal', () => {
    const t = boot({ an: true, emote: 'Lock', liste: ['Lock'] });
    t.pong();
    expect(t.emoteExecs()).toEqual([]);
    t.player();
    t.player();
    expect(t.emoteExecs().filter((c) => c.includes('setInterval(_pruefen,800)'))).toHaveLength(1);
  });

  it('anderer Account abgelehnt → nichts wird geschickt', () => {
    const t = boot({ an: true, emote: 'Lock' }, { confirm: () => false });
    t.ctx.localStorage.setItem('BC_LAST_MEMBER_v1', '999');
    t.pong();
    t.player(111);
    expect(t.emoteExecs()).toEqual([]);
  });

  it('nie benutzt: kein Eingriff, nur die Liste wird geholt', () => {
    const t = boot();
    t.pong();
    t.player();
    expect(t.emoteExecs()).toHaveLength(1);
    expect(t.emoteExecs()[0]).toContain('DAUEREMOTE_LISTE');
  });

  it('ohne Verbindung ausgeschaltet → beim nächsten Verbinden wird das Symbol entfernt', () => {
    const t = boot({ an: true, emote: 'Lock' });
    t.ctx.dauerEmoteUmschalten();
    expect(t.gespeichert()).toMatchObject({ an: false, raus: true });
    t.pong();
    t.player();
    expect(t.gespeichert().raus).toBe(false);
    const s = spiel({ ausdruck: 'Lock' });   // BC neu geladen: kein Wächter mehr, Symbol noch da
    s.lauf(t.emoteExecs().at(-1));
    expect(s.ist()).toBeNull();
  });
});

describe('Dauer-Emote: Wächter im Spiel-Tab', () => {
  it('setzt sofort und stellt nach dem Überschreiben wieder her', () => {
    const { ctx } = boot();
    const s = spiel();
    s.lauf(an(ctx));
    expect(s.ist()).toBe('Lock');
    s.setze('Afk');
    s.warte(2000);
    expect(s.ist()).toBe('Lock');
  });

  it('sendet nichts, solange das Symbol stimmt', () => {
    const { ctx } = boot();
    const s = spiel();
    s.lauf(an(ctx));
    for (let i = 0; i < 20; i++) s.warte(800);
    expect(s.z.gesetzt).toEqual(['Lock']);
  });

  it('Bremse: höchstens alle 2 s, nach 5 Korrekturen in einer Minute nur alle 15 s', () => {
    const { ctx } = boot();
    const s = spiel();
    s.lauf(an(ctx));
    for (let i = 0; i < 75; i++) { s.setze('Afk'); s.warte(800); }   // 60 s Dauerstreit
    expect(s.z.gesetzt.length).toBeLessThanOrEqual(9);
    expect(s.z.gesetzt.length).toBeGreaterThanOrEqual(5);
  });

  it('lehnt BC den Namen ab, wird direkt gesetzt (wie im Konsolen-Skript)', () => {
    const { ctx } = boot();
    const s = spiel({ erlaubt: ['Afk'] });
    s.lauf(an(ctx));
    expect(s.ist()).toBe('Lock');
    expect(s.z.direkt).toBe(1);
  });

  it('fehlt das Item, wird es angelegt', () => {
    const { ctx } = boot();
    const s = spiel({ mitItem: false });
    s.lauf(an(ctx));
    expect(s.ist()).toBe('Lock');
  });

  it('während der Sync-Sperre (Aufnahme) passiert nichts', () => {
    const { ctx } = boot();
    const s = spiel();
    s.g.__BCU_sperreBis = s.z.jetzt + 5000;
    s.lauf(an(ctx));
    expect(s.ist()).toBeNull();
    s.warte(6000);
    expect(s.ist()).toBe('Lock');
  });

  it('Bilderserie: ruht nach jeder Aufnahme, eine hängengebliebene Marke blockiert höchstens 30 s', () => {
    const { ctx } = boot();
    const s = spiel();
    s.lauf(an(ctx));
    s.g.__BCU_slideshowOrig = [];
    s.g.__BCU_captureGen = 1;
    s.setze(null);
    s.warte(3000);
    s.warte(20000);
    expect(s.ist()).toBeNull();
    s.warte(15000);
    expect(s.ist()).toBe('Lock');
  });

  it('gilt nur für den Account, bei dem er gestartet ist', () => {
    const { ctx } = boot();
    const s = spiel();
    s.lauf(an(ctx));
    s.g.Player.MemberNumber = 222;
    s.setze(null);
    s.warte(5000);
    expect(s.ist()).toBeNull();
  });

  it('zweimal Einschalten ersetzt den Wächter; ein Konsolen-Wächter wird beendet', () => {
    const { ctx } = boot();
    const s = spiel();
    s.g._lockEmoteWatcher = 99;
    s.lauf(an(ctx, 'Lock'));
    s.lauf(an(ctx, 'Hearts'));
    expect(s.z.gestoppt).toEqual([99, 7]);
    expect(s.g._lockEmoteWatcher).toBeUndefined();
    expect(s.ist()).toBe('Hearts');
  });

  it('Ausschalten beendet den Wächter und entfernt das Symbol', () => {
    const { ctx } = boot();
    const s = spiel();
    s.lauf(an(ctx));
    s.lauf(aus(ctx, true));
    expect(s.z.takt).toBeNull();
    expect(s.ist()).toBeNull();
  });

  it('Ausschalten während einer Aufnahme: das Symbol geht danach weg – außer es wurde wieder eingeschaltet', () => {
    const { ctx } = boot();
    const s = spiel();
    s.lauf(an(ctx));
    s.g.__BCU_sperreBis = s.z.jetzt + 1000;
    s.lauf(aus(ctx, true));
    expect(s.ist()).toBe('Lock');
    s.z.jetzt += 2000;
    s.z.wartend.shift()();
    expect(s.ist()).toBeNull();
  });

  it('beim Verbinden "aus": ohne eigenen Wächter bleibt ein von Hand gesetztes Symbol', () => {
    const { ctx } = boot();
    const s = spiel({ ausdruck: 'Afk' });
    s.lauf(aus(ctx, false));
    expect(s.ist()).toBe('Afk');
  });

  it('Liste: Namen der Gruppe, ohne den Asset-Namen der Gruppe selbst, an den Tool-Origin', () => {
    const { ctx } = boot();
    const s = spiel();
    const post = vi.fn();
    s.g.__BCK_popupRef = { postMessage: post };
    s.lauf(evalIn(ctx, '_dauerEmoteListeCode()'));
    expect(post.mock.calls[0][0]).toEqual({ app: APP, type: 'DAUEREMOTE_LISTE', liste: ['Afk', 'Lock', 'Hearts'] });
    expect(post.mock.calls[0][1]).toBe(evalIn(ctx, 'TOOL_ORIGIN'));
  });

  it('Sonderzeichen im Namen brechen den Code nicht', () => {
    const { ctx } = boot();
    const code = an(ctx, 'a"b\'c\\d\n</script>');
    expect(() => new Function(code)).not.toThrow();
  });
});
