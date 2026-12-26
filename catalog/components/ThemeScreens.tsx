import { useId, useState, type ReactNode } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import {
  AlertDialog,
  Avatar,
  Badge,
  Button,
  Callout,
  Card,
  Chart,
  Checkbox,
  CheckboxGroup,
  Description,
  FormField,
  Heading,
  Icon,
  Input,
  Item,
  ItemList,
  Pagination,
  Progress,
  Segmented,
  SelectMenu,
  SettingsRow,
  Slider,
  Stat,
  Switch,
  Table,
  Tabs,
  Text,
  Textarea,
  Timeline,
  TimelineItem,
} from 'formafui/react';

/*
  The screens a theme is judged on: sheets on a canvas, and nothing in a sheet that has a frame of
  its own. They are made of the library alone, so everything that differs from one theme to the next
  comes from the theme.
*/

function Head({ title, text, children }: { title: string; text: ReactNode; children: ReactNode }) {
  return (
    <header className="screen-head">
      <div>
        <Heading level={3} size="lg">
          {title}
        </Heading>
        <Text size="sm" tone="muted">
          {text}
        </Text>
      </div>
      <div className="screen-actions">{children}</div>
    </header>
  );
}

/** The title of a sheet, or of a part of one. */
function Title({ children, text }: { children: ReactNode; text?: ReactNode }) {
  return (
    <div className="screen-title">
      <Heading level={4} size="sm">
        {children}
      </Heading>
      {text && (
        <Text size="sm" tone="muted">
          {text}
        </Text>
      )}
    </div>
  );
}

const web = [22, 12, 8, 24, 78, 92, 104, 96, 70, 84, 118, 126, 48];
const letter = [4, 2, 2, 30, 96, 54, 30, 22, 16, 18, 34, 28, 10];
const sources = {
  all: { label: 'All', hours: web.map((count, index) => count + letter[index]), minutes: '4.1' },
  web: { label: 'Web', hours: web, minutes: '4.6' },
  letter: { label: 'Letter', hours: letter, minutes: '2.8' },
};
type Source = keyof typeof sources;
const clock = (index: number) => String(index * 2).padStart(2, '0') + ':00';

/** What an editor looks at in the morning: three figures, one curve and the letter of the week. */
function Today() {
  const [source, setSource] = useState<Source>('all');
  const [saved, setSaved] = useState(false);
  const { hours, minutes } = sources[source];
  const best = hours.indexOf(Math.max(...hours));
  const total = hours.reduce((sum, count) => sum + count, 0);
  return (
    <div className="screen-pair">
      <Head title="Today" text="Island Journal, issue 14">
        <Segmented
          legend="Readers from"
          hideLegend
          size="sm"
          value={source}
          onValueChange={(value) => setSource(value as Source)}
          options={Object.entries(sources).map(([value, { label }]) => ({ value, label }))}
        />
      </Head>
      <Card className="screen-sheet">
        <div className="screen-stats">
          <Stat label="Readers" value={total.toLocaleString('en-US')} help="Since midnight" />
          <Stat label="Busiest hour" value={clock(best)} help={hours[best] + ' readers'} />
          <Stat label="Time on a story" value={minutes} unit="min" help="Half stay longer" />
        </div>
        <Chart
          title="Readers through the day"
          variant="area"
          labelHeading="Time"
          valueHeading="Readers"
          values="none"
          data={hours.map((value, index) => ({ label: clock(index), value }))}
        />
      </Card>
      <div className="screen-side">
        <Card className="screen-sheet">
          <form
            className="screen-form"
            onSubmit={(event) => {
              event.preventDefault();
              setSaved(true);
            }}
            onChange={() => setSaved(false)}
          >
            <Title text={saved ? 'Saved. It leaves on Sunday.' : 'Goes to 2,140 people.'}>
              Sunday letter
            </Title>
            <FormField label="Subject">
              <Input defaultValue="High water, black sand" autoComplete="off" />
            </FormField>
            <FormField label="Leaves at">
              <SelectMenu
                search="never"
                defaultValue="8"
                options={[
                  { value: '7', label: 'Sunday, 07:00' },
                  { value: '8', label: 'Sunday, 08:00' },
                  { value: '9', label: 'Sunday, 09:00' },
                ]}
              />
            </FormField>
            <Slider label="Stories in it" min={3} max={12} defaultValue={7} />
            <SettingsRow>
              <span>Add the tide table</span>
              <Switch defaultChecked />
            </SettingsRow>
            <div className="screen-actions">
              <Button type="submit">Save letter</Button>
              <Button type="reset" variant="ghost">
                Undo
              </Button>
            </div>
          </form>
        </Card>
        <Card className="screen-sheet screen-form">
          <Title text="11 of 14 stories are ready.">Issue 14</Title>
          <Progress aria-label="Stories ready" max={14} value={11} />
        </Card>
      </div>
    </div>
  );
}

