// Components around a part of the page that React takes over later than the rest, for late.mjs. The
// page comes from React's server renderer, as in an application.
import { StrictMode, Suspense, use, useState } from 'react';
import { flushSync } from 'react-dom';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server.browser';
import * as F from 'formafui/react';

let gate;
const Wait = ({ children }) => {
  if (gate) use(gate);
  return children;
};
const Late = ({ children }) => (
  <Suspense fallback={null}>
    <Wait>{children}</Wait>
  </Suspense>
);

const said = (window.said = []);
const tell = (value) => said.push(value);
const names = ['c', 'a', 'b'];
const rows = names.map((name) => (
  <tr key={name}>
    <td>
      <F.Checkbox value={name} aria-label={name} />
    </td>
    <td>{name}</td>
  </tr>
));
const head = (
  <thead>
    <tr>
      <th scope="col">
        <F.Checkbox aria-label="All" />
      </th>
      <th scope="col">
        <button type="button">Name</button>
      </th>
      <th scope="col">Size</th>
    </tr>
  </thead>
);
const pair = [
  { value: 'x', label: 'X', title: 'X', content: 'x' },
  { value: 'y', label: 'Y', title: 'Y', content: 'y' },
];
const groups = [{ items: [{ label: 'Stories', href: '#stories' }] }];

function Chosen({ children }) {
  const [selected, setSelected] = useState(['a']);
  const change = (values) => {
    tell(values);
    setSelected(values);
  };
  return (
    <F.TableFrame selected={selected} onSelectedChange={change}>
      {children}
    </F.TableFrame>
  );
}

