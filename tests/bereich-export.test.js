import { describe, it, expect, vi } from 'vitest';
import { loadScript, evalIn, makeElementStub } from './helpers/loadScript.js';

// Einzelne Bereiche: nur LSCG-Outfits bzw. nur MBS Wheel als eigene Datei (mit Bildern), Import ergänzt nur.

function boot() {
  const blobs = [];
  const eingabe = {};
  const ctx = loadScript(['items.js'], {
    TextDecoderStream,
    Blob: class { constructor(parts) { this.text = parts.join(''); this.size = this.text.length; blobs.push(this); } },
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} },
    setTimeout: () => 0, clearTimeout: () => {},
  });
  const echt = ctx.document.createElement;
  ctx.document.createElement = (tag) => {
    if (tag === 'input') { const i = makeElementStub(); i.click = () => { eingabe.input = i; }; return i; }
    const e = echt(tag); e.click = () => {}; return e;
  };
  ctx.__m = []; ctx.__s = {};
  evalIn(ctx, `
    showStatus = function (m) { __m.push(m); };
    idbSet = async function (k, v) { __s[k] = JSON.parse(JSON.stringify(v)); return true; };
    bilderAusleihen = async function () { return { ok: true, zurueck() {} }; };
    _screenshotFlush = async function () { return true; };
    _bildExistenzSicher = function () { return true; };
    renderOutfitScanTab = function () {}; _renderMbsWheelTab = function () {}; _updateWheelTabBadge = function () {};
    _lscgLoaded = true; _mbsWheelLoaded = true;
    LSCG_DB = {}; _mbsWheelData = []; _mbsWheelShots = {}; _mbsWheelFavs = new Set(); _mbsWheelOutfitFavs = new Set(); _osFavs = new Set();
    Object.keys(LSCG_SCREENSHOTS).forEach(k => delete LSCG_SCREENSHOTS[k]); _osOutfitFavs.clear();
    PROFILES.privat = { name: 'privat', items: [] };
  `);
  const importiere = (name, daten) => {
    ctx[name]();
    const text = JSON.stringify(daten);
    return eingabe.input.onchange({ target: { files: [{ size: text.length, text: async () => text }] } });
  };
  // Datei über 100 MB (nur gemeldete Größe): wird stückweise gelesen
  const importiereGross = (name, daten) => {
    ctx[name]();
    const blob = new Blob([JSON.stringify(daten)]);
    return eingabe.input.onchange({ target: { files: [{ size: 200 * 1024 * 1024, stream: () => blob.stream(), text: async () => { throw new Error('nicht am Stück lesen'); } }] } });
  };
  return { ctx, blobs, importiere, importiereGross, meldungen: ctx.__m, gespeichert: ctx.__s };
}
const lscg = () => ({ 5: { name: 'Mia', versions: [{ code: 'c', fingerprint: 'F', ts: 1 }] } });

describe('Export nur eines Bereichs', () => {
  it('LSCG: Outfits, Sterne und Bilder – sonst nichts', async () => {
    const t = boot();
    evalIn(t.ctx, `LSCG_DB = ${JSON.stringify(lscg())}; LSCG_SCREENSHOTS['5|F'] = 'data:bild'; _osFavs.add('5'); _osOutfitFavs.add('5|F')`);
    await t.ctx.exportLscgDB();
    const d = JSON.parse(t.blobs.at(-1).text);
    expect(Object.keys(d)).toEqual(['_meta', 'lscgDB', 'lscgFavs', 'lscgOutfitFavs', 'lscgScreenshots']);
    expect(d.lscgScreenshots['5|F']).toBe('data:bild');
    expect(t.blobs.at(-1).text).not.toContain('privat');
  });

  it('Wheel: nur die Wheel-Felder', async () => {
    const t = boot();
    evalIn(t.ctx, "_mbsWheelData = [{ memberNumber: 5, name: 'Mia', outfits: [] }]; _mbsWheelShots = { fp: 'data:w' }");
    await t.ctx.mbsWheelExportDB();
    expect(Object.keys(JSON.parse(t.blobs.at(-1).text))).toEqual(['_meta', 'mbsWheel', 'mbsWheelFavs', 'mbsWheelOutfitFavs', 'mbsWheelShots']);
  });

  it('solange der Bestand noch lädt, wird keine (unvollständige) Datei geschrieben', async () => {
    const t = boot();
    evalIn(t.ctx, `LSCG_DB = ${JSON.stringify(lscg())}; _lscgLoaded = false`);
    await t.ctx.exportLscgDB();
    expect(t.blobs.length).toBe(0);
    expect(t.meldungen.at(-1)).toMatch(/noch geladen/);
  });
});

