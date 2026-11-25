import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './app.mjs';

const markup = renderToString(createElement(App));
process.stdout.write(`<!doctype html>
<html lang="en"><meta charset="utf-8"><link rel="icon" href="data:,"><title>Package consumer</title>
<div id="app">${markup}</div><script type="module" src="/client.mjs"></script></html>`);
