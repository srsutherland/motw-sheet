import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

const dialog = page.locator('dialog');
const ratings = () => page.locator('.stat-bubble').allInnerTexts();
const level = async () => (await page.locator('.view-experience em').innerText()).trim();
const xp = () => page.locator('.view-experience .track-box[data-filled="true"]').count();
const fillXp = async () => {
    for (let i = 0; i < 5; i++) await page.locator('.view-experience button.plus').click();
};
const levelUp = async () => {
    await fillXp();
    await page.getByRole('button', { name: 'Level Up' }).click();
};
const advancement = () => page.getByRole('button', { name: /^Advancement/ });
const option = (text) => dialog.getByRole('button', { name: text, exact: true });
const take = async (text) => {
    await advancement().click();
    await option(text).click();
    await dialog.getByRole('button', { name: 'Take it' }).click();
};
const box = (name) => dialog.getByRole('checkbox', { name: new RegExp(`^${name}\\b`) });

await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.locator('#the_spellslinger').click();
await page.locator('#edit-ratings input[type=radio]').first().check(); // Charm-1 Cool+1 Sharp+1 Tough=0 Weird+2
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
check('start', [await ratings(), await level(), await advancement().count()], [['-1', '1', '1', '0', '2'], 'Level 0', 0]);

// Level Up: next to the + button at 5 XP; no dialog
check('no Level Up below 5 XP', await page.getByRole('button', { name: 'Level Up' }).count(), 0);
await levelUp();
check('leveled up', [await level(), await xp(), await dialog.isVisible()], ['Level 1', 0, false]);
check('advancement offered', (await advancement().innerText()).trim(), 'Advancement (+1)');

// The dialog: cancel changes nothing
await advancement().click();
check('mythic hidden while locked', await dialog.locator('h3:text-is("Mythic Improvements")').count(), 0);
check('advanced locked', (await dialog.locator('section', { has: page.locator('h3:text-is("Advanced Improvements")') }).innerText()).includes('Not unlocked yet'), true);
check('other playbook move available', await option('Take a move from another playbook').first().isDisabled(), false);
await option('Take another Spell-Slinger move').first().click();
const levelUpText = dialog.getByText('When you have filled all five experience boxes');
check('level up text: only with the list', await levelUpText.count(), 0);
await dialog.getByText('Back', { exact: true }).click();
check('level up text: with the list', await levelUpText.count(), 1);
await dialog.getByRole('button', { name: 'Cancel' }).click();
check('cancel changes nothing', [await dialog.isVisible(), await level(), (await advancement().innerText()).trim(), await page.locator('.view-improvements li').count()], [false, 'Level 1', 'Advancement (+1)', 0]);

// The same from the corner buttons
await advancement().click();
check('title: how many unspent; no back button on the list', [(await dialog.locator('h2').innerText()).trim(), await dialog.getByTitle('Back').count()], ['Advancement (+1)', 0]);
await option('Take another Spell-Slinger move').first().click();
await dialog.getByTitle('Back').click();
check('corner back button', await levelUpText.count(), 1);
await option('Take another Spell-Slinger move').first().click();
await dialog.getByTitle('Close').click();
check('corner close button cancels', [await dialog.isVisible(), await page.locator('.view-improvements li').count(), (await advancement().innerText()).trim()], [false, 0, 'Advancement (+1)']);

// A fixed effect
await take('Get +1 Weird, max +3');
check('+1 weird', [await ratings(), await advancement().count()], [['-1', '1', '1', '0', '3'], 0]);

// A choice, with a nested choice; unfinished choices are allowed
await levelUp();
await advancement().click();
check('taken improvement blocked', await option('Get +1 Weird, max +3').isDisabled(), true);
await option('Take another Spell-Slinger move').first().click();
check('unfinished choices allowed, with a note', [await dialog.getByRole('button', { name: 'Take it' }).isDisabled(), (await dialog.innerText()).includes('finish them later')], [false, true]);
await box('Practitioner').check();
await box('Heal').check();
await box('Summon').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
const practitioner = page.locator('.view-move', { has: page.locator('.move-name:text-is("Practitioner:")') });
check('move from improvement, with its choices', (await practitioner.locator('.choices li').allInnerTexts()).map((t) => t.split(' ')[0]), ['Heal', 'Summon']);

