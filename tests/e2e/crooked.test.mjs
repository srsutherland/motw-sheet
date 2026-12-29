import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

const section = (legend) => page.locator('fieldset', { has: page.locator(`legend:text-is("${legend}")`) });
const box = (scope, name) => scope.getByRole('checkbox', { name: new RegExp(`^${name.replace(/[()+.?!]/g, '\\$&')}`) });
const statusOf = (scope) => scope.locator('.status').first().innerText();

await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.locator('#the_crooked').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Danny');

await box(section('Background'), 'Grifter').check();
check('background: one', await box(section('Background'), 'Burglar').isDisabled(), true);

// Heat: at least two, each with a name in its sentence's blank
const heat = section('Heat');
const heatItem = (i) => heat.locator('.options').first().locator(':scope > li').nth(i);
check('heat: at least two', await statusOf(heat), 'Pick at least 2 (2 left)');
check('edit: an empty blank', await heatItem(0).locator('.md').first().innerText(), 'A police detective, ___, has made it a personal goal to put you away.');
await heatItem(0).locator('input[type=checkbox]').check();
const detective = heatItem(0).locator('input.textbox');
await detective.pressSequentially('Det. ');
check('edit: the blank follows the typing, the field keeps its spaces', [await heatItem(0).locator('.blank').innerText(), await detective.inputValue()], ['Det.', 'Det. ']);
await detective.pressSequentially('*Morales* ');
await detective.blur();
check('edit: left, the field is trimmed', await detective.inputValue(), 'Det. *Morales*');
check('edit: the blank filled, as typed', await heatItem(0).locator('.md').first().innerText(), 'A police detective, Det. *Morales*, has made it a personal goal to put you away.');
await heatItem(4).locator('input[type=checkbox]').check();
check('heat: two picked, more allowed', [await statusOf(heat), await heatItem(1).locator('input[type=checkbox]').isDisabled()], ['Pick at least 2', false]);

// Underworld: a blank filled from a list
const underworld = section('Underworld');
check('edit: the options listed before picking', await underworld.locator('.md', { hasText: 'You worked' }).innerText(), 'You worked with someone who was more than they seemed: ___. Pick one: sorcerer, demon, faerie, psychic.');
await box(underworld, 'You worked with someone').check();
await box(underworld, 'demon').check();
check('edit: a blank filled from a list', await underworld.locator('.md', { hasText: 'You worked' }).innerText(), 'You worked with someone who was more than they seemed: demon. Pick one: sorcerer, demon, faerie, psychic.');

// Moves: one or two things from the Devil, "skill" with two ratings
const moves = section('Moves');
await box(moves, 'Artifact').check();
await box(moves, 'Protective amulet').check();
await box(moves, 'Deal with the Devil').check();
const deal = moves.locator('.nested', { hasText: 'sensual gratification' });
check('deal: one or two', await statusOf(deal), 'Pick 1 or 2 (1 left)');
await box(deal, 'wealth').check();
await box(deal, 'skill').check();
await box(deal, 'Cool').check();
await box(deal, 'Tough').check();
check('skill: two ratings', await box(deal, 'Weird').isDisabled(), true);

// A look written in that starts with one of the options ("hard")
const eyes = section('Look').locator('.look-list').first();
await eyes.locator('input.textbox').pressSequentially('hardened');
await eyes.locator('input.textbox').blur();
check('look: typing past an option', [await eyes.locator('input.textbox').inputValue(), await eyes.getByRole('radio').last().isChecked()], ['hardened', true]);

const gear = section('Starting Gear');
for (const name of ['9mm', 'Big knife', 'Shotgun']) {
    await box(gear, name).check();
}
check('gear: three', await box(gear, 'Baseball bat').isDisabled(), true);

await page.locator('#edit-ratings input[type=radio]').first().check(); // Charm+1 Cool+1 Sharp+2 Tough=0 Weird-1
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);

const feature = (name) => page.locator('.view-feature', { has: page.locator(`h2:text-is("${name}")`) });
const texts = async (scope) => (await scope.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
check('view: heat, its blanks', await texts(feature('Heat').locator('li')), ['A police detective, Det. *Morales*, has made it a personal goal to put you away.', '___ is an old partner you betrayed in the middle of a job.']);
check('view: underworld', await texts(feature('Underworld').locator('li')), ['You worked with someone who was more than they seemed: demon.']);
const move = (name) => page.locator('.view-move', { has: page.locator('.move-name', { hasText: name }) });
check('view: artifact, its tags', await texts(move('Artifact').locator('.choices li')), ['Protective amulet (1-armour magic recharge)']);
check('view: deal, the skill\'s ratings with it', await texts(move('Deal with the Devil').locator('.choices li')), ['wealth', 'skill: add +1 to two ratings (Cool, Tough)']);
check('view: ratings', await page.locator('.stat-bubble').allInnerTexts(), ['1', '2', '2', '1', '-1']);
check('view: gear', await page.locator('.view-gear li').count(), 3);

check('console errors', errors, []);
await browser.close();
finish();
