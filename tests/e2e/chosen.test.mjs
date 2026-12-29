import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

const section = (legend) => page.locator('fieldset', { has: page.locator(`legend:text-is("${legend}")`) });
const box = (scope, name) => scope.getByRole('checkbox', { name: new RegExp(`^${name.replace(/[()+.?!']/g, '\\$&')}`) });
const dialog = page.locator('dialog');

await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.locator('#the_chosen').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Buffy');

// Fate: how you found out, two heroic tags, two doom tags
const fate = section('Fate');
check('fate sub-lists', await fate.locator('.sub-list-name').allInnerTexts(), ['How You Found Out:', 'Heroic:', 'Doom:']);
await box(fate, 'Some weirdo told you').check();
await box(fate, 'You are the Champion').check();
await box(fate, 'Hidden allies').check();
check('heroic: two', await box(fate, 'Visions').isDisabled(), true);
await box(fate, 'Death').check();
await box(fate, 'No normal life').check();

// Moves: two granted, one picked
const moves = section('Moves');
check('granted moves', [await moves.locator('.granted .status').innerText(), (await moves.locator('.granted li').allInnerTexts()).map((t) => t.split(':')[0])], ['You get these:', ['Destiny\'s Plaything', 'I\'m Here For A Reason']]);
check('granted: checked, not in the pick list', [await box(moves, 'Destiny').count(), await box(moves, 'Destiny').isChecked(), await box(moves, 'Destiny').isDisabled()], [1, true, true]);
await box(moves, 'Resilience').check();
check('moves: one to pick', await box(moves, 'Devastating').isDisabled(), true);

// Gear: protective gear, if you want
const gear = section('Starting Gear');
check('gear: optional', (await gear.locator('.status').innerText()).startsWith('Pick up to 1'), true);

// The special weapon: a form, three business-end options, a material (or your own)
const weapon = section('Your Special Weapon');
check('weapon sub-lists', await weapon.locator('.sub-list-name').allInnerTexts(), ['Form:', 'Business-end:', 'Material:']);
await box(weapon, 'handle').check();
check('form: one', await box(weapon, 'staff').isDisabled(), true);
await box(weapon, 'artifact').check();
await box(weapon, 'blade').check();
await box(weapon, 'long').check();
check('business-end: three', await box(weapon, 'spikes').isDisabled(), true);

// The material's write-in
const writeIn = weapon.locator('li', { has: page.locator('input.textbox') });
const writeInBox = writeIn.locator('input[type=checkbox]');
const writeInText = writeIn.locator('input.textbox');
const focused = () => writeInText.evaluate((el) => el === document.activeElement);
await writeInBox.check();
check('write-in: checking moves to the field', [await writeInBox.isChecked(), await focused()], [true, true]);
check('write-in: counts while empty', await box(weapon, 'steel').isDisabled(), true);
await writeInText.blur();
check('write-in: left empty, unchecked', await writeInBox.isChecked(), false);
await writeInText.focus();
check('write-in: focusing checks it', await writeInBox.isChecked(), true);
await writeInText.fill('meteoric iron');
await writeInBox.uncheck();
check('write-in: unchecking keeps the text', [await writeInBox.isChecked(), await writeInText.inputValue()], [false, 'meteoric iron']);
await writeInBox.check();
check('write-in: checking brings it back', [await writeInBox.isChecked(), await writeInText.inputValue()], [true, 'meteoric iron']);
await writeInText.click();
check('write-in: clicking the field keeps it', await writeInBox.isChecked(), true);
await writeInText.blur();

await page.locator('#edit-ratings input[type=radio]').first().check(); // Charm+2 Cool-1 Sharp+1 Tough+2 Weird-1
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);

const feature = (name) => page.locator('.view-feature', { has: page.locator(`h2:text-is("${name}")`) });
check('view: fate', await feature('Fate').locator('li').allInnerTexts(), ['Some weirdo told you', 'You are the Champion', 'Hidden allies', 'Death', 'No normal life']);
check('view: moves', (await page.locator('.view-move .move-name').allInnerTexts()).map((t) => t.trim().replace(/:$/, '')), ['Destiny\'s Plaything', 'I\'m Here For A Reason', 'Resilience']);
check('view: weapon', (await feature('Your Special Weapon').locator('li').allInnerTexts()).map((t) => t.split(/[:(]/)[0].trim()), ['handle', 'artifact', 'blade', 'long', 'meteoric iron']);
check('view: no gear', await page.locator('.view-gear li').count(), 0);

// Advanced: delete a doom tag (a heroic one optionally)
await page.getByTitle('Edit').click();
await page.locator('#improvements').getByRole('button', { name: 'Set level' }).click();
await page.locator('#improvements input[type=number]').fill('7');
await page.locator('#improvements').getByRole('button', { name: 'Set', exact: true }).click();
const changeFate = dialog.getByRole('button', { name: /^Delete one of your Doom tags/ });
await page.locator('#improvements').getByRole('button', { name: /^Advancement/ }).click();
check('advanced: locked', await changeFate.count(), 0);
await dialog.getByRole('button', { name: 'Cancel' }).click();
// bending the rules: every list unlocked; moves you have still can't be picked again
await page.getByLabel('Bend the rules').check();
await page.locator('#improvements').getByRole('button', { name: /^Advancement/ }).click();
check('advanced: unlocked by bending the rules', await changeFate.isDisabled(), false);
await dialog.getByRole('button', { name: 'Take another Chosen move' }).first().click();
check('bending the rules: moves you have', [await box(dialog, 'Resilience').isChecked(), await box(dialog, 'Resilience').isDisabled()], [true, true]);
await dialog.getByRole('button', { name: 'Back' }).click();
await dialog.getByRole('button', { name: 'Cancel' }).click();
await page.getByLabel('Bend the rules').uncheck();
// advanced improvements: after five level ups (six basic ones taken, one to spend)
for (let i = 0; i < 6; i++) {
    await page.locator('#improvements').getByRole('button', { name: /^Advancement/ }).click();
    await dialog.locator('button.option:not([disabled])').first().click(); // any basic one
    await dialog.getByRole('button', { name: 'Take it' }).click();
}
await page.locator('#improvements').getByRole('button', { name: /^Advancement/ }).click();
await dialog.getByRole('button', { name: /^Delete one of your Doom tags/ }).click();
const rules = dialog.locator('.choose-rule');
check('change fate: your doom tags', await rules.nth(0).locator('label').allInnerTexts(), ['Death', 'No normal life']);
check('change fate: heroic optional', (await rules.nth(1).locator('.status').innerText()).startsWith('Remove up to 1'), true);
await box(rules.nth(0), 'Death').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
check('view: doom tag deleted', await feature('Fate').locator('li').allInnerTexts(), ['Some weirdo told you', 'You are the Champion', 'Hidden allies', 'No normal life']);

check('console errors', errors, []);
await browser.close();
finish();
