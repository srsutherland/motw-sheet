import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

const section = (legend) => page.locator('fieldset', { has: page.locator(`legend:text-is("${legend}")`) });
const box = (scope, name) => scope.getByRole('checkbox', { name: new RegExp(`^${name.replace(/[()+.]/g, '\\$&')}`) });
const dialog = page.locator('dialog');

/**
 * Start a hunter: name, first ratings line.
 * @param {string} playbook - its id
 * @param {string} name - the hunter's name
 * @returns {Promise<void>}
 */
const newHunter = async (playbook, name) => {
    await page.goto(BASE);
    await page.getByRole('button', { name: 'New Hunter' }).click();
    await page.locator(`#${playbook}`).click();
    await page.waitForURL(/\?edit=/);
    await page.locator('.hunter-name input').fill(name);
    await page.locator('#edit-ratings input[type=radio]').first().check();
};
const viewMoves = async () => (await page.locator('.view-move .move-name').allInnerTexts()).map((t) => t.trim().replace(/:$/, ''));
const viewGear = async () => (await page.locator('.view-gear li').allInnerTexts()).map((t) => t.split(' (')[0].trim());

// A Divine, hired by a Professional's Agency: a boon with nothing to choose is added at once
await newHunter('the_divine', 'Uriel');
await box(section('Starting Gear'), 'Flaming sword').check();
const boons = section('Boons');
await boons.getByRole('button', { name: 'Add a boon' }).click();
check('from other hunters: the Professional', await dialog.locator('.group-name').allInnerTexts(), ['💼 The Professional']);
await dialog.getByRole('button', { name: /^Hired by the Agency/ }).click();
check('added at once', [await dialog.isVisible(), await boons.locator('.boon > p > strong').allInnerTexts()], [false, ['Hired by the Agency']]);
await boons.getByRole('button', { name: 'Add a boon' }).click();
check('can\'t be added twice', await dialog.getByRole('button', { name: /^Hired by the Agency/ }).isDisabled(), true);

// Custom JSON: checked, then taken like any other boon
const custom = dialog.locator('textarea');
await custom.fill('{ "name": "Gift" }');
await dialog.getByRole('button', { name: 'Add custom boon' }).click();
await dialog.locator('.errors li').first().waitFor();
check('custom: schema errors shown', (await dialog.locator('.errors').innerText()).includes('description'), true);
await custom.fill(JSON.stringify({ name: 'Gift', description: 'A move from the Spell-Slinger.', choose: { from: '@the_nowhere.moves', verb: 'pick', count: 1 } }));
await dialog.getByRole('button', { name: 'Add custom boon' }).click();
await dialog.locator('.errors li', { hasText: 'nothing to choose from' }).waitFor();
await custom.fill(JSON.stringify({ name: 'Gift', description: 'A move from the Spell-Slinger.', choose: { from: '@the_spellslinger.moves', verb: 'pick', count: 1 } }));
await dialog.getByRole('button', { name: 'Add custom boon' }).click();
await box(dialog, 'Third Eye').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
check('view: the granted and chosen moves', await viewMoves(), ['Deal with the Agency', 'Third Eye']);
check('view: boons, below improvements', await page.locator('.view-boons li').allInnerTexts(), ['Hired by the Agency', 'Gift: Third Eye']);
check('boons come last', await page.locator('section').last().getAttribute('class'), 'view-boons');

// A Professional with a weapon from the Divine: chosen like any other pick
await newHunter('the_professional', 'Dana');
await box(section('Starting Gear'), 'Sniper rifle').check();
await section('Boons').getByRole('button', { name: 'Add a boon' }).click();
check('from other hunters: none for a Professional', await dialog.locator('section').first().locator('.note').innerText(), 'None yet.');
await dialog.getByRole('button', { name: /^Bonus gear from another playbook/ }).click();
await box(dialog, 'Thunder hammer').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
check('view: own gear, and the Divine\'s',await viewGear(), ['Sniper rifle', 'Thunder hammer']);
check('view: the boon', await page.locator('.view-boons li').allInnerTexts(), ['Bonus gear from another playbook: Thunder hammer']);
const savedBoons = () => page.evaluate(() => Object.keys(localStorage)
    .filter((key) => key.startsWith('motw-sheet.hunter.'))
    .map((key) => JSON.parse(localStorage.getItem(key)))
    .find((h) => h.name === 'Dana').boons);
const [stored] = await savedBoons();
check('homebrew: stored in full', [stored.ref, stored.boon.id, stored.chosen], [undefined, 'give_bonus_gear', ['@the_divine.starting_gear.thunder_hammer']]);

// removed: the gear goes with it
await page.getByTitle('Edit').click();
page.once('dialog', (d) => d.accept());
await section('Boons').getByTitle('Remove').click();
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
check('removed', [await viewGear(), await page.locator('.view-boons').count()], [['Sniper rifle'], 0]);

