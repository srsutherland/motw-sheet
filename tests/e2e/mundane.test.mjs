import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

const section = (legend) => page.locator('fieldset', { has: page.locator(`legend:text-is("${legend}")`) });
const box = (scope, name) => scope.getByRole('checkbox', { name: new RegExp(`^${name.replace(/[()+.?!]/g, '\\$&')}`) });

await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.locator('#the_mundane').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Shaggy');

// Moves: three picks; Trust Me's list is shown with it
const moves = section('Moves');
await box(moves, 'Trust Me').check();
check('trust me: its list', await moves.locator('li', { has: box(page, 'Trust Me') }).locator('.move-details li').count(), 3);
await box(moves, 'Panic Button').check();
await box(moves, 'Oops!').check();
check('moves: three', await box(moves, 'Always The Victim').isDisabled(), true);

// Gear: two weapons, a means of transport
const gear = section('Starting Gear');
check('gear sub-lists', await gear.locator('.sub-list-name').allInnerTexts(), ['Mundane weapons:', 'Means of transport:']);
await box(gear, 'Golf club').check();
await box(gear, 'Nunchuks').check();
check('weapons: two', await box(gear, 'Small handgun').isDisabled(), true);
await box(gear, 'Van').check();
check('transport: one', await box(gear, 'Skateboard').isDisabled(), true);

await page.locator('#edit-ratings input[type=radio]').first().check(); // Charm+2 Cool+1 Sharp=0 Tough+1 Weird-1
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);

check('view: moves', (await page.locator('.view-move .move-name').allInnerTexts()).map((t) => t.trim().replace(/:$/, '')), ['Trust Me', 'Panic Button', 'Oops!']);
check('view: gear', await page.locator('.view-gear li').allInnerTexts(), ['Golf club, baseball bat, cricket bat, or hockey stick (2-harm hand innocuous messy)', 'Nunchuks (2-harm hand area)', 'Van']);
check('view: ratings', await page.locator('.stat-bubble').allInnerTexts(), ['2', '1', '0', '1', '-1']);

check('console errors', errors, []);
await browser.close();
finish();
