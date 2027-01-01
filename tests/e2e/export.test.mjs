import fs from 'node:fs';
import { check, finish } from '../check.mjs';
import { BASE, launch, watchedPage } from './browser.mjs';

const browser = await launch();

// Make a hunter and export it
const errors = [];
const a = await watchedPage(browser, errors);
await a.goto(BASE);
await a.getByRole('button', { name: 'New Hunter' }).click();
await a.locator('#the_spellslinger').click();
await a.locator('.hunter-name input').fill('Exported');
await a.locator('#edit-ratings input[type=radio]').nth(2).check();
await a.getByRole('checkbox', { name: /^Third Eye\b/ }).check();
await a.getByRole('button', { name: 'Save' }).click();
const [download] = await Promise.all([a.waitForEvent('download'), a.getByTitle('Export to file').click()]);
check('file name', download.suggestedFilename(), 'Exported the Spell-Slinger.json');
const file = await download.path();
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
check('exported format', [data.schema_version, data.name, data.playbook, data.playbook_updated], ['0.1.2026.12.11', 'Exported', '@the_spellslinger', '2026-12-11']);
check('exported choices', data.getting_started.moves, { grant: [{ ref: '@moves.tools_and_techniques', chosen: [] }], chosen: ['@third_eye'] });
check('exported computed', [data.computed.ratings, data.computed.moves.map((m) => m.name), Object.keys(data).at(-1)], [{ charm: -1, cool: 0, sharp: 2, tough: -1, weird: 2 }, ['Tools and Techniques', 'Third Eye'], 'playbook']);

// Import into a fresh browser (empty localStorage)
const b = await watchedPage(await browser.newContext(), errors);
await b.goto(BASE);
await b.locator('input[type=file]').setInputFiles(file);
await b.waitForURL(/\?view=/);
check('imported view', [(await b.locator('h1.hunter-name').innerText()).includes('Exported'), await b.locator('.stat-bubble').allInnerTexts()], [true, ['-1', '0', '2', '-1', '2']]);
check('imported moves', (await b.locator('.view-move .move-name').allInnerTexts()).map((t) => t.trim()), ['Tools and Techniques:', 'Third Eye:']);

// The converted sample hunter loads
await b.locator('header h1 a').click();
await b.locator('input[type=file]').setInputFiles('samples/Dave Johnson the Spell-Slinger.json');
await b.waitForURL(/view=Dave-Johnson-the-Spell-Slinger$/);
check('sample hunter', [(await b.locator('h1.hunter-name').innerText()).includes('Dave Johnson the Spell-Slinger'), await b.locator('.stat-bubble').allInnerTexts()], [true, ['-1', '2', '2', '0', '3']]);

// An old-format file is refused, and an old save is listed as old
const old = file + '.old.json';
fs.writeFileSync(old, JSON.stringify({ uid: 'old-1', playbook: {}, name: 'Ancient', playbook_name: 'The Spell-Slinger' }));
await b.locator('header h1 a').click();
const dialogs = [];
b.on('dialog', (d) => { dialogs.push(d.message()); d.accept(); });
await b.locator('input[type=file]').setInputFiles(old);
await b.waitForTimeout(300);
check('old import refused', dialogs[0]?.includes('older version'), true);
await b.evaluate(() => localStorage.setItem('motw-sheet.hunter.old-2', JSON.stringify({ uid: 'old-2', name: 'Ancient', playbook_name: 'The Spell-Slinger' })));
await b.reload();
check('old save listed', (await b.locator('#hunters li').allInnerTexts()).some((t) => t.includes('Ancient the Spell-Slinger (old format)')), true);
// A save that can't be loaded is listed with why; the rest still are
await b.evaluate((version) => localStorage.setItem('motw-sheet.hunter.bad-1', JSON.stringify({ schema_version: version, uid: 'bad-1', name: 'Broken', playbook_name: 'The Unknown', playbook: '@the_unknown' })), data.schema_version);
await b.reload();
const rows = await b.locator('#hunters li').allInnerTexts();
check('broken save listed', [rows.some((t) => t.includes('Broken the Unknown (can\'t load: Unknown playbook @the_unknown)')), rows.some((t) => t.includes('Exported'))], [true, true]);
await b.goto(`${BASE}?view=bad-1`);
check('broken save not opened', [new URL(b.url()).search, await b.locator('#hunters').isVisible()], ['', true]);

// Downloads from the home list are the saved text, as is, old formats too
const downloadFrom = async (text, uid) => {
    const row = b.locator('#hunters li', { hasText: text });
    const [saved] = await Promise.all([b.waitForEvent('download'), row.getByTitle('Download as saved').click()]);
    const stored = await b.evaluate((key) => localStorage.getItem(key), `motw-sheet.hunter.${uid}`);
    return [saved.suggestedFilename(), fs.readFileSync(await saved.path(), 'utf8') === stored];
};
check('download: current', await downloadFrom('Exported', data.uid), ['Exported the Spell-Slinger.json', true]);
check('download: old format', await downloadFrom('Ancient', 'old-2'), ['Ancient the Spell-Slinger.json', true]);
await b.goto(`${BASE}?view=old-2`);
check('old save not opened', new URL(b.url()).search, '');

// (opening the old save by URL logs "No saved hunter", and the broken one its error, on purpose)
check('page errors', errors.filter((e) => !e.startsWith('No saved hunter') && !e.includes('Unknown playbook')), []);
await browser.close();
finish();
