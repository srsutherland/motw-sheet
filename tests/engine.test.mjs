// The data layer and state engine, run against the real playbook JSON
// (through Vite, so the @/ aliases and JSON imports work).
import { reactive } from 'vue';
import { createServer } from 'vite';
import { check, finish } from './check.mjs';
import { validate } from './schema.mjs';

const server = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'error',
});
const load = (p) => server.ssrLoadModule(p);
const { Hunter, rulesOf, makeChoices } = await load('/src/Hunter.js');
const { playbooks, homebrew } = await load('/src/Playbooks.js');
const D = await load('/src/PlaybookData.js');
const S = await load('/src/HunterState.js');
// A getting_started step, by id
const stepIn = (playbook, id) => playbook.getting_started.steps.find((step) => step.id === id);

const spellslinger = playbooks.find((p) => p.id === 'the_spellslinger');
const h = new Hunter(spellslinger, 'Alice');
const pb = h.playbook;
const sp = 'the_spellslinger';
check('copy, not shared', h.playbook !== spellslinger, true);
check('copy without the file\'s $schema', ['$schema' in spellslinger, '$schema' in h.playbook], [true, false]);
check('getting_started: a record per step', Object.keys(h.getting_started), ['combat_magic', 'moves', 'gear']);
check('granted records, in their step', [h.getting_started.moves.grant, 'grant' in h.getting_started.gear], [[{ ref: '@moves.tools_and_techniques', chosen: [] }], false]);
check('step paths', D.pathOf(stepIn(pb, 'gear'), pb), `${sp}.getting_started.gear`);
check('version', h.schema_version, '0.1.2026.12.11');
check('created timestamp', /^\d{4}-\d\d-\d\dT/.test(h.created), true);
check('playbook updated', h.playbook_updated, spellslinger.updated);
check('slug', D.slug("Could've Been Worse"), 'couldve_been_worse');
check('root-relative ref', D.refPath('@combat_magic', pb), `${sp}.combat_magic`);
check('absolute ref', D.refPath('@basic_moves.use_magic.heal', pb), 'basic_moves.use_magic.heal');
const cm = D.optionsOf('@combat_magic', pb);
check('combat magic options', cm.map((e) => `${e.group?.id}:${e.node?.name}`).slice(0, 5), ['bases:Blast', 'bases:Ball', 'bases:Missile', 'bases:Wall', 'effects:Fire']);
check('written relative to the container', cm.map((e) => e.written).slice(0, 2), ['@bases.blast', '@bases.ball']);
const practitioner = pb.moves.options.find((m) => m.name === 'Practitioner');
check('options that are references keep their reference', D.optionsOf('@this', pb, practitioner).map((e) => [e.path, e.written])[0], ['basic_moves.use_magic.inflict_harm', '@basic_moves.use_magic.inflict_harm']);
const ar = pb.moves.options.find((m) => m.name === 'Arcane Reputation');
check('three textboxes', D.optionsOf('@this', pb, ar).map((e) => e.key), ['@textbox#0', '@textbox#1', '@textbox#2']);
check('onPage: no override', D.onPage({ description: 'a' }, 'description', 'edit'), 'a');
check('onPage: override', D.onPage({ description: 'a', on_view: { description: 'b' } }, 'description', 'view'), 'b');
check('onPage: other page', D.onPage({ description: 'a', on_view: { description: 'b' } }, 'description', 'edit'), 'a');
check('onPage: splice a string', D.onPage({ description: 'a', on_edit: { description: ['@...', 'b'] } }, 'description', 'edit'), ['a', 'b']);
check('onPage: splice an array', D.onPage({ description: ['a', 'b'], on_edit: { description: ['z', '@...'] } }, 'description', 'edit'), ['z', 'a', 'b']);
check('onPage: new key', D.onPage({ on_edit: { details: ['x', '@...'] } }, 'details', 'edit'), ['x']);
check('rulesOf: from defaults to @this', rulesOf({ choose: { verb: 'pick', count: 1 } }), [{ verb: 'pick', count: 1, from: '@this' }]);
check('other playbooks moves: not your own', D.optionsOf('@*.moves', pb).some((o) => o.group === 'The Spell-Slinger'), false);

let st = S.hunterState(h);
check('granted moves', st.moves.map((m) => m.node.name), ['Tools and Techniques']);
check('basic moves, implicit (with Big Magic)', st.basicMoves.length, 9);
check('own features', st.features.map((f) => `${f.area}:${f.node.name}`), ['pre_moves:Combat Magic']);

// Choose the way the UI does: find the option in its container, toggle it
const pick = (record, holder, i, path) => {
    const rule = rulesOf(holder)[i];
    const entry = D.optionsOf(rule.from, pb, holder).find((e) => e.path === path);
    S.toggleChoice(S.choiceSet(record, holder, i), entry);
};
const gs = h.getting_started;
h.ratings_base = { ...pb.ratings_base.options[0] };
for (const p of ['combat_magic.bases.blast', 'combat_magic.effects.fire', 'combat_magic.effects.earth']) pick(gs.combat_magic, stepIn(pb, 'combat_magic'), 0, `${sp}.${p}`);
for (const p of ['moves.practitioner', 'moves.arcane_reputation', 'moves.third_eye']) pick(gs.moves, stepIn(pb, 'moves'), 0, `${sp}.${p}`);
pick(gs.gear, stepIn(pb, 'gear'), 0, `${sp}.starting_gear.ritual_knife`);
const tt = D.lookup(`${sp}.moves.tools_and_techniques`, pb);
pick(S.grantRecord(gs.moves, '@moves.tools_and_techniques'), tt, 0, `${sp}.moves.tools_and_techniques.gestures`);
const movesSet = S.choiceSet(gs.moves, stepIn(pb, 'moves'), 0);
pick(S.pickRecord(movesSet, '@practitioner'), practitioner, 0, 'basic_moves.use_magic.heal');
pick(S.pickRecord(movesSet, '@practitioner'), practitioner, 0, 'basic_moves.use_magic.banish');
S.addTextChoice(S.choiceSet(S.pickRecord(movesSet, '@arcane_reputation'), ar, 0), 'The White Council');

check('stored: relative to the container', gs.combat_magic, { chosen: ['@bases.blast', '@effects.fire', '@effects.earth'] });
check('stored: a grant with choices', gs.moves.grant[0], { ref: '@moves.tools_and_techniques', chosen: ['@gestures'] });
check('stored: a pick with its own choices', movesSet.chosen[0], { ref: '@practitioner', chosen: ['@basic_moves.use_magic.heal', '@basic_moves.use_magic.banish'] });
check('stored: free text', movesSet.chosen[1], { ref: '@arcane_reputation', chosen: [{ ref: '@textbox', text: 'The White Council' }] });
check('stored: plain picks are strings', [movesSet.chosen[2], gs.gear.chosen], ['@third_eye', ['@ritual_knife']]);

st = S.hunterState(h);
check('moves', st.moves.map((m) => m.node.name), ['Tools and Techniques', 'Practitioner', 'Arcane Reputation', 'Third Eye']);
check('gear', st.gear.map((g) => g.node.name), ['Ritual knife']);
check('combat magic picks', S.picksUnder(st, `${sp}.combat_magic`).map((p) => p.node.name), ['Blast', 'Fire', 'Earth']);
check('crossed T&T', [...S.crossedUnder(st, `${sp}.moves.tools_and_techniques`)], [`${sp}.moves.tools_and_techniques.gestures`]);
check('practitioner picks', S.picksUnder(st, `${sp}.moves.practitioner`).map((p) => p.path), ['basic_moves.use_magic.heal', 'basic_moves.use_magic.banish']);
check('textbox picks', S.picksUnder(st, `${sp}.moves.arcane_reputation`).map((p) => p.text), ['The White Council']);
check('ratings base', st.ratings, { charm: -1, cool: 1, sharp: 1, tough: 0, weird: 2 });

// Improvements: a reference, or { ref, chosen } when something is chosen
const take = (id, paths = []) => {
    const imp = S.findImprovement(pb, id).improvement;
    const record = { ref: S.improvementRef(pb, imp), ...makeChoices(imp) };
    h.improvements.push(record);
    paths.forEach((p) => pick(record, imp, 0, p));
    if (!imp.choose) {
        h.improvements[h.improvements.length - 1] = record.ref;
    }
    return h.improvements.at(-1);
};
h.level = 4;
check('improvement without choices is a string', take('weird'), '@improvements.basic.weird');
check('improvement with a choice', take('any_rating', [`${sp}.improvements.advanced.any_rating.cool`]), { ref: '@improvements.advanced.any_rating', chosen: ['@cool'] });
check('move from an improvement, relative to @moves', take('move_1', [`${sp}.moves.shield_spell`]), { ref: '@improvements.basic.move_1', chosen: ['@shield_spell'] });
take('advanced_basic_1', ['basic_moves.kick_some_ass', 'basic_moves.use_magic']);
st = S.hunterState(h);
check('ratings after improvements', st.ratings, { charm: -1, cool: 2, sharp: 1, tough: 0, weird: 3 });
check('move from improvement', st.moves.at(-1).node.name, 'Shield Spell');
check('advanced basic', [...st.advanced], ['basic_moves.kick_some_ass', 'basic_moves.use_magic']);
check('advancing does not add moves', st.moves.length, 5);
check('improvement by reference', S.improvementOf(pb, '@improvements.advanced.cross_off_tt')?.improvement.id, 'cross_off_tt');
check('chosen, resolved', S.chosenFor(pb, S.findImprovement(pb, 'move_1').improvement, h.improvements[2]).map((c) => c.node.name), ['Shield Spell']);

