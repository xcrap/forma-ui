import { CodeBlock } from './CodeBlock';
import { Example, GuidePage, Snippet } from './GuidePage';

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

const leavingPage = `<form data-fui="stack" method="post" action="/stories/7">
  <div data-fui="field">
    <label for="title">Title</label>
    <input data-fui="input" id="title" name="title" value="Working the black sand" />
  </div>
  <div data-fui="action-bar" data-show="changes" data-confirm-leave role="group" aria-label="Unsaved changes">
    <p data-part="message">Unsaved changes</p>
    <div data-part="actions">
      <button type="reset" data-fui="button" data-variant="ghost">Discard</button>
      <button data-fui="button">Save story</button>
    </div>
  </div>
</form>`;

const leavingStory = `import { useState } from 'react';
import { ActionBar, AlertDialog, Button, FormField, Input, Stack } from 'formafui/react';

export function Story({ onLeave }: { onLeave: () => void }) {
  const [changes, setChanges] = useState(0);
  const [asking, setAsking] = useState(false);
  return (
    <>
      <form>
        <Stack>
          <Button variant="ghost" onClick={() => (changes ? setAsking(true) : onLeave())}>
            All stories
          </Button>
          <FormField label="Title">
            <Input name="title" defaultValue="Working the black sand" />
          </FormField>
          <ActionBar
            show="changes"
            confirmLeave
            onChanges={({ detail }) => setChanges(detail.count)}
            aria-label="Unsaved changes"
            message="Unsaved changes"
          >
            <Button type="reset" variant="ghost">
              Discard
            </Button>
            <Button type="submit">Save story</Button>
          </ActionBar>
        </Stack>
      </form>
      <AlertDialog
        open={asking}
        onOpenChange={setAsking}
        title="Leave without saving?"
        description="What you have changed will be lost."
        confirmLabel="Leave"
        onConfirm={onLeave}
      />
    </>
  );
}`;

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
        {
          id: 'leaving',
          children: (
            <>
              <p>
                An <a href="/components/action-bar/">action bar</a> in the form shows itself when
                something has changed. With <code>data-confirm-leave</code> (
                <code>confirmLeave</code>) the browser also asks before the page is closed or left
                with unsaved changes.
              </p>
              <p>
                It does not ask when the page stays and only its content changes, as with a router
                in React, Turbo or htmx. There, keep the number that <code>fui:changes</code> (
                <code>onChanges</code>) reports, and ask yourself before you go on.
              </p>
              <Snippet html={['story.html', leavingPage]} react={['Story.tsx', leavingStory]} />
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
