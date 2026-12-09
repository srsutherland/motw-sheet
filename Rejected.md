# Rejected: boons with replace by `target`

This branch is a dead end, kept for reference. (Update this file as the discussion clarifies things.)

## What it holds

- Boons: a playbook's top-level `boons`, `playbooks/homebrew.json`, the hunter's `boons` (custom ones as `{ custom, chosen }`); "Add a boon" on the edit page, a Boons list on the view page
- `replace` with `target`, inside a `choose` rule: the target list goes (picks and gains with it), and one of the lists `from` offers comes with its playbook's getting_started rules for it

```json
{ "verb": "replace", "target": "@starting_gear", "from": "@*.starting_gear", "count": 1 }
```

## Why rejected

- `target` is meant to be generic, for several verbs to come; its descriptions and docs here present it as belonging to `replace` only
- Replacing has nothing to do with lists: one section of a playbook is replaced with another section (from another playbook or not). The descriptions and code here make it about lists
- "That playbook's rules come with it" is how one boon behaves (another playbook's starting gear), not part of replacing in general; here it's built into the verb
- Replacing is a modification of the data (swapping what a reference points at), not a choice: squeezed into `choose`, it takes the wrong shape. `choose` with `replace` fits only its narrow case (replace a previous pick from a list)
- (The existing `choose` `replace`, for that narrow case, e.g. the Divine changing their mission: possibly better expressed as `remove` and `pick`)

## Direction (under discussion)

- Usermods: their own category, in a key at the same level as `effects`
- First usermod: `replace`, with what's replaced and a `with`, each a reference or a `choose` rule
- Leaning towards the shape of effects, the kind as the key: `{ "replace": "@starting_gear", "with": ... }`; no separate `target` key just for that. Open: kind-named keys (like effects) or a `verb` (like `choose`, whose special keys were unified into `verb`)
- Later: e.g. appending an item to a list