h.level = 3;
const down = S.hunterState(h);
check('level down: newest improvement disabled', [...S.improvementBudget(h).disabled].map(S.refOf), ['@improvements.advanced.advanced_basic_1']);
check('level down: its effect is gone', [...down.advanced], []);
check('level down: choices kept', h.improvements.at(-1).chosen.length, 2);
check('level down: nothing unspent', S.unspentImprovements(h), 0);
h.level = 6;
check('unspent', S.unspentImprovements(h), 2);
check('mythic cost', S.costOf(pb, 'mythic_move'), 2);
h.improvements.push({ ref: '@improvements.mythic.mythic_move', cost: 2, chosen: [] });
check('unspent after a mythic', S.unspentImprovements(h), 0);
check('levels taken at: a mythic one skips a level', S.improvementLevels(h), [1, 2, 3, 4, 6]);
h.improvements.pop();

const { parseTags } = await load('/src/Tags.js');
check('tags: spaces', parseTags('1 harm magic'), ['1-harm', 'magic']);
check('tags: commas', parseTags('1-harm, magic'), ['1-harm', 'magic']);
check('tags: trailing comma', parseTags('1-harm,'), ['1-harm']);
check('tags: comma stops the join', parseTags('1, harm'), ['1', 'harm']);
check('tags: signed numbers', parseTags('+2 harm fire'), ['+2-harm', 'fire']);

h.extra_gear.push({ name: 'Amulet', tags: ['1-harm', 'magic'] });
const { toSaved } = await load('/src/Storage.js');
const saved = toSaved(h);
const keys = Object.keys(saved);

const rh = reactive(new Hunter(spellslinger, 'Reactive'));
rh.level = 13;
rh.improvements.push('@improvements.basic.move_1', '@improvements.mythic.mythic_move');
const rst = S.hunterState(rh);
const imp = (id) => S.findImprovement(rh.playbook, id).improvement;
check('repeat: taken improvement blocked (reactive hunter)', S.improvementBlocked(rh, imp('move_1'), rst, 5), 'already taken');
check('repeat: its twin is not', S.improvementBlocked(rh, imp('move_2'), rst, 5), null);
check('repeat: mythic can be taken again', S.improvementBlocked(rh, imp('mythic_move'), rst, 5), null);
check('saved: playbook last, computed before it', keys.slice(-2), ['computed', 'playbook']);
check('saved: updated after created', keys.indexOf('updated') === keys.indexOf('created') + 1, true);
check('saved: luck_used', [keys.includes('luck_used'), keys.includes('luck')], [true, false]);
check('saved: computed keys', Object.keys(saved.computed), ['ratings', 'moves', 'gear', 'features']);
const savedMove = (name) => saved.computed.moves.find((m) => m.name === name);
check('saved: T&T crossed (relative)', [savedMove('Tools and Techniques').crossed, 'selected' in savedMove('Tools and Techniques')], [['@gestures'], false]);
check('saved: Practitioner selected', savedMove('Practitioner').selected, ['@basic_moves.use_magic.heal', '@basic_moves.use_magic.banish']);
check('saved: Arcane Reputation selected', savedMove('Arcane Reputation').selected, [{ ref: '@textbox', text: 'The White Council' }]);
check('saved: no selected on plain moves', 'selected' in savedMove('Third Eye'), false);
check('saved: gear', saved.computed.gear.map((g) => g.name), ['Ritual knife', 'Amulet']);
check('saved: features', saved.computed.features.map((f) => [f.name, f.selected]), [['Combat Magic', ['@bases.blast', '@effects.fire', '@effects.earth']]]);
const round = Hunter.fromJSON(JSON.parse(JSON.stringify(saved)));
check('JSON round trip state', JSON.stringify(S.hunterState(round).ratings), JSON.stringify(st.ratings));
check('computed ignored on load', round.computed, undefined);
// a write-in still being written: empty, left off the sheet, not saved
const arSet = S.choiceSet(S.pickRecord(movesSet, '@arcane_reputation'), ar, 0);
const writing = S.addTextChoice(arSet, '');
check('empty write-in: not a pick', S.picksUnder(S.hunterState(h), `${sp}.moves.arcane_reputation`).map((p) => p.text), ['The White Council']);
check('empty write-in: not saved', toSaved(h).getting_started.moves.chosen[1].chosen, [{ ref: '@textbox', text: 'The White Council' }]);
S.removeChoice(arSet, writing);
check('removeChoice', arSet.chosen.length, 1);
check('old save rejected', Hunter.fromJSON({ schema_version: '0.1.2026.10.09.1', uid: 'x', playbook: {} }), null);
check('saved: playbook as a reference', saved.playbook, '@the_spellslinger');
check('loaded: reference -> copy of the file', [round.playbook !== spellslinger, JSON.stringify(round.playbook) === JSON.stringify(h.playbook)], [true, true]);
const full = toSaved(h, { playbookRef: false, computed: false });
check('saved full: the copy, no computed', [full.playbook.id, 'computed' in full, Object.keys(full).at(-1)], ['the_spellslinger', false, 'playbook']);
check('loaded full', S.hunterState(Hunter.fromJSON(JSON.parse(JSON.stringify(full)))).moves.length, st.moves.length);
check('unknown playbook', (() => {
    try {
        Hunter.fromJSON({ ...saved, playbook: '@the_unknown' });
    } catch (e) {
        return e.message;
    }
})(), 'Unknown playbook @the_unknown');

// The Expert: a post-moves feature, no granted moves, and moves from another playbook
const ex = 'the_expert';
const e = new Hunter(playbooks.find((p) => p.id === ex), 'Bea');
const epb = e.playbook;
const pickIn = (playbook, record, holder, i, path) => {
    const rule = rulesOf(holder)[i];
    const entry = D.optionsOf(rule.from, playbook, holder).find((o) => o.path === path);
    S.toggleChoice(S.choiceSet(record, holder, i), entry);
};
let est = S.hunterState(e);
check('expert: nothing granted; basic moves anyway', [Object.values(e.getting_started).some((r) => r.grant), est.moves.length, est.basicMoves.length], [false, 0, 9]);
check('expert: haven is post-moves', est.features.map((f) => `${f.area}:${f.path}`), [`post_moves:${ex}.haven`]);
const egs = e.getting_started;
for (const p of ['lore_library', 'armory', 'panic_room']) pickIn(epb, egs.haven, stepIn(epb, 'haven'), 0, `${ex}.haven.${p}`);
for (const p of ['dark_past', 'the_woman_or_man_with_the_plan']) pickIn(epb, egs.moves, stepIn(epb, 'moves'), 0, `${ex}.moves.${p}`);
for (const p of ['silver_sword', 'magnum', 'juju_bag']) pickIn(epb, egs.gear, stepIn(epb, 'gear'), 0, `${ex}.starting_gear.${p}`);
check('expert: stored haven', egs.haven, { chosen: ['@lore_library', '@armory', '@panic_room'] });
est = S.hunterState(e);
check('expert: moves', est.moves.map((m) => m.node.name), ['Dark Past', 'The Woman (or Man) With The Plan']);
check('expert: gear', est.gear.map((g) => g.node.name), ['Silver sword', 'Magnum', 'Juju bag']);
check('expert: haven picks', S.picksUnder(est, `${ex}.haven`).map((p) => p.node.name), ['Lore Library', 'Armory', 'Panic Room']);
check('expert: Dark Past questions are details', D.lookup(`${ex}.moves.dark_past`, epb).details.length, 4);

const etake = (id) => {
    const imp = S.findImprovement(epb, id).improvement;
    e.improvements.push({ ref: S.improvementRef(epb, imp), ...makeChoices(imp) });
    return [imp, e.improvements.at(-1)];
};
e.level = 2;
const [havenImp, havenRec] = etake('haven_1');
pickIn(epb, havenRec, havenImp, 0, `${ex}.haven.infirmary`);
check('expert: haven option from an improvement', S.picksUnder(S.hunterState(e), `${ex}.haven`).length, 4);
const [otherImp, otherRec] = etake('other_move_1');
check('expert: other playbooks offer the Spell-Slinger moves', D.optionsOf('@*.moves', epb).map((o) => o.group).filter((g) => g === 'The Spell-Slinger').length, 11);
pickIn(epb, otherRec, otherImp, 0, 'the_spellslinger.moves.practitioner');
check('expert: another playbook\'s move is stored absolute', otherRec.chosen, [{ ref: '@the_spellslinger.moves.practitioner', chosen: [] }]);
const spPractitioner = D.lookup('the_spellslinger.moves.practitioner');
pickIn(epb, S.pickRecord(otherRec, '@the_spellslinger.moves.practitioner'), spPractitioner, 0, 'basic_moves.use_magic.observe');
est = S.hunterState(e);
check('expert: gained Practitioner', est.moves.at(-1).node.name, 'Practitioner');
check('expert: Practitioner\'s choices', S.picksUnder(est, 'the_spellslinger.moves.practitioner').map((p) => p.path), ['basic_moves.use_magic.observe']);
const esaved = toSaved(e);
check('expert: saved haven', esaved.computed.features.map((f) => [f.name, f.selected]), [['Haven', ['@lore_library', '@armory', '@panic_room', '@infirmary']]]);
check('expert: round trip', S.hunterState(Hunter.fromJSON(JSON.parse(JSON.stringify(esaved)))).moves.length, 3);
check('spell-slinger: offered the Expert moves', D.optionsOf('@*.moves', pb).filter((o) => o.group === 'The Expert').length, 7);

