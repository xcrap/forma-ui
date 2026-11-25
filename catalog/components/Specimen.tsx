import { useId, useState, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, FileImage, Search } from 'lucide-react';
import {
  Badge,
  Button,
  Checkbox,
  Field,
  FilePicker,
  FilterBar,
  Input,
  Progress,
  Select,
  Switch,
  Tabs,
} from '@forma-ui/react';
import vineyard from '../../examples/html/art/vineyard.webp';
import harbour from '../../examples/html/art/harbour.webp';
import flores from '../../examples/html/art/flores.webp';
import { QuickTheme } from './QuickTheme';

export function NotificationSettings() {
  return (
    <fieldset data-ui="settings-group">
      <legend>Notifications</legend>
      <label data-ui="settings-row">
        <span>
          <strong>Review requests</strong>
          <small>When a story is assigned to you.</small>
        </span>
        <Switch name="review" defaultChecked />
      </label>
      <label data-ui="settings-row">
        <span>
          <strong>Weekly digest</strong>
          <small>A summary each Friday morning.</small>
        </span>
        <Switch name="digest" />
      </label>
    </fieldset>
  );
}

const proofItems = ['Confirm the byline', 'Credit the photographer', 'Review the final proof'];
export function ProofChecklist() {
  const [checked, setChecked] = useState([true, true, false]);
  const done = checked.filter(Boolean).length;
  return (
    <div className="proof-sheet">
      <fieldset className="proof-items">
        <legend>Before publishing</legend>
        {proofItems.map((item, index) => (
          <label key={item}>
            <Checkbox
              checked={checked[index]}
              onChange={(event) => {
                const value = event.currentTarget.checked;
                setChecked((items) =>
                  items.map((previous, at) => (at === index ? value : previous)),
                );
              }}
            />
            {item}
          </label>
        ))}
      </fieldset>
      <div className="proof-progress">
        <Progress max={checked.length} value={done} aria-label="Proofing progress" />
        <output aria-live="polite">
          {done} of {checked.length}
        </output>
      </div>
    </div>
  );
}

const editions = [
  { island: 'Pico', title: 'Working the black sand', art: vineyard, section: 'Field notes' },
  { island: 'Faial', title: 'Tide tables from the harbour', art: harbour, section: 'Dispatches' },
  { island: 'Flores', title: 'A walking map of Flores', art: flores, section: 'Field notes' },
];
export function EditionSelect() {
  const uid = useId();
  const [island, setIsland] = useState('Pico');
  const edition = editions.find((item) => item.island === island)!;
  return (
    <div className="edition-sheet">
      <Field>
        <label htmlFor={uid}>Island edition</label>
        <Select id={uid} value={island} onChange={(event) => setIsland(event.currentTarget.value)}>
          {editions.map((item) => (
            <option key={item.island}>{item.island}</option>
          ))}
        </Select>
      </Field>
      <div className="edition-story" aria-live="polite">
        <img src={edition.art} alt="" width="48" height="48" />
        <div>
          <small>{edition.section}</small>
          <strong>{edition.title}</strong>
        </div>
      </div>
    </div>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="story-fact">
      <span>{name}</span>
      {children}
    </div>
  );
}
export function StoryTabs() {
  return (
    <Tabs
      className="story-tabs"
      label="Story"
      data-appearance="underline"
      data-size="sm"
      items={[
        {
          value: 'details',
          label: 'Details',
          content: (
            <>
              <Fact name="Status">
                <Badge variant="success" data-dot="">
                  Published
                </Badge>
              </Fact>
              <Fact name="Section">
                <strong>Field notes</strong>
              </Fact>
            </>
          ),
        },
        {
          value: 'history',
          label: 'History',
          content: (
            <>
              <Fact name="Revision 2">
                <strong>Yesterday</strong>
              </Fact>
              <Fact name="Revision 1">
                <strong>12 March</strong>
              </Fact>
            </>
          ),
        },
        {
          value: 'team',
          label: 'Team',
          content: (
            <>
              <Fact name="Editor">
                <strong>Ana Freitas</strong>
              </Fact>
              <Fact name="Photographer">
                <strong>Rui Melo</strong>
              </Fact>
            </>
          ),
        },
      ]}
    />
  );
}

