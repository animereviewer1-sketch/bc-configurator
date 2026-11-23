import { describe, it, expect, vi } from 'vitest';
import { loadScript, evalIn } from './helpers/loadScript.js';

// Tab-Wechsel gibt den DOM des verlassenen Tabs frei (switchTab → _tabDomFreigeben).
// Die vier Freigabe-Funktionen liegen bei ihren Tabs (_curseDomFreigeben, _profilDomFreigeben, _osDomFreigeben, _mbsDomFreigeben);
// hier werden sie ausdrücklich ersetzt (Attrappe oder undefined), damit der Test nicht davon abhängt, welche es gerade schon gibt.

function boot() {
  const timers = [];
  const warn = vi.fn();
  const ctx = loadScript(['items.js'], {
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
    console: { ...console, warn },
  });
  timers.length = 0;   // Start-Timer von items.js interessieren hier nicht
  ctx.__log = [];
  evalIn(ctx, `
    renderOutfitList = function () {}; renderOutfitMemberChips = function () {}; _autoOutfitCode = function () {};
    renderProfileList = function () { __log.push('render:profil'); };
    renderCurseTab = function () { __log.push('render:curse'); };  _updateCurseDefaultOutfitBtn = function () {};
    renderBotTab = function () {}; renderLogTab = function () {}; renderMoneyTab = function () {}; renderRankTab = function () {};
    renderShopTab = function () {}; renderOutfitImportTab = function () {};   // Renderer anderer Dateien (hier nicht geladen)
    _sfOsErstmals = function () { return false; };
    renderOutfitScanTab = function () { __log.push('render:os'); };
    _renderMbsWheelTab = function () { __log.push('render:wheel'); };  scanWheelOutfits = function () {};
    _curseDomFreigeben = function () { __log.push('frei:curse'); };
    _profilDomFreigeben = function () { __log.push('frei:profil'); };
    _osDomFreigeben = function () { __log.push('frei:os'); };
    _mbsDomFreigeben = function () { __log.push('frei:wheel'); };
  `);
  const laufen = () => { timers.splice(0).forEach((f) => f()); };   // die gesammelten setTimeout-Rückrufe feuern
  const frei = () => ctx.__log.filter((e) => e.startsWith('frei:'));
  const leeren = () => { ctx.__log.length = 0; timers.length = 0; };
  const tab = (t) => evalIn(ctx, `switchTab(${JSON.stringify(t)}); _activeTab`);
  return { ctx, warn, laufen, frei, leeren, tab, log: () => ctx.__log };
}

describe('Zuordnung: welcher Tab gibt was frei', () => {
  const ZUORDNUNG = [
    ['curse',       'frei:curse'],
    ['outfit',      'frei:profil'],
    ['outfit-scan', 'frei:os'],
    ['lscg-wheel',  'frei:wheel'],
  ];

  it.each(ZUORDNUNG)('%s verlassen → genau %s', (tabName, erwartet) => {
    const t = boot();
    t.tab(tabName);
    t.leeren();
    expect(t.tab('items')).toBe('items');
    expect(t.frei()).toEqual([erwartet]);
  });

  it('Tabs ohne lange Liste geben nichts frei (Items, Bot, Shop …)', () => {
    const t = boot();
    for (const name of ['items', 'bot', 'shop', 'rank', 'money', 'itemdefs', 'inventar', 'outfit-import', 'log']) {
      t.tab(name);
      t.tab('items');
    }
    expect(t.frei()).toEqual([]);
  });

  it('Wechsel von einem Listen-Tab zum nächsten: nur der verlassene wird freigegeben, nie der neue', () => {
    const t = boot();
    t.tab('curse');
    t.leeren();
    t.tab('outfit');
    expect(t.frei()).toEqual(['frei:curse']);
    t.tab('outfit-scan');
    t.tab('lscg-wheel');
    t.tab('curse');
    expect(t.frei()).toEqual(['frei:curse', 'frei:profil', 'frei:os', 'frei:wheel']);
  });

  it('die Freigabe läuft, bevor der neue Tab zeichnet, und der neue Tab zeichnet trotzdem', () => {
    const t = boot();
    t.tab('curse');
    t.leeren();
    t.tab('outfit-scan');
    expect(t.log()).toEqual(['frei:curse', 'render:os']);
  });
});