// The Monstrous: plain-string options, choices inside a picked option, a borrowed move,
// another playbook's feature, crossing off a picked option
const mo = 'the_monstrous';
const m = new Hunter(playbooks.find((p) => p.id === mo), 'Vlad');
const mpb = m.playbook;
const mgs = m.getting_started;
const [breed, curse, attacks, mmoves] = ['breed', 'curse', 'natural_attacks', 'moves'].map((id) => stepIn(mpb, id));
m.ratings_base = { ...mpb.ratings_base.options[0] };
// `written`: how the option is stored (a plain string option has no path)
const pickW = (record, holder, i, written) => {
    const rule = rulesOf(holder)[i];
    const entry = D.optionsOf(rule.from, mpb, holder).find((o) => o.written === written);
    S.toggleChoice(S.choiceSet(record, holder, i), entry);
};
check('monstrous: plain string options', D.optionsOf('@monster_breed.origin', mpb).map((o) => [o.literal ?? false, o.written]), [[true, 'Always this way'], [true, 'Originally human, transformed somehow'], [false, '@textbox']]);
pickW(mgs.breed, breed, 0, 'Originally human, transformed somehow');
S.addTextChoice(S.choiceSet(mgs.breed, breed, 1), 'Evil until 1890');
pickW(mgs.curse, curse, 0, '@pure_drive');
const pureDrive = D.lookup(`${mo}.curse.pure_drive`, mpb);
pickW(S.pickRecord(mgs.curse, '@pure_drive'), pureDrive, 0, 'hunger');
pickW(mgs.natural_attacks, attacks, 0, '@bases.teeth');
pickW(mgs.natural_attacks, attacks, 0, '@extras.add_1_harm_to_a_base');
const plusHarm = D.lookup(`${mo}.natural_attacks.extras.add_1_harm_to_a_base`, mpb);
pickW(S.pickRecord(mgs.natural_attacks, '@extras.add_1_harm_to_a_base'), plusHarm, 0, '@teeth');
pickW(mgs.moves, mmoves, 0, '@something_borrowed');
pickW(mgs.moves, mmoves, 0, '@immortal');
check('monstrous: stored', mgs, {
    breed: { choose: [
        { from: '@monster_breed.origin', chosen: ['Originally human, transformed somehow'] },
        { from: '@monster_breed.alignment', chosen: [{ ref: '@textbox', text: 'Evil until 1890' }] },
    ] },
    curse: { chosen: [{ ref: '@pure_drive', chosen: ['hunger'] }] },
    natural_attacks: { chosen: ['@bases.teeth', { ref: '@extras.add_1_harm_to_a_base', chosen: ['@teeth'] }] },
    moves: { chosen: [{ ref: '@something_borrowed', chosen: [] }, '@immortal'] },
    gear: { chosen: [] },
});
const borrowed = D.lookup(`${mo}.moves.something_borrowed`, mpb);
const borrowedRecord = S.pickRecord(mgs.moves, '@something_borrowed');
pickW(borrowedRecord, borrowed, 0, '@the_expert.moves.preparedness');
let mst = S.hunterState(m);
check('monstrous: features', mst.features.map((f) => f.node.name), ['Monster Breed', 'Curse', 'Natural Attacks']);
check('monstrous: breed picks', S.picksUnder(mst, `${mo}.monster_breed`).map((p) => p.text), ['Originally human, transformed somehow', 'Evil until 1890']);
check('monstrous: curse, its emotion kept with it', [S.picksUnder(mst, `${mo}.curse`).map((p) => p.node?.name ?? p.text), S.picksUnder(mst, `${mo}.curse.pure_drive`).map((p) => p.text)], [['Pure Drive'], ['hunger']]);
check('monstrous: natural attacks', S.picksUnder(mst, `${mo}.natural_attacks`).map((p) => p.node?.name ?? p.text), ['teeth', 'Add +1 harm to a base']);
check('monstrous: extra attached to its base', S.attachedTo(mst, `${mo}.natural_attacks.bases.teeth`).map((a) => a.node.name), ['Add +1 harm to a base']);
check('monstrous: borrowed move', mst.moves.map((m2) => m2.node.name), ['Something Borrowed', 'Immortal', 'Preparedness']);

m.level = 7;
const mtake = (id) => {
    const imp = S.findImprovement(mpb, id).improvement;
    m.improvements.push({ ref: S.improvementRef(mpb, imp), ...makeChoices(imp) });
    return [imp, m.improvements.at(-1)];
};
const [mhaven, mhavenRec] = mtake('haven');
pickW(mhavenRec, mhaven, 0, '@oubliette');
pickW(mhavenRec, mhaven, 0, '@panic_room');
mst = S.hunterState(m);
check('monstrous: haven from the Expert', mst.features.map((f) => `${f.area}:${f.path}`).at(-1), 'post_moves:the_expert.haven');
check('monstrous: haven picks', S.picksUnder(mst, 'the_expert.haven').map((p) => p.node.name), ['Oubliette', 'Panic Room']);
// an improvement adds an extra to a base you already have
const [mna, mnaRec] = mtake('natural_attacks');
pickW(mnaRec, mna, 0, '@extras.add_ignore_armour_to_a_base');
const ignoreArmour = D.lookup(`${mo}.natural_attacks.extras.add_ignore_armour_to_a_base`, mpb);
pickW(S.pickRecord(mnaRec, '@extras.add_ignore_armour_to_a_base'), ignoreArmour, 0, '@teeth');
mst = S.hunterState(m);
check('monstrous: second extra on the same base', S.attachedTo(mst, `${mo}.natural_attacks.bases.teeth`).map((a) => a.node.name), ['Add +1 harm to a base', 'Add ignore-armour to a base']);
check('monstrous: teeth picked once', S.picksUnder(mst, `${mo}.natural_attacks`).filter((p) => p.node?.name === 'teeth').length, 1);
const [mfree, mfreeRec] = mtake('free_from_curse');
pickW(mfreeRec, mfree, 0, '@pure_drive');
mst = S.hunterState(m);
check('monstrous: curse crossed, -1 Weird', [[...S.crossedUnder(mst, `${mo}.curse`)], mst.ratings.weird], [[`${mo}.curse.pure_drive`], 2]);
const msaved = toSaved(m);
check('monstrous: saved features', msaved.computed.features.map((f) => [f.name, f.selected]), [
    ['Monster Breed', ['Originally human, transformed somehow', { ref: '@textbox', text: 'Evil until 1890' }]],
    ['Curse', ['@pure_drive']],
    ['Natural Attacks', ['@bases.teeth', '@extras.add_1_harm_to_a_base', '@extras.add_ignore_armour_to_a_base']],
    ['Haven', ['@oubliette', '@panic_room']],
]);
check('monstrous: saved crossed curse', msaved.computed.features[1].crossed, ['@pure_drive']);