const scenes = {
  table: () => (
    <F.TableFrame onSelectedChange={tell}>
      <Late>
        <F.Table selectable sortable resizable>
          {head}
          <tbody>{rows}</tbody>
        </F.Table>
      </Late>
    </F.TableFrame>
  ),
  rows: () => (
    <Chosen>
      <F.Table selectable sortable>
        {head}
        <tbody>
          <Late>{rows}</Late>
        </tbody>
      </F.Table>
    </Chosen>
  ),
  cards: () => (
    <F.Table narrow="cards">
      <thead>
        <tr>
          <th scope="col">Name</th>
        </tr>
      </thead>
      <tbody>
        <Late>
          <tr>
            <td>a</td>
          </tr>
        </Late>
      </tbody>
    </F.Table>
  ),
  clearable: () => (
    <F.InputGroup clearable copyable>
      <Late>
        <F.Input aria-label="Title" defaultValue="a" />
      </Late>
    </F.InputGroup>
  ),
  counted: () => (
    <F.RadioGroup legend="Kind">
      <Late>
        <F.FormField label="Other" showCount>
          <F.Input maxLength={9} />
        </F.FormField>
      </Late>
    </F.RadioGroup>
  ),
  field: () => (
    <F.FormField label="Email" required>
      <Late>
        <F.Input type="email" />
      </Late>
    </F.FormField>
  ),
  sent: () => (
    <form>
      <F.FormField label="Email" required>
        <Late>
          <F.Input type="email" />
        </Late>
      </F.FormField>
      <button>Send</button>
    </form>
  ),
  choices: () => (
    <F.Field>
      <Late>
        <F.CheckboxGroup legend="Days" selectAll="All" options={pair} required />
      </Late>
    </F.Field>
  ),
  settings: () => (
    <F.SettingsRow>
      Notify me
      <Late>
        <F.Switch aria-label="Notify me" />
      </Late>
    </F.SettingsRow>
  ),
  filters: () => (
    <F.FilterBar>
      <F.Input type="search" name="q" aria-label="Title" />
      <Late>
        <F.MoreFilters trigger="More">
          <F.Checkbox name="cover" value="yes" aria-label="Cover" />
        </F.MoreFilters>
        <F.Button data-part="clear" hidden>
          Clear
        </F.Button>
      </Late>
    </F.FilterBar>
  ),
  sidebar: () => (
    <F.Sidebar label="Desk" groups={groups}>
      <Late>
        <F.SidebarTrigger aria-label="Fold" />
      </Late>
    </F.Sidebar>
  ),
  dialog: () => (
    <F.Dialog title="Story" trigger="Open">
      <Late>
        <F.DialogClose>Done</F.DialogClose>
      </Late>
    </F.Dialog>
  ),
  tabs: () => (
    <F.Tabs
      label="Outer"
      items={[
        {
          value: 'a',
          label: 'A',
          content: (
            <Late>
              <F.Tabs label="Inner" items={pair} />
            </Late>
          ),
        },
      ]}
    />
  ),
  // HTML by hand is started by the component around it.
  written: () => (
    <F.Tabs
      label="Outer"
      items={[
        {
          value: 'a',
          label: 'A',
          content: (
            <Late>
              <div data-fui="tabs">
                <div role="tablist" aria-label="Inner">
                  <button
                    type="button"
                    role="tab"
                    id="tab-x"
                    aria-controls="x"
                    aria-selected="true"
                  >
                    X
                  </button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-y"
                    aria-controls="y"
                    aria-selected="false"
                  >
                    Y
                  </button>
                </div>
                <div role="tabpanel" id="x" aria-labelledby="tab-x">
                  x
                </div>
                <div role="tabpanel" id="y" aria-labelledby="tab-y" hidden>
                  y
                </div>
              </div>
            </Late>
          ),
        },
      ]}
    />
  ),
  dropdown: () => (
    <F.Dropdown label="Outer">
      <Late>
        <F.Dropdown label="Inner" items={pair} />
      </Late>
    </F.Dropdown>
  ),
  popover: () => (
    <F.Popover trigger="Outer">
      <Late>
        <F.Popover trigger="Inner">x</F.Popover>
      </Late>
    </F.Popover>
  ),
  context: () => (
    <F.ContextMenu label="Outer" items={pair}>
      <Late>
        <F.ContextMenu label="Inner" trigger="Inner" items={pair}>
          x
        </F.ContextMenu>
      </Late>
    </F.ContextMenu>
  ),
  accordion: () => (
    <F.Accordion
      defaultValue="a"
      items={[
        {
          value: 'a',
          title: 'A',
          content: (
            <Late>
              <F.Accordion items={pair} />
            </Late>
          ),
        },
      ]}
    />
  ),
  gallery: () => (
    <F.Gallery
      label="Stories"
      selectable
      sortable
      orderName="order"
      defaultSelected={['b']}
      onSelectedChange={tell}
      onOrderChange={tell}
    >
      <Late>
        {names.map((name) => (
          <F.GalleryItem key={name} value={name} title={name} />
        ))}
      </Late>
    </F.Gallery>
  ),
  carousel: () => (
    <F.Carousel
      label="Outer"
      slides={[
        {
          id: 'a',
          content: (
            <Late>
              <F.Carousel
                label="Inner"
                slides={pair.map(({ value: id }) => ({ id, content: id }))}
              />
            </Late>
          ),
        },
      ]}
    />
  ),
  resizable: () => (
    <F.Resizable
      panels={[
        {
          label: 'A',
          content: (
            <Late>
              <F.Resizable panels={pair} />
            </Late>
          ),
        },
        { label: 'B', content: 'b' },
      ]}
    />
  ),
  callout: () => (
    <F.Callout dismissible>
      <Late>
        <F.Callout dismissible>Inner</F.Callout>
      </Late>
    </F.Callout>
  ),
};

const lateHtml = (html) => html.match(/<!--\$-->.*<!--\/\$-->/s)[0];
let host;
let root;
let sent;
let open;

/** The page as the server sends it, of which React has taken over all but the late part. */
window.show = (name) => {
  const Scene = scenes[name];
  root?.unmount();
  said.length = 0;
  gate = undefined;
  host = document.createElement('div');
  host.id = 'scene';
  host.innerHTML = renderToString(<Scene />);
  sent = lateHtml(host.innerHTML);
  document.body.replaceChildren(host);
  gate = new Promise((resolve) => (open = resolve));
  const page = (
    <StrictMode>
      <Scene />
    </StrictMode>
  );
  // What React says about a page that is not as it expects. In production only this is left.
  const onRecoverableError = (error) => console.error(error);
  flushSync(() => (root = hydrateRoot(host, page, { onRecoverableError })));
};
/** Whether the late part is still what the server has sent. */
window.untouched = () => lateHtml(host.innerHTML) === sent;
window.arrive = () => open();
