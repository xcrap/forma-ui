import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, Search } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Field,
  FilePicker,
  FilterBar,
  Icon,
  Input,
  Profile,
  Select,
  Switch,
  Table,
  Textarea,
  type BadgeVariant,
} from '@forma-ui/react';
import '../styles/patterns.css';

export function Patterns() {
  return (
    <div className="patterns">
      <header className="page-intro">
        <h1>Patterns</h1>
        <p>Components at work: one complete screen, the parts it is made of, and a few forms.</p>
      </header>
      <Desk />
      <Pattern
        id="filter-bar"
        name="Filter bar"
        text="Narrow a list by text, section and status. It is a GET form, so filters can live in the URL."
      >
        <StoryFilter />
      </Pattern>
      <Pattern
        id="file-picker"
        name="File picker"
        text="A native file input that lists what was chosen. It submits with the form and needs no upload script."
      >
        <PhotoForm />
      </Pattern>
      <section className="pattern" aria-labelledby="screens-title">
        <header>
          <h2 id="screens-title">Everyday forms</h2>
          <p>Sign in, team access and publishing, built only from library components.</p>
        </header>
        <div className="showcase-stage screens">
          <SignIn />
          <Team />
          <Publishing />
        </div>
      </section>
      <a className="pattern-credit" href="/examples/html/#photo-credits">
        Photograph credits
      </a>
    </div>
  );
}

function Pattern({
  id,
  name,
  text,
  children,
}: {
  id: string;
  name: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <section className="pattern" aria-labelledby={id + '-title'}>
      <header>
        <h2 id={id + '-title'}>
          <a href={'#/' + id}>
            {name} <ArrowRight aria-hidden="true" />
          </a>
        </h2>
        <p>{text}</p>
      </header>
      <div className="showcase-stage">{children}</div>
    </section>
  );
}

/** The real showcase page, drawn at the width it was designed for and scaled to fit. */
function Desk() {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  const page = width < 640 ? 390 : 1360;
  return (
    <section className="desk" aria-labelledby="desk-title">
      <div className="desk-frame" ref={frame} inert aria-hidden="true">
        {width > 0 && (
          <iframe
            src="/examples/html/"
            title="Editorial desk preview"
            loading="lazy"
            style={{ width: page, height: 100 * (page / width) + '%', scale: String(width / page) }}
          />
        )}
      </div>
      <a className="desk-caption" href="/examples/html/">
        <span>
          <h2 id="desk-title">Editorial desk</h2>
          <span>
            A working admin screen in plain HTML: filters, pages, row menus, drafts and dialogs.
          </span>
        </span>
        <span className="desk-open">
          Open the showcase <ArrowUpRight aria-hidden="true" />
        </span>
      </a>
    </section>
  );
}

const tones: Record<string, BadgeVariant> = {
  Published: 'success',
  Scheduled: 'info',
  'In review': 'warning',
  Draft: 'neutral',
};
const stories = [
  ['Working the black sand', 'Pico', 'Field notes', 'Published', '24 Nov'],
  ['Tide tables from the harbour', 'Faial', 'Dispatches', 'Draft', '24 Nov'],
  ['Seven months in the cheese cellar', 'São Jorge', 'Food', 'In review', '22 Nov'],
  ['The whaling boats race again', 'Pico', 'Culture', 'Scheduled', '21 Nov'],
];

function StoryFilter() {
  const [filter, setFilter] = useState({ q: '', section: '', status: '' });
  const shown = stories.filter(
    ([title, island, section, status]) =>
      (title + ' ' + island).toLowerCase().includes(filter.q.trim().toLowerCase()) &&
      (!filter.section || section === filter.section) &&
      (!filter.status || status === filter.status),
  );
  const active = Object.values(filter).some(Boolean);
  return (
    <div className="pattern-panel">
      <FilterBar
        action="/examples/html/"
        aria-label="Filter stories"
        onSubmit={(event) => event.preventDefault()}
      >
        <div data-ui="input-group" className="filter-query">
          <Search aria-hidden="true" />
          <Input
            type="search"
            name="q"
            aria-label="Title or island"
            placeholder="Title or island…"
            value={filter.q}
            onChange={(event) => setFilter({ ...filter, q: event.currentTarget.value })}
          />
        </div>
        <Select
          name="section"
          aria-label="Section"
          value={filter.section}
          onChange={(event) => setFilter({ ...filter, section: event.currentTarget.value })}
        >
          <option value="">All sections</option>
          <option>Culture</option>
          <option>Dispatches</option>
          <option>Field notes</option>
          <option>Food</option>
        </Select>
        <Select
          name="status"
          aria-label="Status"
          value={filter.status}
          onChange={(event) => setFilter({ ...filter, status: event.currentTarget.value })}
        >
          <option value="">Any status</option>
          {Object.keys(tones).map((status) => (
            <option key={status}>{status}</option>
          ))}
        </Select>
        {active && (
          <Button variant="ghost" onClick={() => setFilter({ q: '', section: '', status: '' })}>
            Clear
          </Button>
        )}
        <span className="filter-count" role="status">
          {shown.length} of {stories.length} stories
        </span>
      </FilterBar>
      <Table className="filter-results" aria-label="Stories">
        <thead>
          <tr>
            <th scope="col">Story</th>
            <th scope="col" className="filter-section">
              Section
            </th>
            <th scope="col">Status</th>
            <th scope="col" data-numeric="" className="filter-date">
              Updated
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map(([title, island, section, status, updated]) => (
            <tr key={title}>
              <th scope="row">
                {title}
                <small>{island}</small>
              </th>
              <td className="filter-section">{section}</td>
              <td>
                <Badge variant={tones[status]} data-dot="">
                  {status}
                </Badge>
              </td>
              <td data-numeric="" className="filter-date">
                {updated}
              </td>
            </tr>
          ))}
          {!shown.length && (
            <tr>
              <td colSpan={4} data-part="empty">
                No story matches these filters.
              </td>
            </tr>
          )}
        </tbody>
      </Table>
    </div>
  );
}

