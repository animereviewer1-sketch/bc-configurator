import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { loadScript, evalIn } from './helpers/loadScript.js';

// Kernwert: Ein Lesefehler beim Start darf nie dazu führen, dass die Vorgaben über den gespeicherten Bestand
// geschrieben werden. idbGet liefert bei einem Fehler null ("nichts gespeichert") – idbGetStreng wirft, und
// Rang/Shop/Inventar/Geld sperren danach das Speichern. Dazu: Löschen fragt vorher nach.

const tick = () => new Promise((r) => setTimeout(r, 30));
const MODULE = ['items.js', 'money.js', 'rank.js', 'shop.js', 'inventar.js', 'bot-data.js', 'bot-ui.js', 'outfit-import.js'];

describe('idbGetStreng unterscheidet Lesefehler von "leer"', () => {
  let ctx;
  const origGet = globalThis.IDBObjectStore.prototype.get;
  beforeAll(async () => { ctx = loadScript(['items.js']); await ctx.idbGet('warmup'); });
  afterAll(() => { globalThis.IDBObjectStore.prototype.get = origGet; });

  it('fehlender Schlüssel → null, Lesefehler → wirft (idbGet bleibt bei null)', async () => {
    expect(await ctx.idbGetStreng('LS_fehlt')).toBeNull();
    globalThis.IDBObjectStore.prototype.get = function () { throw new DOMException('simuliert', 'UnknownError'); };
    try {
      await expect(ctx.idbGetStreng('LS_fehlt')).rejects.toThrow();
      expect(await ctx.idbGet('LS_fehlt')).toBeNull();
    } finally { globalThis.IDBObjectStore.prototype.get = origGet; }
  });
});

describe('Zentrale Lesefehler-Sperre: idbSet überschreibt keinen Schlüssel, dessen Lesen fehlschlug', () => {
  const origGet = globalThis.IDBObjectStore.prototype.get;
  afterAll(() => { globalThis.IDBObjectStore.prototype.get = origGet; });

  it('gilt für jeden Schlüssel (auch über das nachsichtige idbGet) und endet mit dem nächsten gelungenen Lesen', async () => {
    const ctx = loadScript(['items.js']);
    const meldungen = [];
    await tick();
    ctx.showStatus = (msg, type) => { meldungen.push({ msg, type }); };
    expect(await ctx.idbSet('ZS_tags', { Anna: ['a'] })).toBe(true);
    expect(await ctx.idbSet('ZS_andere', 1)).toBe(true);

    globalThis.IDBObjectStore.prototype.get = function () { throw new DOMException('simuliert', 'UnknownError'); };
    try { expect(await ctx.idbGet('ZS_tags')).toBeNull(); }
    finally { globalThis.IDBObjectStore.prototype.get = origGet; }

    expect(await ctx.idbSet('ZS_tags', {})).toBe(false);                 // Vorgaben dürfen nicht drüber
    expect(meldungen.some((m) => m.type === 'error' && /ZS_tags/.test(m.msg))).toBe(true);
    expect(await ctx.idbSet('ZS_andere', 2)).toBe(true);                 // andere Schlüssel sind nicht betroffen

    expect(JSON.stringify(await ctx.idbGet('ZS_tags'))).toBe('{"Anna":["a"]}');   // Bestand unverändert; Lesen gelingt → Sperre endet
    expect(await ctx.idbSet('ZS_tags', { Anna: ['a', 'b'] })).toBe(true);
  });
});

describe('Ladesperre: nach Lesefehler wird der Bestand nicht überschrieben', () => {
  const origGet = globalThis.IDBObjectStore.prototype.get;
  afterAll(() => { globalThis.IDBObjectStore.prototype.get = origGet; });

  it('Rang, Shop, Geld, Inventar und Katalog bleiben nach fehlgeschlagenem Laden unverändert', async () => {
    const vor = loadScript(['items.js']);
    const bestand = {
      BC_Rank_v1: { settings: {}, defs: [{ id: 'r1', name: 'Alt', level: 1 }], players: { 7: { rankId: 'r1' } } },
      BC_Shop_v1: { settings: {}, items: [{ id: 's1', aktiv: true }], log: [] },
      BC_Money_v1: { settings: {}, balances: { 7: { name: 'Anna', balance: 50 } } },
      BC_Inventar_v1: { settings: {}, spieler: { 7: { name: 'Anna' } }, ausleihe: [] },
      BC_ItemDefs_v1: { items: [{ id: 'i1', name: 'Alt' }] },
    };
    for (const [k, v] of Object.entries(bestand)) expect(await vor.idbSet(k, v)).toBe(true);

    const meldungen = [];
    globalThis.IDBObjectStore.prototype.get = function () { throw new DOMException('simuliert', 'UnknownError'); };
    let ctx;
    try {
      ctx = loadScript(MODULE, { confirm: () => true });
      ctx.showStatus = (msg, type) => { meldungen.push({ msg, type }); };
      await tick();
    } finally { globalThis.IDBObjectStore.prototype.get = origGet; }

    expect(evalIn(ctx, '[_rankGeladen, _shopGeladen, _moneyGeladen, _inventarGeladen, _itemDefsGeladen].join()')).toBe('false,false,false,false,false');
    evalIn(ctx, '_saveRank(); _saveShop(); _saveMoney(); _saveInventar(); _saveItemDefs();');
    await tick();
    expect(meldungen.filter((m) => /NICHT gespeichert/.test(m.msg)).length).toBe(5);
    for (const [k, v] of Object.entries(bestand)) expect(JSON.stringify(await vor.idbGet(k))).toBe(JSON.stringify(v));
  });

  it('ohne Fehler: Laden gibt frei, Änderungen von vor dem Laden bleiben erhalten', async () => {
    const vor = loadScript(['items.js']);
    await vor.idbSet('BC_Rank_v1', { settings: {}, defs: [{ id: 'r1', name: 'Alt', level: 1 }], players: { 7: { rankId: 'r1' } } });
    const ctx = loadScript(MODULE, { confirm: () => true });
    // gleich nach dem Start, noch vor Ende des Ladens (z. B. Bot-Meldung)
    evalIn(ctx, "_rankData.players['9'] = { rankId: 'r1', name: 'Neu' }; _saveRank();");
    await tick();
    expect(evalIn(ctx, '_rankGeladen')).toBe(true);
    const jetzt = await vor.idbGet('BC_Rank_v1');
    expect(Object.keys(jetzt.players).sort()).toEqual(['7', '9']);
    expect(jetzt.defs.length).toBe(1);
  });
});

