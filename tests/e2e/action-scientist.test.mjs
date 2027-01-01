import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

const section = (legend) => page.locator('fieldset', { has: page.locator(`legend:text-is("${legend}")`) });
const box = (scope, name) => scope.getByRole('checkbox', { name: new RegExp(`^${name}`) });
const statuses = (scope) => scope.locator('.choose-rule > .status').allInnerTexts();
const dialog = page.locator('dialog');

await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.locator('#the_action_scientist').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Dr. Pachy');

const area = section('Area of Study');
check('area: pick one', await statuses(area), ['Pick 1 (1 left)']);
check('area: details while choosing', await area.getByText('What direction is the source?').count(), 1);
await box(area, 'Physics and Cosmology').check();

const moves = section('Moves');
check('moves: pick two', await statuses(moves), ['Pick 2 (2 left)']);
await box(moves, 'Sabotage').check();
await box(moves, 'The Doors of Perception').check();

const gear = section('Starting Gear');
check('gear: toolkits granted', await box(gear, 'Toolkits').isChecked(), true);
check('gear: rules', await statuses(gear), ['Pick 2 (2 left)', 'Pick 1 (1 left)']);
await box(gear, 'Lightning gun').check();
await box(gear, 'Scalpel').check();
await box(gear, 'Engineering coveralls').check();

const look = section('Look');
await look.getByLabel('dinosaur').check();
await look.getByLabel('visionary').check();
await look.getByLabel('old unfashionable suit').check();
await page.locator('#edit-ratings input[type=radio]').first().check(); // Charm-1 Cool+1 Sharp+2 Tough+1 Weird=0
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
await page.reload();

const study = page.locator('.view-feature', { has: page.locator('h2:text-is("Area of Study")') });
const items = async (scope) => (await scope.locator('li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
check('view: look', await page.locator('p.subtitle').innerText(), 'dinosaur, visionary eyes, old unfashionable suit');
check('view: area, with its questions', [await study.locator('li > strong').allInnerTexts(), await items(study.locator('.move-details'))], [['Physics and Cosmology'], ['What direction is the source?', 'Is this static or changing?', 'What equipment would tell me more about this?']]);
check('view: no "pick one"', await study.getByText('Pick one focus').count(), 0);
check('view: gear', await items(page.locator('.view-gear')), ['Toolkits: everything you need for your normal science, engineering, and analysis tasks', 'Lightning gun (3-harm close loud area electricity batteries)', 'Scalpel (1-harm intimate/hand)', 'Engineering coveralls']);

// Advanced improvement (after five): a second area of study
const improvements = page.locator('#improvements');
await page.getByTitle('Edit').click();
await improvements.getByRole('button', { name: 'Set level' }).click();
await improvements.locator('input[type=number]').fill('6');
await improvements.getByRole('button', { name: 'Set', exact: true }).click();
await improvements.getByRole('button', { name: /^Advancement/ }).click();
const firstFive = [
    /^Get \+1 Sharp/, /^Get \+1 Cool/, /^Get \+1 Weird/, /^Get a laboratory/, /^Gain an ally team/,
];
for (const name of firstFive) {
    await dialog.getByRole('button', { name }).first().click();
    await dialog.getByRole('button', { name: 'Take it' }).click();
}
await dialog.getByRole('button', { name: /^New interest/ }).click();
check('new interest: not the one you have', await box(dialog, 'Physics and Cosmology').isDisabled(), true);
await box(dialog, 'Space').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
check('view: two areas', await study.locator('li > strong').allInnerTexts(), ['Physics and Cosmology', 'Space']);

check('console errors', errors, []);
await browser.close();
finish();