// Up to level 5
for (const text of ['Get +1 Cool, max +2', 'Get +1 Sharp, max +2', 'Get +1 Tough, max +2']) {
    await levelUp();
    await take(text);
}
check('level 5', [await ratings(), await level()], [['-1', '2', '2', '1', '3'], 'Level 5']);

// Advanced: any rating (weird already at +3)
await levelUp();
await advancement().click();
await option('Get +1 to any rating, max +3').click();
check('weird at max', await box('Weird').isDisabled(), true);
await box('Charm').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
check('+1 charm', [await ratings(), await level()], [['0', '2', '2', '1', '3'], 'Level 6']);

// Advanced: erase a used luck mark
for (let i = 0; i < 2; i++) await page.locator('.view-luck button.plus').click();
await levelUp();
await take('Erase one used Luck mark from your playbook');
check('luck mark erased', await page.locator('.view-luck .track-box[data-filled="true"]').count(), 1);

// Confirmations from here on: recorded, and accepted unless `refuseNext` is set
const confirms = [];
let refuseNext = false;
page.on('dialog', (d) => {
    confirms.push(d.message());
    return refuseNext ? (refuseNext = false, d.dismiss()) : d.accept();
});

// Remove an improvement on the edit page (confirmed); take it again through Advancement
await page.getByTitle('Edit').click();
const improvements = page.locator('#improvements .improvement');
check('edit page lists improvements', await improvements.count(), 7);
const removeSharp = improvements.filter({ hasText: 'Get +1 Sharp' }).getByTitle('Remove (refund)');
refuseNext = true;
await removeSharp.click();
check('remove asks first; refused keeps it', [confirms.at(-1)?.startsWith('Remove this improvement?'), await improvements.count()], [true, 7]);
await removeSharp.click();
check('removed', await improvements.count(), 6);
check('advancement on the edit page', (await page.locator('#improvements').getByRole('button', { name: /^Advancement/ }).first().innerText()).trim(), 'Advancement (+1)');
await page.getByRole('button', { name: 'Save' }).click();
check('sharp back down', (await ratings())[2], '1');
await take('Get +1 Sharp, max +2');
check('re-taken without leveling', [(await ratings())[2], await level(), await advancement().count()], ['2', 'Level 7', 0]);

// Advanced: mark basic moves as advanced (they're already yours)
await levelUp();
await advancement().click();
await option('Mark two of the basic moves as advanced').click();
check('basic moves selectable', await box('Kick Some Ass').isDisabled(), false);
check('only moves with an advanced result', await box('Big Magic').count(), 0);
await box('Kick Some Ass').check();
await box('Use Magic').check();
await dialog.getByRole('button', { name: 'Take it' }).click();
const advancedMoves = () => page.locator('.basic-moves li', { hasText: '(advanced)' }).count();
check('advanced on the ratings table', await advancedMoves(), 2);
check('not added as moves', await page.locator('.view-move .move-name', { hasText: 'Kick Some Ass' }).count(), 0);

