import { Dropdown, Icon } from '@forma-ui/react';
import { Fragment, useLayoutEffect, useRef, useState } from 'react';

/** The words that can be changed: what each one is, on which element, and what else it can be. */
const words = {
  density: {
    label: 'Density of the card',
    on: 'form',
    name: 'data-density',
    options: ['compact', 'default', 'comfortable'],
  },
  field: {
    label: 'Appearance of the name field',
    on: '#front-guest',
    name: 'data-appearance',
    options: ['outline', 'soft', 'underline'],
  },
  choice: {
    label: 'Kind of the choice',
    on: '#front-window',
    name: 'data-fui',
    options: ['switch', 'checkbox'],
  },
  button: {
    label: 'Appearance of the button',
    on: 'button',
    name: 'data-appearance',
    options: ['solid', 'soft', 'outline'],
  },
} as const;
type Word = keyof typeof words;

/** The source on the left is also what is drawn on the right. A name in braces is a word above. */
const start = { density: 'default', field: 'outline', choice: 'switch', button: 'solid' };
const source = `<form data-fui="card" data-density="{density}">
  <h3>Table for two</h3>
  <label data-fui="field">Name
    <input data-fui="input" data-appearance="{field}">
  </label>
  <label>By the window
    <input type="checkbox" data-fui="{choice}">
  </label>
  <button data-fui="button" data-appearance="{button}">Book</button>
</form>`;
const markup = source
  .replace(/\{(\w+)\}/g, (_, word: Word) => start[word])
  // What the guest has filled in, and the names that this page finds the elements by.
  .replace('<h3>', '<h3 id="front-table">')
  .replace('<form', '<form aria-labelledby="front-table"')
  .replace(
    '<input data-fui="input"',
    '<input id="front-guest" value="Leonor Melo" autocomplete="off" data-fui="input"',
  )
  .replace('type="checkbox"', 'id="front-window" type="checkbox" checked')
  .replace('<button', '<button type="button"');

/** One line of the source: attributes of the library in ink, and a list where a word can change. */
function Line({
  text,
  chosen,
  choose,
}: {
  text: string;
  chosen: Record<Word, string>;
  choose: (word: Word, value: string) => void;
}) {
  const indent = text.length - text.trimStart().length;
  return (
    <div className="front-line" style={{ paddingInlineStart: indent + 'ch' }}>
      {text
        .trimStart()
        .split(/(data-[\w-]+="[^"]*")/)
        .map((part, index) => {
          const [, name, value] = /^(data-[\w-]+)="([^"]*)"$/.exec(part) ?? [];
          if (!name) {
            // Where there is no room, what stands between two tags goes to the next line.
            const [, end = '', rest] = /^(>)?(.*)$/.exec(part)!;
            return (
              <Fragment key={index}>
                {end}
                {end && rest && <wbr />}
                {rest}
              </Fragment>
            );
          }
          const word = /^\{(\w+)\}$/.exec(value!)?.[1] as Word | undefined;
          if (!word) return <b key={index}>{part}</b>;
          return (
            <b key={index}>
              {name}="
              <Dropdown
                label={
                  <>
                    {chosen[word]}
                    <Icon name="chevron-down" />
                  </>
                }
                menuLabel={words[word].label}
                triggerProps={{ 'aria-label': words[word].label + ': ' + chosen[word] }}
                items={words[word].options.map((option) => ({
                  value: option,
                  label: option,
                  kind: 'radio',
                  checked: option === chosen[word],
                }))}
                onSelect={(option) => choose(word, option)}
              />
              "
            </b>
          );
        })}
    </div>
  );
}

/** A form and its source. A word that is changed in the source changes the form. */
export function Change() {
  const [chosen, setChosen] = useState<Record<Word, string>>(start);
  const result = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    for (const word of Object.keys(words) as Word[]) {
      const { on, name } = words[word];
      const element = result.current!.querySelector(on)!;
      element.setAttribute(name, chosen[word]);
      if (word !== 'choice') continue;
      if (chosen.choice === 'switch') element.setAttribute('role', 'switch');
      else element.removeAttribute('role');
    }
  }, [chosen]);
  return (
    <section className="front-change" aria-labelledby="front-change">
      <header>
        <h2 id="front-change">Change one word.</h2>
        <p>It is the HTML you already write. The attributes give it its form.</p>
      </header>
      <div className="front-source">
        <div className="front-code" role="group" aria-label="The HTML of the form">
          <div>
            {source.split('\n').map((text, index) => (
              <Line
                key={index}
                text={text}
                chosen={chosen}
                choose={(word, value) => setChosen((now) => ({ ...now, [word]: value }))}
              />
            ))}
          </div>
        </div>
        <div className="front-result" ref={result} dangerouslySetInnerHTML={{ __html: markup }} />
      </div>
    </section>
  );
}
