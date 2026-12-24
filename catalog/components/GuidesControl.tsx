import words from '../guides/words.tsx?raw';
import { CodeBlock } from './CodeBlock';
import { Example, GuidePage, Snippet } from './GuidePage';

const sizes: readonly (readonly [string, string, string, string])[] = [
  ['Small', 'sm', '28 px', 'Toolbars, table rows, filters'],
  ['Regular', '', '36 px', 'Everything else'],
  ['Large', 'lg', '44 px', 'One main action, sign-in'],
];

export function Control() {
  return (
    <GuidePage
      id="control"
      title="Styling components"
      lead="Every component takes the same few options, and style variables of its own. Start with an option or a variable. When that is not enough, reach one part, put your own markup in, or change the words."
      sections={[
        {
          id: 'options',
          name: 'Tone and appearance',
          children: (
            <>
              <p>
                Tone is what something means: <code>success</code>, <code>warning</code>,{' '}
                <code>danger</code> or <code>info</code>. Appearance is how much ink it takes, from{' '}
                <code>solid</code> to <code>frameless</code>, which leaves only the words. The two
                work together, and the names are the same on every component that has them.
              </p>
              <Example name="appearance" title="Buttons in five appearances" />
            </>
          ),
        },
        {
          id: 'sizes',
          name: 'Sizes',
          children: (
            <>
              <p>
                There are three heights, and all controls share them, so an input, a select and a
                button of one size line up in a row. The size is <code>data-size</code> in HTML. In
                React it is <code>size</code>, or <code>controlSize</code> where the element has a{' '}
                <code>size</code> of its own.
              </p>
              <Example name="sizes" title="Inputs and buttons in three sizes" />
              <table className="guide-table" data-columns="4">
                <thead>
                  <tr>
                    <th scope="col">Size</th>
                    <th scope="col">Value</th>
                    <th scope="col">Height</th>
                    <th scope="col">For</th>
                  </tr>
                </thead>
                <tbody>
                  {sizes.map(([name, value, height, use]) => (
                    <tr key={name}>
                      <th scope="row">{name}</th>
                      <td>{value ? <code>{value}</code> : 'None'}</td>
                      <td>{height}</td>
                      <td>{use}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>
                The heights come from <code>--fui-control-height</code>. Small is two space units
                lower and large is two higher, and none goes below 24 px. Rows in menus, lists and
                calendars are 32 px high. On a touch screen all of them answer in an area at least
                44 px high.
              </p>
            </>
          ),
        },
        {
          id: 'width',
          name: 'Width',
          children: (
            <>
              <p>
                A control is as wide as its value needs. Dates, times, numbers, colors and codes
                have a known length, so they keep to it. Text, email, passwords and selects in a
                field fill the field. To stretch one of the first group as well, set{' '}
                <code>data-full-width</code>, or <code>fullWidth</code> in React.
              </p>
              <Example name="width" title="Two date pickers" />
            </>
          ),
        },
        {
          id: 'variables',
          name: 'Style variables',
          children: (
            <>
              <p>
                For a radius, a color or a padding of one component, set its variable. The names
                start with the component, as in <code>--fui-button-radius</code>. Set it on the
                component, on any element around it, or on <code>:root</code> for the whole site.
                The nearest one counts.
              </p>
              <Example name="variables" title="Buttons with style variables" />
              <p>
                The playground of each component has a control for every one of its variables, and
                writes the source for you. The reference below it lists them.
              </p>
            </>
          ),
        },
        {
          id: 'parts',
          name: 'One part of it',
          children: (
            <>
              <p>
                Every element inside has a name. In HTML and CSS it is <code>data-part</code>, and a
                plain class of yours wins over Forma without <code>!important</code>. In React,{' '}
                <code>parts</code> gives a part its class, style, attributes, handlers or ref. The
                reference of each component lists its parts.
              </p>
              <Example name="part" title="Callout with a larger heading" />
              <p>
                In React, <code>className</code> and <code>style</code> go to the outer element. All
                other props go to the control inside, so <code>name</code>, <code>disabled</code>{' '}
                and <code>onChange</code> work as they do on the native element.
              </p>
              <p>
                If your site has a reset outside a layer, it wins over Forma too. Put it in a layer
                before Forma’s.
              </p>
              <CodeBlock
                label="site.css"
                collapsible={false}
                source={`@layer reset, fui.tokens, fui.looks, fui.components;
@layer reset {
  * { margin: 0; padding: 0; }
}`}
              />
            </>
          ),
        },
        {
          id: 'markup',
          name: 'Your own markup',
          children: (
            <>
              <p>
                In HTML, change what is inside a part and keep its <code>data-part</code>. In React,
                most text props take elements too, and <code>parts</code> takes another sign for
                buttons such as the cross. Keep the label. It is the name of the button for people
                who do not see the sign, or who speak to their computer.
              </p>
              <Example name="markup" title="Callout with signs of its own" />
            </>
          ),
        },
        {
          id: 'words',
          name: 'Your own words',
          children: (
            <>
              <p>
                Everything the library says by itself is in one list, <code>english</code> from{' '}
                <code>@forma-ui/core/words</code>. Change some or all of it with{' '}
                <code>setWords()</code>, before <code>enhance()</code> runs. With a language in
                front, the words count for the parts of the page with that <code>lang</code>. Forma
                brings English only.
              </p>
              <Snippet
                html={[
                  'site.js',
                  `import { enhance, setWords } from '@forma-ui/core';

setWords('pt', {
  clearLabel: 'Limpar',
  removeLabel: 'Remover {name}',
  'select-menu': { placeholder: 'Escolher uma opção', emptyLabel: 'Nada encontrado' },
});
enhance();`,
                ]}
                react={['words.tsx', words]}
              />
              <p>
                In React, put <code>Words</code> around the app and set the same <code>lang</code>{' '}
                on the <code>html</code> element, because the parts that a script makes read it
                there. For one component, a data attribute or a prop such as <code>clearLabel</code>{' '}
                goes first.
              </p>
            </>
          ),
        },
      ]}
      next={[
        { href: '#/theming', name: 'Theming', text: 'Looks, colors, dark mode and density' },
        { href: '#/button', name: 'Button', text: 'Try every variable in its playground' },
      ]}
    />
  );
}