// Basic move popups: on the ratings table, and on wikilinks (colored by the hunter's rating)
const popup = page.locator('.popup');
await page.locator('.basic-moves').getByRole('button', { name: 'Kick Some Ass' }).hover();
check('ratings table popup', [(await popup.innerText()).startsWith('Kick Some Ass'), await popup.locator('.advanced.inactive').count()], [true, 0]);
await page.locator('.basic-moves').getByRole('button', { name: 'Protect Someone' }).hover();
check('advanced shown, greyed out until advanced', [await popup.locator('.advanced').count(), await popup.locator('.advanced.inactive').count()], [1, 1]);
const color = (locator, property = 'color') => locator.evaluate((el, p) => getComputedStyle(el)[p], property);
// a rating color variable, as computed
const colorVar = (name) => page.evaluate((n) => {
    const probe = document.body.appendChild(document.createElement('span'));
    probe.style.color = `var(${n})`;
    const computed = getComputedStyle(probe).color;
    probe.remove();
    return computed;
}, name);
const kickLink = page.locator('.view-feature .term[data-term="kick some ass"]').first();
check('wikilink colored by its rating (Tough+1)', await color(kickLink), await colorVar('--color-rating-text-1'));
check('+Rating colored (Weird+3)', await color(page.locator('.view-feature .rated[data-rating-name="weird"]').first()), await colorVar('--color-rating-text-3'));
// out of range: the nearest color
const bubble = page.locator('.stat-bubble').first();
const bubbleAt = async (value) => {
    await bubble.evaluate((el, v) => el.setAttribute('data-rating', v), value);
    return color(bubble, 'backgroundColor');
};
check('bubbles: above 3 as 4, below -1 as -2', [await bubbleAt('7'), await bubbleAt('-3')], [await colorVar('--color-rating-background-4'), await colorVar('--color-rating-background--2')]);
await kickLink.hover();
check('wikilink popup', (await kickLink.locator('.term-popup').innerText()).startsWith('Kick Some Ass'), true);
check('popup text in the normal color', await color(kickLink.locator('.term-popup')) !== await color(kickLink), true);
await page.locator('h1.hunter-name').hover();
check('popup closes', await page.locator('.term-popup').count(), 0);
await page.locator('.basic-moves').getByRole('button', { name: 'Manipulate Someone' }).hover();
const nested = popup.locator('.term[data-term="act under pressure"]');
await nested.hover();
check('no popup inside a popup, colored (Cool+2)', [await page.locator('.term-popup').count(), await color(nested)], [0, await colorVar('--color-rating-text-2')]);
await kickLink.click();
await page.locator('h1.hunter-name').hover();
check('click keeps it open', await page.locator('.term-popup').count(), 1);
await kickLink.click({ position: { x: 2, y: 2 } });
await page.locator('h1.hunter-name').hover();
check('click again closes it', await page.locator('.term-popup').count(), 0);
// its hint and close button; clicking elsewhere
await kickLink.hover();
const termPopup = page.locator('.term-popup');
check('hovered: how to pin it, no close button', [await termPopup.getByText('(click to pin)').count(), await termPopup.getByTitle('Close').count()], [1, 0]);
await kickLink.click({ position: { x: 2, y: 2 } });
check('pinned: a close button instead', [await termPopup.getByText('(click to pin)').count(), await termPopup.getByTitle('Close').count()], [0, 1]);
await termPopup.getByText('Kick Some Ass').first().click();
check('click inside keeps it open', await termPopup.count(), 1);
await termPopup.getByTitle('Close').click();
check('close button closes it', await termPopup.count(), 0);
await kickLink.click({ position: { x: 2, y: 2 } });
await page.locator('h1.hunter-name').click();
check('click outside closes it', await termPopup.count(), 0);
await kickLink.hover();
await termPopup.getByText('(click to pin)').click();
await page.locator('h1.hunter-name').hover();
check('clicking the popup pins it', await termPopup.count(), 1);
// pinning another one closes the first
const protect = page.locator('.basic-moves').getByRole('button', { name: 'Protect Someone' });
await protect.click();
await page.locator('h1.hunter-name').hover();
check('one pinned at a time', [await termPopup.count(), (await popup.innerText()).startsWith('Protect Someone')], [0, true]);
await page.locator('h1.hunter-name').click();
check('ratings table popup: click outside closes it', await popup.count(), 0);
await protect.click();
await popup.getByTitle('Close').click();
check('ratings table popup: close button', await popup.count(), 0);
// on a phone: shifted to fit, close button included
const desktop = page.viewportSize();
await page.setViewportSize({ width: 375, height: 700 });
await protect.click();
const closeBox = await popup.getByTitle('Close').boundingBox();
check('phone: the popup fits', [(await popup.boundingBox()).x >= 0, closeBox.x + closeBox.width <= 375], [true, true]);
await popup.getByTitle('Close').click();
await page.setViewportSize(desktop);

