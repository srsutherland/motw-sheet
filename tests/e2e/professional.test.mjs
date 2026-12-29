import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

const section = (legend) => page.locator('fieldset', { has: page.locator(`legend:text-is("${legend}")`) });
const box = (scope, name) => scope.getByRole('checkbox', { name: new RegExp(`^${name.replace(/[()+.]/g, '\\$&')}`) });

await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.locator('#the_professional').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Frank');

// Agency: four sub-lists, each its own pick
const agency = section('Agency');
check('agency sub-lists', await agency.locator('.sub-list-name').allInnerTexts(), ['Who you work for:', 'Goal:', 'Resources:', 'Red Tape:']);
await box(agency, 'A secret military unit').check();
check('employer: one only', await box(agency, 'A corporation').isDisabled(), true);
await agency.locator('input.textbox').nth(1).fill('Contain the breach');
await agency.locator('input.textbox').nth(1).blur();
await box(agency, 'Well-armed').check();
await box(agency, 'Good intel').check();
check('resources: two', await box(agency, 'Official pull').isDisabled(), true);
await box(agency, 'Bureaucratic').check();
await box(agency, 'Budget cuts').check();

// Moves: Deal with the Agency is granted; Mobility picks from two sub-lists
const moves = section('Moves');
check('granted move shown', [await moves.locator('.granted .status').innerText(), (await moves.locator('.granted li').innerText()).startsWith('Deal with the Agency:')], ['You get this one:', true]);
await box(moves, 'Mobility').check();
const mobility = moves.locator('li', { has: box(page, 'Mobility') }).locator('.nested');
check('mobility: sub-list names', await mobility.locator('.group-name').allInnerTexts(), ['Good things:', 'Bad things:']);
const good = mobility.locator('.choose-rule').nth(0);
const bad = mobility.locator('.choose-rule').nth(1);
await box(good, 'fast').check();
await box(good, 'roomy').check();
check('mobility: two good things', await box(good, 'tough').isDisabled(), true);
await box(bad, 'loud').check();
await box(moves, 'Mobility').uncheck();
await box(moves, 'Mobility').check();
check('mobility: picked again, its choices kept', [await box(good, 'fast').isChecked(), await box(good, 'roomy').isChecked(), await box(bad, 'loud').isChecked()], [true, true, true]);
await box(moves, 'Unfazeable').check();
await box(moves, 'Medic').check();

// Gear: a serious weapon, two normal ones, armour
const gear = section('Starting Gear');
check('gear sub-lists', await gear.locator('.sub-list-name').allInnerTexts(), ['Serious weapons:', 'Normal weapons:', 'Armour:']);
await box(gear, 'Sniper rifle').check();
check('serious: one only', await box(gear, 'Grenades').isDisabled(), true);
await box(gear, '9mm').check();
await box(gear, 'Big knife').check();
await box(gear, 'Combat armour').check();
check('armour: one only', await box(gear, 'Flak vest').isDisabled(), true);

await page.locator('#edit-ratings input[type=radio]').first().check(); // Charm=0 Cool+2 Sharp-1 Tough+2 Weird-1
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);

const feature = (name) => page.locator('.view-feature', { has: page.locator(`h2:text-is("${name}")`) });
check('view: agency', await feature('Agency').locator('li').allInnerTexts(), ['A secret military unit', 'Contain the breach', 'Well-armed', 'Good intel', 'Bureaucratic', 'Budget cuts']);
check('view: moves', (await page.locator('.view-move .move-name').allInnerTexts()).map((t) => t.trim()), ['Deal with the Agency:', 'Mobility:', 'Unfazeable:', 'Medic:']);
const mobilityView = page.locator('.view-move', { has: page.locator('.move-name:text-is("Mobility:")') });
check('view: mobility by sub-list', [await mobilityView.locator('.sub-list-name').allInnerTexts(), await mobilityView.locator('.choices').nth(0).locator('li').allInnerTexts(), await mobilityView.locator('.choices').nth(1).locator('li').allInnerTexts()], [['Good things:', 'Bad things:'], ['fast', 'roomy'], ['loud']]);
check('view: gear', (await page.locator('.view-gear li').allInnerTexts()).map((t) => t.split(' (')[0].trim()), ['Sniper rifle', '9mm', 'Big knife', 'Combat armour']);
check('view: ratings, Unfazeable +1 Cool', await page.locator('.stat-bubble').allInnerTexts(), ['0', '3', '-1', '2', '-1']);

// The either/or improvement: change a red tape tag (remove one, pick another)
for (let i = 0; i < 5; i++) await page.locator('.view-experience button.plus').click();
await page.getByRole('button', { name: 'Level Up' }).click();
await page.getByRole('button', { name: /^Advancement/ }).click();
const dialog = page.locator('dialog');
await dialog.getByRole('button', { name: /^Add a new resource tag/, exact: false }).click();
await box(dialog, 'Change a red tape tag').check();
const change = dialog.locator('li', { has: box(page, 'Change a red tape tag') }).locator('.nested');
check('remove: offers your red tape only', await change.locator('.choose-rule').nth(0).locator('label').allInnerTexts(), ['Bureaucratic', 'Budget cuts']);
await box(change.locator('.choose-rule').nth(0), 'Budget cuts').check();
await box(change.locator('.choose-rule').nth(1), 'Hostile superiors').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
check('view: red tape changed', await feature('Agency').locator('li').allInnerTexts(), ['A secret military unit', 'Contain the breach', 'Well-armed', 'Good intel', 'Bureaucratic', 'Hostile superiors']);

check('console errors', errors, []);
await browser.close();
finish();