// A Professional with the Divine's starting gear: a usermod replaces the gear step
await newHunter('the_professional', 'Sam');
await box(section('Starting Gear'), 'Sniper rifle').check();
await section('Boons').getByRole('button', { name: 'Add a boon' }).click();
await dialog.getByRole('button', { name: /^Another playbook's starting gear/ }).click();
check('usermod: what it replaces', (await dialog.locator('.usermod .status').innerText()).startsWith('Replace getting started: gear with one of these'), true);
await dialog.getByRole('radio', { name: 'The Divine' }).check();
check('usermod: the Divine\'s armour, granted', [await dialog.locator('.granted .status').innerText(), await box(dialog, 'Divine armour').count(), await box(dialog, 'Divine armour').isChecked()], ['You get this one:', 1, true]);
await box(dialog, 'Thunder hammer').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
check('usermod: your gear step, replaced', await section('Starting Gear').locator('.note').innerText(), 'Replaced by a boon: Another playbook\'s starting gear');
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
check('usermod: view, the Divine\'s gear', await viewGear(), ['Divine armour', 'Thunder hammer']);
check('usermod: view, the boon', await page.locator('.view-boons li').allInnerTexts(), ['Another playbook\'s starting gear: The Divine (Thunder hammer)']);
const samBoons = await page.evaluate(() => Object.keys(localStorage)
    .filter((key) => key.startsWith('motw-sheet.hunter.'))
    .map((key) => JSON.parse(localStorage.getItem(key)))
    .find((h) => h.name === 'Sam').boons);
check('usermod: stored in the boon\'s record', samBoons[0].usermods, [{ chosen: [{ ref: '@the_divine.getting_started.gear', grant: ['@starting_gear.divine_armour'], chosen: ['@thunder_hammer'] }] }]);

// Edit page: each of a boon's choices is a button that opens it in a popup
await page.getByTitle('Edit').click();
const boonPill = section('Boons').locator('.pill');
check('edit: the usermod as a button', await boonPill.allInnerTexts(), ['The Divine (Thunder hammer)']);
await boonPill.click();
check('edit: its popup', [await dialog.getByRole('radio', { name: 'The Divine' }).isChecked(), await box(dialog, 'Thunder hammer').isChecked()], [true, true]);
await box(dialog, 'Thunder hammer').uncheck();
await box(dialog, 'Flaming sword').check();
await dialog.getByRole('button', { name: 'Done' }).click();
check('edit: the button shows the change', await boonPill.allInnerTexts(), ['The Divine (Flaming sword)']);

// Options added to the playbook's lists: a custom ratings line, then a move of one's own
await newHunter('the_professional', 'Robin');
const ratingLines = page.locator('#edit-ratings .line');
const plainLines = await ratingLines.count();
const boonNames = () => boons.locator('.boon > p > strong').allInnerTexts();
await boons.getByRole('button', { name: 'Add a boon' }).click();
await dialog.getByRole('button', { name: /^Custom starting ratings/ }).click();
check('add: taken at once, one more line', [await boonNames(), await ratingLines.count() - plainLines], [['Custom starting ratings'], 1]);
await ratingLines.last().getByRole('radio').check();
for (const [name, value] of [['Charm', '2'], ['Cool', '-1'], ['Sharp', '0'], ['Tough', '1'], ['Weird', '2']]) {
    await ratingLines.last().getByRole('combobox', { name }).selectOption(value);
}
check('add: ratings set', await page.locator('.current-ratings').innerText(), 'Charm+2, Cool-1, Sharp=0, Tough+1, Weird+2');

const moves = section('Moves');
const houseRules = JSON.stringify({ name: 'House rules', description: 'A new move.', usermods: [{ to: '@moves', add: { type: 'move', name: 'House Rule', description: 'Once per mystery.' } }] });
const addHouseRules = async () => {
    await boons.getByRole('button', { name: 'Add a boon' }).click();
    await custom.fill(houseRules);
    await dialog.getByRole('button', { name: 'Add custom boon' }).click();
    await dialog.waitFor({ state: 'detached' });
};
const status = async () => (await moves.locator('.choose-rule > .status').first().innerText()).trim();
const before = await status();
await addHouseRules();
await box(moves, 'House Rule').check();
const after = await status();
check('add: a move, picked like any other', [before !== after, await box(moves, 'House Rule').isChecked()], [true, true]);
page.once('dialog', (d) => d.accept());
await boons.getByTitle('Remove').last().click();
check('add: boon removed, its move with it', [await box(moves, 'House Rule').count(), await status()], [0, before]);
await addHouseRules();
check('add: boon back, so is the pick', [await box(moves, 'House Rule').isChecked(), await status()], [true, after]);
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
await page.reload();
check('add: view', [(await viewMoves()).includes('House Rule'), (await page.locator('.stat-bubble').allInnerTexts()).map((t) => t.trim())], [true, ['2', '-1', '0', '1', '2']]);

check('console errors', errors, []);
await browser.close();
finish();
