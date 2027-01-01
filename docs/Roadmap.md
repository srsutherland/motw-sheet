Rough order of work. The schema grows out of building the Spell-Slinger; `Schema Notes.md` and `Playbook Survey.md` are for discussion along the way, not a spec to finish first.

# 1. MVP (completed)

Status: built on `spellslinger-mvp` (2026-10-02), awaiting review. All six points below work and were checked in a browser.

One player, in one browser, can:

1. See their saved hunters on the home page
2. Create a Spell-Slinger and land on its edit page
3. Fill in the whole sheet, no `WIP` placeholders
4. View it: everything set on the edit page shows on the view page
5. Play it: luck, harm, experience; level up by picking an improvement that applies
6. Export to a file and import it back

Rough order:

1. Edit page: the Spell-Slinger's selection sections
   - Combat Magic, Tools & Techniques, moves (incl. sub-choices like Practitioner), gear
   - Enforce limits; show how many picks are left
   - Aim for generic rendering, but don't block on it
2. Edit page: the rest of the sheet
   - Pronouns
   - Look: pick from each list or type your own
   - History: name, option, notes per other hunter
   - Other gear: free text + optional tags
3. View page: everything the edit page sets, in DESIGN.md order
   - Luck special text
4. Leveling up
   - Level up opens the improvement picker; remove the edit-page checkboxes
   - Choices made on the improvement itself (DESIGN.md)
   - Apply effects: ratings (respecting `max`), list picks, luck recovery
   - Specials recorded only
5. Change `the-spellslinger.json` as needed along the way
   - Authored ids where the code needs them
   - Fix the known data errors (below)

Not MVP: the other 11 playbooks, save migration, sync, keeper tools.

# 2. Roadmap

- ~~A second playbook, picked to stress the schema (Expert, Monstrous, Chosen, or Wronged)~~
- ~~Draft the schema~~
   - ~~JSON Schema files in `/schema/`: playbook, hunter, `common.schema.json`, basic moves~~
   - ~~A big comment on each: preliminary and descriptive, not prescriptive; changes if development needs it~~
   - ~~Validation (ajv): `npm run test:schema`~~
- Remove the save upgrade steps from 2026 formats (`SaveUpgrade.js`, deprecated) in 2027
- ~~Remaining core playbooks~~
- Tome of Mysteries playbooks (Gumshoe, Hex, Pararomantic, Searcher) and the hardcover's (Snoop, Spooktacular): ~~the Snoop~~ and ~~the Gumshoe~~ first
- Slayer's Survival Kit playbooks (~~Action Scientist~~, Celebrity, Changeling, Covenant, Envoy, Forged, Host, Interface, Visitor)
- Alternate Weird moves (Tome of Mysteries), in place of use magic: the Action Scientist's playbook recommends weird science
- Backend cleanup (after the remaining playbooks)
   - Settle the schema: what "optional" means: a liberal loader vs the schema's "proper" shape; some notation for the difference
   - Discuss moving some logic to the model (mirror the schema in code)
      - e.g. define node interface, then move some of the parsing/export logic there?
      - Node types like "choices", "options", etc following the schema
      - PlaybookModel.js, HunterModel.js, CommonModel.js
   - `@*.moves` means every *other* playbook (the hunter's own is skipped), but `*` (and `ref_allPlaybooks`) reads as all of them: discuss the syntax
- ~~Basic move popups (text in `basic_moves.json`)~~
- Basic move popups: also list effects from the hunter's other moves that change the move (e.g. Combat Magic, Dark Negotiator)
- A move that allows an alternate rating (Combat Magic: kick some ass with +Weird): color with the better of the two
- List of playbooks ordered by book release date, then alphabetically
- Reconcile `DESIGN.md` with what shipped
- Pick the app name
- Hunter name buttons (DESIGN.md): currently Edit and Export icons inside the title
   - Move them to a buttons section next to the hunter name
   - Export as a popup (now a direct download)
   - Add a Share button
- History: the other hunter picks from *their* playbook how they know you (DESIGN.md); needs their playbook's history list
- `computed.moves`: a `source` on each move (which level / improvement it came from); `h.moves` is display-only for now
- "Bend the rules": temporary/debug for now; decide what it becomes
   - Now: lifts counts, limits, rating maxes and improvement list requirements; something you already have still can't be picked again
- Better view and filter for "take a move from another playbook" choice picker
- ~~Need some way to add options to existing lists (for homebrew)~~ (usermods: `add`); for bending the rules, still to do
- One component for an option's text ("**Name**: description (tags)"), now rendered separately in `ChooseRule`, `ViewFeature`, `Move` and `EditFeature`
- Save/export options (`toSaved` has them; nothing sets them yet): the playbook as a reference (default) or a full copy; omit `computed` (the app recomputes it by replaying the sheet) for a smaller file
- `ViewMoves`: the moves section is still inline in `ViewHunter`; match `EditMoves` and the other `View*` sections
- Notes: a notes section (shared with the sheet) and a private notes section (not shared)
- Choices as pills (as improvements and boons have them) on the rest of the edit page: getting started, features; a move's own choices in the moves list (the Professional's Mobility)
- Edit page: when an option's own options are hidden (it isn't picked), a hint at the end of its description: small grey "Pick 1", dotted underline, with a popup listing them. Only where it makes sense

# Minor

- Decide which keys `on_edit` / `on_view` may override (the schema allows `name`, `description`, `heading`, `details` for now)
- Starting gear's `heading` ("Pick one:", "Monster-slaying weapons (pick three):") isn't shown on the edit page
- Replace `confirm`/`alert` in `ActionList.vue`, `Storage.js`, and leveling down
- Responsive columns (DESIGN.md)
- Tests in the deploy pipeline
- Rating colors: check them in light and dark mode (`?styles`); tune the text's 30% mix
- Armour isn't computed: Battlefield Awareness's +1 armour (max 2-armour), Safety First's (the same), Invincible's 2-armour are text only
- The Chosen's special weapon as gear: the form's tags with the business-end options applied (handle + blade + long + artifact: `2-harm hand balanced close magic`)
   - Also the Crooked's Artifact (Protective amulet: `1-armour magic recharge`)
- A general effect, `{ "increase", "target", "value" }`, for what are now separate ones (ratings, luck, `harm_max`)
- The Snoop's film lab and editing suite, as an option of their haven (text only)
- Monstrous: Monster Breed's layout on the view page needs a design
- "Record" in the code and docs (`makeRecord`, Schema Notes) is what the schema calls `refWithChoices`; align them

# Later

- Usermods: replacing other parts (a section, e.g. `@starting_gear`)
- Keeper view: several hunters on one page (`provideHunter` per hunter)
- Google Drive sync
- Share by URL? (using a compressed, minified hunter json as a URL param)
- Use info from the official "playbook menu" for playbook-choice workflow
- Absolute URLs for the schemas (published with the site), so exported hunter files can name theirs in `$schema`

# Known issues

- Edit page is too cluttered; more should be in popups
- Mythic improvement costs are fixed at 2 (Keeper-chosen schemes are post-MVP)
- Saves from hunter formats before 0.1.2026.10.16 can only be deleted
- Saves reference the playbook file by default; once something edits a hunter's playbook copy, those saves would lose the edits
- A hunter's playbook copy is indexed once; editing the copy (it's meant to be modifiable) won't re-index it. Nothing edits it yet.
- ESLint `max-len` with `ignoreStrings` skips any line that contains a string, so most long lines aren't reported
