import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import '@forma-ui/core/styles.css';
import { syncTheme } from '@forma-ui/core/theme';
import { App } from './app.mjs';

syncTheme();
hydrateRoot(document.getElementById('app'), createElement(App));
