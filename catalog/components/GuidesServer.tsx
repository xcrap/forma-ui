import { CodeBlock } from './CodeBlock';
import { Example, GuidePage } from './GuidePage';

export function ServerHtml() {
  return (
    <GuidePage
      id="server-html"
      title="Server-rendered HTML"
      lead="Send markup from any server. One script gives it behavior, and keeps doing so for whatever you add to the page later."
      languages={false}
      sections={[
        {
          id: 'swap',
          name: 'Markup that arrives later',
          children: (
            <>
              <p>
                <code>enhance()</code> watches the page. A component in new markup starts by itself,
                and one that is removed lets go of its listeners. You call it once.
              </p>
              <Example name="swap" title="Story loaded into the page" />
              <p>
                That covers tools that put HTML from the server into the page, such as htmx or
                Turbo, as long as they change the page itself. Forma’s own checks swap markup with
                the DOM, and do not run those tools.
              </p>
            </>
          ),
        },
        {
          id: 'state',
          name: 'State in the markup',
          children: (
            <>
              <p>
                The first paint is right without a script, because state is written in native
                attributes: <code>checked</code>, <code>open</code>, <code>selected</code>,{' '}
                <code>aria-current</code>. When the server refuses a form, send the field back with
                its message.
              </p>
              <CodeBlock
                label="answer.html"
                collapsible={false}
                source={`<div data-ui="field">
  <label for="email">Email</label>
  <input
    data-ui="input"
    id="email"
    name="email"
    value="ana@"
    aria-invalid="true"
    aria-describedby="email-error"
  />
  <small data-part="error" id="email-error">Enter the full address.</small>
</div>`}
              />
            </>
          ),
        },
        {
          id: 'scope',
          name: 'One part of a page',
          children: (
            <>
              <p>
                Pass an element or a shadow root to limit it to that part. The function it returns
                takes the behavior away again, which a page needs when it replaces its whole body.
                With a bundler you can load the behavior of the components you use, and no other.
              </p>
              <CodeBlock
                label="site.js"
                collapsible={false}
                source={`import { enhanceWith, dialogBehaviors, tabsBehaviors } from '@forma-ui/core/behaviors';

const stop = enhanceWith(
  [...dialogBehaviors, ...tabsBehaviors],
  document.querySelector('#desk'),
);
// When this part of the page goes:
stop();`}
              />
            </>
          ),
        },
        {
          id: 'events',
          name: 'Follow what happens',
          children: (
            <>
              <p>
                Components say what they do with events that rise through the page, so one listener
                on a parent is enough, also for markup that is not there yet. The names are in the
                reference of each component.
              </p>
              <CodeBlock
                label="site.js"
                collapsible={false}
                source={`document.addEventListener('ui:tab-change', (event) => {
  console.log(event.target, event.detail);
});`}
              />
            </>
          ),
        },
      ]}
      next={[
        {
          href: '#/validation',
          name: 'Forms and validation',
          text: 'Messages, and server answers',
        },
        { href: '#/showcase', name: 'Showcase', text: 'Four finished pages in plain HTML' },
      ]}
    />
  );
}