// The Professional: a granted move, gear sub-lists, a move with two rules (Mobility),
// an either/or improvement that can remove a plain-string pick (change a red tape tag)
const pr = 'the_professional';
const p = new Hunter(playbooks.find((x) => x.id === pr), 'Frank');
const ppb = p.playbook;
const pgs = p.getting_started;
p.ratings_base = { ...ppb.ratings_base.options[0] };
const pickP = (record, holder, i, written) => {
    const rule = rulesOf(holder)[i];
    const entry = D.optionsOf(rule.from, ppb, holder).find((o) => o.written === written);
    S.toggleChoice(S.choiceSet(record, holder, i), entry);
};
for (const [id, i, written] of [['agency', 0, 'A secret military unit'], ['agency', 2, 'Well-armed'],
    ['agency', 2, 'Good intel'], ['agency', 3, 'Bureaucratic'], ['agency', 3, 'Budget cuts'],
    ['moves', 0, '@mobility'], ['moves', 0, '@unfazeable'], ['gear', 0, '@sniper_rifle'],
    ['gear', 1, '@9mm'], ['gear', 1, '@big_knife'], ['gear', 2, '@flak_vest']]) {
    pickP(pgs[id], stepIn(ppb, id), i, written);
}
const mobility = D.lookup(`${pr}.moves.mobility`, ppb);
const mobilityRecord = S.pickRecord(pgs.moves, '@mobility');
pickP(mobilityRecord, mobility, 0, 'fast');
pickP(mobilityRecord, mobility, 0, 'roomy');
pickP(mobilityRecord, mobility, 1, 'loud');
check('professional: Mobility stored per rule', mobilityRecord, { ref: '@mobility', choose: [{ from: '@moves.mobility.good', chosen: ['fast', 'roomy'] }, { from: '@moves.mobility.bad', chosen: ['loud'] }] });
let pst = S.hunterState(p);
check('professional: granted move, then picks', pst.moves.map((x) => x.node.name), ['Deal with the Agency', 'Mobility', 'Unfazeable']);
check('professional: Unfazeable +1 Cool', pst.ratings.cool, 3);
check('professional: Mobility picks by sub-list', [S.picksUnder(pst, `${pr}.moves.mobility.good`).map((x) => x.text), S.picksUnder(pst, `${pr}.moves.mobility.bad`).map((x) => x.text)], [['fast', 'roomy'], ['loud']]);
check('professional: gear from sub-lists', pst.gear.map((x) => x.node.name), ['Sniper rifle', '9mm', 'Big knife', 'Flak vest']);
check('professional: agency', S.picksUnder(pst, `${pr}.agency`).map((x) => x.text), ['A secret military unit', 'Well-armed', 'Good intel', 'Bureaucratic', 'Budget cuts']);
p.level = 1;
const agencyImp = S.findImprovement(ppb, 'agency').improvement;
p.improvements.push({ ref: S.improvementRef(ppb, agencyImp), ...makeChoices(agencyImp) });
const agencyRec = p.improvements.at(-1);
pickP(agencyRec, agencyImp, 0, '@red_tape');
const changeTape = D.lookup(`${pr}.improvements.basic.agency.red_tape`, ppb);
const changeRec = S.pickRecord(agencyRec, '@red_tape');
pickP(changeRec, changeTape, 0, 'Budget cuts');
pickP(changeRec, changeTape, 1, 'Hostile superiors');
pst = S.hunterState(p);
check('professional: red tape changed', S.picksUnder(pst, `${pr}.agency.red_tape`).map((x) => x.text), ['Bureaucratic', 'Hostile superiors']);

// The Divine: granted gear in the pick list; `replace` (change your mission), written in or not
const dv = 'the_divine';
const d = new Hunter(playbooks.find((x) => x.id === dv), 'Gabriel');
const dpb = d.playbook;
const dgs = d.getting_started;
d.ratings_base = { ...dpb.ratings_base.options[0] };
const pickD = (record, holder, i, written) => {
    const rule = rulesOf(holder)[i];
    const entry = D.optionsOf(rule.from, dpb, holder).find((o) => o.written === written);
    S.toggleChoice(S.choiceSet(record, holder, i), entry);
};
const [adversary, endOfDays] = dpb.post_moves[0].options;
pickD(dgs.mission, stepIn(dpb, 'mission'), 0, adversary);
pickD(dgs.gear, stepIn(dpb, 'gear'), 0, '@flaming_sword');
let dst = S.hunterState(d);
check('divine: armour granted, weapon picked', dst.gear.map((x) => x.node.name), ['Divine armour', 'Flaming sword']);
check('divine: mission', S.picksUnder(dst, `${dv}.mission`).map((x) => x.text), [adversary]);
d.level = 6;
const changeMission = S.findImprovement(dpb, 'change_mission').improvement;
d.improvements.push({ ref: S.improvementRef(dpb, changeMission), ...makeChoices(changeMission) });
const missionRec = d.improvements.at(-1);
S.toggleReplaced(missionRec, adversary);
dst = S.hunterState(d);
check('divine: chosen to replace, nothing yet: removed', S.picksUnder(dst, `${dv}.mission`).map((x) => x.text), []);
S.setReplacement(missionRec, adversary, endOfDays);
check('divine: replacement stored', missionRec.chosen, [{ ref: adversary, with: endOfDays }]);
dst = S.hunterState(d);
check('divine: mission replaced', S.picksUnder(dst, `${dv}.mission`).map((x) => x.text), [endOfDays]);
S.setReplacement(missionRec, adversary, { ref: '@textbox', text: 'Find the lost choir' });
dst = S.hunterState(d);
check('divine: replaced with your own', S.picksUnder(dst, `${dv}.mission`).map((x) => x.text), ['Find the lost choir']);
check('divine: improvement shows old → new', S.chosenFor(dpb, changeMission, missionRec).map((c) => c.text), [`${adversary} → Find the lost choir`]);

// Boons: from another playbook (hired by the Agency), homebrew (another playbook's gear), and
// written in (custom)
const hired = D.lookup(`${pr}.boons.hired_by_the_agency`);
const oneItem = homebrew.options.find((x) => x.id === 'give_bonus_gear');
const bd = new Hunter(playbooks.find((x) => x.id === dv), 'Uriel');
bd.ratings_base = { ...bd.playbook.ratings_base.options[0] };
bd.boons.push(`@${D.pathOf(hired)}`);
let bst = S.hunterState(bd);
check('boon: hired by the Agency, the move granted', bst.moves.map((x) => x.node.name), ['Deal with the Agency']);
check('boon: definition by reference', S.boonOf(bd.playbook, bd.boons[0]), hired);
// homebrew: copied in full
bd.boons.push({ boon: structuredClone(oneItem), ...makeChoices(oneItem) });
const itemRec = bd.boons.at(-1);
const sniper = D.optionsOf(oneItem.choose.from, bd.playbook, itemRec.boon).find((o) => o.written === `@${pr}.starting_gear.serious.sniper_rifle`);
S.toggleChoice(itemRec, sniper);
bst = S.hunterState(bd);
check('boon: an item from another playbook', bst.gear.map((x) => x.node.name), ['Divine armour', 'Sniper rifle']);
check('boon: shown with what was chosen', S.chosenFor(bd.playbook, itemRec.boon, itemRec).map((c) => c.text ?? c.node.name), ['Sniper rifle']);

// a Professional with a custom boon
const bp = new Hunter(playbooks.find((x) => x.id === pr), 'Dana');
bp.ratings_base = { ...bp.playbook.ratings_base.options[0] };
const pickBp = (record, holder, i, written) => {
    const rule = rulesOf(holder)[i];
    const entry = D.optionsOf(rule.from, bp.playbook, holder).find((o) => o.written === written);
    S.toggleChoice(S.choiceSet(record, holder, i), entry);
};

// a custom boon: its own definition, references root-relative to the hunter's playbook
bp.boons.push({ boon: { name: 'Keeper\'s gift', description: 'One more Professional move.', choose: { from: '@moves', verb: 'pick', count: 1 } }, chosen: [] });
const custom = bp.boons.at(-1);
pickBp(custom, custom.boon, 0, '@unfazeable');
bst = S.hunterState(bp);
check('boon: custom, picked from your own moves', [bst.moves.map((x) => x.node.name), bst.ratings.cool], [['Deal with the Agency', 'Unfazeable'], bp.playbook.ratings_base.options[0].cool + 1]);
check('boon: pending ones are dropped on load', Hunter.fromJSON({ ...toSaved(bp), boons: [...bp.boons, { ...custom, pending: true }] }).boons.length, 1);

// Usermods: a Professional with another playbook's starting gear (a step replaced, `one_of`)
const swapGear = homebrew.options.find((x) => x.id === 'starting_gear_from_another_playbook');
const us = new Hunter(playbooks.find((x) => x.id === pr), 'Sam');
us.ratings_base = { ...us.playbook.ratings_base.options[0] };
const sniperRifle = D.optionsOf('@starting_gear.serious', us.playbook).find((o) => o.written === '@sniper_rifle');
S.toggleChoice(S.choiceSet(us.getting_started.gear, stepIn(us.playbook, 'gear'), 0), sniperRifle);
const swapMods = S.makeUsermodRecords(us.playbook, swapGear);
us.boons.push({ boon: structuredClone(swapGear), usermods: swapMods });
const swapRec = us.boons.at(-1);
check('usermod: nothing chosen yet, your gear is gone', S.hunterState(us).gear, []);
check('usermod: the step it replaces', S.usermodsFor(us.playbook, swapRec.boon, swapRec)[0].target, `${pr}.getting_started.gear`);
const gearSteps = S.candidatesOf(swapRec.boon.usermods[0], us.playbook, swapRec.boon);
check('usermod: one_of offers the other playbooks\' steps themselves', [gearSteps.every((c) => c.kind === 'step'), gearSteps.some((c) => c.path.startsWith(pr)), gearSteps.map((c) => c.written).includes('@the_divine.getting_started.gear')], [true, false, true]);
swapRec.usermods[0].chosen.push(S.makeReplacementRecord(gearSteps.find((c) => c.written === '@the_divine.getting_started.gear')));
check('usermod: stored with its grants and choices', swapRec.usermods[0].chosen, [{ ref: '@the_divine.getting_started.gear', grant: ['@starting_gear.divine_armour'], chosen: [] }]);
const [divineGear] = S.usermodsFor(us.playbook, swapRec.boon, swapRec)[0].with;
const hammer = D.optionsOf('@starting_gear', divineGear.base, divineGear.node).find((o) => o.written === '@thunder_hammer');
S.toggleChoice(S.choiceSet(divineGear.record, divineGear.node, 0), hammer);
let ust = S.hunterState(us);
check('usermod: the Divine\'s gear, its armour granted, in place of yours', ust.gear.map((x) => x.node.name), ['Divine armour', 'Thunder hammer']);
check('usermod: picks relative to the Divine\'s gear', divineGear.record.chosen, ['@thunder_hammer']);
check('usermod: shown with what replaces it', S.replacementLabels(us.playbook, swapRec.boon, swapRec), ['The Divine (Thunder hammer)']);
check('usermod: your gear step, shown as replaced', S.gettingStartedRules(us).filter((r) => r.step.id === 'gear').map((r) => r.replacedBy?.name), ['Another playbook\'s starting gear']);
check('usermod: your own gear choices kept', us.getting_started.gear.choose[0].chosen, ['@sniper_rifle']);
us.boons.pop();
check('usermod: boon removed, your gear is back', S.hunterState(us).gear.map((x) => x.node.name), ['Sniper rifle']);
us.boons.push(swapRec);

