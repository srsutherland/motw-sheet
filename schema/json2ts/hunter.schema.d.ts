/**
 * This file was automatically generated from `../hunter.schema.json`
 * by `./regenerate.mjs`, using `json-schema-to-typescript`.
 * DO NOT MODIFY IT BY HAND. Instead, modify the source JSON Schema,
 * and run `npm run schema:types` to regenerate this file.
 */

import type {Boon, DateString, PlainText, Ratings, Reference, Tags} from "./common.schema";
import type {Playbook} from "./playbook.schema";

/**
 * Choices and plain values;
 * ratings, moves, gear and features follow from replaying getting_started, then boons, then each
 * improvement in the order taken.
 */
export interface Hunter {
  /** JSON Schema URI */
  $schema?: string;
  /** Hunter format version (date of the last breaking change) */
  schema_version: "0.1.2026.12.11";
  /** Unique id */
  uid: string;
  /** Creation timestamp */
  created: Timestamp;
  /** When last saved. */
  updated?: Timestamp;
  /** Playbook display name (`The Spell-Slinger`) */
  playbook_name: string;
  /** The playbook's `updated` date when this hunter was made. */
  playbook_updated?: DateString | "";
  /** Hunter name */
  name: string;
  /** Pronouns */
  pronouns?: string;
  /** Look trait id -> the pick, or what was written in. */
  look: {
    [k: string]: string;
  };
  /** A copy of the chosen ratings line. */
  ratings_base: Ratings | null;
  /** Relationships with the other hunters */
  history: {
    /** Other hunter's name */
    name?: string;
    /** Relationship: a playbook option, freely edited */
    option?: string;
    notes?: string;
  }[];
  /** Choices for the playbook's getting_started, by step id */
  getting_started: {
    [k: string]: StepChoices;
  };
  /** In the order taken. */
  improvements: RefWithChoices[];
  /** Boons (granted from outside the sheet), in the order added. */
  boons?: (Reference | BoonRef | BoonCopy)[];
  /** Gear added during play. */
  extra_gear: {
    name: string;
    tags: Tags;
  }[];
  /** Harm marked */
  harm: number;
  /** Unstable wounds */
  unstable: boolean;
  /** Luck spent */
  luck_used: number;
  /** Experience marked (out of 5) */
  experience: number;
  /** Total level, including unspent improvements */
  level: number;
  computed?: Computed;
  /** A reference to (`@the_spellslinger`), or copy of, the hunter's playbook */
  playbook: string | Playbook;
}

/**
 * ISO 8601 timestamp
 */
export type Timestamp = `${number}-${number}-${number}T${string}`;

/**
 * The hunter's side of an object's choose rule(s).
 * One rule: `chosen` directly.
 * Several: `choose`, mirroring the playbook (the nth rule with a given `from` goes with the nth
 * entry with that `from`).
 * No rules: neither.
 */
export interface Choices {
  chosen?: Choice[];
  choose?: {
    from: Reference;
    chosen: Choice[];
  }[];
}

/**
 * The hunter's side of a getting_started step: an entry per grant (if it grants anything), and the
 * choices for its choose rule(s)
 */
export type StepChoices = Choices & {
  grant?: RefWithChoices[];
};

/**
 * One choice:
 * - a reference: relative to the container it's chosen from (`@bases.blast`), as written there if
 *   the option is itself a reference (`@basic_moves.use_magic.heal`), or absolute for another
 *   playbook (`@the_spellslinger.moves.practitioner`)
 * - a plain-string option: as written
 * - free text: { ref: "@textbox", text }
 * - a choice with its own choices: { ref, chosen } / { ref, choose }
 * - a replacement (`replace`): what it replaces, then `with`, the choice that replaces it
 */
export type Choice = Reference | PlainText | TextChoice | RefWithChoices | Replacement;

/**
 * A replacement: { ref, with }, or { ref: "@textbox", text, with } for free text
 */
export interface Replacement {
  ref: Reference | PlainText;
  text?: string;
  with: Choice;
}

export interface TextChoice {
  ref: "@textbox";
  text: string;
}

/**
 * The hunter's side of a playbook object (a grant, an improvement, a pick with its own choices):
 * just its reference when nothing's attached, otherwise { ref, ... }.
 * Improvements:
 * - root-relative (`@improvements.basic.weird`)
 * - `cost` if it cost more than 1
 * - `pending` while being picked
 */
export type RefWithChoices =
  | Reference
  | (Choices & {
      ref: Reference;
      cost?: number;
      pending?: true;
    });

/**
 * A boon from a playbook, with the hunter's choices for it (`pending` while being picked)
 */
export type BoonRef = Choices & {
  ref: Reference;
  usermods?: UsermodChoices;
  pending?: true;
};

/**
 * A boon stored in full (homebrew, custom JSON): its definition, then the hunter's choices for it
 */
export type BoonCopy = Choices & {
  boon: Boon;
  usermods?: UsermodChoices;
  pending?: true;
};

/**
 * The hunter's side of a boon's usermods: an entry per usermod, in order, with what replaces its
 * target in `chosen`, written as a pick would be (`from`) or as named (`one_of`)
 */
export type UsermodChoices = {
  chosen: ReplacementChoice[];
}[];

/**
 * What replaces a part: its reference, or { ref, grant, chosen | choose } when it has grants or
 * choices of its own (a getting_started step: its references as written in it)
 */
export type ReplacementChoice =
  | Reference
  | (Choices & {
      ref: Reference;
      grant?: RefWithChoices[];
    });

/**
 * Derived sheet values, not authoritative.
 * Moves and features are copies of the playbook objects, plus `selected` (picked from their
 * options, written like `chosen`) and `crossed`.
 */
export interface Computed {
  ratings: Ratings;
  moves: ComputedItem[];
  gear: {}[];
  features: ComputedItem[];
}

export interface ComputedItem {
  selected?: Choice[];
  crossed?: Choice[];
}
