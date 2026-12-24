import type { ReactNode } from 'react';
import {
  Accordion,
  Autocomplete,
  Avatar,
  Badge,
  Brand,
  Breadcrumbs,
  Button,
  Calendar,
  Callout,
  Card,
  CardBody,
  CardFooter,
  CardTitle,
  Carousel,
  Chart,
  Checkbox,
  Cluster,
  ColorPicker,
  Composer,
  DatePicker,
  DatetimePicker,
  Description,
  Field,
  FileUpload,
  Flag,
  Heading,
  Icon,
  Input,
  Item,
  Kanban,
  Navbar,
  OtpInput,
  Pagination,
  PhoneInput,
  Pillbox,
  Profile,
  Progress,
  Radio,
  Select,
  Separator,
  Skeleton,
  Slider,
  Stack,
  Switch,
  Table,
  Tabs,
  Text,
  Textarea,
  TimePicker,
  Timeline,
  TimelineItem,
  Toggle,
} from '@forma-ui/react';
import type { EntryId } from '../registry';
import flores from '../../examples/html/art/flores.webp';
import vineyard from '../../examples/html/art/vineyard.webp';
import { workspaceThumbs } from './thumbs/workspace';
import { inputsThumbs } from './thumbs/inputs';
import { insightsThumbs } from './thumbs/insights';
import { surfacesThumbs } from './thumbs/surfaces';

/** Specimens are inert, so links inside them are never followed. */
const nowhere = '#/overview';

