<!-- GSD:project-start source:PROJECT.md -->

## Project

**BC Universal Configurator**

Ein browserbasiertes Begleit-Tool für Bondage Club (BC), das in einem eigenen Fenster neben dem Spiel läuft und per Bookmarklet-Loader über `postMessage` mit dem Spiel-Tab spricht. Es verwaltet Outfits, Curses, Inventar, Shop, Rang und Geld, scannt Outfits aus dem Spiel (inkl. Screenshots) und enthält einen Bot-Editor, dessen Trigger/Aktionen/Events zu injizierbarem Spielcode kompiliert werden. Alle Daten liegen clientseitig in IndexedDB; gehostet wird statisch auf GitHub Pages. Einziger Nutzer ist der Autor selbst.

**Core Value:** Gescannte Daten (Outfits, Versionen, Screenshots, Bots) gehen nie verloren — nichts wird automatisch gelöscht oder überschrieben, und jede Speicherung ist entweder erfolgreich oder sichtbar fehlgeschlagen.

### Constraints

- **Datenschutz-Regel**: Gespeicherte Scan-Daten werden nie automatisch gelöscht oder überschrieben — Kernwert des Tools; manuelles Löschen nur mit Bestätigung
- **Tech-Stack**: Vanilla JS ohne Build-Schritt in Produktion — das Tool muss weiterhin als statische Seite deploybar sein
- **Kompatibilität**: Bestehende IDB-Schlüssel (`BC_Bots_v2`, `BC_Outfits_v1`, `LSCG_DB`, `PROFILE_SCREENSHOTS` …) müssen beim Refactoring migrierbar bleiben; kein Datenverlust beim Update
- **Sicherheit**: Die Bridge ist die einzige Vertrauensgrenze — Origin-Prüfung auf beiden Seiten, EXEC nur aus dem Tool-Origin
- **Reihenfolge**: Refactoring erst, wenn die Tests aus der Stabilisierung existieren

<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->

## Technology Stack

- **Keine Build-Toolchain in Produktion** — statische Seite auf GitHub Pages. `package.json` existiert nur für Dev-Tooling (`npm test`, `npm run stempel`).
- **lz-string** — required for outfit import/export and data serialization; any outage breaks save/load functionality

## Configuration

- Settings stored in localStorage (browser local storage)
- Game communication via hardcoded origin: `https://animereviewer1-sketch.github.io`
- Cache busting via query string: `?_=[version]` on script includes

## Storage & Persistence

- **localStorage** — configuration, state, player settings (synchronous, ~5-10MB limit)
- **IndexedDB** — bot logs and large datasets (asynchronous, larger quota)
- No database backend — all state client-side
- No server-side API — communicates only with Bondage Club game via `window.postMessage`

## Code Generation

- Generates JavaScript code strings to be executed in the BC game tab
- Uses Base64 encoding for configuration serialization (prevents template literal injection)
- No external code evaluation — generated code is injected via `eval()` in BC context only

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

## Naming Patterns

- Module-private functions prefixed with underscore: `_saveRank()`, `_rankData`, `_buildBotCode()`
- Public API functions unprefixed: `rankDefNew()`, `moneyAddPlayer()`, `botField()`
- Module-private state prefixed with underscore: `_rankData`, `_money`, `_rankData.players`
- German identifiers throughout codebase (comments, variable names, UI text): `Spieler`, `Rang`, `farbe`, `Zonenname`
- Database/storage keys use SCREAMING_SNAKE_CASE: `'BC_Rank_v1'`, `'BC_Money_v1'`

## Code Style

- Code checked via `node --check` on all files (ad-hoc, manual process)

## Import Organization

- No imports/exports (plain browser JavaScript, no build step)
- Global namespace pollution: all functions and state are global or module-scoped
- Module A depends on Module B by checking `typeof B !== 'undefined'` before use
- Cross-module state access via globals: `typeof _money === 'function'` to call `_money` functions
- No explicit dependency declaration; implicit via function/variable references

## Error Handling

- `console.warn()` for recoverable errors with prefixed context: `'[Rank] IDB load error:'`
- `console.error()` rarely used; falls back to `console.warn()`
- User-facing errors via `alert()` and `confirm()`: `if(!confirm('Really delete?')) return;`
- Status messages via `showStatus()` helper: `showStatus('✅ Ränge: '+added+' neu...','success')`
- Errors don't throw; functions silently return `null` or `undefined`

## Logging

- Prefixed log messages with context in brackets: `'[Rank]'`, `'[Money]'`, `'[Bot]'`
- Errors and warnings only; success operations use UI feedback (showStatus)

## Comments

- Bug fixes referenced inline: `// FIX: validate origin to prevent other pages...`

## Function Design

- IDs passed as strings, not object references
- Null (`null`) used for "not found" (consistent): `return _rankData.defs.find(...) ?? null`

## Module Design

- No exports; all functions global or module-private
- Public functions available on window implicitly

## HTML Escaping & Attribute Safety

- Used for all user-provided text in HTML templates
- Pattern: `` `<span>${escHtml(value)}</span>` ``
- Escapes for use inside single-quoted JavaScript strings in onclick handlers
- Escapes: `\` → `\\`, `'` → `\'`, `\r` → `\\r`, `\n` → `\\n`, plus HTML entities
- NEVER use JSON.stringify for onclick values; use escJsAttr inside single quotes
- Pattern: `` `onclick="functionName('${escJsAttr(id)}')"` ``
- Reason: JSON.stringify uses double quotes, but onclick uses single quotes
- This breaks when value contains `"` character
- Special escaping rules for code generation in `bot-engine.js` `_buildBotCode()` function
- Template literal contains JavaScript code that must be valid on injection

<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

## Key Abstractions

- Purpose: Define bot automation rules
- Examples: Trigger (responds to chat), Action (performs item change), Event (time-based)
- Pattern: Each has type/conditions/target; conditions can be grouped with AND/OR

## Entry Points

- Location: User runs bookmarklet on BC game page
- Payload: Opens configurator popup and injects `loader.js` into BC tab
- Responsibility: Establishes bridge and makes game API accessible
- Location: Browser opens `https://animereviewer1-sketch.github.io/bc-configurator/`
- Responsibility: Loads all JS modules via `document.write()`, renders initial UI

## Architectural Constraints

- **Single window tool** — communicates with game via postMessage, no localStorage (uses IDB instead)
- **Origin-locked bridge** — `ALLOWED_ORIGIN = 'https://animereviewer1-sketch.github.io'` in loader.js, cannot receive messages from other origins
- **Template literal code generation** — bot code must be valid JavaScript and escape properly in template literal (hence Base64 encoding of config)
- **Event-driven async** — all postMessage responses are asynchronous, no blocking calls
- **No circular imports** — each module depends downward on items.js; items.js doesn't depend on feature modules (they register globals)
- **Global state in memory** — modules export functions and data as window globals; no module system

## Error Handling

- postMessage delivery not guaranteed — tool retries with ping/pong protocol

## Cross-Cutting Concerns

- Trigger conditions validated against condition type defs (bot-data.js)
- Item asset names validated against BC's Asset array
- Outfit wear validated on application (check for restrictions, effects, blocks)

<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:

- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
