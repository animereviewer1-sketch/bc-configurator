import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { loadScript, evalIn, makeElementStub } from './helpers/loadScript.js';

// Gesamt-Backup bei großen Beständen: beim Erstellen wird in Blöcken geschrieben und häppchenweise aus der Datenbank gelesen,
// beim Einspielen bleiben die Bilder nicht im Arbeitsspeicher. Am Ende steht weiterhin EINE normale JSON-Datei.

async function boot() {
  const stand = { datei: '', groessterBlock: 0, bloecke: 0 };
  const els = {};
  const ctx = loadScript(['items.js'], {
    indexedDB: new IDBFactory(), setTimeout, clearTimeout, bilderEcht: true, TextDecoderStream,
    confirm: () => true, alert: () => {},
    Blob: class {
      constructor(teile, opt) {
        this.text = teile.map((t) => (typeof t === 'string' ? t : t.text)).join('');
        if (opt) stand.datei = this.text;                                     // die fertige Datei
        else { stand.bloecke++; stand.groessterBlock = Math.max(stand.groessterBlock, this.text.length); }
      }
      get size() { return this.text.length; }
    },
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} },
  });
  ctx.document.getElementById = (id) => (els[id] ||= makeElementStub());
  evalIn(ctx, 'showStatus = function () {}; _backupNachWartezeitMs = 0; BACKUP_BLOCK_ZEICHEN = 2000; BACKUP_BILD_HAEPPCHEN = 3;');
  await new Promise((r) => setTimeout(r, 60));   // Start-Laden abwarten
  return { ctx, stand };
}

const BILD = (i) => 'data:image/jpeg;base64,' + String(i).repeat(600);
const imSpeicher = (ctx) => evalIn(ctx, 'Object.keys(PROFILE_SCREENSHOTS).length');

async function einspielen(ctx, datei) {
  let eingabe;
  const echt = ctx.document.createElement;
  ctx.document.createElement = (tag) => (tag === 'input' ? Object.assign(makeElementStub(), { click() { eingabe = this; } }) : echt(tag));
  ctx.importAllData();
  await eingabe.onchange({ target: { files: [datei] } });
}

describe('Gesamt-Backup stückweise', () => {
  async function quelleMitBildern() {
    const q = await boot();
    for (let i = 0; i < 10; i++) await q.ctx.idbScreenshotPut('profile', 'P' + i, BILD(i));
    await q.ctx.idbSet('BC_SPIELERBILD_v1:5', BILD(5));
    evalIn(q.ctx, "PROFILES['Mia - A'] = { name: 'Mia - A', items: [], date: '1.1.2026' };");
    await q.ctx.exportAllData();
    return q;
  }

  it('Erstellen: eine gültige Datei in Blöcken, die Bilder bleiben nicht im Speicher', async () => {
    const q = await quelleMitBildern();
    const d = JSON.parse(q.stand.datei);
    expect(Object.keys(d.profileScreenshots).sort()).toEqual(Array.from({ length: 10 }, (_, i) => 'P' + i));
    expect(d.profileScreenshots.P7).toBe(BILD(7));
    expect(d.extras.idb['BC_SPIELERBILD_v1:5']).toBe(BILD(5));
    expect(q.stand.bloecke).toBeGreaterThan(3);
    expect(q.stand.groessterBlock).toBeLessThan(5000);
    expect(imSpeicher(q.ctx)).toBe(0);
  });

  it('Einspielen einer großen Datei: Bilder stehen in der Datenbank, nicht im Speicher, und überleben das nächste Speichern', async () => {
    const q = await quelleMitBildern();
    const z = await boot();
    const text = q.stand.datei;
    // über 100 MB gemeldet → wird stückweise gelesen
    await einspielen(z.ctx, { name: 'b.json', size: 200 * 1024 * 1024, lastModified: 1, stream: () => new Blob([text]).stream(), text: async () => text });
    expect((await z.ctx.idbScreenshotKeysOf('profile')).length).toBe(10);
    expect(imSpeicher(z.ctx)).toBe(0);
    expect(evalIn(z.ctx, "_hatBild('profile', 'P3')")).toBe(true);
    expect(await z.ctx.idbGet('BC_SPIELERBILD_v1:5')).toBe(BILD(5));
    await evalIn(z.ctx, "_screenshotFlush('profile', PROFILE_SCREENSHOTS)");
    expect((await z.ctx.idbScreenshotKeysOf('profile')).length).toBe(10);
  });
});
