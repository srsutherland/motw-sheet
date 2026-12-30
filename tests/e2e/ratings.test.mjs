import { readFileSync } from 'node:fs';
import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

// The Mundane, with two custom lines: every rating set by the player, and only Weird
const mundane = JSON.parse(readFileSync('playbooks/the-mundane.json', 'utf8'));
const any = [-1, 0, 1, 2];
mundane.ratings_base.options.push(
    { charm: any, cool: any, sharp: any, tough: any, weird: any },
    { charm: 3, cool: 0, sharp: 0, tough: 0, weird: [-2, 1] },
);
await page.route('**/playbooks/the-mundane.json*', (route) => route.fulfill({
    contentType: 'text/javascript', body: `export default ${JSON.stringify(mundane)};`,
}));

const lines = page.locator('#edit-ratings .line');
const custom = lines.nth(-2);
const weirdOnly = lines.nth(-1);
const radio = (line) => line.getByRole('radio');
const rating = (line, name) => line.getByRole('combobox', { name });
const current = async () => (await page.locator('.current-ratings').innerText()).trim();

await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.locator('#the_mundane').click();
await page.waitForURL(/\?edit=/);
await page.locator('.hunter-name input').fill('Robin');
check('none picked', await page.locator('#edit-ratings input:checked').count(), 0);
check('custom: off until picked', await rating(custom, 'Charm').isDisabled(), true);

const FIRST = 'Charm+2, Cool+1, Sharp=0, Tough+1, Weird-1';
await radio(lines.first()).check();
check('a plain line', await current(), FIRST);
await radio(custom).check();
check('custom: starts from the line before', [await current(), await radio(custom).isChecked()], [FIRST, true]);
check('custom: the numbers on offer', (await rating(custom, 'Charm').locator('option').allInnerTexts()).map((t) => t.trim()), ['-1', '=0', '+1', '+2']);
for (const [name, value] of [['Charm', '1'], ['Cool', '-1'], ['Sharp', '2'], ['Tough', '0'], ['Weird', '2']]) {
    await rating(custom, name).selectOption(value);
}
const SET = 'Charm+1, Cool-1, Sharp+2, Tough=0, Weird+2';
check('custom: set', await current(), SET);
await radio(lines.first()).check();
check('back to a plain line, as it was', await current(), FIRST);
await radio(custom).check();
check('custom: its numbers kept', await current(), SET);

await radio(weirdOnly).check();
check('one rating to set: the others fixed, the nearest number', [await weirdOnly.getByRole('combobox').count(), await current()], [1, 'Charm+3, Cool=0, Sharp=0, Tough=0, Weird+1']);
await radio(custom).check();

await page.getByRole('button', { name: 'Save' }).click();
await page.waitForURL(/\?view=/);
check('view', (await page.locator('.stat-bubble').allInnerTexts()).map((t) => t.trim()), ['1', '-1', '2', '0', '2']);
await page.reload();
await page.getByTitle('Edit').click();
check('edit again', [await radio(custom).isChecked(), await rating(custom, 'Sharp').inputValue()], [true, '2']);

check('console errors', errors, []);
await browser.close();
finish();
