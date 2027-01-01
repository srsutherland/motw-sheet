/**
 * This file was automatically generated from `../common.schema.json`
 * by `./regenerate.mjs`, using `json-schema-to-typescript`.
 * DO NOT MODIFY IT BY HAND. Instead, modify the source JSON Schema,
 * and run `npm run schema:types` to regenerate this file.
 */

/**
 * Reference id: lowercase letters, digits and underscores;
 * defaults to one made from `name` ("Could've Been Worse" -> couldve_been_worse)
 */
export type Id = string;

/**
 * Any reference: `@` and what it refers to.
 */
export type Reference = RefPath | RefRelative | RefThis | RefAllPlaybooks | RefTextbox | RefSplice;

/**
 * A path of ids.
 * Root-relative, unless the first segment is a file id: `@combat_magic.bases`,
 * `@basic_moves.use_magic.heal`, `@the_expert.haven`.
 */
export type RefPath = `@${string}`;

/**
 * A root-relative path whose first segment would otherwise read as a file id: `@.basic_moves`.
 */
export type RefRelative = `@.${string}`;

/**
 * The object the reference is written in.
 */
export type RefThis = "@this";

/**
 * The same list in every other playbook: `@*.moves`
 */
export type RefAllPlaybooks = `@*.${string}`;

/**
 * A free-text option.
 * Chosen: { "ref": "@textbox", "text": "..." }.
 */
export type RefTextbox = "@textbox";

/**
 * In an on_edit / on_view array: the object's own value.
 */
export type RefSplice = "@...";

/**
 * What a choose rule chooses from.
 */
export type RefFrom = RefPath | RefRelative | RefThis | RefAllPlaybooks;

/**
 * A plain value, not a reference: anything not starting with `@`.
 */
export type PlainText = string;

/**
 * Display text: a markdown subset plus [[wikilinks]] and <span class='...'>.
 * In the description of an object with its own choose rules, `$___` is a blank: the nth shows what
 * was picked for the nth rule.
 */
export type Markdown = string;

/**
 * One paragraph as a string, or several as an array of strings.
 */
export type Paragraphs = Markdown | Markdown[];

/**
 * Date (yyyy-mm-dd)
 */
export type DateString = `${number}-${number}-${number}`;

/**
 * 0.1.yyyy.mm.dd: the date of the last breaking change, plus .1, .2... if it breaks again on a day
 * it was already pushed.
 */
export type SchemaVersion = `0.1.${string}`;

/**
 * Rating name
 */
export type Rating = "charm" | "cool" | "sharp" | "tough" | "weird";

/**
 * A hunter's ratings: one value per rating.
 */
export interface Ratings {
  charm: number;
  cool: number;
  sharp: number;
  tough: number;
  weird: number;
}

/**
 * A ratings line to pick: a number per rating.
 * In a custom line, the ratings the player sets have a list of the numbers to pick from.
 */
export interface RatingsLine {
  charm: RatingValue;
  cool: RatingValue;
  sharp: RatingValue;
  tough: RatingValue;
  weird: RatingValue;
}

/**
 * A rating in a line: a number, or the numbers to pick from (custom)
 */
export type RatingValue = number | number[];

/**
 * Gear and attack tags, one word each: "2-harm", "close", "+1-armour".
 */
export type Tags = string[];

/**
 * A `choose` rule
 */
export interface ChooseRule {
  /** Container to choose from (default `@this`) */
  from?: RefFrom;
  /**
   * - pick: add it
   * - cross: strike it out, still visible
   * - remove: undo an earlier pick
   * - attach: attach this option to one of your picks, without picking it again
   * - replace: swap an earlier pick for another option
   */
  verb: "pick" | "cross" | "remove" | "attach" | "replace";
  /** The replacement may be written in (`replace`) */
  custom?: boolean;
  /** Number of choices */
  count: number;
  /** Minimum number of choices (default: `count`) */
  min?: number;
  /** Min / max per sub-list, keyed by sub-list reference */
  limits?: {
    [k: string]: {
      min?: number;
      max?: number;
    };
  };
  /**
   * When the rule applies;
   * until then it isn't offered, and choices already made for it do nothing.
   * A rule with the same `from` and verb as an earlier one adds to its count.
   */
  requires?: Requires;
}

/**
 * Conditions, all of which must be met
 */
export interface Requires {
  /** Level ups completed (for an improvement list: before the one being spent) */
  level?: number;
  /** Improvements taken */
  improvements?: number;
  /**
   * At least one of these is the hunter's, picked or gained.
   * A plain-string option goes by its auto id ("Fighting arts":
   * `@sect.good_traditions.fighting_arts`).
   *
   * @minItems 1
   */
  has_any?: RefPath[];
}

/**
 * A choose rule, or a list of them
 */
export type Choose = ChooseRule | ChooseRule[];

/**
 * References gained outright, one or several;
 * granting a list grants everything in it, and granting one of a feature's options
 * (`@the_expert.haven.mystical_library`) is as if it was picked
 */
export type Grant = RefPath | RefPath[];

/**
 * Something a hunter gets from outside their sheet (the Keeper, another hunter, homebrew), written
 * like an improvement.
 * References are root-relative to the hunter's own playbook, or absolute
 * (`@the_professional.moves.deal_with_the_agency`).
 */
export interface Boon {
  id?: Id;
  /** Display name */
  name: string;
  /** The display text */
  description: Markdown;
  grant?: Grant;
  choose?: Choose;
  /** Effects when gained */
  effects?: Effect[];
  /** Changes to the hunter's playbook */
  usermods?: Usermod[];
}

/**
 * A change to the hunter's playbook
 */
export type Usermod = UsermodReplace | UsermodAdd;

/**
 * The part `replace` names goes, and what `with` gives takes its place (its grants and rules with
 * it).
 */
export interface UsermodReplace {
  /**
   * What's replaced: a getting_started step (`@getting_started.gear`) or an item (a move, gear...)
   */
  replace: RefPath;
  /** What replaces it, of the same kind: a reference, or a rule offering several */
  with: RefPath | ReplaceWith;
}

/**
 * One more option in the list `to` names.
 */
export interface UsermodAdd {
  /** The option, written as that list holds its own */
  add: string | {};
  /** The list it's added to: anything in the hunter's playbook with `options` */
  to: RefPath;
}

/**
 * What can replace a part: `from` offers what's inside the parts it names, as in a pick;
 * `one_of` offers the parts it names, themselves (`@*.getting_started.gear`).
 */
export type ReplaceWith = {
  from?: RefFrom;
  one_of?: RefFrom;
  /** Number of choices */
  count: number;
} & {
  [k: string]: unknown;
};

/**
 * A fixed effect: a rating change (respecting `max`), luck (one-off, when taken), boxes added to
 * the harm track, or marking this object's picks of basic moves as advanced.
 */
export type Effect =
  | {
      rating: Rating;
      add: number;
      max?: number;
    }
  | {
      luck: number;
    }
  | {
      harm_max: number;
    }
  | {
      advance_basic_move: true;
    };

/**
 * Display-only sub-items, chosen during play rather than when building the hunter (Could've Been
 * Worse's options, Dark Past's questions).
 */
export type Details = (
  | Markdown
  | {
      name: string;
      description: Markdown;
    }
)[];

/**
 * on_edit / on_view: keys that replace the object's own on that page.
 * In an array, `@...` stands for the object's own value.
 */
export interface PageOverride {
  name?: string;
  description?: Paragraphs;
  heading?: Markdown;
  details?: Details;
}
