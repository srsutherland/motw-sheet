import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';

import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueDevTools from 'vite-plugin-vue-devtools';

const SOURCES_INDEX = 'virtual:sources-index';
// A file or folder left out of the index: hidden (.git), or Python's cache
const re_unlisted = /(^|[\\/])(\.|__pycache__)/;

/**
 * The sources submodule's files, as `virtual:sources-index` ({ root, files }), for ?sources.
 * Listed only on the dev server, the one place that serves them: a build lists none.
 * @returns {import('vite').Plugin}
 */
const sourcesIndex = () => {
    let serving = false;
    return {
        name: 'sources-index',
        configResolved: (config) => {
            serving = config.command === 'serve';
        },
        resolveId: (id) => (id === SOURCES_INDEX ? `\0${id}` : null),
        load: (id) => {
            if (id !== `\0${SOURCES_INDEX}`) {
                return null;
            }
            const root = fileURLToPath(new URL('./sources', import.meta.url));
            let files = [];
            try {
                files = serving ? readdirSync(root, { recursive: true })
                    .filter((path) => !re_unlisted.test(path)
                        && statSync(join(root, path)).isFile())
                    .map((path) => path.replaceAll('\\', '/'))
                    .sort() : [];
            } catch {
                // no submodule
            }
            return `export default ${JSON.stringify({ root: pathToFileURL(root).href, files })};`;
        },
    };
};

// https://vite.dev/config/
export default defineConfig({
    base: '/motw-sheet/',
    plugins: [
        vue(),
        vueDevTools(),
        sourcesIndex(),
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
            '@pb': fileURLToPath(new URL('./playbooks', import.meta.url)),
        },
    },
});