function PhotoForm() {
  const form = useRef<HTMLFormElement>(null);
  const [saved, setSaved] = useState(false);
  // A file input starts empty by design, so the sample files go in through the DOM.
  useEffect(() => {
    const input = form.current!.querySelector<HTMLInputElement>('input[type="file"]')!;
    const files = new DataTransfer();
    for (const [name, bytes] of [
      ['harbour-morning.webp', 148_300],
      ['tide-gauge.webp', 96_700],
    ] as const)
      files.items.add(new File([new Uint8Array(bytes)], name, { type: 'image/webp' }));
    input.files = files.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, []);
  return (
    <form
      className="pattern-panel photo-form"
      ref={form}
      onChange={() => setSaved(false)}
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(true);
      }}
    >
      <FilePicker
        label="Story photos"
        name="photos"
        hint="WebP or JPEG, up to 5 MB each."
        accept="image/*"
        multiple
      />
      <div className="photo-details">
        <Field>
          <label htmlFor="photo-credit">Photographer</label>
          <Input id="photo-credit" name="credit" defaultValue="Marta Rocha" autoComplete="off" />
        </Field>
        <Field>
          <label htmlFor="photo-caption">Caption</label>
          <Textarea
            id="photo-caption"
            name="caption"
            rows={3}
            defaultValue="The tide gauge at Horta, read by hand twice a day."
          />
        </Field>
      </div>
      <footer>
        <span role="status">{saved && 'Photos saved to the draft.'}</span>
        <Button type="submit">Save photos</Button>
      </footer>
    </form>
  );
}

function SignIn() {
  const id = useId();
  const [sent, setSent] = useState(false);
  return (
    <form
      className="pattern-panel screen"
      onSubmit={(event) => {
        event.preventDefault();
        setSent(true);
      }}
    >
      <header>
        <h3>Sign in</h3>
        <p>Use your newsroom account.</p>
      </header>
      <Field>
        <label htmlFor={id + '-email'}>Email</label>
        <Input
          id={id + '-email'}
          name="email"
          type="email"
          autoComplete="off"
          defaultValue="leonor@island.example"
          required
        />
      </Field>
      <Field>
        <label htmlFor={id + '-password'}>Password</label>
        <Input
          id={id + '-password'}
          name="password"
          type="password"
          autoComplete="off"
          required
          minLength={8}
        />
        <small>At least 8 characters.</small>
      </Field>
      <footer>
        <Button type="submit">{sent ? 'Signed in' : 'Sign in'}</Button>
        <Button variant="secondary">
          <Icon name="mail" /> Email me a link
        </Button>
      </footer>
    </form>
  );
}

const team = [
  ['Ana Freitas', 'AF', 'Editor'],
  ['João Costa', 'JC', 'Editor'],
  ['Marta Rocha', 'MR', 'Contributor'],
  ['Rui Melo', 'RM', 'Contributor'],
];

function Team() {
  return (
    <div className="pattern-panel screen">
      <header>
        <h3>Team access</h3>
        <p>Editors can publish. Contributors can only draft.</p>
      </header>
      <ul className="team-list">
        {team.map(([name, initials, role]) => (
          <li key={name}>
            <Profile name={name} avatar={<Avatar size="sm">{initials}</Avatar>} />
            <Select data-size="sm" aria-label={'Role for ' + name} defaultValue={role}>
              <option>Editor</option>
              <option>Contributor</option>
            </Select>
          </li>
        ))}
      </ul>
      <footer>
        <Button variant="secondary">
          <Icon name="plus" /> Invite someone
        </Button>
      </footer>
    </div>
  );
}

function Publishing() {
  const id = useId();
  const [scheduled, setScheduled] = useState(true);
  return (
    <form className="pattern-panel screen" onSubmit={(event) => event.preventDefault()}>
      <header>
        <h3>Publishing</h3>
        <p>Applies to the winter issue.</p>
      </header>
      <label className="setting">
        <span>
          Publish on a schedule
          <small>Stories go live without a final check.</small>
        </span>
        <Switch
          name="scheduled"
          checked={scheduled}
          onChange={(event) => setScheduled(event.currentTarget.checked)}
        />
      </label>
      <Field>
        <label htmlFor={id + '-time'}>Time of day</label>
        <Input
          id={id + '-time'}
          name="time"
          type="time"
          defaultValue="07:30"
          disabled={!scheduled}
        />
      </Field>
      <label className="setting">
        <span>
          Notify the editor
          <small>One email for each published story.</small>
        </span>
        <Switch name="notify" defaultChecked />
      </label>
      <footer>
        <Button type="submit">Save</Button>
        <Button type="reset" variant="ghost">
          Cancel
        </Button>
      </footer>
    </form>
  );
}
