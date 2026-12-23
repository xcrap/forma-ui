import { useState, type ReactNode } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Calendar,
  Callout,
  Chart,
  Composer,
  Field,
  Icon,
  Input,
  NumberInput,
  Select,
  Stat,
  Stepper,
  Switch,
  Table,
  Timeline,
  TimelineItem,
} from '@forma-ui/react';
import { entries, type EntryId } from '../registry';

const nameOf = (id: EntryId) => entries.find((entry) => entry.id === id)!.name;

/** One live specimen and, underneath it, where to read about its parts. */
function Specimen({
  parts,
  bare = false,
  flush = false,
  grow = false,
  className = '',
  children,
}: {
  parts: readonly EntryId[];
  /** The component already draws its own surface. */
  bare?: boolean;
  flush?: boolean;
  /** Takes up the slack so every column ends on the same line. */
  grow?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={('specimen ' + className).trim()} data-grow={grow || undefined}>
      <div
        className={bare ? 'specimen-body' : 'specimen-body panel'}
        data-flush={flush || undefined}
      >
        {children}
      </div>
      <div className="specimen-links">
        {parts.map((id) => (
          <a key={id} href={'#/' + id}>
            {nameOf(id)}
          </a>
        ))}
      </div>
    </div>
  );
}

export function Readership() {
  return (
    <Chart
      title={
        <Stat
          label="Weekly readers"
          value="6,190"
          change={{ value: '+12%', direction: 'up', tone: 'success', period: 'vs last week' }}
        />
      }
      variant="area"
      labelHeading="Day"
      valueHeading="Readers"
      data={[
        { label: 'Mon', value: 640 },
        { label: 'Tue', value: 820 },
        { label: 'Wed', value: 730 },
        { label: 'Thu', value: 940 },
        { label: 'Fri', value: 1120 },
        { label: 'Sat', value: 880 },
        { label: 'Sun', value: 1060 },
      ]}
    />
  );
}

const stages = {
  review: { label: 'In review', tone: 'warning' },
  draft: { label: 'Draft', tone: undefined },
  published: { label: 'Published', tone: 'success' },
} as const;

export function StoryForm() {
  const [stage, setStage] = useState<keyof typeof stages>('review');
  return (
    <form
      className="story-form"
      onSubmit={(event) => {
        event.preventDefault();
        setStage('published');
      }}
    >
      <div className="panel-heading">
        <strong>Edit story</strong>
        <span role="status">
          <Badge variant={stages[stage].tone} data-dot="">
            {stages[stage].label}
          </Badge>
        </span>
      </div>
      <Field>
        <label htmlFor="wall-title">Title</label>
        <Input id="wall-title" name="title" defaultValue="Tide tables from the harbor" required />
      </Field>
      <Field>
        <label htmlFor="wall-section">Section</label>
        <Select id="wall-section" name="section" defaultValue="Dispatches">
          <option>Field notes</option>
          <option>Dispatches</option>
          <option>Culture</option>
        </Select>
      </Field>
      <div className="story-actions">
        <Button type="submit" disabled={stage === 'published'}>
          Publish
        </Button>
        <Button variant="secondary" disabled={stage === 'draft'} onClick={() => setStage('draft')}>
          Save draft
        </Button>
      </div>
    </form>
  );
}

const stories = [
  { title: 'Black sand coast', editor: 'Ana Rocha', status: 'Published', tone: 'success' },
  {
    title: 'Tide tables',
    editor: 'Marta Silva',
    status: 'In review',
    tone: 'warning',
  },
  { title: 'Walking Flores', editor: 'João Reis', status: 'Scheduled', tone: 'info' },
  { title: 'Island letterpress', editor: 'Rui Melo', status: 'Draft', tone: undefined },
] as const;
const initials = (name: string) =>
  name
    .split(' ')
    .map((word) => word[0])
    .join('');

function StoryTable() {
  return (
    <Table aria-label="Stories in this issue">
      <thead>
        <tr>
          <th scope="col">Story</th>
          <th scope="col">Editor</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        {stories.map(({ title, editor, status, tone }) => (
          <tr key={title}>
            <th scope="row">{title}</th>
            <td>
              <Avatar size="sm" role="img" aria-label={editor} title={editor}>
                {initials(editor)}
              </Avatar>
            </td>
            <td>
              <Badge variant={tone} data-dot="">
                {status}
              </Badge>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

export function Notifications() {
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

function IssueProgress() {
  return (
    <Stepper
      label="Issue 12"
      current="proof"
      steps={[
        { value: 'edit', label: 'Edit' },
        { value: 'proof', label: 'Proof' },
        { value: 'print', label: 'Print' },
      ]}
    />
  );
}

function today() {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
}

const history = [
  { id: 3, title: 'Cover approved', detail: 'Ana Rocha, 2 hours ago' },
  { id: 2, title: 'Proofs sent to print', detail: 'Marta Silva, yesterday' },
  { id: 1, title: 'Issue 12 opened', detail: 'João Reis, Monday' },
];

export function Wall() {
  const [activity, setActivity] = useState(history);
  return (
    <section className="wall" aria-label="Live examples">
      <div className="wall-column">
        <Specimen parts={['stat', 'chart']} grow>
          <Readership />
        </Specimen>
        <Specimen parts={['input', 'select', 'button']}>
          <StoryForm />
        </Specimen>
        <Specimen parts={['stepper']} className="specimen-extra">
          <IssueProgress />
        </Specimen>
      </div>
      <div className="wall-column">
        <Specimen parts={['table', 'avatar']} flush>
          <StoryTable />
        </Specimen>
        <Specimen parts={['composer']} bare grow>
          <Composer
            label="Note for the editorial desk"
            hideLabel
            placeholder="Write a note for the editorial desk…"
            rows={2}
            maxRows={4}
            attachments={{ name: 'files', label: 'Attach files', multiple: true }}
            clearLabel="Clear draft"
            clearIcon={<Icon name="rotate-ccw" />}
            sendLabel="Send note"
            sendIcon={<Icon name="send" />}
            onSend={(text, _fields, form) => {
              // The newest three keep the column at one height while notes arrive.
              setActivity((items) =>
                [{ id: items[0].id + 1, title: text, detail: 'You, just now' }, ...items].slice(
                  0,
                  3,
                ),
              );
              form.reset();
            }}
          />
        </Specimen>
        <Specimen parts={['switch']}>
          <Notifications />
        </Specimen>
        <Specimen parts={['callout']} bare className="specimen-extra">
          <Callout tone="warning" heading="Review closes today" icon={<Icon name="clock" />}>
            Two drafts still need a second read.{' '}
            <a href="/examples/html/?status=draft">Open drafts</a>
          </Callout>
        </Specimen>
      </div>
      <div className="wall-column specimen-extra">
        <Specimen parts={['calendar']} bare>
          <Calendar label="Edition date" name="edition" defaultValue={today()} />
        </Specimen>
        <Specimen parts={['number-input']}>
          <div className="print-run">
            <label htmlFor="wall-copies">Copies</label>
            <NumberInput
              id="wall-copies"
              name="copies"
              layout="split"
              defaultValue={1200}
              min={0}
              step={50}
            />
          </div>
        </Specimen>
        <Specimen parts={['timeline']} grow>
          <Timeline data-variant="activity" aria-label="Issue activity" aria-live="polite">
            {activity.map(({ id, title, detail }) => (
              <TimelineItem key={id} state="complete" heading={title}>
                <small>{detail}</small>
              </TimelineItem>
            ))}
          </Timeline>
        </Specimen>
      </div>
    </section>
  );
}