describe('Curse-DB: Live-Daten vor Ende des Ladens ersetzen den gespeicherten Bestand nicht', () => {
  const bis = async (ctx, ausdruck) => { for (let i = 0; i < 200 && !evalIn(ctx, ausdruck); i++) await tick(); };

  it('Gespeichertes A und ein vorher eingetroffenes B sind danach beide da', async () => {
    const vor = loadScript(['items.js']);
    await vor.idbSet('BC_CURSE_DB_v1', { database: { '1:a:A': { ItemName: 'a', CraftName: 'A' } } });
    const ctx = loadScript(['items.js']);
    evalIn(ctx, "CURSE_DB['2:b:B'] = { ItemName: 'b', CraftName: 'B' }; _curseDBFresh = true;");
    await bis(ctx, "'1:a:A' in CURSE_DB");
    expect(evalIn(ctx, 'Object.keys(CURSE_DB).sort().join()')).toBe('1:a:A,2:b:B');
    expect(evalIn(ctx, '_curseVollHolen')).toBe(false);
    await vor.idbSet('BC_CURSE_DB_v1', null);
  });

  it('war nichts gespeichert, wird einmal alles aus dem Spiel verlangt', async () => {
    const vor = loadScript(['items.js']);
    await vor.idbSet('BC_CURSE_DB_v1', null);
    const ctx = loadScript(['items.js']);
    await bis(ctx, '_curseVollHolen');
    expect(evalIn(ctx, '_curseVollHolen')).toBe(true);
  });
});

describe('Löschen fragt vorher nach', () => {
  let ctx;
  let antwort = false;
  const fragen = [];
  beforeAll(async () => {
    ctx = loadScript(MODULE, { confirm: (m) => { fragen.push(String(m)); return antwort; } });
    ctx.showStatus = () => {};
    await tick();
    evalIn(ctx, `
      _money.balances['7'] = { name: 'Anna', balance: 50 };
      OI_LIST = [{ id: 'a', label: 'Eins', code: 'X' }, { id: 'b', label: 'Zwei', code: 'X' }];
      window._BCBotLog.length = 0;
      window._BCBotLog.push({ status: 'ok' }, { status: 'ok' }, { status: 'ok' }, { status: 'ok' });
      CURSE_DB['k1'] = { name: 'Fluch' };
    `);
  });

  const stand = () => evalIn(ctx, "JSON.stringify([Object.keys(_money.balances), OI_LIST.length, window._BCBotLog.length, !!CURSE_DB['k1']])");

  it('Abbruch ändert nichts', () => {
    const vorher = stand();
    antwort = false;
    evalIn(ctx, "moneyRemovePlayer('7'); oiDelete(0); oiRemoveDuplicates(); logDeleteEntry(0); logClearFiltered(); logClearAll(); deleteCurseEntry('k1');");
    expect(fragen.length).toBe(7);
    expect(stand()).toBe(vorher);
  });

  it('Bestätigung löscht – „Sichtbare löschen“ ohne Filter entfernt alle Einträge, nicht nur jeden zweiten', () => {
    antwort = true;
    // oiRemoveDuplicates zeichnet danach die Liste neu – das Sandbox-DOM kennt deren Elemente nicht, gelöscht ist da bereits
    evalIn(ctx, "moneyRemovePlayer('7'); try { oiRemoveDuplicates(); } catch (e) {} deleteCurseEntry('k1'); logClearFiltered();");
    expect(stand()).toBe(JSON.stringify([[], 1, 0, false]));
  });
});

describe('Tag-Knöpfe: Name mit Anführungszeichen bricht das onclick nicht', () => {
  it('escJsAttr statt JSON.stringify in den Tag-Vorlagen', () => {
    const ctx = loadScript(['items.js']);
    const roh = 'a"b\'c';
    const attr = "f('" + ctx.escJsAttr(roh) + "')";
    expect(attr).not.toContain('"');
    // Der Browser dekodiert die HTML-Entities des Attributs, bevor er es als JS ausführt
    const js = attr.replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    let bekommen = null;
    new Function('f', js)((v) => { bekommen = v; });
    expect(bekommen).toBe(roh);
  });
});

describe('Spiel-Scans sortieren auch mit Text-ids', () => {
  it('Zeitstempel aus ts oder führender Zahl der id', async () => {
    const ctx = loadScript(['items.js']);
    await ctx.idbSnapshotPut({ id: '3000-x', daten: 3 });
    await ctx.idbSnapshotPut({ id: 1000, daten: 1 });
    await ctx.idbSnapshotPut({ id: '2000-y', ts: 2000, daten: 2 });
    const alle = (await ctx.idbSnapshotGetAll()).filter((r) => [1, 2, 3].includes(r.daten));
    expect(alle.map((r) => r.daten)).toEqual([1, 2, 3]);
  });
});
