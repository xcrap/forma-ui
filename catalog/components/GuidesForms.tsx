import { CodeBlock } from './CodeBlock';
import { Example, GuidePage } from './GuidePage';

const rules: readonly (readonly [string, string, string])[] = [
  ['required', 'data-error-required', 'Nothing was entered or chosen.'],
  ['type', 'data-error-type', 'Not an email address or a web address.'],
  ['pattern', 'data-error-pattern', 'It does not match the pattern.'],
  ['short, long', 'data-error-short, data-error-long', 'Too few or too many characters.'],
  [
    'min, max, step',
    'data-error-min, data-error-max, data-error-step',
    'A number or date out of range.',
  ],
  ['bad', 'data-error-bad', 'Not a number or a date at all, such as half a date.'],
  ['any', 'data-error', 'Every rule that has no words of its own.'],
];

export function Validation() {
  return (
    <GuidePage
      id="validation"
      sections={[
        {
          id: 'rules',
          children: (
            <>
              <p>
                Put a control in a field, give it its native rules, and write a message for each. A
                message appears when somebody leaves the control with a mistake in it, or submits
                the form. It goes as soon as the mistake is fixed. Submitting moves the focus to the
                first problem.
              </p>
              <Example name="signup" title="Subscription form" />
              <table className="guide-table">
                <thead>
                  <tr>
                    <th scope="col">React</th>
                    <th scope="col">HTML</th>
                    <th scope="col">When it shows</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map(([react, html, when]) => (
                    <tr key={react}>
                      <th scope="row">
                        <code>{react}</code>
                      </th>
                      <td>
                        <code>{html}</code>
                      </td>
                      <td>{when}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>Without a message of yours, the browser’s sentence stands there.</p>
            </>
          ),
        },
        {
          id: 'server',
          children: (
            <>
              <p>
                Some mistakes only a server can know. In React, pass <code>error</code> to the
                field. In HTML, call <code>showProblem()</code> with the control and the message. It
                takes the focus there, and goes with the next change. The browser’s own{' '}
                <code>control.reportValidity()</code> shows nothing here, as its bubble is gone, so
                use <code>showProblem()</code> for that too.
              </p>
              <Example name="answer" title="Pen name form" />
            </>
          ),
        },
        {
          id: 'without-script',
          children: (
            <>
              <p>
                Every control submits through a native element with its <code>name</code>, also the
                date picker, the select menu, the tag list and the switch. So a plain form post
                works, <code>FormData</code> reads it, and a reset puts everything back. If the
                script does not load, the browser checks the same rules and says so its own way.
              </p>
              <CodeBlock
                label="save.js"
                collapsible={false}
                source={`const data = new FormData(form);
data.get('email'); // 'ana@example.com'
data.getAll('topics'); // ['food', 'culture']`}
              />
              <p>
                In React, a reset puts back every control that keeps its own value. One that you
                control, with <code>value</code> or <code>checked</code>, stays as your state says,
                whether a button resets the form, a script, or React itself after an action. To
                start over, change the state in <code>onReset</code> of the form, or in the action.
                A reset does not call <code>onValueChange</code>.
              </p>
            </>
          ),
        },
      ]}
      next={[
        {
          href: '/components/field/',
          name: 'Field',
          text: 'Labels, hints and errors, with every option',
        },
        { href: '/patterns/', name: 'Patterns', text: 'A sign-in with errors, and settings' },
      ]}
    />
  );
}
