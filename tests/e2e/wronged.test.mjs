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
await page.locator('#the_wronged').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Frank');

// Who you lost: one or more, each with a name in its blank
const lost = section('Who You Lost');
check('lost: one or more', await statuses(lost), ['Pick at least 1 (1 left)']);
await box(lost, 'Your spouse').check();
await lost.locator('input.textbox').fill('Maria');
await lost.locator('input.textbox').blur();
await box(lost, 'Your best friend').check();
check('lost: names in the blanks', (await lost.locator('.options > li > label .md').allInnerTexts()).slice(2, 5), ['Your spouse/partner: Maria', 'Your child(ren): ___', 'Your best friend(s): ___']);

// What did it: the prey written in, why you couldn't save them
const cause = section('What did it?');
check('what did it: its sub-lists', await cause.locator('.sub-list-name').allInnerTexts(), ['My prey:', 'Why couldn\'t you save them? You were:']);
await cause.locator('input.textbox').fill('vampires');
await cause.locator('input.textbox').blur();
await box(cause, 'slow').check();
await box(cause, 'in denial').check();
check('what did it: all picked', await statuses(cause), ['Pick 1', 'Pick at least 1']);

// Moves: one granted, two picked
const moves = section('Moves');
check('granted move', [await moves.locator('.granted .status').innerText(), await box(moves, 'I Know My Prey').isChecked()], ['You get this one:', true]);
await box(moves, 'Berserk').check();
await box(moves, 'DIY Surgery').check();
check('moves: two', await box(moves, 'Fervor').isDisabled(), true);

// Gear: protective wear granted; a signature weapon, two practical ones, a vehicle if you want
const gear = section('Starting Gear');
check('gear: rules', await statuses(gear), ['Pick 1 (1 left)', 'Pick 2 (2 left)', 'Pick up to 1']);
await box(gear, 'Specialist weapons').check();
await box(gear, 'Brass knuckles').check();
await box(gear, 'Assault rifle').check();
await box(gear, 'Plain van').check();
check('gear: one signature weapon', await box(gear, 'Chainsaw').isDisabled(), true);

const look = section('Look');
await look.getByLabel('harrowed').check();
await look.getByLabel('army surplus gear').check();
await page.locator('#edit-ratings input[type=radio]').first().check(); // Charm=0 Cool+1 Sharp-1 Tough+2 Weird+1
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);

const feature = (name) => page.locator('.view-feature', { has: page.locator(`h2:text-is("${name}")`) });
const items = async (scope) => (await scope.locator('li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
check('view: look', await page.locator('p.subtitle').innerText(), 'harrowed eyes, army surplus gear');
check('view: who you lost', await items(feature('Who You Lost')), ['Your spouse/partner: Maria', 'Your best friend(s): ___']);
check('view: what did it', await items(feature('What did it?')), ['vampires', 'slow', 'in denial']);
check('view: moves', (await page.locator('.view-move .move-name').allInnerTexts()).map((t) => t.trim().replace(/:$/, '')), ['I Know My Prey', 'Berserk', 'DIY Surgery']);
check('view: gear', (await items(page.locator('.view-gear'))).map((t) => t.slice(0, 18)), ['Protective wear (1', 'Specialist weapons', 'Brass knuckles (1-', 'Assault rifle (3-h', 'Plain van']);
check('view: gear, its harm in a description', (await items(page.locator('.view-gear')))[1].startsWith('Specialist weapons for destroying your foes: E.g. wooden stakes'), true);

// Improvements: a haven with two options; then (advanced) a new prey
const improvements = page.locator('#improvements');
await page.getByTitle('Edit').click();
await improvements.getByRole('button', { name: 'Set level' }).click();
await improvements.locator('input[type=number]').fill('6');
await improvements.getByRole('button', { name: 'Set', exact: true }).click();
const advance = async (name) => {
    await improvements.getByRole('button', { name: /^Advancement/ }).click();
    await dialog.getByRole('button', { name }).first().click();
};
await advance(/^Gain a haven/);
await box(dialog, 'Armory').check();
await box(dialog, 'Workshop').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
for (const rating of ['Tough', 'Cool', 'Sharp', 'Weird']) {
    await advance(new RegExp(`^Get \\+1 ${rating}`));
    await dialog.getByRole('button', { name: 'Take it' }).click();
}
await advance(/^Change the target/);
check('change prey: yours', [await statuses(dialog), await dialog.locator('.choose-rule label').allInnerTexts()], [['Replace 1 (1 left)'], ['vampires']]);
await box(dialog, 'vampires').check();
check('change prey: written in, nothing else to pick', [await dialog.getByRole('radio').count(), await dialog.locator('input.textbox').count()], [0, 1]);
await dialog.locator('input.textbox').fill('werewolves');
await dialog.getByRole('button', { name: 'Take it' }).click();
const preyPill = improvements.getByRole('button', { name: 'vampires → werewolves' });
check('edit: the improvement\'s pill', await preyPill.count(), 1);
await preyPill.click();
check('edit: reopened, the old prey still listed', [await box(dialog, 'vampires').isChecked(), await dialog.locator('input.textbox').inputValue()], [true, 'werewolves']);
await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
await page.reload();
check('view: the new prey', await items(feature('What did it?')), ['werewolves', 'slow', 'in denial']);
check('view: haven', await feature('Haven').locator('li > strong').allInnerTexts(), ['Armory', 'Workshop']);

check('console errors', errors, []);
await browser.close();
finish();
