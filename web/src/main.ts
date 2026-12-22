import { mount } from 'svelte';
import App from './App.svelte';
import { layGrain } from './lib/art.ts';
import './app.css';

layGrain();
mount(App, { target: document.getElementById('app')! });
