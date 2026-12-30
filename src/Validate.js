// A boon written by hand (custom JSON): checked against the format (schema/), and that its
// references lead somewhere. The validator and the schemas load on first use.
import { asList, rulesOf } from '@/Hunter';
import { candidatesOf, kindOf } from '@/HunterState';
import { leadsSomewhere, optionsOf, resolve } from '@/PlaybookData';

let boonValidator = null;

/**
 * The schema validator for a boon (common.schema.json#/$defs/boon).
 * @returns {Promise<Function>} ajv's validate function
 */
const loadBoonValidator = async () => {
    const [{ default: Ajv2020 }, { default: addFormats }, common] = await Promise.all([
        import('ajv/dist/2020'),
        import('ajv-formats'),
        import('../schema/common.schema.json'),
    ]);
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv, ['date', 'date-time']);
    ajv.addSchema(common.default);
    return ajv.getSchema('common.schema.json#/$defs/boon');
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
    boonValidator ??= await loadBoonValidator();
    if (!boonValidator(boon)) {
        return {
            errors: boonValidator.errors.map((e) => `${e.instancePath || '/'}: ${e.message}`
                + (e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : '')),
        };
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