function StoryForm() {
  const [title, setTitle] = useState('Tide tables');
  return (
    <div className="screen-fields">
      <FormField
        label="Headline"
        data-wide=""
        error={title.trim() ? undefined : 'Write a headline.'}
      >
        <Input
          value={title}
          autoComplete="off"
          onChange={(event) => setTitle(event.target.value)}
        />
      </FormField>
      <FormField label="Section">
        <SelectMenu
          search="never"
          defaultValue="field-notes"
          options={[
            { value: 'field-notes', label: 'Field notes' },
            { value: 'dispatches', label: 'Dispatches' },
            { value: 'culture', label: 'Culture' },
          ]}
        />
      </FormField>
      <FormField label="Length" hint="In words, without captions.">
        <Input inputMode="numeric" defaultValue="1,200" autoComplete="off" />
      </FormField>
      <FormField label="Summary" data-wide="">
        <Textarea
          rows={3}
          defaultValue="How a harbor keeps time when the clock and the water disagree."
        />
      </FormField>
    </div>
  );
}

/** One story on its way into the magazine: a form, a list of checks and two buttons. */
function Story() {
  return (
    <div className="screen-pair">
      <Head title="Tide tables" text="Rui Melo, due November 14">
        <Button variant="ghost">Preview</Button>
        <Button>Publish</Button>
      </Head>
      <Card className="screen-sheet">
        <Tabs
          label="Story"
          items={[
            { value: 'text', label: 'Story', content: <StoryForm /> },
            {
              value: 'photos',
              label: 'Photos',
              content: (
                <ItemList>
                  <Item description="Marta Rocha, cleared" trailing={<Badge>Cover</Badge>}>
                    The quay at low water
                  </Item>
                  <Item description="Marta Rocha, cleared">A gauge from 1911</Item>
                  <Item description="Leonor Melo, waiting for a release">The harbor pilot</Item>
                </ItemList>
              ),
            },
            {
              value: 'history',
              label: 'History',
              content: (
                <Timeline>
                  <TimelineItem state="current" heading="Ana asked for a shorter opening">
                    <Description>Yesterday at 16:40</Description>
                  </TimelineItem>
                  <TimelineItem state="complete" heading="Rui sent the second draft">
                    <Description>Tuesday at 09:12</Description>
                  </TimelineItem>
                </Timeline>
              ),
            },
          ]}
        />
      </Card>
      <div className="screen-side">
        <Card className="screen-sheet screen-form">
          <CheckboxGroup
            legend="Before it goes out"
            defaultValue={['facts', 'photos']}
            options={[
              { value: 'facts', label: 'Facts checked' },
              { value: 'photos', label: 'Photographs cleared' },
              { value: 'translation', label: 'Translation ready' },
            ]}
          />
          <SettingsRow>
            <span>On the front page</span>
            <Switch defaultChecked />
          </SettingsRow>
        </Card>
      </div>
    </div>
  );
}

const stories = [
  {
    title: 'Working the black sand',
    writer: 'Ana Freitas',
    tone: 'sage',
    status: 'published',
    due: 'Nov 2',
  },
  { title: 'Tide tables', writer: 'Rui Melo', tone: 'iris', status: 'review', due: 'Nov 14' },
  { title: 'A walking map', writer: 'João Costa', tone: 'ochre', status: 'draft', due: 'Nov 21' },
  {
    title: 'Seven months in the cheese cellar',
    writer: 'Marta Rocha',
    tone: 'sage',
    status: 'draft',
    due: 'Nov 28',
  },
  { title: 'Harbor notes', writer: 'Leonor Melo', tone: 'iris', status: 'late', due: 'Nov 9' },
] as const;
const statuses = {
  published: { label: 'Live', variant: 'success' },
  review: { label: 'Review', variant: 'warning' },
  draft: { label: 'Draft', variant: undefined },
  late: { label: 'Late', variant: 'danger' },
} as const;
const initials = (name: string) => name.replace(/[^A-Z]/g, '');

