import { existsSync } from 'node:fs';
import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);

await page.goto(`${BASE}?sources`);
await page.locator('.sources-page').waitFor();

// The submodule is private: without it, the page says so
if (existsSync(new URL('../../sources/md/the-mundane.md', import.meta.url))) {
    check('folders', await page.locator('.sources-page > .sources-tree > .folder > details > summary').allInnerTexts(), ['html/', 'md/', 'pdf/', 'scripts/']);
    check('no hidden or cache files', await page.locator('.sources-tree a', { hasText: /^\.|\.pyc$/ }).count(), 0);
    const link = page.locator('.sources-page > .sources-tree > .folder', { has: page.locator('strong:text-is("md/")') }).getByRole('link', { name: 'the-mundane.md' });
    const served = await link.getAttribute('href');
    check('served', served, `${BASE}sources/md/the-mundane.md`);
    check('served: the dev server serves it', (await page.request.get(served)).ok(), true);
    await page.locator('strong:text-is("md/")').click();
    check('a folder collapses', await link.isVisible(), false);
    await page.locator('strong:text-is("md/")').click();
    check('and opens again', await link.isVisible(), true);
    await page.getByRole('radio', { name: 'On disk' }).check();
    check('on disk', /^file:\/\/\/.*\/sources\/md\/the-mundane\.md$/.test(await link.getAttribute('href')), true);
} else {
    check('no submodule: says so', (await page.locator('.sources-page').innerText()).includes('No sources'), true);
}

check('console errors', errors, []);
await browser.close();
finish();