/*
  Overlays appear as the open surface alone. The editor is plain markup as well, because mounting
  the component would download its document engine for a picture.
*/
const thumbs: Record<Exclude<EntryId, 'filter-bar' | 'file-picker'>, ReactNode> = {
  ...workspaceThumbs,
  ...inputsThumbs,
  ...insightsThumbs,
  ...surfacesThumbs,
  accordion: (
    <Accordion
      defaultValue="credits"
      items={[
        {
          value: 'credits',
          title: 'Image credits',
          content: 'Name the photographer and the license.',
        },
        { value: 'dates', title: 'Publication dates', content: '' },
        { value: 'rights', title: 'Translation rights', content: '' },
      ]}
    />
  ),
  autocomplete: (
    <Autocomplete
      label="Arrival airport"
      defaultValue="Ponta Delgada"
      suggestions={['Ponta Delgada', 'Horta']}
    />
  ),
  avatar: (
    <Cluster>
      <Avatar size="lg">AF</Avatar>
      <Avatar size="lg" data-shape="rounded">
        RM
      </Avatar>
      <Avatar size="lg">
        <Icon name="user" />
      </Avatar>
    </Cluster>
  ),
  badge: (
    <Cluster>
      <Badge variant="success" data-dot="">
        Published
      </Badge>
      <Badge variant="warning" data-dot="">
        In review
      </Badge>
      <Badge>Draft</Badge>
    </Cluster>
  ),
  brand: (
    <Brand href={nowhere} mark={<Icon name="layers" />}>
      Edition
    </Brand>
  ),
  breadcrumbs: (
    <Breadcrumbs
      items={[
        { label: 'Desk', href: nowhere },
        { label: 'Published', href: nowhere },
        { label: 'Island guide' },
      ]}
    />
  ),
  button: (
    <Cluster>
      <Button>Publish</Button>
      <Button variant="secondary">Save draft</Button>
    </Cluster>
  ),
  calendar: <Calendar label="Edition date" defaultValue="2026-11-25" />,
  callout: (
    <Callout tone="warning" heading="Review closes today" icon={<Icon name="clock" />}>
      Two drafts are waiting.
    </Callout>
  ),
  card: (
    <Card data-layout="panel">
      <CardBody>
        <CardTitle>Harbor notes</CardTitle>
        <Description>A field guide to the working waterfront.</Description>
      </CardBody>
      <CardFooter>
        <Badge variant="success" data-dot="">
          Published
        </Badge>
      </CardFooter>
    </Card>
  ),
  carousel: (
    <Carousel
      label="Collections"
      slides={[
        { id: 'flores', image: flores, title: 'The highlands of Flores', detail: 'Walking maps' },
        { id: 'pico', image: vineyard, title: 'Pico vineyards', detail: 'Field notes' },
      ].map(({ id, image, title, detail }) => ({
        id,
        content: (
          <figure data-part="photograph">
            <img src={image} alt="" width={560} height={340} loading="lazy" />
            <figcaption>
              <strong>{title}</strong>
              <small>{detail}</small>
            </figcaption>
          </figure>
        ),
      }))}
    />
  ),
  chart: (
    <Chart
      title="Weekly readership"
      variant="area"
      data={[
        ['Mon', 640],
        ['Tue', 820],
        ['Wed', 730],
        ['Thu', 940],
        ['Fri', 1120],
        ['Sat', 1060],
      ].map(([label, value]) => ({ label: String(label), value: Number(value) }))}
    />
  ),
  checkbox: (
    <div className="specimen-choices">
      <label>
        <Checkbox defaultChecked /> Byline checked
      </label>
      <label>
        <Checkbox /> Proof approved
      </label>
    </div>
  ),
  'color-picker': (
    <ColorPicker
      label="Print ink"
      defaultValue="#294943"
      swatches={[
        { label: 'Pine', value: '#294943' },
        { label: 'Sienna', value: '#944e38' },
        { label: 'Ochre', value: '#977422' },
        { label: 'Slate', value: '#4a5a78' },
      ]}
    />
  ),
  command: (
    <div data-ui="command" data-inline="true">
      <div data-part="palette">
        <div data-part="search">
          <input type="search" data-ui="input" placeholder="Find a command…" />
        </div>
        <div data-part="actions">
          <button type="button" data-command="draft" data-active="">
            Start a new draft
          </button>
          <button type="button" data-command="assign">
            Assign a reviewer
          </button>
          <button type="button" data-command="archive">
            Open the archive
          </button>
        </div>
      </div>
    </div>
  ),
  composer: (
    <Composer
      label="Note"
      hideLabel
      placeholder="Write a note to the editor…"
      rows={3}
      attachments={{ name: 'files', label: 'Attach files' }}
      clearLabel={false}
      sendIcon={<Icon name="send" />}
    />
  ),
  context: (
    <div data-ui="context">
      <div data-part="surface" data-open="">
        <button type="button" role="menuitem">
          Open story
        </button>
        <button type="button" role="menuitem">
          Duplicate
        </button>
        <button type="button" role="menuitem">
          Copy link
        </button>
        <button type="button" role="menuitem">
          Archive
        </button>
      </div>
    </div>
  ),
  'date-picker': <DatePicker label="Activity date" defaultValue="2027-04-01" />,
  'datetime-picker': <DatetimePicker label="Release at" defaultValue="2027-05-12T09:00" />,
  dialog: (
    <Card data-layout="panel">
      <CardBody>
        <CardTitle>Archive this issue?</CardTitle>
        <Description>It leaves the active list.</Description>
        <Cluster align="end" className="specimen-actions">
          <Button size="sm" variant="secondary">
            Cancel
          </Button>
          <Button size="sm" variant="danger">
            Archive
          </Button>
        </Cluster>
      </CardBody>
    </Card>
  ),
  dropdown: (
    <div data-ui="dropdown">
      <div className="specimen-open">
        <Button variant="secondary">
          Stories <Icon name="chevron-down" />
        </Button>
      </div>
      <div data-part="panel" data-open="">
        <button type="button">Published</button>
        <button type="button">Drafts</button>
        <button type="button">Archive</button>
      </div>
    </div>
  ),
  editor: (
    <div data-ui="editor" data-ready="">
      <div data-part="toolbar">
        <button type="button" data-format="bold" aria-label="Bold">
          B
        </button>
        <button type="button" data-format="italic" aria-label="Italic">
          I
        </button>
        <button type="button" data-format="heading" aria-label="Heading">
          H2
        </button>
        <button type="button" data-format="list" aria-label="Bullet list">
          • List
        </button>
        <button type="button" data-format="undo" aria-label="Undo">
          ↶
        </button>
        <button type="button" data-format="redo" aria-label="Redo">
          ↷
        </button>
      </div>
      <div data-part="document">
        <h2>Above the caldera</h2>
        <p>
          Morning light reaches the caldera <strong>before the first hikers</strong> arrive. By noon
          the cloud has closed the path again.
        </p>
      </div>
    </div>
  ),
  field: (
    <Field>
      <label>Photo credit</label>
      <Input placeholder="Photographer’s name" />
      <small data-part="hint">Shown below the photograph.</small>
    </Field>
  ),
  'file-upload': <FileUpload label="Cover" dropLabel="Drop a photograph" />,
  flag: (
    <Cluster>
      <Flag country="PT" label="Portugal" size="lg" />
      <Flag country="CA" label="Canada" size="lg" />
      <Flag country="JP" label="Japan" size="lg" />
    </Cluster>
  ),
  heading: (
    <Heading level={4} size="xl">
      Field notes
    </Heading>
  ),
  icon: (
    <div className="specimen-icons">
      {(
        [
          'archive',
          'image',
          'globe',
          'bookmark',
          'calendar',
          'bell',
          'inbox',
          'search',
          'star',
        ] as const
      ).map((name) => (
        <Icon key={name} name={name} size="lg" />
      ))}
    </div>
  ),
  input: <Input defaultValue="Working the black sand" />,
  item: (
    <Item
      href={nowhere}
      leading={<Icon name="file-text" />}
      trailing={<Icon name="chevron-right" />}
      description="Waiting for review"
    >
      Draft stories
    </Item>
  ),
  kanban: (
    <Kanban
      label="Production"
      lanes={[
        { id: 'draft', title: 'Draft' },
        { id: 'review', title: 'In review' },
      ]}
      defaultCards={[
        { id: 'guide', title: 'Coastal field guide', lane: 'draft', meta: 'Travel' },
        { id: 'boats', title: 'The whaleboats race again', lane: 'draft', meta: 'Dispatches' },
        { id: 'tide', title: 'Tide tables', lane: 'review', meta: 'Dispatches' },
      ]}
    />
  ),
  navbar: (
    <Navbar
      label="Desk"
      brand={
        <Brand href={nowhere} mark={<Icon name="layers" />}>
          Edition
        </Brand>
      }
    >
      <a href={nowhere} aria-current="page">
        Desk
      </a>
      <a href={nowhere}>Drafts</a>
      <a href={nowhere}>Issues</a>
    </Navbar>
  ),
  'otp-input': <OtpInput label="Verification code" defaultValue="482" />,
  pagination: (
    <Pagination
      current={2}
      pages={[1, 2, 3, 4].map((page) => ({ href: nowhere + '?page=' + page }))}
    />
  ),
  'phone-input': (
    <PhoneInput
      label="Contact number"
      countries={[{ code: 'PT', label: 'PT', prefix: '+351' }]}
      defaultValue="912 345 678"
    />
  ),
  pillbox: (
    <Pillbox
      label="Sections"
      options={['Arts', 'Places', 'People'].map((label) => ({ label, value: label }))}
      defaultValue={['Arts', 'Places']}
      summary="Add a section"
    />
  ),
  popover: (
    <div data-ui="popover">
      <div data-part="surface" data-open="">
        <Stack>
          <strong>Issue 12, Pico</strong>
          <span>Autumn print edition</span>
          <span>240 copies</span>
        </Stack>
      </div>
    </div>
  ),
  profile: <Profile name="Leonor Melo" detail="Photo editor" avatar={<Avatar>LM</Avatar>} />,
  progress: <Progress max={10} value={7} />,
  radio: (
    <form className="specimen-choices">
      <label>
        <Radio name="specimen-radio" defaultChecked /> Staff photo
      </label>
      <label>
        <Radio name="specimen-radio" /> Licensed image
      </label>
    </form>
  ),
  select: (
    <Select defaultValue="Field notes">
      <option>Field notes</option>
    </Select>
  ),
  separator: (
    <Stack>
      <Text>Edition notes</Text>
      <Separator />
      <Text tone="muted">Volume 04, Atlantic</Text>
    </Stack>
  ),
  skeleton: (
    <div style={{ display: 'flex', gap: '0.875rem', inlineSize: '100%', maxInlineSize: '24rem' }}>
      <Skeleton shape="avatar" />
      <div style={{ display: 'grid', flex: 1, gap: '0.625rem', paddingBlock: '0.25rem' }}>
        <Skeleton style={{ inlineSize: '40%' }} />
        <Skeleton />
        <Skeleton style={{ inlineSize: '72%' }} />
      </div>
    </div>
  ),
  slider: <Slider label="Image quality" unit="%" defaultValue={70} />,
  switch: (
    <Cluster>
      <Switch data-size="lg" defaultChecked />
      <Switch data-size="lg" />
    </Cluster>
  ),
  table: (
    <Table>
      <thead>
        <tr>
          <th scope="col">Story</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Working the black sand</th>
          <td>
            <Badge variant="success" data-dot="">
              Live
            </Badge>
          </td>
        </tr>
        <tr>
          <th scope="row">Tide tables</th>
          <td>
            <Badge data-dot="">Draft</Badge>
          </td>
        </tr>
        <tr>
          <th scope="row">A map of Flores</th>
          <td>
            <Badge data-dot="">Draft</Badge>
          </td>
        </tr>
      </tbody>
    </Table>
  ),
  tabs: (
    <Tabs
      label="Story"
      items={['Details', 'History', 'Team'].map((label) => ({
        value: label,
        label,
        content: null,
      }))}
    />
  ),
  text: (
    <Text>
      The caldera fills with cloud by noon, so walkers <a href={nowhere}>start early</a>. The path
      follows the rim for eight kilometers and drops to the village on the far side.
    </Text>
  ),
  textarea: (
    <Textarea
      rows={3}
      defaultValue="The afternoon ferry brought the first visitors to the harbor."
    />
  ),
  'time-picker': <TimePicker label="Opening time" defaultValue="09:00" />,
  timeline: (
    <Timeline>
      <TimelineItem state="complete" heading="Draft submitted">
        <small>Editor received the story</small>
      </TimelineItem>
      <TimelineItem state="current" heading="Copy review">
        <small>Edits are in progress</small>
      </TimelineItem>
      <TimelineItem state="upcoming" heading="Publication">
        <small>Scheduled for Friday</small>
      </TimelineItem>
    </Timeline>
  ),
  toast: <div data-ui="toast">Draft saved to this device.</div>,
  toggle: (
    <Cluster>
      <Toggle defaultPressed aria-label="Bookmark">
        <Icon name="bookmark" size="sm" />
      </Toggle>
      <Toggle aria-label="Star">
        <Icon name="star" size="sm" />
      </Toggle>
      <Toggle aria-label="Notify">
        <Icon name="bell" size="sm" />
      </Toggle>
    </Cluster>
  ),
  tooltip: (
    <div className="specimen-open">
      <span data-ui="tooltip">
        <span role="tooltip" data-open="">
          Edit introduction
        </span>
      </span>
      <Button variant="secondary" iconOnly aria-label="Edit introduction">
        <Icon name="pencil" />
      </Button>
    </div>
  ),
};

export default function Thumb({ id }: { id: EntryId }) {
  return thumbs[id as keyof typeof thumbs];
}
