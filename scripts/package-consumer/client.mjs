import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import 'formafui/styles.css';
import { syncTheme } from 'formafui/theme';
import { App } from './app.mjs';

syncTheme();
hydrateRoot(document.getElementById('app'), createElement(App));
