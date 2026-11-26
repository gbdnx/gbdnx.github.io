import { mount } from 'svelte';
import { registerSW } from 'virtual:pwa-register';
import './app.css';
import App from './App.svelte';

const app = mount(App, { target: document.getElementById('app')! });

// Offline support. Updates install in the background and apply on the next load.
registerSW({ immediate: true });

export default app;
