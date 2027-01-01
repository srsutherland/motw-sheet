Working notes on the playbook data design. The formats themselves, as JSON Schema: `schema/`. See `Playbook Survey.md` for what the 12 playbooks need, and `playbooks/the-spellslinger.json` for the Spell-Slinger written to these notes.

Sections: **Decided** (with where it was decided), **Needs** (from the playbook data), **Proposals** (not yet discussed; don't treat as decided), **Open questions**.

# Decided

## Principle

- The data's structure follows the paper playbook as closely as possible
   - Tiebreaker for naming and structure questions

## Layout

- Section order is set by the renderer, matching the paper sheet (DESIGN.md)
   - Fixed areas, including "pre-moves" and "post-moves" for features
   - Each area is ordered within
   - e.g. Combat Magic is a pre-move feature; the Expert's Haven is a post-move feature
   - Sibling headings on the sheet are separate features: Monster Breed, Curse, Natural Attacks

## Terms

- **Feature**: a playbook-specific thing that isn't a move (Haven, Combat Magic, Background, Fate, Heat, Agency, Breed); goes in pre-moves or post-moves
- **Options**: what the playbook offers
- **`chosen`**: what the hunter picked; stored with the `choose` rule's object
- **`selected`**: computed, on the object that has the `options` (from any source)
- Objects may get an explicit `"type"`: `move`, `gear`, `feature`, `improvement`, etc.
   - Where reasonable, type may (should) be implicit.
   - Plain values (look, ratings lines, history) are implicitly typed by their key

## Ids

- Auto-assigned by default (from the name); an explicit `"id"` overrides
- Things without a name: case by case
   - The Professional's granted move: named Deal with the Agency (its advanced improvement calls it that)
   - The Initiate's granted move: named Good Standing
- Improvement ids: explicit, short, unique across *all* improvement lists (not just within one)
   - e.g. `more_combat_magic`, `more_combat_magic_2`, `advanced_basic_1`, `cross_off_tt`
   - Mythic improvements are prefixed `mythic_`
- Plain values (look, ratings lines, history) have no ids: they're copied into the hunter in full, even in the slim version

## References

- Prefixed with `@` to distinguish them from ids
- Scoped with dots: `the_expert.haven`, `the_spellslinger.combat_magic.fire`
   - Paths follow ids, not JSON keys (no `.options.` step)
   - An object at a playbook's root with no id goes by its key (`@ratings_base`, `@history`)
- Resolved from the playbook root: `@combat_magic` means this playbook's `combat_magic`, wherever it's written
   - (For now; revisit if it causes problems)
- `@this`: the object the reference is written in
- A known first segment makes a reference absolute: playbook ids (`the_*`), `basic_moves`, `shared`
   - `@the_expert.haven`, `@basic_moves.use_magic.heal`
- `schema/`: each kind of reference is its own definition, `ref_*` (`ref_path`, `ref_this`, `ref_allPlaybooks`...)
   - Definition names: a `prefix_` marks a family; otherwise camelCase (`chooseRule`)

## Getting started

- Character creation is `getting_started` (as on the paper playbook), in steps, each in the same shape as improvements: `grant` + `choose`
   - A step has an id, so it can be referred to (`@getting_started.gear`); its grants go with it (Divine armour, in `gear`)
- For moves and features (the things improvements can add to), plus starting gear
   - Look, ratings, history are not in `getting_started`; they have their own logic
- Every choice has a source: `getting_started`, or a specific improvement
- The choice is stored with its source
- A hunter's state = `getting_started`, then each improvement **in the order taken**
- `getting_started` belongs to the hunter's *current* playbook

## Choosing

- `"from"` takes a container (a feature, or an option with its own options) and offers its options
   - One form only; no explicit `.options`
- `"grant"` takes the thing itself: you gain it
- `"choose"` can be a list, for improvements that do more than one thing
- Each `choose` rule has a `verb` and its `count`; the hunter's stored choices are references, their meaning comes from the verb:

| Verb      | Meaning                                   | Choosing from |
| --------- | ----------------------------------------- | --- |
| `pick`    | add it                                    | the container's options |
| `cross`   | strike it out; stays visible, crossed off | the container's options |
| `remove`  | undo an earlier pick                      | the hunter's current picks from that container |
| `attach`  | attach this option to one of your picks   | the hunter's current picks from that container |
| `replace` | swap an earlier pick for another option   | the hunter's current picks from that container; then one of its other options |

- `replace` with `"custom": true`: the replacement may be written in (the Divine's "a new mission of your creation")

- A choice that belongs to a move or feature lives on that move or feature (`"from": "@this"`, the default when `from` is left out)
   - Gaining it, from `getting_started`, a grant, or an improvement, triggers the choice
   - e.g. Practitioner, Tools and Techniques, Arcane Reputation

```jsonc
// on the Tools and Techniques move
{ "choose": { "verb": "cross", "count": 1 } }

// Divine: change your mission
{ "choose": { "from": "@mission", "verb": "replace", "count": 1, "custom": true } }

// Flake: gain a haven
{ "description": "Gain a haven, like the Expert has, with two options",
  "grant": "@the_expert.haven",
  "choose": { "from": "@the_expert.haven", "verb": "pick", "count": 2 } }
```

## Display-only sub-items

- Sub-items that aren't chosen when building the hunter (Could've Been Worse: Fizzle / This Is Gonna Suck, chosen during play) go under a sub-key, not `options`
   - Key name case by case; `details` for Could've Been Worse
- Monster Breed Suggestions: `details` in the feature's `on_edit`, display only (presets: open question)

## Placement

- A picked or granted item goes where its `type` says, not where it was picked from
   - Every move goes in `Hunter.moves`, whichever playbook it's from
   - A feature goes in its area (pre-moves / post-moves), as in its home playbook
- Choices from a feature's options are shown inside that feature, whatever their source (needs extra logic)
- "Get an X like the Y has" is a generic reference into another playbook, not a special case
   - The haven belongs to the Expert; others reference `@the_expert.haven`

## Selection rules

Limits on a `choose` (exact syntax not final):

| Rule                                    | Covers |
| --------------------------------------- | --- |
| `"verb": "pick", "count": 3`            | most choices |
| `"min": 1`, `"min": 2`                  | "one or more" (Wronged), "at least two" (Heat) |
| `"verb": "pick", "count": 1, "min": 0`  | optional gear |
| `"verb": "cross", "count": 1`           | Tools & Techniques |
| limits per sub-list, keyed by reference | Combat Magic (3, at least 1 base), Monstrous natural attacks (2, at least 1 base, at most 1 extra) |

- A feature with sub-lists is one container: Combat Magic's options are two sub-lists, `bases` and `effects`
- Gear categories: sub-lists of `starting_gear`, a `getting_started` rule each (Professional: `serious` pick 1, `normal` pick 2, `armour` pick 1)
- A sub-list can have a `description`: shown under its name on the edit page (Monster Breed's origin and alignment)
- Monstrous natural attacks: extras `attach` to one of your bases, so an improvement can add an extra to a base you have; the same extra can't be taken twice

```jsonc
// an extra; `extras` is a sub-list of natural_attacks
{ "name": "Add +1 harm to a base", "choose": { "from": "@natural_attacks.bases", "verb": "attach", "count": 1 } }
// hunter: { "ref": "@extras.add_1_harm_to_a_base", "chosen": ["@teeth"] }
```

```jsonc
{ "choose": { "from": "@combat_magic", "verb": "pick", "count": 3,
              "limits": { "@combat_magic.bases": { "min": 1 } } } }
```

## Free text

- A free-text entry is an option like any other: `@textbox`, inline with the rest (look, Chosen material)
- Once filled in: `{ "ref": "@textbox", "text": "weary" }`
- Each `@textbox` is picked at most once; for several entries, list it several times (Arcane Reputation: three)
- Pick one or write your own: plain strings plus a `@textbox` (Monster Breed's origin and alignment; the Professional's Agency: who you work for, goal)

```jsonc
"origin": { "name": "Origin",
  "options": ["Always this way", "Originally human, transformed somehow", "@textbox"] }
```

## Look, ratings, history

- Plain values, not objects: strings (look, history) and rating lines
- `look` is a container like the others: `{ "id": "look", "heading": "...", "options": [...] }`, one pick from each trait; the hunter's `look` is trait id -> the pick
- No ids; copied into the hunter in full
- Their own logic, not `getting_started`
- History options are pre-fills; the hunter can edit them freely

## Ratings

- Playbooks have `ratings_base`
- A custom line: a rating with a list has the numbers to pick from; the hunter stores the ones picked
- Current ratings are computed in `Hunter` (the chosen base + improvements), not stored
- Remove `h.stats`

```jsonc
// playbook
"ratings_base": { "options": [
  { "charm": 1, "cool": 1, "sharp": 2, "tough": -1, "weird": 0 },
  { "charm": [-1, 0, 1, 2], "cool": [-1, 0, 1, 2], ... } ] }

// hunter
"ratings_base": { "charm": 2, "cool": 0, "sharp": 1, "tough": -1, "weird": 1 }
```

## Gear

- `starting_gear`: chosen in `getting_started` (so it can be revised later), limits enforced
- Gear gets its own logic: arbitrary gear can be added as play goes on

## Improvements

- `improvements` is a container (its description: the leveling-up text) of three lists, `basic`, `advanced`, `mythic`, each with a `name`: `@improvements.advanced.any_rating`
- Either a pre-determined effect, or a reference to a list to choose from (DESIGN.md)
- The choice is made on, and stored with, the improvement (DESIGN.md)
- Chosen in a popup, or a dropdown if simple (DESIGN.md)
- Specials that cost more than one unspent improvement: ignore for now
- Redo / remove improvements: implementation detail, not a design question
- "+1 to any rating": sub-options, one per rating, each a fixed effect; `"choose": { "verb": "pick", "count": 1 }`
- Either/or (Professional: add a resource tag *or* change a red tape tag): sub-options the same way, each with its own choice (change = `remove` + `pick`)
- Monstrous "Free yourself from the curse": `cross` the curse (stays visible, crossed off), plus -1 Weird
   - Long term, DRY it to `"from": "@shared.improve_any_rating"`
- "Mark two basic moves as advanced": a pick plus an effect, `advance_basic_move`
- Advanced improvements unlock at level 5 (the paper: "after you have leveled up five times"): `"requires": { "level": 5 }`
- "Change this hunter to a new type": its own flow (choose what to keep); the old playbook's sheet goes in `past_lives`, keyed by the previous playbook's name (not built)
- Mythic improvements are **homebrew**: not on the paper playbook
   - For now they cost 2 (`"cost": 2` on the list)
   - Intended (post-MVP): the Keeper picks how they cost; the hunter enters it. A starting cost plus a scaling rule (fixed, linear, maybe others), or entering the cost each time
- Leveling up can be skipped; the improvement stays unspent (e.g. to save up for a mythic one)
- An improvement can be taken before all its choices are made

## Boons

Working name: things granted from outside the sheet (the Keeper, another hunter, homebrew).

- A playbook declares what it gives other hunters in a top-level `boons` list; the edit page offers every other playbook's (`@*.boons`)
- Homebrew boons: their own file, `playbooks/homebrew.json`; copied into the hunter in full when taken, never referenced
   - Ids can be long, for clarity (`starting_gear_from_another_playbook`)
- Written like improvements (grant / choose / effects)
- Stored in the hunter's `boons`, written like improvements; applied after `getting_started`, before improvements
   - A boon stored in full: wrapped, with the hunter's choices beside it (`{ boon, chosen }`)
- "Add an item from another playbook": gear only
- Custom JSON: one boon in the playbook format, checked against the schema, stored in full
- Edit page: at the bottom, like improvements ("Add a boon" dialog: from other hunters, homebrew, custom JSON); view page: their own list, below improvements

```jsonc
// the-professional.json
"boons": { "id": "boons", "options": [
  { "id": "hired_by_the_agency", "name": "Hired by the Agency",
    "grant": "@the_professional.moves.deal_with_the_agency", ... } ] }

// homebrew.json
{ "id": "give_bonus_gear", "name": "Bonus gear from another playbook",
  "choose": { "from": "@*.starting_gear", "verb": "pick", "count": 1 } }

// hunter
"boons": [
  "@the_professional.boons.hired_by_the_agency",
  { "boon": { "id": "give_bonus_gear", "name": "Bonus gear from another playbook", ... },
    "chosen": ["@the_divine.starting_gear.thunder_hammer"] },
  { "boon": { "name": "Keeper's gift", "description": "...",
      "choose": { "from": "@moves", "verb": "pick", "count": 1 } },
    "chosen": ["@unfazeable"] }
]
```

## Usermods

- Changes to the hunter's playbook, in a boon's `usermods`, at the same level as `effects`
- The kind is the key, as in effects: `{ "replace": "@getting_started.gear", "with": ... }`
- `replace`: one part of a playbook is replaced with another (from another playbook or the same one)
- `with`: a reference, or a rule offering several:
   - `from`: what's inside the parts it names, as in a pick
   - `one_of`: the parts it names, themselves
   - A candidate of a different kind from what's replaced is an error
- Picks for a replacement are stored in the boon's entry (`hunter.boons`)
- `add` / `to`: one more option in any list of the hunter's playbook, written exactly as that list holds its own
   - Everything reads the playbook with the additions in it; the hunter's own copy isn't changed, and is what's saved
   - A pick of an added option is kept when its boon is removed, but does nothing

```jsonc
// homebrew.json: your gear step for another playbook's (its grants and rules with it)
{ "id": "starting_gear_from_another_playbook", "name": "Another playbook's starting gear",
  "usermods": [{ "replace": "@getting_started.gear", "with": { "one_of": "@*.getting_started.gear", "count": 1 } }] }

// hunter (a Professional)
{ "boon": { "id": "starting_gear_from_another_playbook", ... },
  "usermods": [{ "chosen": [{ "ref": "@the_divine.getting_started.gear",
    "grant": ["@starting_gear.divine_armour"], "chosen": ["@thunder_hammer"] }] }] }

// options added
{ "add": { "charm": [-1, 0, 1, 2], "cool": [-1, 0, 1, 2], ... }, "to": "@ratings_base" }
{ "add": "glowing", "to": "@look.eyes" }
{ "add": { "type": "move", "name": "...", "description": "..." }, "to": "@moves" }
{ "add": "@the_divine.moves.smite", "to": "@moves" }
```

## Rules enforcement

- Enforced where applicable, with escape valves: individual options to bend or skip rules
   - e.g. saving and viewing a hunter doesn't require every choice to be made

## Text

- Display text is markdown, plus `[[wikilinks]]` to game terms and `<span class='...'>` (DESIGN.md)
- Paragraphs: a string, or an array of paragraph strings when there's more than one (schema type `paragraphs`: `string | string[]`)
- `on_edit` / `on_view`: keys that override the object's own on the edit / view page (`description`, `details`, ...)
   - In an override array, `"@..."` stands for the object's own value

```jsonc
// Monster Breed: suggestions only while building the hunter
"on_edit": {
  "description": ["@...", "Some classic monsters with suggestions for picks are listed below..."],
  "details": ["**Vampire**: *Curse*: feed (blood or life-force)...", ...] }

// Pure Drive: no list of emotions once one is picked
"on_view": { "description": "One emotion rules you. Whenever you have a chance..." }
```
- Wikilinks whose text differs from the term use a pipe: `[[manipulate someone|manipulate]]` (target, then displayed text)
- `$___` in a description is a blank: the nth shows what was picked for the object's nth `choose` rule (several picks: joined with commas)
   - `___` when there's nothing to show: not picked yet, no such rule, an error
   - Picks shown in a blank aren't listed again on the view page

```jsonc
// Heat
{ "id": "police_detective",
  "description": "A police detective, $___, has made it a personal goal to put you away.",
  "choose": { "verb": "pick", "count": 1 },
  "options": ["@textbox"] }
// hunter: { "ref": "@police_detective", "chosen": [{ "ref": "@textbox", "text": "Det. Morales" }] }
```

## Hunter JSON

- "Full" version (objects serialized all the way down) and "slim" version (references where possible) (DESIGN.md)
   - Full: the hunter keeps its own copy of the playbook, modifiable
   - Saved with the playbook as a reference to its file by default (`"playbook": "@the_spellslinger"`); the full copy is an option
   - Slim: needs a stable id on everything it references
- Schema version: `0.1.yyyy.mm.dd`, the date of the last breaking change (`.1`, `.2`... if it breaks again on a day it was already pushed)
   - Hunter and playbooks have separate schema versions
   - Playbooks also have an `updated` date; the hunter keeps it as `playbook_updated`
- Level is separate from improvements taken (DESIGN.md)
- Nothing is indexed by array position alone, unless order doesn't matter or the array records the order things were added
- `id` defines (playbook); `ref` points (hunter)
   - A reference with nothing attached is just the string: `"@improvements.weird"`
   - With something attached: `{ ref, chosen }`, `{ ref, cost }`, `{ ref: "@textbox", text }`
   - A replacement: `{ ref, with }` (`ref`: what it replaces; `with`: a choice, stored as above)
- Choices are stored under what made you choose them:
   - One rule: `chosen` directly (`{ ref: "@practitioner", chosen: [...] }`)
   - Several rules: `choose: [{ from, chosen }]`, mirroring the playbook (a `getting_started` step, Mobility)
      - The nth rule with a given `from` goes with the nth entry with that `from`
      - Shape depends on the rule count; a playbook update that changes it needs a hunter migration
   - `getting_started`: by step id
   - `improvements`: in the order taken
   - `boons`: in the order added; one stored in full keeps its definition: `{ boon, chosen }`
- Choices are relative to the container they're chosen from: `"@bases.blast"`, `"@consumables"`
   - An option that's itself a reference keeps it: `"@basic_moves.use_magic.heal"`
   - Known first segment = absolute (`@basic_moves...`, `@the_expert...`); if a relative name collides, escape hatch: `"@.rel_ref"`
   - `ref`s on improvements and grants are root-relative, as in playbooks
- Saved files include `computed` (ratings, moves, gear, features); ignored on load
   - Moves and features with options get `selected`, written like `chosen` (relative to the object)
- Playbook copy last in the file

```jsonc
"getting_started": {
  "combat_magic": { "chosen": ["@bases.blast", "@effects.fire"] },
  "moves": {
    "grant": [{ "ref": "@moves.tools_and_techniques", "chosen": ["@consumables"] }],
    "chosen": ["@third_eye", { "ref": "@practitioner", "chosen": ["@basic_moves.use_magic.heal"] }] },
  "gear": { "chosen": ["@heirloom_sword"] }
},
"improvements": [
  "@improvements.weird",
  { "ref": "@improvements.move_1", "chosen": ["@shield_spell"] }
]
```

## Other content

- Basic rules content (basic moves, tag meanings, changing playbooks, etc.) gets its own JSON files, like playbooks
   - Referenced as `@basic_moves...`; e.g. Practitioner's options are `@basic_moves.use_magic.*` (use magic's effects)
- `shared`: content reused across playbooks (e.g. `@shared.improve_any_rating`)

# Needs

From the playbook data (see `Playbook Survey.md`):

- Options with tags (gear, combat magic)
- Options with their own nested choice (Underworld, Practitioner, Artifact)
- Options with a blank to fill in (Heat, Who You Lost, curses with a substance)
- Sub-lists within a feature (Combat Magic bases/effects, heroic/doom tags, gear categories)
- Granted moves before the picks (Chosen, Initiate, Professional, Spell-Slinger, Wronged)
- Moves that change ratings (Unfazeable, Deal with the Devil)
- Improvements that redo or remove an earlier choice (Divine, Spooky, Wronged, Professional, Chosen)
- Compound improvements (Monstrous: curse no longer applies *and* -1 Weird)
- Narrative-only improvements (an ally, a stash of money)

Current JSON and code, to fix:

- Improvement ids are generated at runtime from description text (rewording one changes its id)
- Improvements point at pseudo-ids (`moves`, `moves_other`, `any_rating`, `advanced_moves`) instead of references
- Selection limits live on the sections (`pick`) instead of on `getting_started` choices
- `Hunter` stores ratings instead of computing them; `h.stats` is dead

# Proposals

Not discussed yet. From the old draft (plan-slop) or from me.

- Feature shape: `{ id, type, name, description, heading, options }`
- Fixed effects as a list: `"effects": [ { "rating": "weird", "add": 1, "max": 3 } ]`
   - Compound improvements = multiple effects
   - Erase a used luck mark: `{ "luck": -1 }`
   - Advance basic moves: `{ "advance_basic_move": true }`, applying to the improvement's own picks
- Narrative-only improvements and specials (change playbook, second hunter, retire) are just recorded: `"special": "retire"`
- Mythic unlock: `"requires": { "improvements": 12 }` (plus the Keeper's say-so)
- Look traits: `{ "id": "clothes", "format": "___ clothes", "options": [...] }`

## From implementation (2026-10-02, `spellslinger-mvp`)

Conventions the code needed that weren't discussed. All used by the app as built; change freely.

- Auto ids: lowercase, apostrophes dropped, other runs of non-alphanumerics become `_` (`Could've Been Worse` -> `couldve_been_worse`) (`PlaybookData.js: slug`)
- A sub-list is an object with `options` and no `type` (Combat Magic's `bases`); its options are offered flattened, grouped by sub-list
- Placeable types: `move`, `basic_move`, `feature`, `gear`; a `grant` of anything else with `options` grants all its options; every hunter has the basic moves without a grant
- `basic_moves.json`: `{ id: "basic_moves", options: [ { type: "basic_move", name, rating?, description, details?, advanced?, options? } ] }`; use magic's effects are its `options`
   - Text from the Hunter Reference Sheets; lists as `details`, as in playbook moves
   - `advanced`: the 12+ result; paragraphs, or `{ description, details }` when it has a list (Kick Some Ass)
   - Big Magic: no `rating` (no roll); not on the ratings table
   - Marking basic moves advanced offers only those with an `advanced` result
- Your own playbook's features are always on your sheet; others' only when granted
- An improvement that costs more than 1 stores `"cost"` on its record
- Sub-options of "+1 to any rating" have a `name` (Charm, Cool...) so they can be labelled
- Improvement list unlock: `requires.level` compares with level ups completed *before* the one the improvement is for
- An improvement being picked is stored with `"pending": true` and dropped on load

## From implementation (2026-10-22, `the-expert`)

- `details` entries: `{ name, description }` (Could've Been Worse) or a markdown string (Dark Past's questions)
- Moves picked from another playbook (`@*.moves`) are stored absolute: `{ "ref": "@the_spellslinger.moves.practitioner", "chosen": [...] }`
- Playbook list order: alphabetical within a book (`Playbooks.js`)
- Mythic improvements: the regular list's repeatable improvements (Expert: luck, move, haven option, another playbook's move)

## From implementation (2026-10-22, `the-monstrous`)

- Plain-string options: a string without `@` is an option, stored as written (`"Always this way"`, `"hunger"`)
- An untyped object with `options` is a sub-list, unless it has its own `choose`: then it's an option with its own choice (Pure Drive)
   - Its choices are stored on its record, like a move's: `{ "ref": "@pure_drive", "chosen": ["hunger"] }`
- A `getting_started` rule can pick from a feature's sub-list (`"from": "@monster_breed.origin"`); the edit page shows it in that feature
- `"min": 0`: an optional pick ("Pick up to 1")
- `cross` from a container whose options are picked (Curse) offers only your picks; otherwise all options (Tools and Techniques)
- Saved `computed`: crossed options under `crossed`, separate from `selected`
- A look trait with no noun: `"format": "___"` (Monstrous `form`: almost human, half human...)

## From implementation (2026-12-06, `professional`)

- A move's rules can pick from its own sub-lists (Mobility: `"from": "@moves.mobility.good"`, `bad`); edit and view pages label each rule with the sub-list's name
- `remove` works on plain-string picks (red tape)
- Narrative-only improvements: a description, no effect (Professional: command an Agency team; hire the other hunters)
- `"on_view": { "description": "" }`: no instructions on the view page once picked (Agency)
- Battlefield Awareness's +1 armour: text only (armour isn't computed)

## From implementation (2026-12-06, `divine`)

- A `replace` choice is stored as what it replaces until its replacement is chosen; until then, it only removes
- Replacing free text: `{ ref: "@textbox", text, with }` (the edit page doesn't offer it yet)
- Plain-string options are markdown, like other playbook text ("protect them at *any* cost")

## From implementation (2026-12-07, `boons`)

- References in a boon are root-relative to the hunter's own playbook, or absolute; a playbook's boons refer to its own content absolutely (`@the_professional.moves.deal_with_the_agency`)
- A boon needs `name` and `description`; `id` as usual
- The key for a boon stored in full is `boon` (`boonCopy` in `schema/hunter.schema.json`)
- A boon with nothing to choose is added at once, and can't be added twice; one with choices can be added again
- Custom JSON: every reference must also lead somewhere
- The view page's Boons list only shows when there are any

## From implementation (2026-12-11, `usermods`)

- `getting_started` has `"id": "getting_started"`, so its steps have paths (`the_divine.getting_started.gear`)
- Step ids: `moves`, `gear`, and one per feature picked from (`mission`, `agency`, `breed`, `curse`...)
- A step's record: an entry per grant only if it grants anything (`grant` is absent otherwise)
- Upgrading older saves: a full playbook copy is grouped into steps the way the library playbook groups them; a rule or grant it doesn't place gets a step of its own
- `usermods`: a list; the hunter's side, an entry per usermod, in order: `{ chosen }`
   - What replaces a step: `{ ref, grant, chosen | choose }`, references as written in that step (relative to its own playbook); an item: as a pick would be stored
   - A `with` reference is chosen when the boon is taken
- Parts that can be replaced: a `getting_started` step, or an item placed on a hunter (move, gear, feature)
- Until a replacement is chosen, the part is gone
- The hunter's own choices for what's replaced are kept (removing the boon brings them back)
- A boon with usermods always opens the dialog (to show what it replaces)
- Edit page: what replaces what, and its choices, with the boon; the replaced step's section says "Replaced by a boon: ..."
- View page: the boon's line names what replaces it, with its picks ("The Divine (Thunder hammer)")

## From implementation (2026-12-15, `mundane`)

- Gear with no tags (the Mundane's means of transport): `"tags": []`
- Text after a move's `details` (Trust Me's "On a miss"): in the description, with "the Keeper chooses one from the list below" (as Dark Past reads)
- An item that's one of several things ("Golf club, baseball bat, cricket bat, or hockey stick"): one item, named as on the playbook

## From implementation (2026-12-28, `chosen`)

- Fate: a pre-moves feature, sub-lists `found_out`, `heroic`, `doom`; the paper's "on the reverse side of this sheet" left out
- The special weapon: a post-moves feature, sub-lists `form`, `business_end`, `material` (as Combat Magic: picks, not combined into a gear item)
- "Delete one of your Doom tags, and (optionally) one of your Heroic tags": `remove` from `@fate.doom`, and `remove` with `"min": 0` from `@fate.heroic`
- A step's grants are shown above its picks ("You get this one" / "You get these"), checked; its own pick list leaves them out (granted moves, Divine armour)
- Something had from elsewhere shows checked (and disabled) in a pick list: "(already have)"
- A write-in is chosen from when it's checked (or its field focused), and counts toward the rule while empty; an empty one is not saved

## From implementation (2026-12-29, `crooked`)

- Background, Heat, Underworld: pre-moves features, in the getting started order (on paper, Heat and Underworld come after the gear)
- "Pick at least two" (Heat): `count` is the number of options, `"min": 2`; "one or two" (Deal with the Devil): `"count": 2, "min": 1`
- Deal with the Devil's skill: an option with its own pick of two ratings, +1 each; no `max` (the playbook gives none)
- Made: a write-in for the gang's name
- Artifact: options of the move, with tags (not gear items); its description lists their names

## From implementation (2026-12-29, `flake`)

- An improvement that picks from a feature ("Gain another option for your haven") can't be taken until the hunter has that feature, or gets it with the improvement (`grant`)
- Mythic improvements include the haven option (as the Expert's)

## From implementation (2026-12-30, `initiate`)

- `requires` (as on improvement lists) works on a `choose` rule: until it's met, the rule isn't offered and choices already made for it do nothing
   - `has_any`: at least one of these is the hunter's, picked or gained
   - A plain-string option goes by its auto id (`"Fighting arts"`: `fighting_arts`)
- A rule with `requires` and the same `from` and verb as an earlier one adds to its count: one list on the edit page, stored as two rules
- "You *may* pick two modern weapons": the second is optional (`"min": 0`)
- The Sect's questions: a sub-list each, named by the question, with one write-in
- Mentor, Apprentice: a write-in for the name

```jsonc
// the Initiate's gear: two old-fashioned weapons, a third with the right traditions
"choose": [
  { "from": "@starting_gear.old_fashioned", "verb": "pick", "count": 2 },
  { "from": "@starting_gear.old_fashioned", "verb": "pick", "count": 1,
    "requires": { "has_any": ["@sect.good_traditions.fighting_arts",
                              "@sect.bad_traditions.obsolete_gear"] } },
  ... ]
```

## From implementation (2026-12-30, `custom-ratings-2`)

- Custom ratings start from the line picked before (each at the nearest number on offer), or from 0
- Numbers that fit both a plain line and a custom one: the plain line is shown as picked
- A boon that only adds options has no `usermods` on the hunter's side, and is added without the dialog
- Added options go at the end of their list, in the order the boons were taken
- A pick whose option is gone doesn't count toward its rule; a new pick takes its place if the rule is full
- An improvement whose option is gone costs nothing
- Look and ratings are stored as plain values, so they stay as they are when a boon is removed
- Custom JSON: an added option is checked by checking the whole playbook, with the option in it, against the playbook schema
   - A reference has to lead to something the list could hold itself (in `@moves`, a move), and not to a whole list
- A playbook's moves and gear lists can hold references to moves and gear, as other lists can (`@the_divine.moves.smite`)

## From implementation (2026-12-31, `spooky`)

- `grant` of one of a feature's options is as if it was picked; the feature is granted along with it
- "Change some, or all": a `replace` rule with `"min": 1`; each new pick can replace only one old one
- The Dark Side: a post-moves feature, in the getting started order
- Magical items and amulets: Other Gear (free text)
- Premonitions: "On a 7-9" (every printing says "7-9+")

```jsonc
// the Spooky's improvements
{ "id": "mystical_library", "description": "Get a mystical library, like the Expert's haven option",
  "grant": ["@the_expert.haven", "@the_expert.haven.mystical_library"] }
{ "id": "change_dark_side", "description": "Change some, or all, your dark side tags",
  "choose": { "from": "@dark_side", "verb": "replace", "count": 3, "min": 1 } }
```

## From implementation (2026-12-31, `wronged`)

- Who You Lost and What Did It: pre-moves features, in the getting started order (on paper, after the ratings)
   - Who You Lost: a blank for the names in each option
   - What Did It: sub-lists `prey` (a write-in) and `why`
- "Change the target of your vengeful rage": `replace` offers what the hunter wrote in, too
- Protective wear: granted, as the Initiate's armour
- Gear descriptions are shown on the view page (specialist weapons have their harm there); `on_view` leaves out "You also get..."
- Tools Matter: "(see your gear)", without the paper's "below"

```jsonc
// the prey, and changing it
{ "id": "prey", "name": "My prey", "options": ["@textbox"] }
{ "id": "change_prey", "description": "Change the target of your vengeful rage...",
  "choose": { "from": "@what_did_it.prey", "verb": "replace", "count": 1, "custom": true } }
// hunter
{ "ref": "@improvements.advanced.change_prey", "chosen": [
  { "ref": "@textbox", "text": "vampires", "with": { "ref": "@textbox", "text": "werewolves" } }] }
```

## From implementation (2026-12-31, `snoop`)

- A blank in a gear list ("☐ ______"): a gear item with a write-in of its own, shown by a blank in its description
- Crew: a pre-moves feature, sub-lists `who` (the other hunters, or an entourage) and `members` (up to three write-ins, each a name and job)
- Team Concept: in the Crew's `on_edit`, display only (as the Monster Breed Suggestions)
- "One option plus a film lab and editing suite": the haven has the one option; the film lab is only in the improvement's text
- Playbook list order: by book, then alphabetical (`Playbooks.js`)
- Paper mistakes corrected: "in danger of having some unhelpful publicity" ("some having"), the quote mark missing before "Monster Revelations"

```jsonc
// the write-in recording device
{ "type": "gear", "name": "Other recording device", "description": "$___", "tags": [],
  "choose": { "verb": "pick", "count": 1 }, "options": ["@textbox"] }
// hunter
{ "ref": "@other_recording_device", "chosen": [{ "ref": "@textbox", "text": "Wire recorder" }] }
```

## From implementation (2026-12-31, `gumshoe`)

- `{ "harm_max": 1 }`: an effect adding a box to the harm track, for as long as the hunter has what it's on (decided; a general effect is on the Roadmap)
- Gumshoe Code: a pre-moves feature, one pick: the example Codes, or a write-in
- The Naked City: the contact types are the move's options, each with a write-in of its own for the contact's name (`"min": 0`: optional, so only the field is shown), plus four write-ins ("or from other areas"); "Pick four..." comes last in the text, and only on the edit page
- "Add four additional or new contacts": four more picks from the same list
- Mythic improvements include a move from another playbook (as the others'), though the Gumshoe has no such basic improvement
- Paper mistakes corrected: "Medical Practioners", "Weird=+1"

```jsonc
{ "id": "harm_box", "description": "Add another harm box to your track, before Dying", "effects": [{ "harm_max": 1 }] }
```

## From implementation (2026-12-31, `action-scientist`)

- Area of Study: a pre-moves feature, one pick; each area's questions and roll results are its `details`, shown on the view page once picked
- "New interest: add a second area of study": one more pick from the same feature
- Toolkits: granted gear; what the "batteries" and "autonomous" tags mean is in the gear's text, on the edit page only
- The Doors of Perception: the roll's results are in the description, its `details` are the effects to pick from (as Dark Past)
- The laboratory and the ally team: text only
- Paper mistake corrected: "you some gadget or machine" (Luck special)

# Open questions

- `"type"` on every object, or only on things that can be placed on a hunter (not on options inside a feature or move)?
- A removed choice: gone, or still visible and crossed out?
- "A move from another playbook": `@*.moves`?
   - Loading a playbook may mean loading the playbooks it references
   - Before the other 11 playbooks exist in JSON?
- Monstrous breed suggestions: presets that fill in choices?
- The `choose` `replace` verb (the Divine changing their mission): possibly `remove` and `pick`
