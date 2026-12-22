import { mount } from 'svelte';
import App from './App.svelte';
import { layGrain } from './lib/art.ts';
import './app.css';

layGrain();
// Every visit and every reload begins at the top. In the middle of the story nobody would know where they are.
history.scrollRestoration = 'manual';
mount(App, { target: document.getElementById('app')! });
