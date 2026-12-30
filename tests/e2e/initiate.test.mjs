import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

const section = (legend) => page.locator('fieldset', { has: page.locator(`legend:text-is("${legend}")`) });
const box = (scope, name) => scope.getByRole('checkbox', { name: new RegExp(`^${name.replace(/[()+.?!]/g, '\\$&')}`) });

await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.locator('#the_initiate').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Cadfael');

// Moves: one granted, three picked; a mentor has a name
const moves = section('Moves');
check('moves: the granted one', await box(moves, 'Good Standing').isDisabled(), true);
for (const name of ['Mystic', 'Fortunes', 'Mentor']) {
    await box(moves, name).check();
}
check('moves: three', await box(moves, 'Apprentice').isDisabled(), true);
await moves.getByPlaceholder('write your own').fill('Sister Agnes');

// Gear: two old-fashioned weapons and one modern, until the Sect's traditions say otherwise
const gear = section('Starting Gear');
const statuses = async () => (await gear.locator('.choose-rule .status').allInnerTexts()).map((t) => t.trim());
check('gear: two old-fashioned, one modern', await statuses(), ['Pick 2 (2 left)', 'Pick 1 (1 left)']);
await box(gear, 'Sword').check();
await box(gear, 'Axe').check();
await box(gear, '9mm').check();
check('gear: no third', [await box(gear, 'Mace').isDisabled(), await box(gear, 'Magnum').isDisabled()], [true, true]);

const sect = section('Sect');
await sect.getByPlaceholder('write your own').first().fill('Byzantium');
check('sect: every question is to be answered', await sect.locator('.choose-rule .status').allInnerTexts().then((all) => all.slice(0, 5).map((t) => t.trim())), ['Pick 1', ...Array(4).fill('Pick 1 (1 left)')]);
await box(sect, 'Fighting arts').check();
await box(sect, 'Modernised').check();
await box(sect, 'Poor').check();
check('traditions: two good, one bad', [await box(sect, 'Rich').isDisabled(), await box(sect, 'Obsolete gear').isDisabled()], [true, true]);
check('gear: one more of each', await statuses(), ['Pick 3 (1 left)', 'Pick 1 or 2']);
await box(gear, 'Mace').check();
await box(gear, 'Magnum').check();
check('gear: full again', [await box(gear, 'Spear').isDisabled(), await box(gear, 'Shotgun').isDisabled()], [true, true]);

// Unpicking an earlier one: the third takes its place, so it stays without the tradition
await box(gear, 'Sword').uncheck();
await box(sect, 'Fighting arts').uncheck();
check('gear: back to two', await statuses(), ['Pick 2', 'Pick 1 or 2']);
check('gear: what\'s left', [await box(gear, 'Axe').isChecked(), await box(gear, 'Mace').isChecked(), await box(gear, 'Sword').isDisabled()], [true, true, true]);

// A third left over from a tradition that's gone, then picked in the first two
await box(sect, 'Fighting arts').check();
await box(gear, 'Crossbow').check();
await box(sect, 'Fighting arts').uncheck();
check('gear: the extra doesn\'t count', await box(gear, 'Crossbow').isChecked(), false);
await box(gear, 'Axe').uncheck();
await box(gear, 'Crossbow').check();
await box(sect, 'Fighting arts').check();
check('gear: picked once', await statuses(), ['Pick 3 (1 left)', 'Pick 1 or 2']);
await box(gear, 'Spear').check();

const look = section('Look');
await look.getByLabel('tattooed').check();
await look.getByLabel('archaic').check();
await page.locator('#edit-ratings input[type=radio]').first().check(); // Charm-1 Cool+1 Sharp=0 Tough+1 Weird+2
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);

check('view: look', await page.locator('p.subtitle').innerText(), 'tattooed body, archaic clothes');
check('view: gear', (await page.locator('.view-gear li').allInnerTexts()).map((t) => t.split(' (')[0].trim()), ['Old-fashioned armour', 'Mace', 'Crossbow', 'Spear', '9mm', 'Magnum']);
const view = page.locator('.view-feature', { has: page.locator('h2:text-is("Sect")') });
check('view: the Sect', (await view.innerText()).split(/\n+/).map((t) => t.trim()).filter(Boolean), [
    'Sect', 'You are part of an ancient, secret order that slays monsters.',
    'Where are they from?', 'Byzantium', 'Good Traditions:', 'Fighting arts', 'Modernised', 'Bad Traditions:', 'Poor',
]);
check('view: the mentor', await page.getByText('Sister Agnes').count(), 1);

await page.reload();
await page.getByTitle('Edit').click();
check('edit again: weapons', await gear.locator('input:checked').count(), 6);

check('console errors', errors, []);
await browser.close();
finish();
