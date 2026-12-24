import { Fragment, type ReactNode } from 'react';
import type { Entry } from '../registry';
import { partProps, propTypes } from '../prop-types';
import { reference } from '../reference';
import { styling } from '../styling';
import { parts, selectorOf, type Part } from '../styling/parts';
import { CopyCode } from './CopyCode';
import { keyboard } from './keyboard';
import {
  choicesIn,
  groupOf,
  literalsIn,
  propsIn,
  type Group,
  type ReferenceRow,
} from './reference-groups';

/** Offers line breaks between the parts of a long selector, never inside an identifier. */
function Code({ children }: { children: string }) {
  const parts = children.split(/(?<=[=|,/(\]])|(?<=[a-z])(?=\.)/);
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

/** Says what a prop is for when the row had nothing more to say than its values. */
const purposes: Record<string, string> = {
  size: 'How large it is.',
  controlSize: 'How large it is, at the same heights as every other control.',
  tone: 'What it means, shown as color.',
  variant: 'How much it stands out.',
};

function Values({ names, initial }: { names: readonly string[]; initial?: string }) {
  return (
    <span className="api-values">
      {names.map((name) => (
        <code key={name}>
          {name}
          {name === initial && <small>default</small>}
        </code>
      ))}
    </span>
  );
}

/** What a row can be set to: the names to choose from, or the type of its props. */
function typesOf(id: string, row: ReferenceRow): { cell: ReactNode; detail: string } {
  const choices = choicesIn(row.detail);
  const props = propsIn(row.react)
    .map(({ name }) => ({ name, type: propTypes[id]?.[name] }))
    .filter((prop) => prop.type);
  const alike = props.every(({ type }) => type === props[0].type);
  const shown = alike ? props.slice(0, 1) : props;
  let told = false;
  const parts = shown.map(({ name, type }) => {
    const names = literalsIn(type, row.detail);
    const known = choices && names && choices.values.every((value) => names.includes(value));
    if (known && names.length === choices.values.length) told = true;
    return (
      <div key={name}>
        {!alike && <span className="api-prop">{name}</span>}
        {names ? (
          <Values names={names} initial={known ? choices.initial : undefined} />
        ) : (
          <Code>{type.replaceAll('?: ', ': ').replaceAll(' | undefined', '')}</Code>
        )}
      </div>
    );
  });
  if (!props.length && choices) {
    told = true;
    parts.push(<Values key="values" names={choices.values} initial={choices.initial} />);
  }
  if (told && (choices?.rest || purposes[shown[0]?.name]))
    return { cell: parts, detail: choices?.rest || purposes[shown[0].name] };
  // "What it means: info, success or danger." has its list beside it already.
  const listed = shown.length === 1 && literalsIn(shown[0].type, row.detail);
  const detail = row.detail.replace(/: ((?:[\w-]+(?:, or |, | or ))+[\w-]+)(?=\.)/, (all, list) =>
    listed && list.split(/, or |, | or /).every((name: string) => listed.includes(name)) ? '' : all,
  );
  return { cell: parts.length ? parts : null, detail };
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

const groups: readonly { key: Group; name: string }[] = [
  { key: 'options', name: 'Options' },
  { key: 'content', name: 'Content' },
  { key: 'events', name: 'Events and methods' },
  { key: 'words', name: 'Words to translate' },
];

/** What reaches it in React. Nothing does when the script makes it, or when you write it yourself. */
function reactPart(id: string, { name, element }: Part) {
  if (element === '') return 'className, style';
  if (!partProps[id]?.includes(name)) return '';
  return /^\w+$/.test(name) ? 'parts.' + name : `parts['${name}']`;
}

export function ApiReference({ entry, mode }: { entry: Entry; mode: 'html' | 'react' }) {
  const rows: readonly ReferenceRow[] = 'api' in entry ? entry.api : reference[entry.id];
  const knobs = styling[entry.id] ?? [];
  const inside = parts[entry.id] ?? [];
  const known = new Set<string>(knobs.map((knob) => knob.name));
  // Variables that a row explains and the list of style variables does not have.
  const loose = rows.filter(
    (row) => groupOf(row) === 'variables' && !row.html.split(', ').every((name) => known.has(name)),
  );
  const filled = groups
    .map((group) => ({ ...group, rows: rows.filter((row) => groupOf(row) === group.key) }))
    .filter((group) => group.rows.length);
  return (
    <section
      data-doc-section="reference"
      id="doc-reference"
      className="doc-api"
      aria-labelledby="api-title"
    >
      <h2 id="api-title">API reference</h2>
      {/* Narrow screens restack the rows with display: grid, which would drop the implied roles. */}
      {filled.map(({ key, name, rows }) => (
        <Fragment key={key}>
          <h3 id={'api-' + key}>{name}</h3>
          <table role="table" aria-labelledby={'api-' + key} data-language={mode}>
            <thead role="rowgroup">
              <tr role="row">
                {['HTML', 'React', 'Type', 'What it does'].map((head) => (
                  <th key={head} role="columnheader" scope="col">
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.map((row) => {
                const { cell, detail } = typesOf(entry.id, row);
                return (
                  <tr key={row.react + row.html} role="row">
                    <th role="rowheader" scope="row" data-label="HTML">
                      <Code>{row.html}</Code>
                    </th>
                    <td role="cell" data-label="React">
                      <Code>{row.react}</Code>
                    </td>
                    <td role="cell" data-label="Type" data-empty={cell ? undefined : ''}>
                      {cell}
                    </td>
                    <td role="cell">{detail}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Fragment>
      ))}
      {inside.length > 0 && (
        <>
          <h3 id="api-parts">Parts</h3>
          <p>
            The elements inside, from the outside in.{' '}
            <a href="#/control?section=parts">How to change a part</a>
          </p>
          <table
            role="table"
            aria-labelledby="api-parts"
            className="api-parts"
            data-language={mode}
          >
            <thead role="rowgroup">
              <tr role="row">
                {['HTML', 'React', 'What it is'].map((head) => (
                  <th key={head} role="columnheader" scope="col">
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {inside.map((part) => {
                const react = reactPart(entry.id, part);
                return (
                  <tr key={part.name} role="row">
                    <th role="rowheader" scope="row" data-label="HTML">
                      <CopyCode className="api-copy" text={selectorOf(entry.id, part)} />
                    </th>
                    <td role="cell" data-label="React" data-empty={react ? undefined : ''}>
                      {react && <Code>{react}</Code>}
                    </td>
                    <td role="cell">
                      {part.detail}
                      {part.script && <span className="api-made">Made by the script</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
      {knobs.length + loose.length > 0 && (
        <>
          <h3 id="api-variables">Style variables</h3>
          <p>
            Set them on the component, on any element around it, or in a theme.{' '}
            <a href="#/control">How styling works</a>
          </p>
          <table role="table" aria-labelledby="api-variables" className="api-variables">
            <thead role="rowgroup">
              <tr role="row">
                {['Variable', 'Default', 'What it changes'].map((head) => (
                  <th key={head} role="columnheader" scope="col">
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {knobs.map(({ name, initial, detail }) => (
                <tr key={name} role="row">
                  <th role="rowheader" scope="row">
                    <CopyCode className="api-copy" text={name} />
                  </th>
                  <td role="cell" data-label="Default">
                    <Code>{initial}</Code>
                  </td>
                  <td role="cell">{detail}</td>
                </tr>
              ))}
              {loose.map((row) => (
                <tr key={row.html} role="row">
                  <th role="rowheader" scope="row">
                    {row.html.split(', ').map((name) => (
                      <CopyCode key={name} className="api-copy" text={name} />
                    ))}
                  </th>
                  <td role="cell" data-label="Default" data-empty="" />
                  <td role="cell">{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
