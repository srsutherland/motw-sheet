# Architecture Overview

How the codebase is organized, for finding your way around quickly. Update it as the code evolves. Template: https://architecture.md/

## 1. Project Structure

```
motw-sheet/
├── src/                      # The app (Vue 3)
│   ├── components/           # Pages (one per route); their parts in subfolders
│   │   ├── view/             # View page sections (tracks, ratings, moves, features...)
│   │   ├── edit/             # Edit page sections; choosing, advancement
│   │   ├── new/              # New hunter page: the playbook list
│   │   └── shared/           # Generic building blocks (markdown text, details, popups)
│   ├── App.vue               # Query-string router, autosave
│   ├── Hunter.js             # Hunter class, schema version, record builders
│   ├── HunterState.js        # Computed hunter state; editing choices; improvements
│   ├── HunterContext.js      # provide/inject for the current hunter
│   ├── PlaybookData.js       # Ids, paths, @ references
│   ├── Playbooks.js          # Loads the playbook JSON
│   ├── Storage.js            # localStorage, import/export
│   ├── Validate.js           # Custom boons, checked against schema/
│   ├── SaveUpgrade.js        # Old saves to the current format
│   ├── Markdown.js           # Display-text markdown subset
│   ├── Format.js             # Text formatting (ratings lines)
│   └── Tags.js               # Gear tag parsing
├── playbooks/                # Playbook data
├── sources/                  # Submodule, private (_motw-sources): PDFs, md
│   ├── pdf/                  # PDF handouts; books/ for full books
│   │   └── extracted/        # Raw PDF extractor output, one folder per PDF
│   ├── md/                   # Reference transcription of the PDFs
│   ├── html/                 # md rendered, to compare against the PDF
│   └── scripts/              # PDF extraction, md -> html (Python)
├── schema/                   # JSON Schemas
│   └── json2ts/              # The schemas as TypeScript declarations (generated, for reading)
├── samples/                  # Sample hunter files (used by tests)
├── tests/                    # Engine and browser tests
├── res/                      # Styles, font, icon
├── docs/                     # Planning docs
├── .github/workflows/        # Deploy to GitHub Pages
├── AGENTS.md                 # Guidance for AI agents
├── DESIGN.md                 # Page/UI spec
└── ARCHITECTURE.md           # This document
```

## 2. High-Level System Diagram

```
playbooks/*.json ──> Playbooks.js ──> PlaybookData.js (ids, paths, @refs)
                                            │
Hunter (choices, stored) ──> HunterState.js (replays choices) ──> computed state ──> components
        │                                                                              │
        └──── Storage.js (localStorage, import/export, `computed` in saved files) <──┘ (autosave)
```

- A hunter stores only choices and plain values; ratings, moves, gear and features are computed by replaying `getting_started` step by step, then boons, then each improvement in the order taken, then the choices on gained items; boons' usermods swap parts of the playbook as it's replayed (`replace`)
- `hunter.playbook`, the one to read, is the hunter's copy (`base_playbook`) with the options boons `add` (`PlaybookData.js`: `withAdditions`); the copy itself isn't changed
- The hunter keeps its own copy of its playbook; references resolve against that copy first. Saved as a reference to the playbook file by default (loaded as a copy of it), or as the copy ("full" format)

## 3. Core Components

### 3.1. Frontend

Name: motw-sheet web app

Description: Create, view and edit *Monster of the Week* hunters. See `DESIGN.md`.

Technologies: Vue 3 (`<script setup>`), Vite, plain JavaScript, Font Awesome (icons)

Deployment: GitHub Pages (see 6)

#### Modules (`src/`)

- `Playbooks.js`
   - Imports the playbook JSON files
   - `files`: file id (`the_spellslinger`, `basic_moves`...) -> data
   - `homebrew`: homebrew boons (copied into a hunter in full, never referenced)
- `PlaybookData.js`
   - Auto ids, path index, `@` reference resolution
   - `optionsOf`: a container's options, each with its `written` form
   - Never mutates data; works on raw (non-reactive) objects
- `Hunter.js`
   - `Hunter` class, `SCHEMA_VERSION`
   - Record builders: `makeChoices`, `makeRecord`
   - `fromJSON`: upgrades older saves (`SaveUpgrade.js`), rejects versions it can't, ignores `computed`
