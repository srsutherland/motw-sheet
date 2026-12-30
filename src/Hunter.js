import { files } from '@/Playbooks';
import { resolve, withAdditions } from '@/PlaybookData';
import { upgradeSave } from '@/SaveUpgrade';

// Date of the last breaking change to the hunter format (0.1.yyyy.mm.dd, plus .1, .2...
// if it breaks again on a day it was already pushed).
const SCHEMA_VERSION = '0.1.2026.12.11';

// A `choose` or `grant` may be one rule or a list of them.
const asList = (value) => (value === undefined ? [] : [].concat(value));

// A holder's `choose` rules; `from` defaults to the holder itself ("@this").
const rulesOf = (holder) => asList(holder?.choose)
    .map((rule) => (rule.from ? rule : { ...rule, from: '@this' }));

// The hunter's side of a playbook object's `choose` (docs/Schema Notes.md: "Hunter JSON"):
// one rule -> { chosen }; several -> { choose: [{ from, chosen }] }, mirroring the playbook.
const makeChoices = (holder) => {
    const rules = rulesOf(holder);
    if (rules.length === 0) {
        return {};
    }
    if (rules.length === 1) {
        return { chosen: [] };
    }
    return { choose: rules.map((rule) => ({ from: rule.from, chosen: [] })) };
};

// A pick or grant with its own choices (Practitioner, Tools and Techniques) is stored as
// { ref, chosen }; anything else is just its reference, a string.
const makeRecord = (ref, node) => (node?.choose ? { ref, ...makeChoices(node) } : ref);

// Stored references: a string ("@third_eye"), or a record with something attached:
// { ref, chosen }, { ref, cost }, or free text { ref: "@textbox", text }.
const refOf = (stored) => (typeof stored === 'string' ? stored : stored?.ref);

// A boon's definition: stored in full (`boon`: homebrew, custom JSON), or the one it refers to
// ("@the_professional.boons.hired_by_the_agency").
const boonOf = (playbook, taken) => taken?.boon ?? resolve(refOf(taken), playbook);

// A playbook's getting_started steps
const stepsOf = (playbook) => playbook?.getting_started?.steps ?? [];

/**
 * The hunter's side of a getting_started step: an entry per grant (if it grants anything),
 * then the choices for its rules.
 * @param {object} step - the step
 * @param {object} root - the playbook its references are relative to
 * @returns {object} { grant?, chosen } / { grant?, choose }
 */
const makeStepRecord = (step, root) => ({
    ...(step.grant !== undefined && {
        grant: asList(step.grant).map((ref) => makeRecord(ref, resolve(ref, root, step))),
    }),
    ...makeChoices(step),
});

// A hunter's own copy of a playbook, without the file's $schema (a path relative to that file)
const copyOf = (playbook) => {
    const { $schema, ...copy } = playbook; // eslint-disable-line no-unused-vars
    return structuredClone(copy);
};

// "{name} the {playbook}"; playbook names already start with "The"
const hunterTitle = (name, playbookName) => {
    const playbook = (playbookName || '<Unknown Playbook>').replace(/^the\s+/i, '');
    return `${name || '<Nameless>'} the ${playbook}`;
};

class Hunter {
    schema_version = SCHEMA_VERSION;
    uid = undefined;
    created = ''; // ISO timestamp; "updated" is added when saved (Storage.js)
    // the hunter's own, modifiable copy (saved as `playbook`, a reference by default)
    base_playbook = undefined;
    playbook_name = '';
    playbook_updated = ''; // the playbook's "updated" date when this hunter was made
    name = '';
    pronouns = '';
    look = {}; // look trait id -> text
    ratings_base = null; // a copy of the chosen ratings line
    history = []; // { name, option, notes }
    getting_started = undefined; // step id -> { grant, chosen | choose }, mirroring the steps
    improvements = []; // references, or { ref, chosen, cost }, in the order taken
    boons = []; // granted from outside the sheet: references, { ref, ... }, { boon, ... }
    extra_gear = []; // gear added during play: { name, tags }
    harm = 0;
    unstable = false;
    luck_used = 0; // luck marks used
    experience = 0;
    level = 0;

    constructor(playbook, name) {
        this.uid = crypto.randomUUID();
        this.created = new Date().toISOString();
        this.base_playbook = copyOf(playbook);
        this.playbook_name = playbook.name;
        this.playbook_updated = playbook.updated ?? '';
        if (name) {
            this.name = name;
        }
        this.getting_started = Object.fromEntries(stepsOf(this.playbook)
            .map((step) => [step.id, makeStepRecord(step, this.playbook)]));
    }

    // Returns null for data saved in an older format that can't be upgraded (SaveUpgrade.js).
    static fromJSON(saved) {
        const data = upgradeSave(saved);
        if (data?.schema_version !== SCHEMA_VERSION) {
            return null;
        }
        // computed: for readers of the file, recomputed here; $schema: for editors
        // eslint-disable-next-line no-unused-vars
        const { computed, $schema, playbook, ...stored } = data;
        const hunter = Object.assign(Object.create(Hunter.prototype), stored);
        // saved as a reference to its file ("@the_spellslinger"): a copy of that file
        hunter.base_playbook = playbook;
        if (typeof playbook === 'string') {
            const file = files.get(playbook.slice(1));
            if (!file) {
                throw new Error(`Unknown playbook ${playbook}`);
            }
            hunter.base_playbook = copyOf(file);
        }
        // an improvement or boon still being picked when the page was closed
        hunter.improvements = hunter.improvements.filter((taken) => !taken?.pending);
        hunter.boons = (hunter.boons ?? []).filter((taken) => !taken?.pending);
        return hunter;
    }

    // The playbook as the hunter's boons change it (what they `add`): the one to read
    get playbook() {
        return withAdditions(this.base_playbook, (this.boons ?? [])
            .flatMap((taken) => boonOf(this.base_playbook, taken)?.usermods ?? []));
    }

    get harm_max() {
        return this.playbook.harm.max;
    }

    get harm_unstable() {
        return this.playbook.harm.unstable;
    }

    get luck_max() {
        return this.playbook.luck.max;
    }

    // string representation of the hunter: "Alice the Spell-Slinger"
    toString() {
        return hunterTitle(this.name, this.playbook_name);
    }
}

export {
    Hunter, SCHEMA_VERSION, asList, rulesOf, makeChoices, makeRecord, stepsOf, makeStepRecord,
    hunterTitle, refOf, boonOf,
};
