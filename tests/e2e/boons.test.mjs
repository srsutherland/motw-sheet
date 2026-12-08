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

// A Professional with the Divine's starting gear: their own goes, the Divine's rules come
await newHunter('the_professional', 'Dana');
await box(section('Starting Gear'), 'Sniper rifle').check();
await section('Boons').getByRole('button', { name: 'Add a boon' }).click();
check('from other hunters: none for a Professional', await dialog.locator('section').first().locator('.note').innerText(), 'None yet.');
await dialog.getByRole('button', { name: /^Another playbook's starting gear/ }).click();
check('lists on offer', (await dialog.locator('.replace-list label').allInnerTexts()).map((t) => t.trim()), ['keep your starting gear', 'The Divine', 'The Expert', 'The Monstrous', 'The Spell-Slinger']);
await dialog.getByRole('radio', { name: 'The Divine' }).check();
const divine = dialog.locator('.replace-list .nested');
check('the Divine\'s rules: armour granted', (await divine.innerText()).includes('(already have)'), true);
await box(divine, 'Thunder hammer').check();
check('one weapon, by the Divine\'s rule', await box(divine, 'Razor whip').isDisabled(), true);
await dialog.getByRole('button', { name: 'Take it' }).click();
check('own starting gear: replaced', await section('Starting Gear').locator('.note').innerText(), 'Replaced with The Divine\'s starting gear, by a boon (below, under Boons).');
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
check('view: the Divine\'s gear', await viewGear(), ['Divine armour', 'Thunder hammer']);
check('view: the boon', await page.locator('.view-boons li').allInnerTexts(), ['Another playbook\'s starting gear: The Divine (Thunder hammer)']);

// back to your own: keep your starting gear
await page.getByTitle('Edit').click();
const swap = section('Boons').locator('.boon');
await swap.getByRole('radio', { name: 'keep your starting gear' }).check();
check('kept: own choices back', await box(section('Starting Gear'), 'Sniper rifle').isChecked(), true);

check('console errors', errors, []);
await browser.close();
finish();