describe('Import nur eines Bereichs', () => {
  it('eigene Datei wieder einlesen: Outfits, Sterne, Bilder', async () => {
    const t = boot();
    await t.importiere('importLscgDB', { _meta: { version: 4 }, lscgDB: lscg(), lscgFavs: ['5'], lscgScreenshots: { '5|F': 'data:bild' } });
    expect(t.gespeichert.BC_LSCG_OUTFITS_v3['5'].versions.length).toBe(1);
    expect(t.gespeichert.BC_LSCG_FAVS_v1).toEqual(['5']);
    expect(evalIn(t.ctx, "LSCG_SCREENSHOTS['5|F']")).toBe('data:bild');
  });

  it('aus einem Auto-Backup kommt nur der gewählte Bereich; Vorhandenes bleibt', async () => {
    const t = boot();
    evalIn(t.ctx, "LSCG_DB = { 5: { name: 'Alt', versions: [{ code: 'a', fingerprint: 'A', ts: 1 }] } }");
    await t.importiere('importLscgDB', { _meta: { art: 'voll' }, daten: { lscgDB: lscg(), profiles: { fremd: {} }, mbsWheel: [{ memberNumber: 9, outfits: [] }] } });
    expect(evalIn(t.ctx, "LSCG_DB[5].name")).toBe('Alt');
    expect(evalIn(t.ctx, 'LSCG_DB[5].versions.length')).toBe(2);
    expect(evalIn(t.ctx, 'Object.keys(PROFILES).includes("fremd")')).toBe(false);
    expect(evalIn(t.ctx, '_mbsWheelData.length')).toBe(0);
  });

  it('große LSCG-Datei (stückweise): Outfits, Sterne und Bilder kommen an, Fremdes nicht', async () => {
    const t = boot();
    // echte setTimeout-Pausen des Stückweise-Lesers laufen lassen
    evalIn(t.ctx, 'setTimeout = function (fn) { Promise.resolve().then(fn); return 0; };');
    await t.importiereGross('importLscgDB', { _meta: { version: 4 }, lscgDB: lscg(), lscgFavs: ['5'], lscgOutfitFavs: ['5|F'], lscgScreenshots: { '5|F': 'data:bild' }, profiles: { fremd: {} } });
    expect(t.meldungen.at(-1)).toMatch(/\+1 neue Chars, \+1 Versionen, \+1 Bilder/);
    expect(t.gespeichert.BC_LSCG_FAVS_v1).toEqual(['5']);
    expect(t.gespeichert.BC_LSCG_OUTFIT_FAVS_v1).toEqual(['5|F']);
    expect(evalIn(t.ctx, "LSCG_SCREENSHOTS['5|F']")).toBe('data:bild');
    expect(evalIn(t.ctx, 'Object.keys(PROFILES).includes("fremd")')).toBe(false);
  });

  it('große Wheel-Datei (stückweise): neues und früheres Format', async () => {
    for (const daten of [
      { _meta: { version: 4 }, mbsWheel: [{ memberNumber: 5, name: 'Mia', outfits: [{ name: 'A', items: [] }] }], mbsWheelFavs: [5], mbsWheelOutfitFavs: ['o2|5|A|'], mbsWheelShots: { fp: 'data:w' } },
      { type: 'BCU_WHEEL_DB', data: [{ memberNumber: 5, name: 'Mia', outfits: [{ name: 'A', items: [] }] }], favs: [5], outfitFavs: ['o2|5|A|'], shots: { fp: 'data:w' } },
    ]) {
      const t = boot();
      evalIn(t.ctx, 'setTimeout = function (fn) { Promise.resolve().then(fn); return 0; };');
      await t.importiereGross('mbsWheelImportDB', daten);
      expect(evalIn(t.ctx, '_mbsWheelData[0].outfits.length')).toBe(1);
      expect(evalIn(t.ctx, '_mbsWheelFavs.has(5) && _mbsWheelOutfitFavs.has("o2|5|A|")')).toBe(true);
      expect(evalIn(t.ctx, '_mbsWheelShots.fp')).toBe('data:w');
    }
  });

  it('Versionen ohne Fingerabdruck fallen beim Ergänzen nicht zusammen', async () => {
    const t = boot();
    evalIn(t.ctx, "LSCG_DB = { 5: { name: 'Mia', versions: [{ code: 'a', fingerprint: '', ts: 1 }] } }");
    await t.importiere('importLscgDB', { 5: { versions: [{ code: 'b', fingerprint: '', ts: 2 }, { code: 'a', fingerprint: '', ts: 1 }] } });
    expect(evalIn(t.ctx, 'LSCG_DB[5].versions.map(v => v.code).join()')).toBe('a,b');
  });

  it('falsche Datei: nichts wird geändert', async () => {
    const t = boot();
    await t.importiere('importLscgDB', { _meta: {}, mbsWheel: [] });
    await t.importiere('mbsWheelImportDB', { irgendwas: 1 });
    expect(t.gespeichert).toEqual({});
    expect(t.meldungen.filter((m) => m.startsWith('❌')).length).toBe(2);
  });

  it('Pfadfilter für große Dateien: nur Felder des Bereichs und frühere Tab-Formate', () => {
    const t = boot();
    const behalten = (art, p) => evalIn(t.ctx, `_bereichPfad('${art}')(${JSON.stringify(p)})`);
    for (const p of ['_meta', 'daten', 'daten.lscgDB.5.name', 'lscgScreenshots', '5.versions[0].code']) expect(behalten('lscg', p)).toBe(true);
    for (const p of ['profiles', 'daten.profileScreenshots', 'mbsWheelShots']) expect(behalten('lscg', p)).toBe(false);
    for (const p of ['geaendert.mbsWheel[0].name', 'shots.fp', 'data[0].outfits']) expect(behalten('wheel', p)).toBe(true);
    expect(behalten('wheel', 'lscgScreenshots')).toBe(false);
  });
});