// Level down: - at 0 XP, confirmed; the newest improvement is disabled, choices kept
await page.locator('.view-experience button.minus').click();
check('level down asks first', confirms.at(-1)?.startsWith('Level down to level 7?') && confirms.at(-1).includes('1 improvement will be disabled'), true);
check('leveled down', [await level(), await xp()], ['Level 7', 4]);
check('disabled note', (await page.locator('.view-experience .disabled-note').innerText()).trim(), '1 improvement disabled');
check('its effect is gone', await advancedMoves(), 0);
check('marked disabled, choices kept', (await page.locator('.view-improvements li.disabled').innerText()).trim(), 'Mark two of the basic moves as advanced: Kick Some Ass, Use Magic (disabled: above your current level)');

// Level back up: re-enabled
await page.locator('.view-experience button.plus').click();
await page.getByRole('button', { name: 'Level Up' }).click();
check('re-enabled', [await level(), await advancedMoves(), await page.locator('.view-improvements li.disabled').count()], ['Level 8', 2, 0]);

// Levels can be banked
await levelUp();
await levelUp();
check('two unspent', (await advancement().innerText()).trim(), 'Advancement (+2)');

// Improvements at the bottom of the sheet, with what was chosen
const taken = await page.locator('.view-improvements li').allInnerTexts();
check('improvements list', taken.length, 8);
check('improvement with its choice', taken.find((t) => t.startsWith('Take another Spell-Slinger move')), 'Take another Spell-Slinger move: Practitioner');
check('any rating shows the rating', taken.find((t) => t.startsWith('Get +1 to any rating')), 'Get +1 to any rating, max +3: Charm');
check('improvements are last', await page.locator('main > :last-child').getAttribute('class'), 'view-improvements');

await page.reload();
check('after reload', [await ratings(), await level(), await page.locator('.view-improvements li').count(), (await advancement().innerText()).trim()], [['0', '2', '2', '1', '3'], 'Level 10', 8, 'Advancement (+2)']);

// Set level (edit page): up adds unspent improvements; down disables some, after confirming
await page.getByTitle('Edit').click();
const setLevel = async (n) => {
    await page.getByRole('button', { name: 'Set level' }).click();
    await page.getByLabel('New level').fill(String(n));
    await page.locator('#improvements').getByRole('button', { name: 'Set', exact: true }).click();
};
const editLevel = () => page.locator('#improvements em').first().innerText();
const confirmCount = confirms.length;
await setLevel(12);
const advancements = page.locator('#improvements').getByRole('button', { name: /^Advancement/ });
check('set level up; a button above and below a long list', [await editLevel(), (await advancements.allInnerTexts()).map((t) => t.trim()), confirms.length], ['Level 12', ['Advancement (+4)', 'Advancement (+4)'], confirmCount]);
// mythic improvements cost two: numbered by level, and the dialog stays open until all are spent
await page.getByLabel('Bend the rules').check();
await advancements.last().click();
const mythic = dialog.locator('section', { hasText: 'Mythic Improvements' })
    .locator('button.option:not([disabled])').first();
await mythic.click();
await dialog.getByRole('button', { name: 'Take it' }).click();
check('dialog stays open with some left', (await dialog.locator('h2').innerText()).trim(), 'Advancement (+2)');
await mythic.click();
await dialog.getByRole('button', { name: 'Take it' }).click();
check('dialog closes with none left', [await dialog.isVisible(), await advancements.count()], [false, 0]);
const numbers = (selector) => page.locator(selector)
    .evaluateAll((els) => els.map((el) => el.value));
check('edit: numbered by level', await numbers('#improvements .improvement'), [1, 2, 3, 4, 5, 6, 7, 8, 10, 12]);
check('edit: mythic tags', await page.locator('#improvements .improvement', { hasText: '(Mythic)' }).count(), 2);
await page.getByRole('button', { name: 'Save' }).click();
check('view: numbered by level, mythic tags', [await numbers('.view-improvements li'), await page.locator('.view-improvements li', { hasText: '(Mythic)' }).count()], [[1, 2, 3, 4, 5, 6, 7, 8, 10, 12], 2]);
await page.getByTitle('Edit').click();
await setLevel(6);
check('set level down asks first', confirms.at(-1)?.startsWith('Set level to 6?') && confirms.at(-1).includes('4 improvements will be disabled'), true);
check('set level down', [await editLevel(), await page.locator('#improvements .disabled-improvement').count()], ['Level 6', 4]);

check('console errors', errors, []);
await browser.close();
finish();
