import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

// Errors inside a page: shown above it, with their stack traces
const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);
const box = page.locator('.errors');
const overlay = page.locator('vite-error-overlay');

// thrown by an event handler: the page stays
await page.goto(BASE);
await page.getByRole('button', { name: 'New Hunter' }).click();
await page.evaluate(() => {
    window.realSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
        throw new Error('Storage is full');
    };
});
await page.locator('#the_crooked').click();
await box.waitFor();
check('handler: the error and its stack trace', [await box.locator('summary').allInnerTexts(), (await box.locator('pre').innerText()).includes('saveHunter')], [['Error: Storage is full'], true]);
check('handler: in development, Vite\'s overlay too', await overlay.count(), 1);
await page.keyboard.press('Escape');
check('handler: the page stays', await page.locator('#the_crooked').isVisible(), true);
await box.getByRole('button', { name: 'Dismiss' }).click();
check('dismissed', await box.count(), 0);

// thrown while rendering: the component is blank, and another page starts clean
await page.route('**/src/components/new/PlaybookList.vue', (route) => route.fulfill({
    contentType: 'text/javascript',
    body: 'export default { render() { throw new Error("Can\'t render"); } };',
}));
await page.goto(`${BASE}?new`);
await box.waitFor();
check('render: the error shown', await box.locator('summary').first().innerText(), 'Error: Can\'t render');
await page.keyboard.press('Escape');
await page.getByRole('link', { name: 'Monster of the Sheets' }).click();
await page.getByRole('button', { name: 'New Hunter' }).waitFor();
check('render: gone on another page', await box.count(), 0);

// both are logged on purpose
check('console errors', errors.filter((e) => !/Storage is full|Can't render/.test(e)), []);
await browser.close();
finish();
