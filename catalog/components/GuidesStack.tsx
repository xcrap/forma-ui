import { Example, GuidePage, Snippet } from './GuidePage';

const rows: readonly (readonly [string, string, string])[] = [
  ['data-fui="stack"', '<Stack>', 'One under the other. In React it renders a div.'],
  ['data-fui="cluster"', '<Cluster>', 'Side by side, and on the next line where the room ends.'],
  [
    'data-align="between"',
    'align="between"',
    'On a cluster: the first at the start and the last at the end. Without it all begin at the start.',
  ],
  ['data-align="end"', 'align="end"', 'On a cluster: all of them at the end.'],
  [
    'data-tips',
    'tips',
    'On a cluster of icon buttons: shows the aria-label of each one as a hint.',
  ],
  ['--fui-stack-gap', 'style', 'The space in a stack.'],
  ['--fui-cluster-gap', 'style', 'The space in a cluster, between the lines too.'],
];

/** On a phone a long name goes on in the next line, after its equals sign. */
function Code({ text }: { text: string }) {
  const [name, value] = text.split('=');
  return (
    <code>
      {name}
      {value && (
        <>
          =<wbr />
          {value}
        </>
      )}
    </code>
  );
}

export function StackAndCluster() {
  return (
    <GuidePage
      id="stack"
      sections={[
        {
          id: 'stack',
          children: (
            <>
              <p>
                A stack is a grid with one column. What is in it takes the whole width, 16 px apart.
                Between the fields of a form it is 24 px, because a label has to stand closer to its
                own control than to the one above. The attribute can go on any element, also on one
                that is a part of a component already.
              </p>
              <Example name="stack" title="Story form in a stack" />
            </>
          ),
        },
        {
          id: 'cluster',
          children: (
            <>
              <p>
                A cluster is a row that goes on in the next line when there is no more room. Its
                parts keep their own width, are centered on each other and stand 8 px apart. With{' '}
                <code>data-align</code>, or <code>align</code> in React, the row goes to both ends
                or to the end.
              </p>
              <Example name="cluster" title="Story card with two clusters" />
            </>
          ),
        },
        {
          id: 'reference',
          children: (
            <>
              <p>
                Neither needs the script, except for the hints. The space follows the density. To
                change it, set the variable on the element, or on one around it for all that are
                inside.
              </p>
              <Snippet
                html={[
                  'tight.html',
                  `<div data-fui="stack" style="--fui-stack-gap: var(--fui-space-2)">…</div>`,
                ]}
                tailwind={['tight.html', `<div data-fui="stack" class="gap-fui-2">…</div>`]}
                react={[
                  'Tight.tsx',
                  `<Stack style={{ '--fui-stack-gap': 'var(--fui-space-2)' } as CSSProperties}>…</Stack>`,
                ]}
              />
              <table className="guide-table">
                <thead>
                  <tr>
                    <th scope="col">HTML</th>
                    <th scope="col">React</th>
                    <th scope="col">What it does</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([html, react, text]) => (
                    <tr key={html}>
                      <th scope="row">
                        <Code text={html} />
                      </th>
                      <td>
                        <Code text={react} />
                      </td>
                      <td>{text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ),
        },
      ]}
      next={[
        { href: '/components/card/', name: 'Card', text: 'A surface around a stack' },
        { href: '/tokens/', name: 'Design tokens', text: 'The steps of space, ready to copy' },
      ]}
    />
  );
}
