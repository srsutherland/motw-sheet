import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

await page.goto(`${BASE}?styles`);
const panel = (scheme, i) => page.locator(`.styles-panel[data-scheme="${scheme}"]`).nth(i);
const color = (locator, property = 'color') => locator.evaluate((el, p) => getComputedStyle(el)[p], property);
// a color variable as computed inside a panel (its color scheme)
const colorVar = (scope, name) => scope.evaluate((el, n) => {
    const probe = el.appendChild(document.createElement('span'));
    probe.style.color = `var(${n})`;
    const computed = getComputedStyle(probe).color;
    probe.remove();
    return computed;
}, name);

check('two stub hunters, light and dark', await page.locator('.styles-panel').count(), 4);
check('dark panel: dark background', await color(panel('dark', 0), 'backgroundColor'), 'rgb(26, 26, 26)');

const light = panel('light', 0);
const dark = panel('dark', 0);
const kick = (scope) => scope.locator('.term[data-term="kick some ass"]');
check('wikilink: its rating value (Tough+1)', await kick(dark).getAttribute('data-rating'), '1');
check('text color mixes with the scheme\'s text color', [await color(kick(light)), await color(kick(dark))], [await colorVar(light, '--color-rating-text-1'), await colorVar(dark, '--color-rating-text-1')]);
check('light and dark differ', (await color(kick(light))) !== (await color(kick(dark))), true);
check('+Rating with its value', await dark.locator('.view-feature .rated:not(.term)[data-rating-name="weird"]').innerText(), '+Weird (2)');

// out of range: Sharp+5 as 4, Tough-3 as -2
const outOfRange = panel('light', 1);
const bubble = (rating) => outOfRange.locator(`.stat-bubble[data-rating-name="${rating}"]`);
check('bubbles clamp', [await color(bubble('sharp'), 'backgroundColor'), await color(bubble('tough'), 'backgroundColor')], [await color(bubble('cool'), 'backgroundColor'), await colorVar(outOfRange, '--color-rating-background--2')]);

await kick(dark).hover();
check('popup in the dark panel is dark', await color(dark.locator('.term-popup'), 'backgroundColor'), 'rgb(26, 26, 26)');

check('console errors', errors, []);
await browser.close();
finish();
