import { describe, it, expect } from 'vitest';
import { loadScript, evalIn, makeElementStub } from './helpers/loadScript.js';

// Beim Verlassen des Profil-Tabs wird die Liste geleert (_profilDomFreigeben). Text, den man im Umbenennen-Feld schon getippt, aber noch
// nicht gespeichert hat, soll dabei nicht verloren gehen: er wird als Entwurf gemerkt und beim nächsten Zeichnen wieder eingesetzt.
// (Die Profile selbst – PROFILES – werden von alledem nie angefasst.)

function boot() {
  const els = { profileListEl: makeElementStub() };   // das Listen-Element gibt es von Anfang an
  const ctx = loadScript(['items.js'], { setTimeout: () => 0, clearTimeout: () => {} });
  ctx.document.getElementById = (id) => (els[id] ||= makeElementStub());
  evalIn(ctx, 'idbSet = function () {};');
  return { ctx, els };
}
const lies = (ctx, a) => evalIn(ctx, a);

describe('Umbenennen-Entwurf beim Freigeben des Profil-Tabs', () => {
  it('merkt den getippten Text der Karte im Bearbeiten-Modus', () => {
    const { ctx, els } = boot();
    els.profileListEl.querySelector = () => ({ value: 'Neuer Name' });
    evalIn(ctx, "_profileEditMode = 'Besitzer - Outfit 1';");
    evalIn(ctx, '_profilDomFreigeben();');
    expect(lies(ctx, '_profilNameEntwurf')).toEqual({ name: 'Besitzer - Outfit 1', wert: 'Neuer Name' });
    expect(els.profileListEl.innerHTML).toBe('');   // die Liste ist geleert
  });

  it('merkt nichts, wenn der Text unverändert ist', () => {
    const { ctx, els } = boot();
    els.profileListEl.querySelector = () => ({ value: 'Besitzer - Outfit 1' });
    evalIn(ctx, "_profileEditMode = 'Besitzer - Outfit 1'; _profilNameEntwurf = null;");
    evalIn(ctx, '_profilDomFreigeben();');
    expect(lies(ctx, '_profilNameEntwurf')).toBeNull();
  });

  it('merkt nichts ohne Bearbeiten-Modus oder ohne Feld', () => {
    const { ctx, els } = boot();
    els.profileListEl.querySelector = () => ({ value: 'irgendwas' });
    evalIn(ctx, '_profileEditMode = null; _profilNameEntwurf = null;');
    evalIn(ctx, '_profilDomFreigeben();');
    expect(lies(ctx, '_profilNameEntwurf')).toBeNull();
    els.profileListEl.querySelector = () => null;
    evalIn(ctx, "_profileEditMode = 'A - b';");
    evalIn(ctx, '_profilDomFreigeben();');
    expect(lies(ctx, '_profilNameEntwurf')).toBeNull();
  });

  it('ein werfendes querySelector blockiert das Freigeben nicht', () => {
    const { ctx, els } = boot();
    els.profileListEl.querySelector = () => { throw new Error('kaputt'); };
    evalIn(ctx, "_profileEditMode = 'A - b';");
    expect(() => evalIn(ctx, '_profilDomFreigeben();')).not.toThrow();
    expect(els.profileListEl.innerHTML).toBe('');
  });

  it('Bearbeiten-Modus bewusst umschalten verwirft einen alten Entwurf', () => {
    const { ctx } = boot();
    evalIn(ctx, `
      renderProfileList = function () {};
      _profileNameMap['p_0'] = 'A - b';
      _profileEditMode = null;
      _profilNameEntwurf = { name: 'A - b', wert: 'Alter Entwurf' };
      profileToggleEdit('p_0');
    `);
    expect(lies(ctx, '_profilNameEntwurf')).toBeNull();
    expect(lies(ctx, '_profileEditMode')).toBe('A - b');
  });

  it('das Freigeben verändert keine Profildaten', () => {
    const { ctx, els } = boot();
    els.profileListEl.querySelector = () => ({ value: 'Neuer Name' });
    evalIn(ctx, `
      Object.keys(PROFILES).forEach(k => delete PROFILES[k]);
      PROFILES['Besitzer - Outfit 1'] = { items: [{ group: 'G', asset: 'A' }], date: '2026-10-10' };
      __vor = JSON.stringify(PROFILES);
      _profileEditMode = 'Besitzer - Outfit 1';
      _profilDomFreigeben();
    `);
    expect(lies(ctx, 'JSON.stringify(PROFILES) === __vor')).toBe(true);
    expect(lies(ctx, 'Object.keys(PROFILES).length')).toBe(1);
  });
});

describe('Obergrenze beim Neuzeichnen der LSCG-Liste', () => {
  it('OS_MAX_VORAB deckelt wie CURSE_MAX_VORAB (1500 Hüllen)', () => {
    const { ctx } = boot();
    expect(lies(ctx, 'OS_MAX_VORAB')).toBe(1500);
    expect(lies(ctx, 'CURSE_MAX_VORAB')).toBe(1500);
  });
});
