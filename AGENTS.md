# AGENTS.md

For AI agents (and people) working on this repo. Read this first, then the docs below.

## What this is

A character sheet app for *Monster of the Week* players (hunters, not Keepers): create, view and edit hunters. Vue 3 + Vite, static site on GitHub Pages, data in the browser (localStorage) plus file import/export.

## Docs

| File                      | Contents                         |
| ------------------------- | -------------------------------- |
| `AGENTS.md`               | This file, project-agnostic guidance for AI agents. |
| `DESIGN.md`               | UI/functional/page spec          |
| `ARCHITECTURE.md`         | Top-level design document        |
| `docs/Schema Notes.md`    | Playbook and hunter JSON design  |
| `docs/Roadmap.md`         | High-level roadmap, known issues |
| `docs/Playbook Survey.md` | What varies between playbooks    |
| `docs/Name Ideas.md`      | App name candidates and criteria |

## Working with the maintainer

- **Begin each reply with the current date.** (When tool calls split a turn into several text blocks, date the first and the final text block of the turn)
- **Don't reverse a decision silently.** If `DESIGN.md`, the docs in `docs/`, or the code disagree, or you want to change something already decided, ask first. Several past mistakes were "followed the doc / my own idea without saying so".
- **Several questions:** ask them as multiple-choice questions, one question per item (not one multi-select covering several).
- **Describing a data shape:** include an abbreviated JSON example, ideally with real data (`samples/`).
- Don't nitpick things the maintainer has already handled; move the work forward.

## Documentation

- **Don't present your own inventions as decided.** When documenting, new conventions go under a **Proposals** section, labelled as yours, until the maintainer agrees.
- **Docs style:** terse lists and parentheticals, like the existing docs; record only what was decided, no extra detail. Tables: align the interior `|`s, don't pad the last column if it would bring it over ~80 chars.
- **Format changes go in `schema/`.** Any change to the playbook or hunter JSON format (new keys, new verbs, new shapes) updates `schema/*.schema.json` in the same commit, with `schema/json2ts/` regenerated (`npm run schema:types`), so the maintainer can review format changes as schema diffs.
- **Keep incidentals out of descriptions.** A description says what something is. Incidentals (who uses it, where its code lives, how one reader handles it, whether it's provisional) change for unrelated reasons and go stale: leave them out, and if one really must be written down, write it once.
- **Write for a cold reader.** Docs and comments state how things are, not how they got that way: avoid corrections, contrasts ("not X"), or traces of the conversation that prompted them. Test: would it read naturally to someone who never saw that conversation?

## Git

- Work on a feature branch off `main`. Push it; the maintainer reviews pushed branches.
- `main` only moves by **fast-forward** (`git merge --ff-only`): no merge commits, no squashing. Rebase a branch onto `main` before it goes in. Where possible, also follow the same practice for feature branches.
- Pushing `main` deploys the site (GitHub Pages).
- `latest` points at the newest work: `main`, then each branch ahead of it in order, ending with the newest. After pushing work, force-move `latest` to it (`--force-with-lease`). Never merge, rebase or branch from `latest`.
- **Docs go with the work they come from.** Roadmap items, decisions and rules that come out of a branch's work (or the discussion around it) go on that branch, in its commits. `plan-docs` is for planning that isn't tied to the active feature branch: tangents, proposals, roadmap ideas, design changes ahead of any code. Keep it rebased onto `main`.
- Group commits by concern (e.g. format change, UI fixes, docs). 
- Commits follow the order the work was done: a submodule change (and its pointer commit here) comes before the work that relies on it.
- A formatting-only commit goes in `.git-blame-ignore-revs`.
- Force-push only branches you own, with `--force-with-lease`.
- Stage specific paths, not `git add -A` on whole folders: the maintainer often has uncommitted edits (especially in docs) that aren't yours to commit.
- To that note, always check the maintainer's edits (git status) before committing.

## Before committing

- `npm run lint` (ESLint; it also fixes formatting) and `npm test`.
- `npm test` = `test:engine` (data layer and hunter state, against the real JSON) + `test:schema` (data files against `schema/`; `schema/json2ts/` matches the schemas) + `test:e2e` (browser tests; drive an installed Edge, or `TEST_BROWSER=chrome`).
- `max-len` (100) skips any line containing a string (`ignoreStrings`), so check long lines yourself.
- `git status` to check the current state of your working directory and staging area.

## Code style

ESLint enforces it (no Prettier: the maintainer tried it and rejected its layout):
- single quotes, semicolons, trailing commas, 4-space indent
- nothing indented directly under `<template>` or `<script>` in `.vue` files
- multi-line tags: one attribute per line

Conventions:
- `const props = defineProps(...)` and `const emit = defineEmits(...)` even when unused (lint allows it)
- Comments explain *why*, sparingly; match the surrounding code
- Functions get full JSDoc comments (`/** ... @param {type} name ... @returns {type} */`)
- Regexes, except the most obvious, are named constants, one per job: `const re_<descriptiveName>`
- Modern JS over utility libraries
- Presentation stays in CSS: elements carry data (`data-rating="0"`), stylesheets style it (`.stat-bubble[data-rating="0"]`), not inline styles computed in JS

