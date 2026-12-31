import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

const section = (legend) => page.locator('fieldset', { has: page.locator(`legend:text-is("${legend}")`) });
const box = (scope, name) => scope.getByRole('checkbox', { name: new RegExp(`^${name.replace(/[()+.?!]/g, '\\$&')}`) });
const dialog = page.locator('dialog');

await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.locator('#the_spooky').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Carrie');

// Moves: three; Hex, Tune In and Jinx show their options
const moves = section('Moves');
for (const name of ['Hex', 'Tune In', 'Jinx']) {
    await box(moves, name).check();
}
check('moves: three', await box(moves, 'Telepathy').isDisabled(), true);
const details = (name) => moves.locator('li', { has: box(page, name) }).locator('.move-details li').count();
check('moves: their options', [await details('Hex'), await details('Tune In'), await details('Jinx')], [3, 5, 6]);

// The dark side: three tags
const darkSide = section('The Dark Side');
for (const tag of ['Rage', 'Guilt', 'Pain']) {
    await box(darkSide, tag).check();
}
check('dark side: three tags', [await darkSide.getByRole('checkbox').count(), await box(darkSide, 'Lust').isDisabled()], [16, true]);

const gear = section('Starting Gear');
await box(gear, 'Shotgun').check();
await box(gear, 'Big knife').check();
check('gear: two', await box(gear, '9mm').isDisabled(), true);

const look = section('Look');
await look.getByLabel('teen').check();
await look.getByLabel('unblinking').check();
await look.getByLabel('goth').check();
await page.locator('#edit-ratings input[type=radio]').first().check(); // Charm+1 Cool=0 Sharp+1 Tough-1 Weird+2
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);

const feature = (name) => page.locator('.view-feature', { has: page.locator(`h2:text-is("${name}")`) });
const tags = () => feature('The Dark Side').locator('li').allInnerTexts();
check('view: look', await page.locator('p.subtitle').innerText(), 'teen, unblinking eyes, goth clothes');
check('view: dark side', [await tags(), (await feature('The Dark Side').locator('.description').innerText()).startsWith('The Keeper can ask you')], [['Guilt', 'Rage', 'Pain'], true]);
check('view: gear', (await page.locator('.view-gear li').allInnerTexts()).map((t) => t.trim()), ['Shotgun (3-harm close messy)', 'Big knife (1-harm hand)']);

// Improvements: change some of the tags, then a mystical library
const advance = async (improvement) => {
    for (let i = 0; i < 5; i++) {
        await page.locator('.view-experience button.plus').click();
    }
    await page.getByRole('button', { name: 'Level Up' }).click();
    await page.getByRole('button', { name: /^Advancement/ }).click();
    await dialog.getByRole('button', { name: improvement, exact: true }).click();
};
await advance('Change some, or all, your dark side tags');
check('change tags: yours, some or all', [await dialog.getByRole('checkbox').count(), (await dialog.locator('.choose-rule > .status').innerText()).trim()], [3, 'Replace at least 1 (1 left)']);
const replacing = (tag) => dialog.locator('.choose-rule > .group > ul > li', { has: page.getByRole('checkbox', { name: tag, exact: true }) });
await box(dialog, 'Rage').check();
await box(dialog, 'Pain').check();
await replacing('Rage').getByRole('radio', { name: 'Secrets' }).check();
check('change tags: a new one only once', [await replacing('Pain').getByRole('radio', { name: 'Secrets' }).count(), await replacing('Rage').getByRole('radio', { name: 'Secrets' }).count()], [0, 1]);
await replacing('Pain').getByRole('radio', { name: 'Lust' }).check();
await dialog.getByRole('button', { name: 'Take it' }).click();
check('view: tags changed', await tags(), ['Secrets', 'Lust', 'Guilt']);

check('no haven', await feature('Haven').count(), 0);
await advance('Get a mystical library, like the Expert\'s haven option');
await dialog.getByRole('button', { name: 'Take it' }).click();
check('view: a haven, with the library', await feature('Haven').locator('li > strong').allInnerTexts(), ['Mystical Library']);
await page.reload();
check('view: still there once reloaded', [await tags(), await feature('Haven').locator('li > strong').allInnerTexts()], [['Secrets', 'Lust', 'Guilt'], ['Mystical Library']]);
await page.getByTitle('Edit').click();
check('edit: the gained haven', (await section('Haven').innerText()).split(/\n+/), ['Haven', 'You have set up a haven, a safe place to work.', 'Mystical Library']);

check('console errors', errors, []);
await browser.close();
finish();
