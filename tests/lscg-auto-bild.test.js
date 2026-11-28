import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import { loadScript, evalIn, dispatchMessage, makeElementStub } from './helpers/loadScript.js';

// Schieberegler „Auto-Screenshot“ im Tab LSCG Outfits: aus → der Scan erfasst die Outfits wie immer, legt sie aber nicht an und
// fotografiert sie nicht. Von Hand angestoßene Aufnahmen bleiben davon unberührt.

const KEY = 'BC_LscgAutoBild_v1';

function boot() {
  const opener = { closed: false, postMessage: vi.fn() };
  const els = {};
  const attrs = {};
  const timer = [];
  const ctx = loadScript(['items.js'], {
    opener, setTimeout: (fn, ms) => { timer.push({ fn, ms }); return timer.length; }, clearTimeout: () => {},
  });
  els.lscgAutoBildSchalter = Object.assign(makeElementStub(), { setAttribute: (k, v) => { attrs[k] = v; } });
  ctx.document.getElementById = (id) => (els[id] ||= makeElementStub());
  dispatchMessage(ctx, { app: 'BCKonfigurator', type: 'PONG' }, { origin: 'https://bc.test', source: opener });
  ctx.__m = [];
  ctx.__aufnahmen = [];
  evalIn(ctx, `
    showStatus = function (m) { __m.push(m); };
    _saveLscgDB = function () {}; renderOutfitScanTab = function () {};
    _computeFilteredFp = function (code) { return 'fp-' + code; };
    _dedupeVersions = function () {};
    captureOsScreenshot = function (mk, i) { __aufnahmen.push([mk, i]); };
    _bildExistenzSicher = function () { return true; }; _hatBild = function () { return false; };
    Object.keys(LSCG_DB).forEach(k => delete LSCG_DB[k]);
    _connected = true;
    try { localStorage.removeItem('${KEY}'); } catch (e) {}
  `);
  timer.length = 0;
  opener.postMessage.mockClear();
  const laufen = () => { for (let i = 0; i < 50 && timer.length; i++) timer.shift().fn(); };
  const scan = (code = 'AAA', auto = false) => {
    ctx._handleOutfitScanData({ results: [{ memberNumber: 1001, name: 'Anna', code }], room: 'Raum', _auto: auto });
    laufen();
  };
  return { ctx, opener, els, attrs, laufen, scan, meldungen: ctx.__m, aufnahmen: ctx.__aufnahmen };
}
const versionen = (t) => evalIn(t.ctx, "(LSCG_DB['1001']?.versions ?? []).map(v => v.code + '/' + v.fingerprint)");

describe('LSCG-Scan mit Schalter „Auto-Screenshot“', () => {
  it('Standard ist an: ein neues Outfit wird nach dem manuellen Scan aufgenommen', () => {
    const t = boot();
    expect(t.ctx.lscgAutoBildAn()).toBe(true);
    t.scan();
    expect(t.aufnahmen).toEqual([['1001', 0]]);
  });

  it('aus: das neue Outfit wird erfasst (mit Fingerprint), aber nichts angelegt oder fotografiert', () => {
    const t = boot();
    t.ctx.lscgAutoBildUmschalten();
    t.scan();
    expect(versionen(t)).toEqual(['AAA/fp-AAA']);
    expect(t.aufnahmen).toEqual([]);
    expect(evalIn(t.ctx, '_osCaptureQueue.length')).toBe(0);
    expect(t.opener.postMessage).not.toHaveBeenCalled();
  });

  it('aus: auch ein bekanntes Outfit ohne Bild wird beim erneuten Scan nicht fotografiert', () => {
    const t = boot();
    t.ctx.lscgAutoBildUmschalten();
    t.scan();
    t.scan();                                                        // keine neue Version → zweiter Auto-Capture-Weg
    expect(versionen(t)).toEqual(['AAA/fp-AAA']);
    expect(t.aufnahmen).toEqual([]);
  });

  it('wieder an: der nächste Scan holt das fehlende Bild nach', () => {
    const t = boot();
    t.ctx.lscgAutoBildUmschalten();
    t.scan();
    t.ctx.lscgAutoBildUmschalten();
    t.scan();
    expect(t.aufnahmen).toEqual([['1001', 0]]);
  });

  it('aus: „📸 Fehlende Bilder“ nimmt weiterhin auf', () => {
    const t = boot();
    t.ctx.lscgAutoBildUmschalten();
    t.scan();
    t.ctx.captureAllMissingOsScreenshots();
    t.laufen();
    expect(t.aufnahmen).toEqual([['1001', 0]]);
  });
});

describe('Der Schalter', () => {
  it('speichert die Wahl, zeigt den Stand und meldet ihn', () => {
    const t = boot();
    t.ctx.lscgAutoBildUmschalten();
    expect(t.ctx.localStorage.getItem(KEY)).toBe('0');
    expect(t.attrs['aria-checked']).toBe('false');
    expect(t.meldungen.at(-1)).toMatch(/Auto-Screenshot aus/);
    t.ctx.lscgAutoBildUmschalten();
    expect(t.ctx.localStorage.getItem(KEY)).toBe('1');
    expect(t.attrs['aria-checked']).toBe('true');
    expect(t.meldungen.at(-1)).toMatch(/Auto-Screenshot an/);
  });

  it('während einer laufenden Serie verweist die Meldung auf Stop (die Serie läuft weiter)', () => {
    const t = boot();
    evalIn(t.ctx, "_osCaptureRunning = true; _osCaptureQueue = [{ mk: '1001', vIdx: 0 }];");
    t.ctx.lscgAutoBildUmschalten();
    expect(t.meldungen.at(-1)).toMatch(/Stop/);
    expect(evalIn(t.ctx, '_osCaptureQueue.length')).toBe(1);
  });

  it('lässt sich die Wahl nicht speichern, wird das sichtbar gemeldet', () => {
    const t = boot();
    t.ctx.localStorage.setItem = () => { throw new Error('voll'); };
    t.ctx.lscgAutoBildUmschalten();
    expect(t.meldungen.at(-1)).toMatch(/nicht gespeichert.*voll/);
    expect(t.ctx.lscgAutoBildAn()).toBe(true);
  });

  it('index.html: Schieberegler im Tab LSCG Outfits', () => {
    const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const tab = html.slice(html.indexOf('id="tab-outfit-scan"'), html.indexOf('<!-- /tab-outfit-scan -->'));
    expect(tab).toMatch(/class="nv-switch" id="lscgAutoBildSchalter" role="switch"[^>]*onclick="lscgAutoBildUmschalten\(\)"/);
  });
});