// an item replaced (`from`), and a rule offering the wrong kind
const ud = new Hunter(playbooks.find((x) => x.id === dv), 'Ariel');
ud.ratings_base = { ...ud.playbook.ratings_base.options[0] };
const armourSwap = { name: 'Borrowed armour', description: 'Another playbook\'s armour for your Divine armour.', usermods: [{ replace: '@starting_gear.divine_armour', with: { from: '@*.starting_gear', count: 1 } }] };
ud.boons.push({ boon: armourSwap, usermods: S.makeUsermodRecords(ud.playbook, armourSwap) });
const armourRec = ud.boons.at(-1);
const flak = S.candidatesOf(armourSwap.usermods[0], ud.playbook, armourSwap).find((c) => c.written === `@${pr}.starting_gear.armour.flak_vest`);
armourRec.usermods[0].chosen.push(S.makeReplacementRecord(flak));
ust = S.hunterState(ud);
check('usermod: an item replaced by another playbook\'s', ust.gear.map((x) => x.node.name), ['Flak vest']);
check('usermod: only the same kind is offered', S.candidatesOf({ replace: '@getting_started.gear', with: { from: '@*.starting_gear', count: 1 } }, ud.playbook, armourSwap), []);

// `add`: options a boon puts in the playbook's lists
const customRatings = homebrew.options.find((x) => x.id === 'custom_ratings');
for (const playbook of playbooks) {
    const hunter = new Hunter(playbook, 'New');
    const before = hunter.playbook.ratings_base.options.length;
    hunter.boons.push({ boon: customRatings });
    check(`add: a custom ratings line, ${playbook.name}`, [hunter.playbook.ratings_base.options.length - before, validate('playbook.schema.json', hunter.playbook)], [1, []]);
}
const ua = new Hunter(playbooks.find((x) => x.id === pr), 'Robin');
const own = ua.playbook;
check('paths: a root object without an id goes by its key', [D.pathOf(own.ratings_base, own), D.resolve('@ratings_base', own) === own.ratings_base], [`${pr}.ratings_base`, true]);
const newMove = { type: 'move', name: 'House Rule', description: 'Once per mystery.', effects: [{ rating: 'cool', add: 1 }] };
const houseRules = { boon: { name: 'House rules', description: '...', usermods: [{ to: '@moves', add: newMove }, { to: '@look.face', add: 'mismatched' }] } };
check('add: nothing on the hunter\'s side', S.makeUsermodRecords(own, houseRules.boon), null);
ua.boons.push(houseRules);
check('add: in the lists', [ua.playbook.moves.options.at(-1), ua.playbook.look.options.find((x) => x.id === 'face').options.at(-1)], [newMove, 'mismatched']);
check('add: the hunter\'s own copy unchanged', [ua.base_playbook === own, own.moves.options.includes(newMove)], [true, false]);
check('add: the same playbook until the boons change', ua.playbook === ua.playbook, true);
const moveRule = D.optionsOf('@moves', ua.playbook).find((o) => o.node === newMove);
check('add: offered like any option', [moveRule.path, moveRule.written], [`${pr}.moves.house_rule`, '@house_rule']);
const uaMoves = S.choiceSet(ua.getting_started.moves, stepIn(own, 'moves'), 0);
S.toggleChoice(uaMoves, moveRule);
const houseRule = () => S.hunterState(ua).moves.some((x) => x.node.name === 'House Rule');
check('add: picked', [houseRule(), S.hunterState(ua).ratings.cool], [true, 1]);
check('add: saved without it in the playbook', [toSaved(ua).playbook, toSaved(ua, { playbookRef: false }).playbook.moves.options.length], [`@${pr}`, own.moves.options.length]);
check('add: loaded', S.hunterState(Hunter.fromJSON(JSON.parse(JSON.stringify(toSaved(ua))))).ratings.cool, 1);
ua.boons.pop();
check('add: boon gone, the pick kept but does nothing', [uaMoves.chosen, houseRule(), S.leadsToOption('@house_rule', D.optionsOf('@moves', ua.playbook))], [['@house_rule'], false, false]);
ua.boons.push(houseRules);
check('add: boon back, so is the pick', houseRule(), true);
// another playbook's move, by reference
const smiteHunter = new Hunter(playbooks.find((x) => x.id === pr), 'Robin');
const lendSmite = { boon: { name: 'Smite', description: '...', usermods: [{ add: '@the_divine.moves.smite', to: '@moves' }] } };
smiteHunter.boons.push(lendSmite);
const smite = D.optionsOf('@moves', smiteHunter.playbook).at(-1);
check('add: another playbook\'s move, by reference', [smite.node.name, smite.path, smite.written], ['Smite', 'the_divine.moves.smite', '@the_divine.moves.smite']);
S.toggleChoice(S.choiceSet(smiteHunter.getting_started.moves, stepIn(own, 'moves'), 0), smite);
const hasSmite = () => S.hunterState(smiteHunter).moves.some((x) => x.path === 'the_divine.moves.smite');
check('add: a referenced move, picked', hasSmite(), true);
smiteHunter.boons.pop();
check('add: boon gone, so is the referenced move', hasSmite(), false);
smiteHunter.boons.push(lendSmite);
check('add: boon back, so is the referenced move', hasSmite(), true);
const [gearRule] = rulesOf(stepIn(own, 'gear'));
smiteHunter.boons.push({ boon: { name: 'Hammer', description: '...', usermods: [{ add: '@the_divine.starting_gear.thunder_hammer', to: gearRule.from }] } });
const lentHammer = D.optionsOf(gearRule.from, smiteHunter.playbook).at(-1);
S.toggleChoice(S.choiceSet(smiteHunter.getting_started.gear, stepIn(own, 'gear'), 0), lentHammer);
check('add: another playbook\'s gear, by reference', S.hunterState(smiteHunter).gear.map((x) => x.node.name), ['Thunder hammer']);
// an improvement
ua.level = 1;
ua.boons.push({ boon: { name: 'Training', description: '...', usermods: [{ to: '@improvements.basic', add: { id: 'training', description: 'Get +1 Weird', effects: [{ rating: 'weird', add: 1 }] } }] } });
ua.improvements.push('@improvements.basic.training');
check('add: an improvement', [S.hunterState(ua).ratings.weird, S.unspentImprovements(ua)], [1, 0]);
ua.boons.pop();
check('add: an improvement whose boon is gone costs nothing', S.unspentImprovements(ua), 1);
ua.boons.push({ boon: { name: 'Training', description: '...', usermods: [{ to: '@improvements.basic', add: { id: 'training', description: 'Get +1 Weird', effects: [{ rating: 'weird', add: 1 }] } }] } });

// Saved hunters against schema/hunter.schema.json: fresh ones, and the ones built above
for (const playbook of playbooks) {
    check(`schema: new ${playbook.name}`, validate('hunter.schema.json', toSaved(new Hunter(playbook, 'New'))), []);
}
for (const [label, hunter] of [['Spell-Slinger', h], ['Expert', e], ['Monstrous', m], ['Professional', p], ['Divine', d], ['with boons', bd], ['with a custom boon', bp], ['with a step replaced', us], ['with an item replaced', ud], ['with options added', ua], ['with a move added by reference', smiteHunter]]) {
    check(`schema: built ${label}`, validate('hunter.schema.json', JSON.parse(JSON.stringify(toSaved(hunter)))), []);
}
check('schema: full, no computed', validate('hunter.schema.json', JSON.parse(JSON.stringify(full))), []);

// Save upgrades (SaveUpgrade.js)
const { STEPS, upgradeSave } = await load('/src/SaveUpgrade.js');
const { SCHEMA_VERSION } = await load('/src/Hunter.js');
const chained = STEPS.every((step, i) => i === 0 || step.from === STEPS[i - 1].to);
check('upgrade: steps chain to the current version', chained && STEPS.at(-1).to, SCHEMA_VERSION);
check('upgrade: unknown old version still rejected', Hunter.fromJSON({ schema_version: '0.1', uid: 'x', playbook: {} }), null);
const byRef = { schema_version: '0.1.2026.11.24', playbook: '@the_spellslinger',
    improvements: ['@improvements.weird', { ref: '@improvements_advanced.any_rating', chosen: ['@cool'] }] };
check('upgrade: improvement references gain their list', upgradeSave(byRef).improvements,
    ['@improvements.basic.weird', { ref: '@improvements.advanced.any_rating', chosen: ['@cool'] }]);