describe('Nicht beim gleichen Tab', () => {
  it('derselbe Tab noch einmal (Klick auf den aktiven Tab, Nova-Navigation) gibt nichts frei', () => {
    const t = boot();
    for (const name of ['curse', 'outfit', 'outfit-scan', 'lscg-wheel']) {
      t.tab(name);
      t.leeren();
      t.tab(name);
      expect(t.frei(), name).toEqual([]);
    }
  });

  it('_tabDomFreigeben ruft für unbekannte Tabs nichts auf', () => {
    const t = boot();
    evalIn(t.ctx, "_tabDomFreigeben('items'); _tabDomFreigeben('gibts-nicht'); _tabDomFreigeben(undefined);");
    expect(t.frei()).toEqual([]);
    expect(t.warn).not.toHaveBeenCalled();
  });
});

describe('Ein Fehler in der Freigabe blockiert den Tab-Wechsel nie', () => {
  it.each([
    ['curse',       '_curseDomFreigeben'],
    ['outfit',      '_profilDomFreigeben'],
    ['outfit-scan', '_osDomFreigeben'],
    ['lscg-wheel',  '_mbsDomFreigeben'],
  ])('werfendes %s: Tab wechselt, Warnung, neuer Tab zeichnet', (tabName, fnName) => {
    const t = boot();
    evalIn(t.ctx, `${fnName} = function () { throw new Error('kaputt'); };`);
    t.tab(tabName);
    t.leeren();
    expect(() => t.tab('outfit-scan')).not.toThrow();
    expect(evalIn(t.ctx, '_activeTab')).toBe('outfit-scan');
    expect(t.warn).toHaveBeenCalledTimes(tabName === 'outfit-scan' ? 0 : 1);
    if (tabName !== 'outfit-scan') {
      const args = t.warn.mock.calls[0];
      expect(args[0]).toBe('[Tab] DOM freigeben:');
      expect(args[1]).toBe(tabName);
      expect(args[2].message).toBe('kaputt');   // (Error aus der vm-Sandbox ist nicht instanceof Error des Tests)
    }
    expect(t.log()).toContain('render:os');   // der Rest von switchTab lief weiter
  });

  it('auch die Pane-Umschaltung vor der Freigabe ist unberührt (Tab-Knöpfe werden gesetzt)', () => {
    const t = boot();
    const gesetzt = [];
    evalIn(t.ctx, `
      _curseDomFreigeben = function () { throw new Error('kaputt'); };
      document.getElementById = function (id) { const s = { classList: { toggle(c, an) { __gesetzt.push(id + ':' + an); }, add() {}, remove() {}, contains: () => false }, style: {} }; return s; };
    `);
    t.ctx.__gesetzt = gesetzt;
    t.tab('curse');
    gesetzt.length = 0;
    t.tab('items');
    expect(gesetzt).toContain('tab-items:true');
    expect(gesetzt).toContain('tab-curse:false');
  });
});

describe('Fehlende Freigabe-Funktionen werden übersprungen', () => {
  it('alle vier fehlen: kein Fehler, keine Warnung, Tab wechselt und zeichnet', () => {
    const t = boot();
    evalIn(t.ctx, '_curseDomFreigeben = undefined; _profilDomFreigeben = undefined; _osDomFreigeben = undefined; _mbsDomFreigeben = undefined;');
    for (const name of ['curse', 'outfit', 'outfit-scan', 'lscg-wheel', 'items']) {
      expect(() => t.tab(name)).not.toThrow();
      expect(evalIn(t.ctx, '_activeTab')).toBe(name);
    }
    expect(t.warn).not.toHaveBeenCalled();
    expect(t.frei()).toEqual([]);
    expect(t.log()).toContain('render:os');
  });

  it('nur eine fehlt: die anderen laufen weiter', () => {
    const t = boot();
    evalIn(t.ctx, '_osDomFreigeben = undefined;');
    for (const name of ['curse', 'outfit', 'outfit-scan', 'lscg-wheel', 'items']) t.tab(name);
    expect(t.frei()).toEqual(['frei:curse', 'frei:profil', 'frei:wheel']);
    expect(t.warn).not.toHaveBeenCalled();
  });

  it('eine erst später definierte Funktion wird beim nächsten Wechsel gefunden (Nachschlagen beim Aufruf, nicht beim Laden)', () => {
    const t = boot();
    evalIn(t.ctx, '_profilDomFreigeben = undefined;');
    t.tab('outfit');
    t.tab('items');
    expect(t.frei()).toEqual([]);
    evalIn(t.ctx, "_profilDomFreigeben = function () { __log.push('frei:profil'); };");
    t.tab('outfit');
    t.tab('items');
    expect(t.frei()).toEqual(['frei:profil']);
  });
});

