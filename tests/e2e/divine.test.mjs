import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

const section = (legend) => page.locator('fieldset', { has: page.locator(`legend:text-is("${legend}")`) });
const box = (scope, name) => scope.getByRole('checkbox', { name: new RegExp(`^${name.replace(/[()+.]/g, '\\$&')}`) });

const ADVERSARY = 'You are here to fight the schemes of an Adversary.';
const PREVENT = 'The End of Days approaches. Your role is to guide these hunters and prevent it from coming to pass.';

await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.locator('#the_divine').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Gabriel');

const mission = section('Mission');
await box(mission, 'You are here to fight').check();
check('one mission', await box(mission, 'The End of Days').first().isDisabled(), true);
await box(section('Moves'), 'Smite').check();

// Gear: the armour is granted; one weapon picked
const gear = section('Starting Gear');
check('armour granted', [await gear.locator('.granted .status').innerText(), await box(gear, 'Divine armour').count(), await box(gear, 'Divine armour').isChecked(), await box(gear, 'Divine armour').isDisabled()], ['You get this one:', 1, true, true]);
await box(gear, 'Flaming sword').check();
check('one weapon', await box(gear, 'Razor whip').isDisabled(), true);

await page.locator('#edit-ratings input[type=radio]').first().check();
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);

const feature = (name) => page.locator('.view-feature', { has: page.locator(`h2:text-is("${name}")`) });
check('view: mission', await feature('Mission').locator('li').allInnerTexts(), [ADVERSARY]);
check('view: gear', (await page.locator('.view-gear li').allInnerTexts()).map((t) => t.split(' (')[0].trim()), ['Divine armour', 'Flaming sword']);

// Change your mission (advanced): level 6, then replace the mission
const dialog = page.locator('dialog');
for (let level = 0; level < 6; level++) {
    for (let i = 0; i < 5; i++) await page.locator('.view-experience button.plus').click();
    await page.getByRole('button', { name: 'Level Up' }).click();
}
// advanced improvements unlock after five improvements
for (const rating of ['Tough', 'Cool', 'Charm', 'Sharp', 'Weird']) {
    await page.getByRole('button', { name: /^Advancement/ }).click();
    await dialog.getByRole('button', { name: new RegExp(`^Get \\+1 ${rating}`) }).click();
    await dialog.getByRole('button', { name: 'Take it' }).click();
}
await page.getByRole('button', { name: /^Advancement/ }).click();
await dialog.getByRole('button', { name: /^Change your mission/ }).click();
check('replace: offers your mission', (await dialog.locator('.choose-rule label').allInnerTexts()).map((t) => t.trim()), [ADVERSARY]);
await box(dialog, 'You are here to fight').check();
const replacing = dialog.locator('.nested');
check('with: the other missions, and write your own', [await replacing.getByRole('radio').count(), await replacing.locator('input.textbox').count()], [5, 1]);
await replacing.getByRole('radio', { name: PREVENT }).check();
await dialog.getByRole('button', { name: 'Take it' }).click();
check('view: mission replaced', await feature('Mission').locator('li').allInnerTexts(), [PREVENT]);
check('view: the improvement shows old → new', (await page.locator('.view-improvements li').allInnerTexts()).at(-1), `Change your mission. Select a different mission from the normal options, or (with the Keeper's agreement) a new mission of your creation.: ${ADVERSARY} → ${PREVENT}`);

// Edit page: replace it with one of your own instead
await page.getByTitle('Edit').click();
const improvement = page.locator('#improvements .improvement', { hasText: 'Change your mission' });
check('edit: the choice as a button', await improvement.locator('.pill').innerText(), `${ADVERSARY} → ${PREVENT}`);
await improvement.locator('.pill').click();
await dialog.locator('input.textbox').fill('Find the lost choir');
await dialog.locator('input.textbox').blur();
await dialog.getByRole('button', { name: 'Done' }).click();
check('edit: the button shows it', await improvement.locator('.pill').innerText(), `${ADVERSARY} → Find the lost choir`);
await page.getByRole('button', { name: 'Save' }).click();
check('view: your own mission', await feature('Mission').locator('li').allInnerTexts(), ['Find the lost choir']);

check('console errors', errors, []);
await browser.close();
finish();