check('upgrade: the save itself is unchanged', byRef.improvements[0], '@improvements.weird');
const set = (from, chosen) => ({ from, chosen });
const beforeSteps = { schema_version: '0.1.2026.11.25', playbook: '@the_professional', improvements: [],
    getting_started: { grant: ['@moves.deal_with_the_agency'], choose: [
        set('@agency.employer', ['A corporation']), set('@agency.goal', ['Destroy monsters']),
        set('@agency.resources', ['Well-armed', 'Cover identities']), set('@agency.red_tape', ['Bureaucratic', 'Hostile superiors']),
        set('@moves', ['@unfazeable', '@battlefield_awareness', '@tactical_genius']),
        set('@starting_gear.serious', ['@sniper_rifle']), set('@starting_gear.normal', ['@9mm', '@shotgun']), set('@starting_gear.armour', ['@flak_vest']),
    ] } };
check('upgrade: getting_started in the playbook\'s steps', upgradeSave(beforeSteps).getting_started, {
    agency: { choose: beforeSteps.getting_started.choose.slice(0, 4) },
    moves: { grant: ['@moves.deal_with_the_agency'], chosen: ['@unfazeable', '@battlefield_awareness', '@tactical_genius'] },
    gear: { choose: beforeSteps.getting_started.choose.slice(5) },
});

// DEPRECATED, with the steps they test (to be removed in 2027): real saves in 2026 formats
const fs = await import('node:fs');
for (const version of ['0.1.2026.10.16', '0.1.2026.11.24', '0.1.2026.11.25']) {
    const old = JSON.parse(fs.readFileSync(`tests/fixtures/save-${version}.json`, 'utf8'));
    const upgraded = Hunter.fromJSON(old);
    check(`upgrade ${version}: loads`, upgraded?.schema_version, SCHEMA_VERSION);
    // the replay gives what the app showed when it was saved
    const replayed = toSaved(upgraded).computed;
    const names = (computed) => ['moves', 'gear', 'features']
        .map((key) => computed[key].map((item) => item.name));
    check(`upgrade ${version}: same sheet`, [replayed.ratings, names(replayed)],
        [old.computed.ratings, names(old.computed)]);
    check(`upgrade ${version}: playbook copy upgraded`, upgraded.playbook.schema_version, '0.1.2026.12.11');
}
// every key of an upgraded save, in order
const fixture = (name) => JSON.parse(fs.readFileSync(`tests/fixtures/${name}-0.1.2026.11.24.json`, 'utf8'));
const { $schema: _, ...expected } = fixture('upgraded'); // eslint-disable-line no-unused-vars
check('upgrade: 0.1.2026.11.24, exactly as expected', JSON.stringify(upgradeSave(fixture('save'))) === JSON.stringify(expected), true);

// Markdown: wikilinks to basic moves and "+Rating" carry the rating and its value, for color
const { countBlanks, render, renderInline } = await load('/src/Markdown.js');
const ratings = { charm: -1, cool: 1, sharp: 5, tough: 0, weird: 2 };
check('markdown: wikilink to a basic move', renderInline('[[kick some ass]]', ratings), '<span class="term rated" data-rating-name="tough" data-rating="0" data-term="kick some ass">kick some ass</span>');
check('markdown: wikilink with its own text', renderInline('[[investigate a mystery|investigate]]', ratings), '<span class="term rated" data-rating-name="sharp" data-rating="5" data-term="investigate a mystery">investigate</span>');
check('markdown: +Rating without a hunter: no value', renderInline('+Tough'), '<span class="rated" data-rating-name="tough">+Tough</span>');
check('markdown: without a hunter, just the rating', renderInline('[[kick some ass]]'), '<span class="term rated" data-rating-name="tough" data-term="kick some ass">kick some ass</span>');
check('markdown: basic move without a rating', renderInline('[[Big Magic]]', ratings), '<span class="term" data-term="Big Magic">Big Magic</span>');
check('markdown: +Rating, not +1 Rating', renderInline('**roll +Tough**, +1 Weird', ratings), '<strong>roll <span class="rated" data-rating-name="tough" data-rating="0">+Tough&nbsp;(0)</span></strong>, +1 Weird');

// Blanks: the nth $___ shows what was picked for the nth choose rule
const filled = (text) => `<strong class="blank">${text}</strong>`;
check('markdown: blanks, in order', renderInline('$___ met $___.', ratings, ['Al', 'Bo']), `${filled('Al')} met ${filled('Bo')}.`);
check('markdown: a blank with nothing for it', [renderInline('$___ met $___.', ratings, ['Al']), renderInline('$___ met $___.', ratings, ['', 'Bo']), renderInline('$___')], [`${filled('Al')} met ___.`, `___ met ${filled('Bo')}.`, '___']);
check('markdown: what fills a blank is shown as typed', renderInline('*$___*', ratings, ['<b>**$& [[Big Magic]]**</b>']), `<em>${filled('&lt;b&gt;**$&amp; [[Big Magic]]**&lt;/b&gt;')}</em>`);
check('markdown: blanks counted across paragraphs', render(['$___', 'and $___'], ratings, ['Al', 'Bo']), `<p>${filled('Al')}</p><p>and ${filled('Bo')}</p>`);

// Every blank in the playbooks has a choose rule to fill it
const blanksLeftOver = [];
const findBlanks = (node, path) => {
    if (!node || typeof node !== 'object') {
        return;
    }
    const texts = [node, node.on_edit, node.on_view].map((shown) => shown?.description);
    if (texts.some((text) => countBlanks(text) > rulesOf(node).length)) {
        blanksLeftOver.push(path);
    }
    Object.entries(node).forEach(([key, value]) => findBlanks(value, `${path}.${key}`));
};
playbooks.forEach((playbook) => findBlanks(playbook, playbook.id));
check('every blank has a rule to fill it', blanksLeftOver, []);

// The Crooked: blanks filled from picks, ratings from a move's option
const crooked = new Hunter(playbooks.find((p) => p.id === 'the_crooked'), 'Danny');
const ck = 'the_crooked';
const nodeAt = (path) => D.lookup(`${ck}.${path}`, crooked.playbook);
const cgs = crooked.getting_started;
cgs.heat.chosen.push(
    { ref: '@police_detective', chosen: [{ ref: '@textbox', text: 'Det. Morales' }] },
    { ref: '@rival', chosen: [] },
);
cgs.underworld.chosen.push({ ref: '@coworker', chosen: ['demon'] });
cgs.moves.chosen.push({ ref: '@deal_with_the_devil', chosen: ['fame', { ref: '@skill', chosen: ['@cool', '@weird'] }] });
crooked.ratings_base = crooked.playbook.ratings_base.options[0];
const cst = S.hunterState(crooked);
const blankOf = (path) => S.blanksFor(cst, nodeAt(path));
check('blanks: written in, unfilled, unpicked, picked from a list', [blankOf('heat.police_detective'), blankOf('heat.rival'), blankOf('heat.criminal'), blankOf('underworld.coworker')], [['Det. Morales'], [''], [''], ['demon']]);
check('blanks: a reactive hunter', S.blanksFor(S.hunterState(reactive(crooked)), reactive(crooked).playbook.pre_moves[1].options[0]), ['Det. Morales']);
check('blanks: several picks for a rule', blankOf('moves.deal_with_the_devil.skill'), ['Cool, Weird']);
check('blanks: nothing to fill them from', [S.blanksFor(cst, nodeAt('heat')), S.blanksFor(cst, null)], [[], []]);
check('blanks: a label without its picks', S.labelOf({ node: nodeAt('heat.old_partner') }), '___ is an old partner you betrayed in the middle of a job.');
check('crooked: skill, +1 to two ratings', cst.ratings, { charm: 1, cool: 2, sharp: 2, tough: 0, weird: 0 });
check('crooked: saved hunter fits the schema', validate('hunter.schema.json', toSaved(crooked)), []);

// The Flake: a rating from a move; a haven, and options for it only once there is one
const flake = new Hunter(playbooks.find((p) => p.id === 'the_flake'), 'Fox');
flake.ratings_base = flake.playbook.ratings_base.options[0];
flake.getting_started.moves.chosen.push('@crazy_eyes', '@contrary', '@sneaky');
flake.level = 2;
check('flake: Crazy Eyes, +1 Weird', S.hunterState(flake).ratings, { charm: 1, cool: 1, sharp: 2, tough: -1, weird: 1 });
const fimp = (id) => S.findImprovement(flake.playbook, id).improvement;
const havenBlocked = () => ['haven', 'haven_option', 'mythic_haven_option'].map((id) => S.improvementBlocked(flake, fimp(id), S.hunterState(flake), 2));
check('flake: no haven, no options for it', havenBlocked(), [null, 'no Haven yet', 'no Haven yet']);
flake.improvements.push({ ref: S.improvementRef(flake.playbook, fimp('haven')), ...makeChoices(fimp('haven')) });
flake.improvements[0].chosen.push('@armory', '@workshop');
check('flake: with a haven, another option', havenBlocked(), ['already taken', null, null]);
flake.improvements.push({ ref: S.improvementRef(flake.playbook, fimp('haven_option')), chosen: ['@oubliette'] });
check('flake: haven picks', S.picksUnder(S.hunterState(flake), 'the_expert.haven').map((p) => p.node.name), ['Armory', 'Workshop', 'Oubliette']);
check('flake: saved hunter fits the schema', validate('hunter.schema.json', toSaved(flake)), []);