const stages = {
  draft: { label: 'Draft', tone: undefined },
  scheduled: { label: 'Scheduled', tone: 'info' },
  published: { label: 'Published', tone: 'success' },
} as const;
export function PublishActions() {
  const [stage, setStage] = useState<keyof typeof stages>('draft');
  return (
    <div className="publish-sheet">
      <div className="publish-status" role="status">
        <strong>Tide tables from the harbour</strong>
        <Badge variant={stages[stage].tone} data-dot="">
          {stages[stage].label}
        </Badge>
      </div>
      <div className="publish-actions">
        <Button size="sm" disabled={stage === 'published'} onClick={() => setStage('published')}>
          Publish
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={stage === 'scheduled'}
          onClick={() => setStage('scheduled')}
        >
          Schedule
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={stage === 'draft'}
          onClick={() => setStage('draft')}
        >
          Revert
        </Button>
      </div>
    </div>
  );
}

const featured = [
  {
    id: 'switch',
    name: 'Switch',
    hint: 'Settings that save as they change',
    example: <NotificationSettings />,
  },
  {
    id: 'checkbox',
    name: 'Checkbox',
    hint: 'Any combination of options',
    example: <ProofChecklist />,
  },
  { id: 'select', name: 'Select', hint: 'One choice from a list', example: <EditionSelect /> },
  { id: 'tabs', name: 'Tabs', hint: 'Related views in one place', example: <StoryTabs /> },
  { id: 'button', name: 'Button', hint: 'Actions with a clear order', example: <PublishActions /> },
  {
    id: 'tokens',
    name: 'Design tokens',
    hint: 'Retheme the whole library',
    example: <QuickTheme />,
  },
];
export function FeaturedComponents() {
  return (
    <div className="featured-specimens">
      {featured.map(({ id, name, hint, example }) => (
        <article className="featured-cell" key={id}>
          <div className="featured-stage">{example}</div>
          <a className="specimen-caption" href={'#/' + id}>
            <span>
              <strong>{name}</strong>
              <small>{hint}</small>
            </span>
            <ArrowRight aria-hidden="true" />
          </a>
        </article>
      ))}
    </div>
  );
}

export function PatternExamples() {
  return (
    <div className="pattern-examples">
      <article className="pattern-sample">
        <div className="pattern-stage">
          <div className="sample-sheet">
            <div className="sample-title">
              <BookOpen aria-hidden="true" />
              <strong>Find a story</strong>
            </div>
            <FilterBar action="/examples/html/" aria-label="Find stories" className="story-filter">
              <label>
                <span className="visually-hidden">Story title or island</span>
                <Search aria-hidden="true" />
                <Input type="search" name="q" placeholder="Title or island…" />
              </label>
              <Button type="submit">Search</Button>
            </FilterBar>
          </div>
        </div>
        <a className="pattern-caption" href="#/filter-bar">
          <div>
            <h3>Filter bar</h3>
            <p>Search stories and preserve filters in the URL.</p>
          </div>
          <ArrowRight aria-hidden="true" />
        </a>
      </article>
      <article className="pattern-sample">
        <div className="pattern-stage">
          <div className="sample-sheet">
            <div className="sample-title">
              <FileImage aria-hidden="true" />
              <strong>Photo attachments</strong>
            </div>
            <FilePicker label="Story photos" name="photos" multiple accept="image/*" />
          </div>
        </div>
        <a className="pattern-caption" href="#/file-picker">
          <div>
            <h3>File picker</h3>
            <p>Select photos and inspect the list of attachments.</p>
          </div>
          <ArrowRight aria-hidden="true" />
        </a>
      </article>
    </div>
  );
}

export function DeskFeature() {
  return (
    <a className="desk-feature" href="/examples/html/">
      <img src={vineyard} width="560" height="270" alt="" />
      <div>
        <Badge>Plain HTML example</Badge>
        <h2>Island Journal</h2>
        <p>Review stories, filter the register and prepare a new draft.</p>
        <span>
          Open editorial desk <ArrowUpRight aria-hidden="true" />
        </span>
      </div>
    </a>
  );
}
