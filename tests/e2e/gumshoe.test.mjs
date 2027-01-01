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
await page.locator('#the_gumshoe').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Philippa');

// The Code: an example, or your own
const code = section('Gumshoe Code');
check('code: pick one', await statuses(code), ['Pick 1 (1 left)']);
await code.locator('input.textbox').fill('Nobody gets left in the dark.');
await code.locator('input.textbox').blur();
check('code: your own, no example too', await box(code, 'Evil must be exposed.').isDisabled(), true);

// Moves: two granted, one with its own choice; then pick one
const moves = section('Moves');
check('moves: granted', [await box(moves, 'Occult Confidential').isChecked(), await box(moves, 'The Naked City').isChecked()], [true, true]);
check('moves: rules', await statuses(moves), ['Pick 4 (4 left)', 'Pick 1 (1 left)']);
for (const contact of ['Clergy', 'Morgue', 'Police (local)']) {
    await box(moves, contact).check();
}
// each with a name, once picked (optional)
const contactItem = (contact) => moves.locator('.nested li', { has: box(page, contact) });
const nameOf = (contact) => contactItem(contact).getByPlaceholder('name or details');
await nameOf('Clergy').fill('Father Tom');
await nameOf('Clergy').blur();
check('contacts: no name field until picked', [await nameOf('Morgue').count(), await nameOf('Prisons').count(), await contactItem('Morgue').locator('.status').count()], [1, 0, 0]);
const ownContact = moves.getByPlaceholder('write your own').first();
await ownContact.fill('Bowling alleys');
await ownContact.blur();
check('contacts: four', await box(moves, 'Prisons').isDisabled(), true);
await box(moves, 'The Long Goodbye').check();

const gear = section('Starting Gear');
check('gear: granted', [await box(gear, 'Laptop').isChecked(), await box(gear, 'Liquor flask').isChecked()], [true, true]);
check('gear: rules', await statuses(gear), ['Pick 2 (2 left)', 'Pick 1 (1 left)']);
await box(gear, 'Film camera').check();
await box(gear, 'Laser microphone').check();
await box(gear, 'Switchblade').check();

const look = section('Look');
await look.getByLabel('world-weary').check();
await look.getByLabel('fedora and trench coat').check();
await page.locator('#edit-ratings input[type=radio]').first().check(); // Charm+2 Cool=0 Sharp+1 Tough=0 Weird=0
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
await page.reload();

const feature = (name) => page.locator('.view-feature', { has: page.locator(`h2:text-is("${name}")`) });
const items = async (scope) => (await scope.locator('li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
const nakedCity = page.locator('.view-move', { has: page.locator('.move-name:text-is("The Naked City:")') });
const harmBoxes = () => page.locator('.view-harm .boxes .track-box').count();
check('view: look', await page.locator('p.subtitle').innerText(), 'world-weary face, fedora and trench coat');
check('view: code', await items(feature('Gumshoe Code')), ['Nobody gets left in the dark.']);
check('view: what the Code does, without the examples', [await feature('Gumshoe Code').getByText('This Code defines your Gumshoe').count(), await page.getByText('Example Codes').count()], [1, 0]);
check('view: moves', (await page.locator('.view-move .move-name').allInnerTexts()).map((t) => t.trim().replace(/:$/, '')), ['Occult Confidential', 'The Naked City', 'The Long Goodbye']);
check('view: contacts', await items(nakedCity), ['Clergy (Father Tom)', 'Morgue', 'Police (local)', 'Bowling alleys']);
check('view: gear', await items(page.locator('.view-gear')), ['Laptop', 'Liquor flask', 'Film camera (8mm or 16mm)', 'Laser microphone', 'Switchblade (1-harm hand small)']);
check('view: seven harm boxes', await harmBoxes(), 7);

// Improvements: a harm box, more contacts
const improvements = page.locator('#improvements');
await page.getByTitle('Edit').click();
await improvements.getByRole('button', { name: 'Set level' }).click();
await improvements.locator('input[type=number]').fill('2');
await improvements.getByRole('button', { name: 'Set', exact: true }).click();
await improvements.getByRole('button', { name: /^Advancement/ }).click();
await dialog.getByRole('button', { name: /^Add another harm box/ }).click();
await dialog.getByRole('button', { name: 'Take it' }).click();
await dialog.getByRole('button', { name: /^Add four additional or new contacts/ }).click();
check('more contacts: four', await statuses(dialog), ['Pick 4 (4 left)']);
check('more contacts: those you have', [await box(dialog, 'Clergy').isChecked(), await box(dialog, 'Clergy').isDisabled()], [true, true]);
await box(dialog, 'Hackers').check();
await box(dialog, 'Prisons').check();
const hacker = dialog.getByPlaceholder('name or details').first();
await hacker.fill('Zero');
await hacker.blur();
await dialog.locator('input.textbox').last().fill('Dog walkers');
await dialog.locator('input.textbox').last().blur();
await dialog.getByRole('button', { name: 'Take it' }).click();
check('more contacts: names on the pill', await improvements.getByRole('button', { name: /^Hackers/ }).innerText(), 'Hackers (Zero), Prisons, Dog walkers');
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
await page.reload();
check('view: eight harm boxes', await harmBoxes(), 8);
for (let i = 0; i < 8; i++) await page.locator('.view-harm button.plus').click();
check('view: all eight can be marked', await page.locator('.view-harm .boxes .track-box[data-filled="true"]').count(), 8);
check('view: more contacts', (await items(nakedCity)).sort(), ['Bowling alleys', 'Clergy (Father Tom)', 'Dog walkers', 'Hackers (Zero)', 'Morgue', 'Police (local)', 'Prisons']);

check('console errors', errors, []);
await browser.close();
finish();
