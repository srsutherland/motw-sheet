// A boon written by hand (custom JSON): checked against the format (schema/), and that its
// references lead somewhere. The validator and the schemas load on first use.
import { toRaw } from 'vue';
import { asList, rulesOf } from '@/Hunter';
import { candidatesOf, kindOf } from '@/HunterState';
import {
    TEXTBOX, idOf, isSubList, leadsSomewhere, lookup, optionsOf, pathOf, resolve, withAdditions,
} from '@/PlaybookData';

let validators = null;

/**
 * The schema validators for a boon and for a whole playbook.
 * @returns {Promise<{ boon: Function, playbook: Function }>} ajv's validate functions
 */
const loadValidators = async () => {
    const [{ default: Ajv2020 }, { default: addFormats }, common, playbook] = await Promise.all([
        import('ajv/dist/2020'),
        import('ajv-formats'),
        import('../schema/common.schema.json'),
        import('../schema/playbook.schema.json'),
    ]);
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv, ['date', 'date-time']);
    ajv.addSchema(common.default);
    ajv.addSchema(playbook.default);
    return {
        boon: ajv.getSchema('common.schema.json#/$defs/boon'),
        playbook: ajv.getSchema('playbook.schema.json'),
    };
};

const messagesOf = (errors) => errors.map((e) => `${e.instancePath || '/'}: ${e.message}`
    + (e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''));

/**
 * What's wrong with an `add` usermod: its list has to be there, and hold options like it. The
 * playbook with the option added is checked against the playbook schema; for a reference, also
 * with what it leads to, so that a list of moves only gets moves.
 * @param {object} usermod - { add, to }
 * @param {object} playbook - the playbook it adds to
 * @returns {string[]}
 */
const errorsInAddition = ({ add, to }, playbook) => {
    const list = resolve(to, playbook);
    const added = withAdditions(playbook, [{ add, to }]);
    if (!list?.options || added === toRaw(playbook)) {
        return [`usermods: no list in your playbook at ${to}`];
    }
    const isReference = typeof add === 'string' && add !== TEXTBOX && add.startsWith('@');
    const node = isReference ? resolve(add, playbook) : null;
    if (isReference && !node) {
        return [`usermods: nothing at ${add}`];
    }
    if (node && isSubList(node)) {
        return [`usermods: ${add} is a list, not an option`];
    }
    const id = typeof add === 'object' && idOf(add);
    if (list.options.includes(add) || (node && list.options.includes(node))
        || (id && lookup(`${pathOf(list, playbook)}.${id}`, playbook))) {
        return [`usermods: ${to} already has ${id || add}`];
    }
    const inlined = node ? withAdditions(playbook, [{ add: node, to }]) : added;
    return validators.playbook(added) && validators.playbook(inlined)
        ? []
        : [`usermods: ${to} can't hold this option`, ...messagesOf(validators.playbook.errors)];
};

/**
 * Read a custom boon, or say what's wrong with it.
 * @param {string} text - the JSON as written
 * @param {object} playbook - the hunter's playbook (references are root-relative to it)
 * @returns {Promise<{ boon?: object, errors: string[] }>} the boon if there are no errors
 */
const readCustomBoon = async (text, playbook) => {
    let boon;
    try {
        boon = JSON.parse(text);
    } catch (e) {
        return { errors: [`Not JSON: ${e.message}`] };
    }
    validators ??= await loadValidators();
    if (!validators.boon(boon)) {
        return { errors: messagesOf(validators.boon.errors) };
    }
    const errors = [];
    for (const ref of asList(boon.grant)) {
        if (!resolve(ref, playbook, boon)) {
            errors.push(`grant: nothing at ${ref}`);
        }
    }
    for (const rule of rulesOf(boon)) {
        if (!optionsOf(rule.from, playbook, boon).length) {
            errors.push(`choose: nothing to choose from at ${rule.from}`);
        }
        for (const ref of rule.requires?.has_any ?? []) {
            if (!leadsSomewhere(ref, playbook, boon)) {
                errors.push(`requires: nothing at ${ref}`);
            }
        }
    }
    for (const usermod of boon.usermods ?? []) {
        if (usermod.to !== undefined) {
            errors.push(...errorsInAddition(usermod, playbook));
            continue;
        }
        const target = resolve(usermod.replace, playbook, boon);
        if (!target) {
            errors.push(`usermods: nothing at ${usermod.replace}`);
        } else if (!kindOf(target, playbook)) {
            errors.push(`usermods: ${usermod.replace} can't be replaced (a getting_started step or an item can)`);
        } else if (!candidatesOf(usermod, playbook, boon).length) {
            errors.push(`usermods: nothing of the same kind to replace ${usermod.replace} with`);
        }
    }
    return errors.length ? { errors } : { boon, errors };
};

export { readCustomBoon };
