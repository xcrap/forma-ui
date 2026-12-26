import { CodeBlock } from './CodeBlock';
import { Example, GuidePage } from './GuidePage';

const savedNotice = `<div data-fui="toast-region" role="status">
  <div data-fui="toast" data-tone="success">
    <span data-fui="icon" data-icon="circle-check" aria-hidden="true"></span>
    <div data-part="content">The story is in the archive.</div>
    <button form="undo" data-part="action">Undo</button>
  </div>
</div>
<form id="undo" method="post" action="/stories/7/restore"></form>`;

const writtenNotice = `import { Icon, ToastRegion } from 'formafui/react';

export function Notices({ message }: { message?: string }) {
  return (
    <ToastRegion>
      {message && (
        <div data-fui="toast" data-tone="success">
          <Icon name="circle-check" />
          <div data-part="content">{message}</div>
        </div>
      )}
    </ToastRegion>
  );
}`;

const sortedTable = `<form action="/stories">
  <input type="hidden" name="status" value="published" />
  <table data-fui="table">
    <caption>Published stories</caption>
    <thead>
      <tr>
        <th scope="col" aria-sort="ascending">
          <button name="sort" value="-title">Title</button>
        </th>
        <th scope="col">
          <button name="sort" value="date">Published</button>
        </th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Morning ferry</td>
        <td><time datetime="2026-08-30">30 August 2026</time></td>
      </tr>
      <tr>
        <td>Working the black sand</td>
        <td><time datetime="2026-07-12">12 July 2026</time></td>
      </tr>
    </tbody>
  </table>
</form>`;

const newerVersion = `<form data-fui="stack" method="post" action="/stories/7">
  <aside data-fui="callout" data-tone="warning">
    <div>
      <strong data-part="heading">Rui has saved this story at 14:05</strong>
      <div data-part="body">
        Your text is still here and not saved.
        <a href="/stories/7" target="_blank">See the other version</a>, or save again to replace it.
      </div>
    </div>
  </aside>
  <input type="hidden" name="version" value="8" />
  <div data-fui="field">
    <label for="title">Title</label>
    <input data-fui="input" id="title" name="title" value="Working the black sand" />
  </div>
  <button data-fui="button">Save story</button>
</form>`;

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
                its message. It goes as soon as someone changes the value. An action bar that shows
                changes gets <code>data-changed</code>, because what stands there is not saved.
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
          id: 'saved',
          children: (
            <>
              <p>
                When the server has saved a form and sends the reader on to the next page, it writes
                the message into that page, in the{' '}
                <a href="/components/toast/">region of the notifications</a>. It is there without a
                script. With <code>enhance()</code> it also gets a button to close it, goes after
                five seconds, or twenty when it has a button like Undo, and does not come again when
                somebody goes back to the page.
              </p>
              <CodeBlock label="stories.html" collapsible={false} source={savedNotice} />
              <p>
                Leave the region empty when there is nothing to say. For an error, write{' '}
                <code>data-tone="danger"</code>, the icon <code>circle-alert</code> and{' '}
                <code>data-duration="0"</code>, and it stays until it is closed. Leave out the
                button when there is nothing to undo.
              </p>
              <p>
                In React, put the same message into <code>ToastRegion</code>, for example from a
                cookie that your server reads. React writes it on the server, and in the browser the
                region takes it over as it is. A message that comes later, with a page that the
                router fetches, shows as well. The same one twice in a row needs another{' '}
                <code>id</code>, or it is taken for the first. It stays plain HTML, so its button
                can send a form and its link can lead somewhere, but it has no <code>onClick</code>.
                For that, call <code>notify()</code>.
              </p>
              <CodeBlock label="Notices.tsx" collapsible={false} source={writtenNotice} />
            </>
          ),
        },
        {
          id: 'sorting',
          children: (
            <>
              <p>
                For a long list the server sorts, and not the page. Put the table in a form and a
                button in each header. The button sends the order that comes next, and{' '}
                <code>aria-sort</code> on the header draws the arrow for the order of now.
              </p>
              <CodeBlock label="stories.html" collapsible={false} source={sortedTable} />
              <p>
                Filters that stand in the same form are sent along. A link in a header works too,
                but it looks like a link. Leave out <code>data-sortable</code>, which sorts only the
                rows that are on the page.
              </p>
            </>
          ),
        },
        {
          id: 'versions',
          children: (
            <>
              <p>
                When a record is open in two tabs, or two people edit it, the last one who saves
                replaces what the other has written, and nobody hears of it. Give each record a
                number that grows with every save, send it with the form, and save only while it is
                still the same.
              </p>
              <CodeBlock
                label="save.sql"
                collapsible={false}
                source={`UPDATE stories
SET title = :title, version = version + 1
WHERE id = :id AND version = :version;`}
              />
              <p>
                When this changes no row, somebody else was first. Send the form back with what was
                typed, the new number, and a word about it. Whoever saves again then does so on
                purpose.
              </p>
              <CodeBlock label="story.html" collapsible={false} source={newerVersion} />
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
                source={`import { enhanceWith, dialogBehaviors, tabsBehaviors } from 'formafui/behaviors';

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
