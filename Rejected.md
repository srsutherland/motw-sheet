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
- `target` is a reference to whatever is replaced, of any kind; the descriptions and code here make it about lists
- Replacing is a modification of the data (swapping what a reference points at), not a choice: squeezed into `choose`, it takes the wrong shape. `choose` with `replace` fits only its narrow case (replace a previous pick from a list)
- (Possibly better expressed as `remove` and `pick`)

## Direction (under discussion)

- A `modify` key, at the same level as `effects`; modifications are their own category
- First modification: `replace`, with a `target` and a `with`, each a reference or a `choose` rule
- Later: e.g. appending an item to a list