- `HunterState.js`
   - `hunterState(h)`: moves, features, gear, ratings, picks, cross-offs, advanced basic moves
   - Choice editing: `choiceSet`, `toggleChoice`, `setTextChoice`
   - Improvements: budget, disabled, availability, costs
   - Boons: `boonOf`, `takenBoons`; usermods: `candidatesOf`, `usermodsFor`, `replacementsOf`
- `HunterContext.js`
   - `provideHunter`, `useHunter`, `useHunterState`
- `Storage.js`
   - localStorage, one key per hunter
   - `savedTitles`: each saved hunter's uid, name and playbook name, without loading it
   - Import/export
   - `toSaved`: adds `updated`, `computed`; playbook last. Options: `playbookRef` (default true), `computed` (default true)
- `SaveUpgrade.js`
   - `upgradeSave`: one step per breaking format change, each from one version to the next
- `Validate.js`
   - `readCustomBoon`: a boon written as JSON, checked against the schema (ajv, loaded on first use) and its references
- `Routes.js`
   - Hunter keys for URLs (`Dave-Johnson-the-Spell-Slinger`), and matching a URL's key to hunters
- `Markdown.js`
   - Markdown subset for display text
   - Escapes everything first (imported files can carry their own playbook text)
   - Wikilinks to basic moves and "+Rating" get `class="rated"`, `data-rating-name` and (given the hunter's ratings) `data-rating`, for their color
- `Format.js`
   - `ratingLineHtml`: "Charm-1, Cool+1, ...", numbers marked like `.rated` text
   - `ratingData`: the `data-rating-name` / `data-rating` attributes
- `Tags.js`
   - Typed gear tags: "1 harm magic" -> `["1-harm", "magic"]`

#### Components (`src/components/`)

- `App.vue`: router (`?new`, `?view={key}`, `?edit={key}`, `?styles`, `?sources`; GitHub Pages can't serve other paths), autosave, `provideHunter`
- `ViewHunter.vue` + `view/`: view page; sections are `View*`; `Track.vue` is the generic box track (luck, harm, experience wrap it)
- `EditHunter.vue` + `edit/`: edit page; sections are `Edit*` (gear, moves, features, look, ratings, history, improvements, boons), plus the editing parts the view page also uses
   - `ChooseRule.vue`: renders any `choose` rule (options, limits, free text, nested choices)
   - `AdvancementButton.vue` opens `ImprovementPicker.vue` (the Advancement dialog)
   - `EditBoons.vue` opens `BoonPicker.vue` (the "Add a boon" dialog); both show a boon's usermods with `UsermodChoices.vue`
- `ActionList.vue`: home page (saved hunters, import); `NewHunter.vue` + `new/`: new hunter page
- `debug/`: `StylesPage.vue`, a styles preview; each `StylesPanel.vue` provides one stub hunter, in one color scheme
   - `SourcesPage.vue` (with `SourcesTree.vue`): the `sources/` files, from `virtual:sources-index` (`vite.config.js`; dev server only)
- `shared/`: `MarkdownText.vue` (with basic move popups on wikilinks), `MoveDetails.vue`, `HoverPopup.vue`, `PopupBox.vue` (the box of both kinds of hover popup), `IconButton.vue`, `BasicMoveText.vue`, `ErrorBoundary.vue` (errors thrown inside a page, with stack traces, above it)

#### Patterns

- The hunter comes from `useHunter()`, not props. It's a ref: read `hunter.value` inside functions (`const h = hunter.value;`), never once at setup (the provider can swap hunters while a component stays mounted). A future Keeper view can provide a different hunter per subtree
- Edit choices through `HunterState.js` (`toggleChoice`, `setTextChoice`), not by mutating arrays in components
- Rules live on choices, not sections; a rule's hunter-side record is found with `choiceSet(record, holder, i)`

### 3.2. Backend Services

None: static site; everything runs in the browser.

## 4. Data Stores

Formats: `schema/` (JSON Schema, checked by `npm test`); background and decisions in `docs/Schema Notes.md`.

### 4.1. Playbook JSON

Type: static JSON in `playbooks/`, bundled into the app

Purpose: the app's source of truth for playbook content. The PDFs are the ultimate source; `sources/md/` is a reference transcription of them. Game text comes from those, never from memory

Key files: `the-*.json` (one per playbook), `basic_moves.json`

Versions: `schema_version` (date of the last breaking change) and `updated`

### 4.2. Hunters

Type: browser localStorage, one key per hunter (`motw-sheet.hunter.{uid}`); JSON file import/export

Purpose: the user's hunters; nothing leaves the browser

Versions: `schema_version` in `src/Hunter.js`; older saves are upgraded on load (`SaveUpgrade.js`); versions with no upgrade step load as "old format" (delete only). Breaking changes: bump the version, add an upgrade step, convert `samples/`

## 5. External Integrations / APIs

None. (Google Drive sync: see `docs/Roadmap.md`.)

## 6. Deployment & Infrastructure

Hosting: GitHub Pages, base path `/motw-sheet/`

CI/CD: GitHub Actions (`.github/workflows/deploy.yml`) builds and deploys on every push to `main`; tests don't run there yet

Monitoring & Logging: none

## 7. Security Considerations

- No accounts, no server; data stays in the browser
- Imported hunter files are untrusted: they can carry their own playbook copy, whose text is rendered as HTML. `Markdown.js` escapes everything first; render display text only through it (`MarkdownText.vue`)

## 8. Development & Testing Environment

Local Setup Instructions: see `README.md`

Testing Frameworks: `tests/engine.test.mjs` (real modules through Vite's `ssrLoadModule`); `tests/e2e/` (Playwright via `playwright-core`, driving an installed Edge or Chrome; `run.mjs` starts and stops the dev server); `tests/schema.test.mjs` (data files against `schema/`, with ajv; `schema/json2ts/` up to date); `tests/check.mjs` (assertions)

Code Quality Tools: ESLint with `@stylistic` and `eslint-plugin-vue` (formatting included; no Prettier). See `AGENTS.md`

## 9. Future Considerations / Roadmap

See `docs/Roadmap.md`.

## 10. Project Identification

Project Name: motw-sheet (working title; see `docs/Name Ideas.md`)

Repository URL: https://github.com/srsutherland/motw-sheet

Primary Contact/Team: Sean Sutherland (GitHub: @srsutherland)

Date of Last Update: 2026-10-16

## 11. Glossary / Acronyms

### Game terms

- **Hunter**: a player character
- **Keeper**: the GM
- **Playbook**: a character type (the Spell-Slinger, the Expert...); one sheet each
- **Ratings**: Charm, Cool, Sharp, Tough, Weird; added to rolls
- **Basic moves**: moves every hunter has, each rolled with a rating; "advanced" versions unlock through advanced improvements
- **Moves**: a playbook's own special abilities
- **Luck**: a track of marks, spent to change a roll or avoid harm; full = Doomed. Each playbook adds a luck *special*
- **Harm**: a track of injury, Okay to Dying; at 4+ the wound is *unstable*
- **Experience**: 5 boxes; filling them levels the hunter up
- **Improvement**: what a level up buys. *Advanced* improvements unlock after 5 level ups; *mythic* ones are homebrew (this app's) and cost more than one
- **Gear**: weapons and equipment, described by tags ("2-harm close loud")
- **Look**: appearance, picked from short lists or written in
- **History**: how the hunter knows each other hunter at the table

### Data terms

- **Feature**: a playbook-specific thing that isn't a move (Combat Magic, Haven); shown before or after moves (pre-moves / post-moves)
- **Options**: what the playbook offers to choose from
- **`choose`**: a rule on a playbook object: `from` (where to choose), a `verb` (`pick`, `cross`, `remove`, `attach`) and its `count`
- **Chosen**: what the hunter picked, stored with the `choose` rule's object
- **Selected**: computed, on the object that has the options, from any source
- **`id` / `ref`**: `id` defines something (playbook); `ref` points at it (hunter). A reference with nothing attached is just its string
- **`@` reference**: a path of ids (`@combat_magic.bases.blast`); relative to its container or playbook root unless the first segment is a file id; `@this`: the object it's written in
- **`@textbox`**: a free-text option
- **`getting_started`**: character creation, in steps, each in the same shape as an improvement (`grant` + `choose`)
- **Usermod**: a boon's change to the hunter's playbook (`replace` one part with another)
- **Record**: the hunter's side of a playbook object: a reference, or `{ ref, chosen }` / `{ from, chosen }`
- **Full / slim**: hunter files with the whole playbook copy / references only (slim not built)
- **`computed`**: what the sheet shows, saved for readers of the file; ignored on load
- **`schema_version`**: the date of the last breaking format change

See also: `docs/Schema Notes.md` (data terms in depth), the *Monster of the Week* rules and `sources/md/` (game terms).