describe('Nichts zeichnet in einen eben verlassenen Tab', () => {
  it('der verzögerte Render von switchTab entfällt, wenn der Tab bis dahin schon wieder verlassen ist', () => {
    const t = boot();
    t.tab('curse');
    t.tab('outfit');
    t.tab('items');   // beide Tabs sind verlassen, bevor die verzögerten Render (setTimeout 0) feuern
    t.laufen();
    expect(t.log()).not.toContain('render:curse');
    expect(t.log()).not.toContain('render:profil');
  });

  it('bleibt der Tab offen, zeichnen die verzögerten Render wie bisher', () => {
    const t = boot();
    t.tab('curse');
    t.laufen();
    expect(t.log()).toContain('render:curse');
    t.leeren();
    t.tab('outfit');
    t.laufen();
    expect(t.log()).toContain('render:profil');
  });

  it('gedrosselte Zeichner prüfen den Tab erst beim Feuern', () => {
    const t = boot();
    const fall = [
      ['outfit',      '_debouncedRenderProfileList', 'render:profil'],
      ['curse',       '_debouncedRenderCurseTab',    'render:curse'],
      ['outfit-scan', '_debouncedRenderOutfitScanTab', 'render:os'],
      ['lscg-wheel',  '_debouncedRenderMbsWheelTab', 'render:wheel'],
    ];
    for (const [tabName, fn, spur] of fall) {
      // noch offen: zeichnet
      evalIn(t.ctx, `_activeTab = ${JSON.stringify(tabName)};`);
      t.leeren();
      evalIn(t.ctx, `${fn}();`);
      t.laufen();
      expect(t.log(), tabName + ' offen').toContain(spur);
      // zwischen Planen und Feuern verlassen: zeichnet nicht
      t.leeren();
      evalIn(t.ctx, `${fn}(); _activeTab = 'items';`);
      t.laufen();
      expect(t.log(), tabName + ' verlassen').not.toContain(spur);
    }
  });

  it('Suche in LSCG Outfits / MBS Wheel: Tab verlassen → Suchbegriff wird gemerkt, aber nicht im Hintergrund gezeichnet', () => {
    const t = boot();
    evalIn(t.ctx, "_activeTab = 'lscg-wheel'; mbsWheelSearch('Ada');");
    t.laufen();
    expect(t.log()).toContain('render:wheel');
    expect(evalIn(t.ctx, '_mbsWheelSearch')).toBe('ada');

    t.leeren();
    evalIn(t.ctx, "mbsWheelSearch('Bea'); _activeTab = 'items';");
    t.laufen();
    expect(t.log()).not.toContain('render:wheel');
    expect(evalIn(t.ctx, '_mbsWheelSearch')).toBe('bea');   // der Suchbegriff gilt, sobald man zurückkommt

    t.leeren();
    evalIn(t.ctx, "_activeTab = 'outfit-scan'; osSearch('Ada');");
    t.laufen();
    expect(t.log()).toContain('render:os');

    t.leeren();
    evalIn(t.ctx, "osSearch('Bea'); _activeTab = 'items';");
    t.laufen();
    expect(t.log()).not.toContain('render:os');
    expect(evalIn(t.ctx, '_osSearchQuery')).toBe('bea');
  });
});
