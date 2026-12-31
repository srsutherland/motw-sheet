import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

const section = (legend) => page.locator('fieldset', { has: page.locator(`legend:text-is("${legend}")`) });
const box = (scope, name) => scope.getByRole('checkbox', { name: new RegExp(`^${name.replace(/[()+.?!]/g, '\\$&')}`) });
const statuses = (scope) => scope.locator('.choose-rule > .status').allInnerTexts();
const dialog = page.locator('dialog');

await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.locator('#the_snoop').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Carl');

// Crew: who they are, and up to three names and jobs
const crew = section('Crew');
check('crew: rules', await statuses(crew), ['Pick 1 (1 left)', 'Pick up to 3']);
check('crew: the team concept, while editing', await crew.getByText('Team Concept: Monster Revelations').count(), 1);
await box(crew, 'An entourage').check();
await crew.locator('input.textbox').nth(0).fill('Ron, camera');
await crew.locator('input.textbox').nth(1).fill('Miss Emily, researcher');
await crew.locator('input.textbox').nth(1).blur();

const moves = section('Moves');
for (const move of ['"What Does That Feel Like?"', 'Truthiness', 'The Mojo Wire']) {
    await box(moves, move).check();
}
check('moves: three', await box(moves, 'Minor Celebrity').isDisabled(), true);

// Gear: a laptop granted; the write-in counts as one of its list
const gear = section('Starting Gear');
check('gear: laptop granted', await box(gear, 'Laptop').isChecked(), true);
check('gear: rules', await statuses(gear), ['Pick 3 (3 left)', 'Pick 2 (2 left)', 'Pick 1 (1 left)']);
await box(gear, 'Tape recorder').check();
await box(gear, 'Film camera').check();
await box(gear, 'Other recording device').check();
await gear.locator('input.textbox').fill('Wire recorder');
await gear.locator('input.textbox').blur();
check('gear: the write-in\'s name, in its place', (await box(gear, 'Other recording device').locator('xpath=..').innerText()).trim(), 'Other recording device: Wire recorder');
check('gear: three recording devices', await box(gear, 'SLR camera').isDisabled(), true);
await box(gear, 'Compass').check();
await box(gear, 'Tarot deck').check();
await box(gear, 'Stun gun').check();

const look = section('Look');
await look.getByLabel('jittery').check();
await look.getByLabel('hat & trenchcoat').check();
await page.locator('#edit-ratings input[type=radio]').first().check(); // Charm+2 Cool-1 Sharp+1 Tough=0 Weird+1
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
await page.reload();

const feature = (name) => page.locator('.view-feature', { has: page.locator(`h2:text-is("${name}")`) });
const items = async (scope) => (await scope.locator('li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
check('view: look', await page.locator('p.subtitle').innerText(), 'jittery body, hat & trenchcoat');
check('view: crew', await items(feature('Crew')), ['An entourage', 'Ron, camera', 'Miss Emily, researcher']);
check('view: no team concept', await page.getByText('Team Concept').count(), 0);
check('view: moves', (await page.locator('.view-move .move-name').allInnerTexts()).map((t) => t.trim().replace(/:$/, '')), ['"What Does That Feel Like?"', 'Truthiness', 'The Mojo Wire']);
check('view: gear', await items(page.locator('.view-gear')), ['Laptop', 'Tape recorder', 'Film camera', 'Other recording device: Wire recorder', 'Compass', 'Tarot deck', 'Stun gun (1-harm hand stun)']);

// Improvement: a haven with one option
const improvements = page.locator('#improvements');
await page.getByTitle('Edit').click();
await improvements.getByRole('button', { name: 'Set level' }).click();
await improvements.locator('input[type=number]').fill('1');
await improvements.getByRole('button', { name: 'Set', exact: true }).click();
await improvements.getByRole('button', { name: /^Advancement/ }).click();
await dialog.getByRole('button', { name: /^Get a haven/ }).click();
check('haven: one option', await statuses(dialog), ['Pick 1 (1 left)']);
await box(dialog, 'Workshop').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
check('view: haven', await feature('Haven').locator('li > strong').allInnerTexts(), ['Workshop']);

check('console errors', errors, []);
await browser.close();
finish();
