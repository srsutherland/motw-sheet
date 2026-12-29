//import './assets/main.css'

import { createApp } from 'vue';
import App from './App.vue';

const app = createApp(App);

// In development, uncaught errors (Vue's too) open Vite's error overlay.
if (import.meta.env.DEV) {
    /**
     * Show an error in Vite's overlay, replacing any shown.
     * @param {*} error
     */
    const showError = (error) => {
        const Overlay = customElements.get('vite-error-overlay');
        if (!Overlay || !(error instanceof Error)) {
            return;
        }
        document.querySelectorAll('vite-error-overlay').forEach((shown) => shown.close());
        document.body.appendChild(new Overlay(error));
    };
    app.config.errorHandler = (error, instance, info) => {
        console.error(error, info);
        showError(error);
    };
    window.addEventListener('error', (event) => showError(event.error));
    window.addEventListener('unhandledrejection', (event) => showError(event.reason));
}

app.mount('#app');