/** The list everyone keeps open: filters, a table with chosen rows, and its pages. */
function Desk() {
  const [show, setShow] = useState('all');
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<string[]>(['Tide tables']);
  const words = text.trim().toLowerCase();
  const found = stories.filter(
    ({ title, writer, status }) =>
      (show === 'all' || (show === 'draft' ? status === 'draft' : status === 'published')) &&
      (title + ' ' + writer).toLowerCase().includes(words),
  );
  const picked = found.filter(({ title }) => chosen.includes(title));
  const all = found.length > 0 && picked.length === found.length;
  return (
    <div>
      <Head title="Stories" text="Issue 14, four still open">
        <Button>
          <Plus aria-hidden="true" /> New story
        </Button>
      </Head>
      <Card className="screen-sheet screen-list">
        <div className="screen-tools">
          <Segmented
            legend="Show"
            hideLegend
            size="sm"
            value={show}
            onValueChange={setShow}
            options={[
              { value: 'all', label: 'All' },
              { value: 'draft', label: 'Drafts' },
              { value: 'published', label: 'Live' },
            ]}
          />
          <div className="screen-search">
            <Search aria-hidden="true" />
            <Input
              type="search"
              aria-label="Find a story"
              placeholder="Find a story"
              autoComplete="off"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </div>
        </div>
        <Table appearance="frameless">
          <caption className="visually-hidden">Stories in issue 14</caption>
          <thead>
            <tr>
              <th scope="col">
                <Checkbox
                  aria-label="Choose all stories"
                  checked={all}
                  indeterminate={picked.length > 0 && !all}
                  onChange={() => setChosen(all ? [] : found.map(({ title }) => title))}
                />
              </th>
              <th scope="col">Story</th>
              <th scope="col" data-extra="">
                Writer
              </th>
              <th scope="col">Status</th>
              <th scope="col" data-numeric="" data-extra="">
                Due
              </th>
            </tr>
          </thead>
          <tbody>
            {found.map(({ title, writer, tone, status, due }) => (
              <tr key={title} aria-selected={chosen.includes(title)}>
                <td>
                  <Checkbox
                    aria-label={'Choose ' + title}
                    checked={chosen.includes(title)}
                    onChange={() =>
                      setChosen((now) =>
                        now.includes(title) ? now.filter((one) => one !== title) : [...now, title],
                      )
                    }
                  />
                </td>
                <th scope="row">{title}</th>
                <td data-extra="">
                  <span className="screen-writer">
                    <Avatar size="sm" tone={tone} aria-hidden="true">
                      {initials(writer)}
                    </Avatar>
                    {writer}
                  </span>
                </td>
                <td>
                  <Badge variant={statuses[status].variant} dot appearance="frameless">
                    {statuses[status].label}
                  </Badge>
                </td>
                <td data-numeric="" data-extra="">
                  {due}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
        {!found.length && (
          <Text size="sm" tone="muted">
            No story matches. Show all, or clear the search.
          </Text>
        )}
        <footer className="screen-foot">
          <Text size="sm" tone="muted">
            {picked.length ? picked.length + ' chosen' : found.length + ' stories'}
          </Text>
          <Pagination
            label="Pages of stories"
            pages={[1, 2, 3].map((page) => ({ href: '/themes/', label: String(page) }))}
            onClick={(event) => event.preventDefault()}
          />
        </footer>
      </Card>
    </div>
  );
}

const orders = ['Newest first', 'Due soonest', 'Longest first'];

/** What floats, and what speaks up: a menu, a message, a question and the four status colors. */
function Messages() {
  const id = useId();
  const [order, setOrder] = useState(orders[0]);
  return (
    <div className="screen-pair">
      <Head title="Messages" text="Four since yesterday">
        <Button variant="ghost">Mark all as read</Button>
      </Head>
      <div className="screen-notes">
        <Callout tone="warning" icon={<Icon name="clock" />} heading="The window closes today">
          Two drafts need a second read.
        </Callout>
        <Callout
          tone="danger"
          icon={<Icon name="triangle-alert" />}
          heading="One photo is too small"
        >
          It needs 2,400 pixels for the cover.
        </Callout>
        <Callout tone="success" icon={<Icon name="check" />} heading="Issue 13 is out">
          All fourteen stories went live.
        </Callout>
        <Callout tone="info" icon={<Icon name="info" />} heading="The press moved to Friday">
          Corrections are open one day longer.
        </Callout>
      </div>
      <div className="screen-side">
        <div className="screen-layer">
          <Button variant="secondary" aria-describedby={id}>
            {order} <Icon name="chevron-down" size="sm" />
          </Button>
          <span id={id} hidden>
            The menu below stays open as a sample.
          </span>
          <div data-fui="dropdown">
            <div data-part="panel" data-open="">
              {orders.map((name) => (
                <button type="button" key={name} onClick={() => setOrder(name)}>
                  <Check aria-hidden="true" data-off={order === name ? undefined : ''} /> {name}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div data-fui="toast">
          <Icon name="check" />
          <div data-part="content">Draft saved to this device.</div>
        </div>
        <Card className="screen-sheet screen-form">
          <Title text="It leaves the active list. You can bring it back.">Archive issue 12?</Title>
          <div className="screen-actions">
            <AlertDialog
              id={'archive' + id}
              tone="danger"
              trigger="Archive"
              triggerProps={{ variant: 'danger' }}
              title="Archive issue 12?"
              description="It leaves the active list. You can bring it back from the archive."
              confirmLabel="Archive issue"
              cancelLabel="Keep it"
            />
            <Button variant="ghost">Keep it</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

export const screens = [
  { id: 'today', name: 'Today', Screen: Today },
  { id: 'story', name: 'Story', Screen: Story },
  { id: 'desk', name: 'Desk', Screen: Desk },
  { id: 'messages', name: 'Messages', Screen: Messages },
] as const;
export type ScreenId = (typeof screens)[number]['id'];
