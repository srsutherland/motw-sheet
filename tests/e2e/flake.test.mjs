import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

const section = (legend) => page.locator('fieldset', { has: page.locator(`legend:text-is("${legend}")`) });
const box = (scope, name) => scope.getByRole('checkbox', { name: new RegExp(`^${name.replace(/[()+.?!]/g, '\\$&')}`) });

await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.locator('#the_flake').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Fox');

// Moves: three; Connect the Dots shows its questions
const moves = section('Moves');
for (const name of ['Connect the Dots', 'Crazy Eyes', 'Often Overlooked']) {
    await box(moves, name).check();
}
check('connect the dots: its questions', await moves.locator('li', { has: box(page, 'Connect the Dots') }).locator('.move-details li').count(), 5);
check('moves: three', await box(moves, 'Sneaky').isDisabled(), true);

// Gear: a normal weapon and two hidden ones
const gear = section('Starting Gear');
await box(gear, 'Magnum').check();
check('normal weapons: one', await box(gear, 'Big knife').isDisabled(), true);
await box(gear, 'Garrote').check();
await box(gear, 'Throwing knives').check();
check('hidden weapons: two', await box(gear, 'Holdout pistol').isDisabled(), true);

const look = section('Look');
await look.getByLabel('searching').check();
await look.getByLabel('rumpled suit').check();
await page.locator('#edit-ratings input[type=radio]').first().check(); // Charm+1 Cool+1 Sharp+2 Tough-1 Weird=0
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);

check('view: look', await page.locator('p.subtitle').innerText(), 'searching eyes, rumpled suit');
check('view: ratings, +1 Weird from Crazy Eyes', await page.locator('.stat-bubble').allInnerTexts(), ['1', '1', '2', '-1', '1']);
check('view: gear', (await page.locator('.view-gear li').allInnerTexts()).map((t) => t.trim()), ['Magnum (3-harm close reload loud)', 'Garrote (3-harm intimate)', 'Throwing knives (1-harm close many)']);

// Improvements: a haven, then another option for it
const dialog = page.locator('dialog');
const option = (text) => dialog.getByRole('button', { name: text, exact: true });
const advance = async () => {
    for (let i = 0; i < 5; i++) {
        await page.locator('.view-experience button.plus').click();
    }
    await page.getByRole('button', { name: 'Level Up' }).click();
    await page.getByRole('button', { name: /^Advancement/ }).click();
};
await advance();
check('no haven: no option for it', [await option('Gain another option for your haven').isDisabled(), await dialog.getByText('(no Haven yet)').count()], [true, 1]);
await option('Get a haven, like the Expert has, with two options').click();
await box(dialog, 'Armory').check();
await box(dialog, 'Workshop').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
await advance();
await option('Gain another option for your haven').click();
await box(dialog, 'Oubliette').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
const haven = page.locator('.view-feature', { has: page.locator('h2:text-is("Haven")') });
check('view: haven, three options', await haven.locator('li > strong').allInnerTexts(), ['Armory', 'Workshop', 'Oubliette']);
await page.getByTitle('Edit').click();
check('edit: the gained haven, without the Expert\'s "Pick three"', (await section('Haven').innerText()).split(/\n+/), ['Haven', 'You have set up a haven, a safe place to work.', 'Armory', 'Workshop', 'Oubliette']);

check('console errors', errors, []);
await browser.close();
finish();
