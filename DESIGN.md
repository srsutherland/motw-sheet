App to create, view, and edit digital character sheets from the Monster of the Week TTRPG. Built in Vue3 with Vite.

# Pages

Hunter URLs (`?view={key}`, `?edit={key}`):
- Key: the hunter's title as words, as written, quotes dropped (`Dave-Johnson-the-Spell-Slinger`), plus the start of the uid if another hunter has the same title (`...-Spell-Slinger-33a3f8`); the uid until named
- Also accepted: the uid, or any start of a key, ignoring case and punctuation (`dave-john`); the URL then shows the key
- A start matching several hunters: the home page, listing those
- The URL follows the name as it's edited

## root (no query)

From the main page, the user can create a new character sheet or view an existing one.

- Import a hunter from a file
- Download a hunter as saved (old formats too)
- A save that can't be loaded (an old format, an unknown playbook...) is listed with why, not as a link
- Delete a hunter (with confirmation)

## ?new

A list of playbooks is displayed for the user to choose one. Selecting a playbook will create a new hunter with that playbook and redirect to the ?edit page for that hunter.

## ?view={key}

This page displays the given hunter: everything needed to play, including the rules text of moves and features. It has responsive columns with the following sections:

1. Hunter name (displayed as "{name} the {playbook}")
   - Pronouns
   - Also displays the hunter's "look" (e.g. eyes, hair, clothes) 
   - Buttons: Edit, Export (popup), Share
2. Ratings
   - Charm, Cool, Sharp, Tough, Weird
   - Each rating is displayed with with:
      - The modifier in a bubble [-2 to +4] color-coded by value (dark red, red, orange, yellow, green, blue, purple; values beyond are clamped)
      - The name of the rating
      - The one or two basic moves associated with the rating (hovering gives a pop-up with the move's description)
3. Luck track 
   - Displayed as a track of 7 boxes, from "Okay" to "Doomed"
   - "+" and "-" buttons to adjust
   - Luck special (pop-up on hover or click "Luck")
4. Harm track
   - Displayed as a track of 7 boxes, from "Okay" to "Dying"
   - "+" and "-" buttons to adjust
   - At 4 harm, the "unstable" box is checked
   - Click to check/uncheck (healing doesn't clear it)
5. Experience track
   - Displayed as a track of 5 boxes, from 0 to 5
   - "+" and "-" buttons to adjust
   - "Level Up" next to "+" at 5
   - "-" at 0 levels down (with confirmation), to 4
   - Below: level, and "Advancement (+N)" if improvements are unspent
   - Leveling down disables improvements above the level (choices kept, effects removed); "N Improvements disabled" replaces Advancement
6. Gear section
7. "Pre-moves" section(s), if any (playbook-specific features)
   - e.g. "Background" for the crooked or "Haven" for the expert or "Combat magic" for the spell-slinger
8. Moves section
9. "Post-moves" section(s), if any (playbook-specific features)
10. History
11. Improvements taken (annotated with choices)
   - Numbered by the level they were taken at (a mythic one takes more than one level); mythic ones tagged
12. Boons (annotated with choices)

## ?edit={key}

This page has responsive columns with the following sections:

1. Hunter name (displayed as "{name} the {playbook}"; name is editable)
   - Pronouns (editable); buttons ♂ ♀ ⚥ fill in he/him, she/her, they/them
2. Ratings display (during character creation, this is hidden until the user makes a ratings selection below)
3. Gear (editable; select from options)
   - Starting Gear
   - Other gear (name and tags, added freely)
4. Moves (editable; lists current moves, and if moves are available, has a button to pop up a list of available moves to add)
   - Granted moves first, under "You get this one" / "You get these", checked
5. (special) Playbook-specific sections
6. Look (editable; select from options)
7. Ratings selection (a radio selection of initial arrays)
8. History 
   - A section for each other hunter at your table with:
     - a textbox to type their name and playbook
     - select from your playbook how you know them
     - they select from their playbook how they know you
     - a field for notes/clarification on each relationship
     - (This isn't actually a data link to another hunter, it's just local strings selected from options)
9. Improvements
   - Level, with "Set level" (for existing hunters)
   - Manage those taken (edit choices, remove with confirmation), numbered as on the view page
   - Each choice: a button (pill) showing what's chosen (its name, if it has one); opens its options in a popup
   - Advancement dialog (also on view page); stays open while improvements are unspent
   - With more than 3 taken, a second Advancement button below the list
   - Improvements provide either a pre-determined increase or provide a reference to some list you can choose from
   - The user selects an improvement, and if it offers a choice, the choice is tied to the improvement itself.
   - Improvement choices should be made in a popup window (or dropdown if simple)
10. Boons (working name: things granted from outside the sheet: the Keeper, another hunter, homebrew)
   - Manage those taken (edit choices, remove with confirmation)
   - Each choice: a pill, as for improvements (a usermod's: what replaces its target)
   - "Add a boon" dialog: from other hunters (another playbook's boons, e.g. hired by the Professional's Agency), homebrew (gear from another playbook, another playbook's starting gear, custom starting ratings), custom JSON

## Hover popups

Basic moves (ratings table, wikilinks) and the luck special:
- Shown on hover, with "(click to pin)"
- Pinned by a click: stays open until its X, its trigger, or anywhere outside it is clicked

## Debug pages

- `?styles`: A preview of the sheet's styles in light and dark
- `?sources`:  The `sources/` submodule's files, as a folder tree, linked (dev server only)

# Data Model

Format details: `docs/Schema Notes.md`

## Playbook JSON

The app uses json files in `/playbooks/` as its source of truth.

### Creation

- Markdown files are created from the PDF as an intermediate, better-structured format (all in the private `sources/` submodule).
- Markdown files are converted to html to check that they look the same as the PDF
- Markdown files are then used as a reference in creating the JSON files.

### Format

- Display text is markdown, with caveats:
   - `[[wikilinks]]` to game terms that should have a dotted line and a popup.
      - Basic moves: popup with the move (advanced section greyed out unless advanced); colored by the hunter's rating
      - No popups inside a popup (colored only)
   - "+Rating" (e.g. "roll +Tough") colored by the hunter's rating, with its value: "+Tough (1)"
   - `<span class='something'>` for stuff with other special tags
   - `$___`: a blank, filled with what was picked for it ("A police detective, $___, has..."); shown as `___` until then. Once filled: bold and underlined

## Hunter class/json

- "Full" version (serialize objects all the way down) and a "Slim" version (references where possible)
- Contains a schema version number, in case of future breaking changes: `0.1.yyyy.mm.dd`, the date of the last breaking change (`.1` added if it breaks more than once in a day, but only after a push).

### Clarifications

- Level is separate from improvements taken; mythic improvements (homebrew) cost more than one unspent improvement.
