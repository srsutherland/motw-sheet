import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();
const errors = [];
const page = await watchedPage(browser, errors);
const search = () => decodeURIComponent(new URL(page.url()).search);

/**
 * Make a Divine and save it.
 * @param {string} name - the hunter's name
 * @returns {Promise<string>} its uid, from the URL while it had no name
 */
const newHunter = async (name) => {
    await page.goto(BASE);
    await page.getByRole('button', { name: 'New Hunter' }).click();
    await page.locator('#the_divine').click();
    await page.waitForURL(/\?edit=/);
    const uid = new URL(page.url()).searchParams.get('edit');
    await page.locator('.hunter-name input').fill(name);
    await page.locator('#edit-ratings input[type=radio]').first().check();
    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForURL(/\?view=/);
    return uid;
};

await page.goto(BASE);
check('tab title: home', await page.title(), 'Monster of the Sheets');
const uid1 = await newHunter('Dave Johnson');
check('tab title: the hunter', await page.title(), 'Dave Johnson the Divine - Monster of the Sheets');
check('view: by name', search(), '?view=Dave-Johnson-the-Divine');

// any start of the name, or the uid; the URL then shows the full name
await page.goto(`${BASE}?view=dave-jo`);
check('a shortened name opens the hunter', [search(), (await page.locator('h1.hunter-name').innerText()).includes('Dave Johnson the Divine')], ['?view=Dave-Johnson-the-Divine', true]);
await page.goto(`${BASE}?edit=${uid1}`);
check('the uid opens the hunter', search(), '?edit=Dave-Johnson-the-Divine');

// the URL follows the name as it's typed
await page.locator('.hunter-name input').fill('Dave Johnston');
await page.waitForURL(/edit=Dave-Johnston-the-Divine$/);
check('tab title: follows the name', await page.title(), 'Dave Johnston the Divine - Monster of the Sheets');
await page.locator('.hunter-name input').fill('Dave Johnson');
await page.waitForURL(/edit=Dave-Johnson-the-Divine$/);

// the same name twice: each gets the start of its uid
const uid2 = await newHunter('Dave Johnson');
check('a shared name: the start of the uid added', search(), `?view=Dave-Johnson-the-Divine-${uid2.slice(0, 6)}`);
await page.goto(`${BASE}?view=Dave-Johnson-the-Divine-${uid1.slice(0, 6)}`);
check('...which opens that one', search(), `?view=Dave-Johnson-the-Divine-${uid1.slice(0, 6)}`);

// a name matching both: the home page lists them
await page.goto(`${BASE}?view=Dave`);
check('a name matching several: listed', [await page.locator('#hunters h2').innerText(), await page.locator('#hunters li').count()], ['Hunters matching “Dave”', 2]);
check('listed links by key', await page.locator('#hunters li a').evaluateAll((links) => links.map((a) => decodeURIComponent(a.getAttribute('href'))).sort()), [uid1, uid2].map((u) => `?view=Dave-Johnson-the-Divine-${u.slice(0, 6)}`).sort());
await newHunter('Gabriel');
await page.goto(`${BASE}?view=Dave`);
await page.getByRole('link', { name: 'All hunters' }).click();
check('tab title: home again', await page.title(), 'Monster of the Sheets');
check('all hunters', [await page.locator('#hunters h2').innerText(), await page.locator('#hunters li').count()], ['Hunters', 3]);

// a name matching nothing: home
await page.goto(`${BASE}?view=Nobody`);
check('unknown: home', search(), '');

// ("No saved hunter named Nobody" is logged on purpose)
check('console errors', errors.filter((e) => !e.startsWith('No saved hunter')), []);
await browser.close();
finish();
