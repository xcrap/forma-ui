import { CodeBlock } from './CodeBlock';
import { Example, GuidePage } from './GuidePage';

export function ServerHtml() {
  return (
    <GuidePage
      id="server-html"
      languages={false}
      sections={[
        {
          id: 'swap',
          children: (
            <>
              <p>
                <code>enhance()</code> watches the page. A component in new markup starts by itself,
                and one that is removed lets go of its listeners. You call it once.
              </p>
              <Example name="swap" title="Story loaded into the page" />
              <p>
                That covers tools that put HTML from the server into the page, such as htmx or
                Turbo, as long as they change the page itself. They can replace one part of a
                component, such as the table of a chart, morph new markup into the page, or save a
                page and show it again. Each time the component starts again with what is there, and
                what was open in it closes. Forma’s own checks do all of this with the DOM, and do
                not run those tools.
              </p>
            </>
          ),
        },
        {
          id: 'state',
          children: (
            <>
              <p>
                The first paint is right without a script, because state is written in native
                attributes: <code>checked</code>, <code>open</code>, <code>selected</code>,{' '}
                <code>aria-current</code>. When the server refuses a form, send the field back with
                its message. It goes as soon as someone changes the value.
              </p>
              <CodeBlock
                label="answer.html"
                collapsible={false}
                source={`<div data-fui="field">
  <label for="email">Email</label>
  <input
    data-fui="input"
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
              <p>
                Styles stop at a shadow root, so link the stylesheet inside it, and in the page as
                well: a browser takes fonts only from there. If the page does not use Forma, write{' '}
                <code>data-fui="page"</code> on the host of the root.
              </p>
              <CodeBlock
                label="widget.html"
                collapsible={false}
                source={`<story-notes data-fui="page" data-theme="dark">
  <template shadowrootmode="open">
    <link rel="stylesheet" href="/forma/styles/index.css" />
    <button data-fui="button">Add a note</button>
  </template>
</story-notes>`}
              />
            </>
          ),
        },
        {
          id: 'events',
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
                source={`document.addEventListener('fui:tab-change', (event) => {
  console.log(event.target, event.detail);
});`}
              />
            </>
          ),
        },
      ]}
      next={[
        {
          href: '/guides/validation/',
          name: 'Forms and validation',
          text: 'Messages, and server answers',
        },
        { href: '/showcase/', name: 'Showcase', text: 'Four finished pages in plain HTML' },
      ]}
    />
  );
}
