import { Fragment } from 'react';
import type { Entry } from '../registry';
import { keyboard } from './keyboard';
import { reference } from '../reference';

/** Offers line breaks between the parts of a long selector, never inside an identifier. */
function Code({ children }: { children: string }) {
  const parts = children.split(/(?<=[=|,/(\]])/);
  return (
    <code>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </code>
  );
}

/** Sets the values of a plain list, such as "Choose sm, md (default) or lg.", as code. */
function Detail({ children }: { children: string }) {
  const [, choices, rest] =
    children.match(/^Choose ((?:[\w-]+(?: \(default\))?(?:, or |, | or )?)+)(\..*)$/s) ?? [];
  if (!choices || !/,| or /.test(choices)) return children;
  return (
    <>
      Choose{' '}
      {choices
        .split(/(, or |, | or | \(default\))/)
        .map((part, index) => (index % 2 ? part : part && <code key={index}>{part}</code>))}
      {rest}
    </>
  );
}

const keyNames: Record<string, [mac: string, other: string, spoken: string]> = {
  ArrowUp: ['↑', '↑', 'Up arrow'],
  ArrowDown: ['↓', '↓', 'Down arrow'],
  ArrowLeft: ['←', '←', 'Left arrow'],
  ArrowRight: ['→', '→', 'Right arrow'],
  PageUp: ['Page Up', 'Page Up', 'Page Up'],
  PageDown: ['Page Down', 'Page Down', 'Page Down'],
  Escape: ['Esc', 'Esc', 'Escape'],
  Mod: ['⌘', 'Ctrl', 'Command or Control'],
  Alt: ['⌥', 'Alt', 'Alt'],
  Shift: ['⇧', 'Shift', 'Shift'],
};
const mac = /Mac|iPhone|iPad/.test(navigator.platform);

export function Keyboard({ entry }: { entry: Entry }) {
  const rows = keyboard[entry.id];
  if (!rows) return null;
  return (
    <section id="doc-keyboard" className="doc-keyboard" aria-labelledby="keyboard-title">
      <h2 id="keyboard-title">Keyboard</h2>
      <dl>
        {rows.map(([keys, action]) => (
          <div key={keys}>
            <dt>
              {keys.split(' ').map((combination) => (
                <span key={combination}>
                  {combination.split(/(?<=.)\+/).map((key) => {
                    const [onMac, other, spoken] = keyNames[key] ?? [key, key, ''];
                    return (
                      <kbd data-ui="kbd" key={key}>
                        <span aria-hidden={spoken ? true : undefined}>{mac ? onMac : other}</span>
                        {spoken && <span className="visually-hidden">{spoken}</span>}
                      </kbd>
                    );
                  })}
                </span>
              ))}
            </dt>
            <dd>{action}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ApiReference({ entry, mode }: { entry: Entry; mode: 'html' | 'react' }) {
  const rows = 'api' in entry ? entry.api : reference[entry.id];
  return (
    <section
      data-doc-section="reference"
      id="doc-reference"
      className="doc-api"
      aria-labelledby="api-title"
    >
      <h2 id="api-title">API reference</h2>
      {/* Narrow screens restack the rows with display: grid, which would drop the implied roles. */}
      <table role="table" aria-labelledby="api-title" data-language={mode}>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              HTML
            </th>
            <th role="columnheader" scope="col">
              React
            </th>
            <th role="columnheader" scope="col">
              Behavior
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr key={row.react} role="row">
              <th role="rowheader" scope="row" data-label="HTML">
                <Code>{row.html}</Code>
              </th>
              <td role="cell" data-label="React">
                <Code>{row.react}</Code>
              </td>
              <td role="cell">
                <Detail>{row.detail}</Detail>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
