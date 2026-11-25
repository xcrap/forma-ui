import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import '@forma-ui/core/styles.css';
import { App } from './app.mjs';

hydrateRoot(document.getElementById('app'), createElement(App));