// The Spooky: some or all tags replaced, one deleted; one option of another playbook's feature
const spooky = new Hunter(playbooks.find((p) => p.id === 'the_spooky'), 'Carrie');
spooky.ratings_base = spooky.playbook.ratings_base.options[0];
spooky.getting_started.dark_side.chosen.push('Rage', 'Guilt', 'Pain');
spooky.level = 7;
const takeSpooky = (id) => {
    const { improvement } = S.findImprovement(spooky.playbook, id);
    spooky.improvements.push({
        ref: S.improvementRef(spooky.playbook, improvement), ...makeChoices(improvement),
    });
    return spooky.improvements.at(-1);
};
const darkSide = () => S.picksUnder(S.hunterState(spooky), 'the_spooky.dark_side').map((p) => p.text);
const changedTags = takeSpooky('change_dark_side');
S.setReplacement((S.toggleReplaced(changedTags, 'Rage'), changedTags), 'Rage', 'Secrets');
S.setReplacement((S.toggleReplaced(changedTags, 'Pain'), changedTags), 'Pain', 'Lust');
check('spooky: some tags changed', darkSide(), ['Guilt', 'Secrets', 'Lust']);
takeSpooky('delete_dark_side_tag').chosen.push('Secrets');
check('spooky: a tag deleted, one that was changed to', darkSide(), ['Guilt', 'Lust']);
check('spooky: no haven yet', S.hunterState(spooky).features.map((f) => f.path), ['the_spooky.dark_side']);
takeSpooky('mystical_library');
const spookyState = S.hunterState(spooky);
check('spooky: a haven with the mystical library', [spookyState.features.map((f) => f.path), S.picksUnder(spookyState, 'the_expert.haven').map((p) => p.node.name)], [['the_spooky.dark_side', 'the_expert.haven'], ['Mystical Library']]);
check('spooky: saved hunter fits the schema', validate('hunter.schema.json', toSaved(spooky)), []);

// The Wronged: names in blanks; a written-in prey, replaced
const wronged = new Hunter(playbooks.find((p) => p.id === 'the_wronged'), 'Frank');
const wgs = wronged.getting_started;
const textOfPrey = () => S.picksUnder(S.hunterState(wronged), 'the_wronged.what_did_it.prey').map((p) => p.text);
wgs.who_you_lost.chosen.push({ ref: '@spouse', chosen: [{ ref: '@textbox', text: 'Maria' }] });
S.addTextChoice(S.choiceSet(wgs.what_did_it, stepIn(wronged.playbook, 'what_did_it'), 0), 'vampires');
check('wronged: a name in its blank', S.blanksFor(S.hunterState(wronged), D.lookup('the_wronged.who_you_lost.spouse', wronged.playbook)), ['Maria']);
check('wronged: a granted move and protective wear', [S.hunterState(wronged).moves, S.hunterState(wronged).gear].map((l) => l.map((x) => x.node.name)), [['I Know My Prey'], ['Protective wear']]);
wronged.level = 6;
const { improvement: changePrey } = S.findImprovement(wronged.playbook, 'change_prey');
wronged.improvements.push({
    ref: S.improvementRef(wronged.playbook, changePrey), ...makeChoices(changePrey),
});
const preyRec = wronged.improvements.at(-1);
const vampires = { ref: '@textbox', text: 'vampires' };
S.toggleReplaced(preyRec, vampires);
check('wronged: the prey to replace', [preyRec.chosen, textOfPrey()], [[vampires], []]);
S.setReplacement(preyRec, vampires, { ref: '@textbox', text: 'werewolves' });
check('wronged: a new prey', [preyRec.chosen, textOfPrey()], [[{ ...vampires, with: { ref: '@textbox', text: 'werewolves' } }], ['werewolves']]);
check('wronged: improvement shows old → new', S.chosenFor(wronged.playbook, changePrey, preyRec).map((c) => c.text), ['vampires → werewolves']);
check('wronged: saved hunter fits the schema', validate('hunter.schema.json', toSaved(wronged)), []);
S.toggleReplaced(preyRec, vampires);
check('wronged: unchosen, the old prey is back', [preyRec.chosen, textOfPrey()], [[], ['vampires']]);

// The Snoop: write-in gear, its name in a blank
const snoop = new Hunter(playbooks.find((p) => p.id === 'the_snoop'), 'Carl');
const sgs = snoop.getting_started;
sgs.crew.choose[0].chosen.push('An entourage');
sgs.gear.choose[1].chosen.push('@pendulum', { ref: '@other_detector', chosen: [{ ref: '@textbox', text: 'Canary' }] });
const snoopState = S.hunterState(snoop);
check('snoop: gear, a laptop granted', snoopState.gear.map((g) => g.node.name), ['Laptop', 'Pendulum', 'Other detector']);
check('snoop: write-in gear\'s name', S.blanksFor(snoopState, D.lookup('the_snoop.starting_gear.detectors.other_detector', snoop.playbook)), ['Canary']);
check('snoop: saved hunter fits the schema', validate('hunter.schema.json', toSaved(snoop)), []);

// The Gumshoe: contacts from the move and an improvement, an extra harm box
const gumshoe = new Hunter(playbooks.find((p) => p.id === 'the_gumshoe'), 'Philippa');
const ggs = gumshoe.getting_started;
ggs.code.chosen.push('Evil must be exposed.');
ggs.moves.chosen.push('@asphalt_jungle');
const nakedCity = ggs.moves.grant.find((g) => S.refOf(g) === '@moves.the_naked_city');
nakedCity.chosen.push({ ref: '@clergy', chosen: [{ ref: '@textbox', text: 'Father Tom' }] }, '@morgue', '@occult', { ref: '@textbox', text: 'Bowling alleys' });
const contacts = () => S.picksUnder(S.hunterState(gumshoe), 'the_gumshoe.moves.the_naked_city').map(S.labelOf);
check('gumshoe: three moves', S.hunterState(gumshoe).moves.map((m) => m.node.name), ['Occult Confidential', 'The Naked City', 'Asphalt Jungle']);
check('gumshoe: contacts', contacts(), ['Clergy', 'Morgue', 'Occult', 'Bowling alleys']);
check('gumshoe: a contact\'s name', S.picksUnder(S.hunterState(gumshoe), 'the_gumshoe.moves.the_naked_city.clergy').map(S.labelOf), ['Father Tom']);
check('gumshoe: harm boxes', S.hunterState(gumshoe).harm_max, 7);
gumshoe.level = 2;
gumshoe.improvements.push('@improvements.basic.harm_box', { ref: '@improvements.basic.contacts', chosen: ['@hackers', '@prisons'] });
check('gumshoe: another harm box, more contacts', [S.hunterState(gumshoe).harm_max, contacts().length], [8, 6]);
check('gumshoe: saved hunter fits the schema', validate('hunter.schema.json', toSaved(gumshoe)), []);
gumshoe.level = 0;
check('gumshoe: level down: the harm box is gone', S.hunterState(gumshoe).harm_max, 7);

// The Action Scientist: one area of study, a second from an improvement
const scientist = new Hunter(playbooks.find((p) => p.id === 'the_action_scientist'), 'Dr. Pachy');
const ags = scientist.getting_started;
ags.area_of_study.chosen.push('@physics_and_cosmology');
ags.gear.choose[0].chosen.push('@lightning_gun', '@net_launcher');
ags.gear.choose[1].chosen.push('@lab_coat');
scientist.level = 6;
scientist.improvements.push(...['sharp', 'cool', 'weird', 'tough', 'laboratory'].map((id) => `@improvements.basic.${id}`), { ref: '@improvements.advanced.new_interest', chosen: ['@space'] });
const areas = () => S.picksUnder(S.hunterState(scientist), 'the_action_scientist.area_of_study').map(S.labelOf);
check('action scientist: two areas of study', areas(), ['Physics and Cosmology', 'Space']);
check('action scientist: gear, toolkits granted', S.hunterState(scientist).gear.map((g) => g.node.name), ['Toolkits', 'Lightning gun', 'Net launcher', 'Lab coat']);
check('action scientist: saved hunter fits the schema', validate('hunter.schema.json', toSaved(scientist)), []);

