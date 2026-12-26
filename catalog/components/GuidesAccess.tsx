import { Example, GuidePage, Snippet } from './GuidePage';

const settings: readonly (readonly [string, string])[] = [
  ['Reduced motion', 'Nothing moves or grows. Fades stay, and are shorter.'],
  ['More contrast', 'Lines are stronger, and the faintest text takes the color of the rest.'],
  ['Forced colors', 'The system’s own colors. Borders and marks stand in for fills and shadows.'],
  [
    'Touch',
    'Controls are drawn larger, 48 px for most. Smaller ones and menu rows answer in an area at least 44 px high.',
  ],
  ['Text at 200%', 'Sizes are in rem, so controls grow with their text and rows wrap.'],
  ['Right to left', 'Layout, arrows and arrow keys follow the direction of the page.'],
];

const signInCard = `<main data-fui="card" data-layout="panel">
  <div data-part="header">
    <h1 data-part="title">Sign in</h1>
    <p data-part="description">Use your newsroom account.</p>
  </div>
</main>`;

const signIn = `import { Card, CardHeader, CardTitle, Description } from 'formafui/react';

export default function SignIn() {
  return (
    <main>
      <Card layout="panel">
        <CardHeader>
          <CardTitle level={1}>Sign in</CardTitle>
          <Description>Use your newsroom account.</Description>
        </CardHeader>
      </Card>
    </main>
  );
}`;

export function Accessibility() {
  return (
    <GuidePage
      id="accessibility"
      sections={[
        {
          id: 'built-in',
          children: (
            <>
              <p>
                Under every component is the native element for the job: a button, a{' '}
                <code>dialog</code>, a <code>select</code>, a checkbox. So it has the role, the
                states and the form behavior a browser gives it. Scripts add what HTML does not
                have, such as arrow keys in a menu. Dialogs and menus give the focus back when they
                close. The keys of each component are on its page.
              </p>
              <h3>What readers set on their device</h3>
              <table className="guide-table" data-columns="2">
                <thead>
                  <tr>
                    <th scope="col">Setting</th>
                    <th scope="col">What changes</th>
                  </tr>
                </thead>
                <tbody>
                  {settings.map(([name, text]) => (
                    <tr key={name}>
                      <th scope="row">{name}</th>
                      <td>{text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ),
        },
        {
          id: 'yours',
          children: (
            <>
              <p>Only you know what things are called and what they are for.</p>
              <ul>
                <li>
                  Give each button that has only an icon an <code>aria-label</code>. With{' '}
                  <code>data-tips</code> on the toolbar, or <code>tips</code> in React, everybody
                  sees that name as a hint.
                </li>
                <li>
                  Give each control a visible label. <code>FormField</code> connects it in React. In
                  HTML, write <code>for</code> and <code>id</code>.
                </li>
                <li>
                  Say it in words too when color says it. A red badge needs the word “Late”, and an
                  invalid field needs its message.
                </li>
                <li>
                  Set <code>lang</code> on the <code>html</code> element, and one <code>h1</code>{' '}
                  with the other headings in order below it.
                </li>
                <li>
                  Measure your colors. <a href="/themes/">Themes</a> shows the contrast of your
                  accent in light and dark, and the lowest contrast of all other text.
                </li>
              </ul>
              <Example name="named" title="Photo tools" />
              <p>
                A title looks the same at every level. In HTML take the heading that fits, and in
                React set <code>level</code>. A page that is only a card to sign in has its{' '}
                <code>h1</code> there.
              </p>
              <Snippet html={['sign-in.html', signInCard]} react={['SignIn.tsx', signIn]} />
            </>
          ),
        },
        {
          id: 'checks',
          children: (
            <>
              <p>
                Each example in these pages goes through axe, with its rules for WCAG 2.2 A and AA,
                in HTML and in React. Menus and dialogs are checked while they are open. Other tests
                press the keys and follow the focus.
              </p>
              <p>
                A program finds only some of the problems. Whether a page makes sense when it is
                read aloud, only a person can tell. Go through yours with the keyboard alone, and
                with a screen reader.
              </p>
            </>
          ),
        },
      ]}
      next={[
        {
          href: '/guides/validation/',
          name: 'Forms and validation',
          text: 'Messages people can act on',
        },
        { href: '/themes/', name: 'Themes', text: 'Pick a look and check its contrast' },
      ]}
    />
  );
}
