<template>
<header>
    <a
        class="home"
        href="?"
        title="Home"
        aria-label="Home"
        @click.prevent="changeView('action')"
    >
        <FontAwesomeIcon :icon="faHouse" />
    </a>
    <h1><a href="?" @click.prevent="changeView('action')">{{ APP_NAME }}</a></h1>
</header>

<main>
    <!-- a new one for each page and hunter: another page starts without this one's errors -->
    <ErrorBoundary ref="boundary" :key="`${currentView} ${hunter?.uid}`">
        <template v-if="unsaved" #message>
            <p>
                <strong>The latest changes to {{ unsaved.toString() }} aren't saved</strong>:
                leaving or reloading this page loses them.
                <button type="button" @click="exportHunter(unsaved)">Export to file</button>
            </p>
        </template>
        <ActionList
            v-if="currentView === 'action'"
            :filter="filter"
            @change-view="changeView"
        />
        <NewHunter v-if="currentView === 'new'" @change-view="changeView"/>
        <EditHunter v-if="currentView === 'edit'" @change-view="changeView"/>
        <ViewHunter v-if="currentView === 'view'" @change-view="changeView"/>
        <StylesPage v-if="currentView === 'styles'" @change-view="changeView"/>
        <SourcesPage v-if="currentView === 'sources'" @change-view="changeView"/>
    </ErrorBoundary>
</main>
</template>

<script setup>
import {
    ref, shallowRef, watch, watchEffect,
} from 'vue';
import { faHouse } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import ActionList from './components/ActionList.vue';
import NewHunter from './components/NewHunter.vue';
import EditHunter from './components/EditHunter.vue';
import ViewHunter from './components/ViewHunter.vue';
import StylesPage from './components/debug/StylesPage.vue';
import SourcesPage from './components/debug/SourcesPage.vue';
import ErrorBoundary from './components/shared/ErrorBoundary.vue';
import {
    exportHunter, loadHunter, saveHunter, savedTitles,
} from './Storage';
import { matchRoute, routeKeys } from './Routes';
import { provideHunter } from './HunterContext';

const APP_NAME = 'Monster of the Sheets'; // (also the title in index.html)

const currentView = ref('action');
const hunter = ref(null);
provideHunter(hunter);
// a URL naming several hunters: the home page lists only those ({ query, uids })
const filter = ref(null);
const boundary = ref(null); // the page's ErrorBoundary
const unsaved = shallowRef(null); // the hunter that couldn't be saved, until one can

// Routes live in the query string (GitHub Pages can't serve arbitrary paths):
//   ?           -> action (home)
//   ?new        -> new
//   ?view={key} -> view
//   ?edit={key} -> edit
//   ?styles     -> styles (a preview of the sheet's styles)
//   ?sources    -> sources (the sources submodule's files, on the dev server)
// A hunter's key is its title, or its uid (Routes.js).
const urlFor = (view, key) => {
    switch (view) {
        case 'new': return '?new';
        case 'view': return `?view=${encodeURIComponent(key)}`;
        case 'edit': return `?edit=${encodeURIComponent(key)}`;
        case 'styles': return '?styles';
        case 'sources': return '?sources';
        default: return '?';
    }
};

/**
 * A hunter's key, by its current name (it may not be saved yet).
 * @param {Hunter} h - the hunter
 * @returns {string} its key
 */
const keyOf = (h) => routeKeys([...savedTitles().filter((t) => t.uid !== h.uid), h]).get(h.uid);

/**
 * Replace the URL, without a new history entry, if it changed.
 * @param {string} url - the query string, e.g. "?view=Dave-Johnson-the-Spell-Slinger"
 * @returns {void}
 */
const replaceUrl = (url) => {
    if (url !== location.search) {
        history.replaceState(null, '', url);
    }
};

// Set the view from the current URL. A key naming several hunters lists them on the home
// page; one naming none falls back to home.
const loadRoute = () => {
    const params = new URLSearchParams(location.search);
    const query = params.get('view') || params.get('edit');
    filter.value = null;
    if (params.has('new')) {
        currentView.value = 'new';
    } else if (params.has('styles')) {
        currentView.value = 'styles';
    } else if (params.has('sources')) {
        currentView.value = 'sources';
    } else if (query) {
        const uids = matchRoute(query, savedTitles());
        if (uids.length > 1) {
            filter.value = { query, uids };
            currentView.value = 'action';
            return;
        }
        try {
            hunter.value = uids.length ? loadHunter(uids[0]) : null;
        } catch (error) {
            console.error(error); // listed with the problem on the home page
            hunter.value = null;
        }
        if (hunter.value) {
            currentView.value = params.has('edit') ? 'edit' : 'view';
            replaceUrl(urlFor(currentView.value, keyOf(hunter.value)));
            return;
        }
        console.error(`No saved hunter named ${query}`);
        replaceUrl(urlFor('action'));
        currentView.value = 'action';
    } else {
        currentView.value = 'action';
    }
};

/**
 * Save a hunter, noting whether it could be.
 * @param {Hunter} h - the hunter
 * @returns {void}
 */
const save = (h) => {
    try {
        saveHunter(h);
        unsaved.value = null;
    } catch (error) {
        unsaved.value = h;
        throw error;
    }
};

const changeView = (view, hunter_arg) => {
    if (hunter_arg) {
        save(hunter_arg); // first: if it fails, the page stays, with the error
        hunter.value = hunter_arg;
    }
    filter.value = null;
    currentView.value = view;
    history.pushState(null, '', urlFor(view, hunter.value && keyOf(hunter.value)));
};

// Autosave: any change to the current hunter is written to localStorage. An error here isn't
// inside the ErrorBoundary, so it's handed to it (after rendering: a new page has a new one).
watch(hunter, (h) => {
    try {
        if (h) {
            save(h);
        }
    } catch (error) {
        boundary.value?.show(error);
        throw error;
    }
}, { deep: true, flush: 'post' });

// The URL follows the hunter's name as it's edited
watch(() => hunter.value && [hunter.value.name, hunter.value.playbook_name], () => {
    if (['view', 'edit'].includes(currentView.value)) {
        replaceUrl(urlFor(currentView.value, keyOf(hunter.value)));
    }
});

// The tab's title: the hunter shown, if any ("Dave Johnson the Spell-Slinger - ...")
watchEffect(() => {
    const shown = ['view', 'edit'].includes(currentView.value) && hunter.value;
    document.title = shown ? `${shown.toString()} - ${APP_NAME}` : APP_NAME;
});

window.addEventListener('popstate', loadRoute);
loadRoute();
</script>

<style scoped>
header {
  position: relative;
  line-height: 1.5;
  border-bottom: 1px solid var(--color-border);
}

header h1 {
  text-align: center;
  margin: 0;
  padding: 5px 2rem; /* clear of the home icon */
  font-size: 2rem;
  font-weight: 400;
}

.home {
  position: absolute;
  top: 50%;
  left: 0.5rem;
  transform: translateY(-50%);
  color: var(--color-heading);
}

.logo {
  display: block;
  margin: 0 auto 2rem;
}
</style>