// The Initiate: weapons by the Sect's traditions (rules with `requires`)
const initiate = new Hunter(playbooks.find((p) => p.id === 'the_initiate'), 'Brother Cadfael');
const igs = initiate.getting_started;
const [oldOnes, oldExtra, modernOnes, modernExtra] = igs.gear.choose;
oldOnes.chosen.push('@sword', '@axe');
oldExtra.chosen.push('@mace');
modernOnes.chosen.push('@9mm');
modernExtra.chosen.push('@magnum');
const good = igs.sect.choose.find((set) => set.from === '@sect.good_traditions');
const bad = igs.sect.choose.find((set) => set.from === '@sect.bad_traditions');
const gearNames = () => S.hunterState(initiate).gear.map((item) => item.node.name);
const armed = (goodOnes, badOnes) => {
    good.chosen = goodOnes;
    bad.chosen = badOnes;
    return gearNames().slice(1);
};
check('initiate: its granted armour', gearNames()[0], 'Old-fashioned armour');
check('initiate: granted move', S.hunterState(initiate).moves.map((m) => m.node.name), ['Good Standing']);
check('initiate: two old-fashioned, one modern', armed(['Rich', 'Ancient lore'], ['Poor']), ['Sword', 'Axe', '9mm']);
check('initiate: fighting arts, a third old-fashioned', armed(['Fighting arts', 'Rich'], ['Poor']), ['Sword', 'Axe', 'Mace', '9mm']);
check('initiate: obsolete gear, the same', armed(['Rich'], ['Obsolete gear']), ['Sword', 'Axe', 'Mace', '9mm']);
check('initiate: modernised, a second modern', armed(['Modernised'], ['Poor']), ['Sword', 'Axe', '9mm', 'Magnum']);
check('initiate: nifty gadgets, the same', armed(['Nifty gadgets'], []), ['Sword', 'Axe', '9mm', 'Magnum']);
check('initiate: both kinds', armed(['Fighting arts', 'Modernised'], []), ['Sword', 'Axe', 'Mace', '9mm', 'Magnum']);
check('initiate: saved hunter fits the schema', validate('hunter.schema.json', toSaved(initiate)), []);
const gearRules = () => S.shownRules(S.gettingStartedRules(initiate).filter((r) => r.step.id === 'gear'), S.hunterState(initiate))
    .map(({ rule, extra }) => [rule.from, extra.map(({ met }) => met)]);
check('initiate: a rule per weapon list', gearRules(), [['@starting_gear.old_fashioned', [true]], ['@starting_gear.modern', [true]]]);
armed([], []);
check('initiate: extras not met', gearRules().map(([, met]) => met), [[false], [false]]);
const twoSets = [{ rule: { count: 2 }, set: { chosen: ['@axe'] } }, { rule: { count: 1 }, set: { chosen: ['@mace'] } }];
S.fillFirst(twoSets);
check('fillFirst: the rule\'s own set first', twoSets.map(({ set }) => set.chosen), [['@axe', '@mace'], []]);
initiate.boons = [{ boon: { name: 'If', description: '', choose: { from: '@moves', verb: 'pick', count: 1, requires: { has_any: ['@the_expert.haven', '@moves.good_standing'] } } }, chosen: ['@mystic'] }];
check('requires: something gained', S.hunterState(initiate).moves.map((m) => m.node.name), ['Good Standing', 'Mystic']);
initiate.boons[0].boon.choose.requires = { has_any: ['@the_expert.haven'] };
check('requires: something not had', S.hunterState(initiate).moves.map((m) => m.node.name), ['Good Standing']);
initiate.boons[0].boon.choose.requires = { level: 1 };
check('requires: a level', [0, 1].map((level) => { initiate.level = level; return S.hunterState(initiate).moves.length; }), [1, 2]);

const conditionsOf = (p) => p.getting_started.steps.flatMap((step) => rulesOf(step)
    .flatMap((rule) => rule.requires?.has_any ?? [])
    .map((ref) => [ref, D.leadsSomewhere(ref, p, step)]));
const conditions = playbooks.flatMap(conditionsOf);
check('requires: every reference leads somewhere', [conditions.length, conditions.filter(([, found]) => !found)], [4, []]);
const { readCustomBoon } = await load('/src/Validate.js');
const addition = async (to, add) => (await readCustomBoon(JSON.stringify({ name: 'X', description: 'x', usermods: [{ to, add }] }), own)).errors[0] ?? null;
check('custom boon: options added, of the list\'s own shape', [
    await addition('@moves', newMove), await addition('@look.face', 'mismatched'),
    await addition('@moves', '@the_divine.moves.smite'), await addition('@ratings_base', 'high'), await addition('@look.face', newMove), await addition('@moves', { nome: 'Typo' }),
], [null, null, null, 'usermods: @ratings_base can\'t hold this option', 'usermods: @look.face can\'t hold this option', 'usermods: @moves can\'t hold this option']);
check('custom boon: options that can\'t be added', [
    await addition('@nowhere', 'x'), await addition('@harm', 'x'), await addition('@the_divine.moves', newMove), await addition('@moves', '@nowhere'), await addition('@moves', { ...newMove, name: 'Unfazeable' }),
], ['usermods: no list in your playbook at @nowhere', 'usermods: no list in your playbook at @harm', 'usermods: no list in your playbook at @the_divine.moves', 'usermods: nothing at @nowhere', 'usermods: @moves already has unfazeable']);
check('custom boon: references added, to what the list holds', [
    await addition('@combat_magic', '@basic_moves.use_magic.heal'), await addition('@moves', '@the_divine.starting_gear.thunder_hammer'), await addition('@moves', '@the_divine.moves'), await addition('@moves', '@moves.unfazeable'),
    await addition('@starting_gear', '@the_divine.starting_gear.thunder_hammer'), await addition('@starting_gear', '@the_divine.moves.smite'), await addition('@starting_gear', '@the_professional.starting_gear.armour'),
], ['usermods: no list in your playbook at @combat_magic', 'usermods: @moves can\'t hold this option', 'usermods: @the_divine.moves is a list, not an option', 'usermods: @moves already has @moves.unfazeable', null, 'usermods: @starting_gear can\'t hold this option', 'usermods: @the_professional.starting_gear.armour is a list, not an option']);
const slinger = playbooks.find((x) => x.id === 'the_spellslinger');
const healed = await readCustomBoon(JSON.stringify({ name: 'X', description: 'x', usermods: [{ add: '@basic_moves.use_magic.heal', to: '@combat_magic.bases' }] }), slinger);
check('custom boon: a basic move\'s option, by reference', healed.errors, []);
const conditional = (ref) => readCustomBoon(JSON.stringify({
    name: 'If', description: '', choose: { from: '@moves', verb: 'pick', count: 1, requires: { has_any: [ref] } },
}), initiate.playbook).then(({ errors }) => errors);
check('custom boon: a condition that leads nowhere', [await conditional('@sect.good_traditions.rich'), await conditional('@sect.good_traditions.poor')], [[], ['requires: nothing at @sect.good_traditions.poor']]);

// Ratings line
const { ratingLineHtml } = await load('/src/Format.js');
check('ratings line', ratingLineHtml({ charm: -1, cool: 0 }), 'Charm<span class="rated" data-rating-name="charm" data-rating="-1">-1</span>, Cool<span class="rated" data-rating-name="cool" data-rating="0">=0</span>');
// Routes: hunters in URLs by title; the uid without a name, or to tell two apart
const { titleKey, routeKeys, matchRoute } = await load('/src/Routes.js');
const dave = { uid: '33a3f834-aaaa', name: 'Dave Johnson', playbook_name: 'The Spell-Slinger' };
const dave2 = { uid: '77b1c2d0-bbbb', name: 'dave  johnson', playbook_name: 'The Spell-Slinger' };
const zoe = { uid: 'c0ffee00-cccc', name: "Zoë O'Neill", playbook_name: 'The Divine' };
const nameless = { uid: 'deadbeef-dddd', name: '', playbook_name: 'The Expert' };
check('route: title key', titleKey(dave), 'Dave-Johnson-the-Spell-Slinger');
check('route: case as written, quotes dropped', titleKey({ name: 'Dwayne "the Rock" Johnson', playbook_name: 'The Celebrity' }), 'Dwayne-the-Rock-Johnson-the-Celebrity');
check('route: all kinds of quotes', titleKey({ name: '“Doc” ‘Q’ `Smith` «X»', playbook_name: 'The Expert' }), 'Doc-Q-Smith-X-the-Expert');
check('route: letters kept, apostrophes dropped', titleKey(zoe), 'Zoë-ONeill-the-Divine');
check('route: no name, no title key', titleKey(nameless), '');
check('route: keys (same title: uid start added; no name: uid)', Object.fromEntries(routeKeys([dave, dave2, zoe, nameless])), {
    '33a3f834-aaaa': 'Dave-Johnson-the-Spell-Slinger-33a3f8',
    '77b1c2d0-bbbb': 'dave-johnson-the-Spell-Slinger-77b1c2',
    'c0ffee00-cccc': 'Zoë-ONeill-the-Divine',
    'deadbeef-dddd': 'deadbeef-dddd',
});
const all = [dave, dave2, zoe, nameless];
check('route: by uid', matchRoute('77b1c2d0-bbbb', all), ['77b1c2d0-bbbb']);
check('route: by key', matchRoute('dave-johnson-the-Spell-Slinger-77b1c2', all), ['77b1c2d0-bbbb']);
check('route: any start, any case or punctuation', [matchRoute('zoë o', all), matchRoute('Zoe', all)], [['c0ffee00-cccc'], []]);
check('route: a start shared by several', matchRoute('Dave-John', all), ['33a3f834-aaaa', '77b1c2d0-bbbb']);
check('route: the full title, shared', matchRoute('Dave-Johnson-the-Spell-Slinger', all).length, 2);
check('route: an exact key beats a longer one', matchRoute('Al-the-Expert', [{ uid: 'a', name: 'Al', playbook_name: 'The Expert' }, { uid: 'b', name: 'Al the Expert Two', playbook_name: 'The Expert' }]), ['a']);
check('route: nothing', [matchRoute('Nobody', all), matchRoute('--', all)], [[], []]);
await server.close();
finish();
