// One of every component, with as many of its parts as fit, for control-customize.mjs. Every word that
// an application would write starts with "~", so any other word is one the library says by itself.
// A scene with a second argument is one of a component that takes `parts`.
import * as F from 'formafui/react';

const { Avatar, Button, Checkbox, CheckboxOption, Icon, Input, Radio } = F;
const icon = <Icon name="star" />;
const day = '2026-06-10';
const picture = (
  <img alt="~Harbor" src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=" width="80" />
);
const rows = [
  { value: 'one', label: '~One', icon, trailing: '~5', shortcut: '~1', description: '~First' },
  {
    value: 'two',
    label: '~Two',
    group: '~More',
    separator: true,
    items: [{ value: 'a', label: '~In' }],
  },
  { value: 'three', label: '~Three', href: '#three', group: '~More' },
];
const presets = [{ label: '~Today', value: day }];

export const scenes = {
  'action-bar': (own, parts) => (
    <F.ActionBar
      {...own}
      parts={parts}
      message="~Unsaved"
      detail="~Two fields"
      dismissLabel="~Close"
    >
      <Button>~Save</Button>
    </F.ActionBar>
  ),
  button: (own) => (
    <Button {...own} count={2}>
      ~Save
    </Button>
  ),
  badge: (own) => (
    <F.Badge {...own} dot>
      ~Draft
    </F.Badge>
  ),
  switch: (own) => <F.Switch {...own} aria-label="~Updates" />,
  input: (own) => <Input {...own} aria-label="~Name" />,
  tabs: (own, parts) => (
    <F.Tabs
      {...own}
      parts={parts}
      label="~Views"
      items={[
        { value: 'a', label: '~Draft', content: '~Words', count: 2, closable: true },
        { value: 'b', label: '~History', content: '~Versions' },
      ]}
    />
  ),
  avatar: (own) => <Avatar {...own}>~A</Avatar>,
  dialog: (own, parts) => (
    <F.Dialog {...own} parts={parts} title="~Review" description="~Two" trigger="~Open">
      <F.DialogBody>~Text</F.DialogBody>
      <F.DialogFooter>~End</F.DialogFooter>
    </F.Dialog>
  ),
  checkbox: (own) => <Checkbox {...own} aria-label="~Agree" />,
  progress: (own, parts) => (
    <F.Progress {...own} parts={parts} label="~Upload" showValue max={100} value={40} />
  ),
  dropdown: (own, parts) => <F.Dropdown {...own} parts={parts} label="~Actions" items={rows} />,
  select: (own, parts) => (
    <>
      <F.SelectMenu
        {...own}
        parts={parts}
        label="~City"
        clearable
        options={[
          { value: 'h', label: '~Horta', description: '~Faial', group: '~Azores' },
          { value: 'l', label: '~Lisbon' },
        ]}
        defaultValue="h"
      />
      <F.SelectMenu label="~Town" options={[{ value: 'f', label: '~Flores' }]} />
    </>
  ),
  card: (own) => (
    <F.Card {...own} layout="panel">
      <img alt="" data-part="cover" />
      <F.CardHeader>
        <F.CardTitle>~Title</F.CardTitle>
        <F.Description>~Text</F.Description>
      </F.CardHeader>
      <F.CardBody>~Text</F.CardBody>
      <F.CardFooter>~End</F.CardFooter>
    </F.Card>
  ),
  accordion: (own, parts) => (
    <F.Accordion
      {...own}
      parts={parts}
      items={[
        { value: 'a', title: '~Delivery', content: '~Two days' },
        { value: 'b', title: '~Returns', content: '~Thirty days', description: '~Free', icon },
      ]}
    />
  ),
  field: (own, parts) => (
    <F.FormField
      {...own}
      parts={parts}
      label="~Name"
      hint="~As printed"
      error="~Missing"
      optional
      required
      showCount
    >
      <Input />
    </F.FormField>
  ),
  textarea: (own) => <F.Textarea {...own} aria-label="~Notes" />,
  toast: (own) => <F.ToastRegion {...own} />,
  table: (own, parts) => (
    <F.TableFrame
      parts={parts}
      title="~Stories"
      description="~In June"
      actions={<Button>~Add</Button>}
      toolbar="~Tools"
      selection="~Chosen"
      footer="~End"
    >
      <F.TableScroll>
        <F.Table {...own}>
          <thead>
            <tr>
              <F.TableSortHeader>~Title</F.TableSortHeader>
            </tr>
          </thead>
          <tbody>
            <F.TableEmpty columns={1} title="~None">
              ~Yet
            </F.TableEmpty>
          </tbody>
        </F.Table>
      </F.TableScroll>
    </F.TableFrame>
  ),
  separator: (own) => <F.Separator {...own} />,
  'filter-bar': (own, parts) => (
    <F.FilterBar {...own} aria-label="~Stories">
      <Input aria-label="~Find" name="q" />
      <F.MoreFilters parts={parts}>
        <Input aria-label="~From" name="from" />
      </F.MoreFilters>
    </F.FilterBar>
  ),
  'file-picker': (own, parts) => (
    <F.FilePicker {...own} parts={parts} label="~Cover" hint="~JPEG" />
  ),
  autocomplete: (own, parts) => (
    <F.Autocomplete
      {...own}
      parts={parts}
      label="~Island"
      suggestions={[{ value: '~pico', label: '~Pico' }, '~faial']}
    />
  ),
  calendar: (own, parts) => (
    <F.Calendar
      {...own}
      parts={parts}
      label="~From"
      defaultValue={day}
      end={{ label: '~To' }}
      presets={presets}
    />
  ),
  'date-picker': (own, parts) => (
    <F.DatePicker {...own} parts={parts} label="~Date" defaultValue={day} presets={presets} />
  ),
  'datetime-picker': (own, parts) => (
    <F.DatetimePicker
      {...own}
      parts={parts}
      label="~Start"
      defaultValue={day + 'T10:00'}
      presets={[{ label: '~Noon', value: day + 'T12:00' }]}
    />
  ),
  'time-picker': (own, parts) => (
    <F.TimePicker
      {...own}
      parts={parts}
      label="~Time"
      defaultValue="10:00"
      presets={[{ label: '~Noon', value: '12:00' }]}
    />
  ),
  wheel: (own, parts) => (
    <F.Wheel {...own} parts={parts} legend="~Bake for">
      <F.WheelColumn parts={parts} label="~Hours" unit="~h" sign="~:" defaultValue="1">
        <option>1</option>
        <option>2</option>
      </F.WheelColumn>
    </F.Wheel>
  ),
  'color-picker': (own, parts) => (
    <F.ColorPicker
      {...own}
      parts={parts}
      label="~Color"
      swatches={[{ value: '#196652', label: '~Green' }]}
      mixer="expanded"
    />
  ),
  'otp-input': (own, parts) => <F.OtpInput {...own} parts={parts} label="~Code" />,
  'phone-input': (own, parts) => (
    <F.PhoneInput
      {...own}
      parts={parts}
      label="~Phone"
      countries={[{ code: 'PT', label: '~Portugal', prefix: '+351' }]}
    />
  ),
  pillbox: (own, parts) => (
    <F.Pillbox
      {...own}
      parts={parts}
      label="~Topics"
      name="topics"
      maxSelections={2}
      defaultValue={['sea']}
      options={[
        { value: 'sea', label: '~Sea' },
        { value: 'food', label: '~Food' },
      ]}
    />
  ),
  signature: (own, parts) => (
    <F.Signature
      {...own}
      parts={parts}
      label="~Signature"
      defaultValue="~Ana"
      details="~March"
      actions={<button type="button">~Agree</button>}
    />
  ),
  'tags-input': (own, parts) => (
    <F.TagsInput
      {...own}
      parts={parts}
      label="~Keywords"
      limit={4}
      clearable
      defaultValue={['~sea']}
      suggestions={['~sea', '~food']}
    />
  ),
  'file-upload': (own, parts) => (
    <F.FileUpload {...own} parts={parts} label="~Photos" hint="~JPEG" multiple />
  ),
  carousel: (own, parts) => (
    <F.Carousel
      {...own}
      parts={parts}
      label="~Photos"
      indicators
      slides={[
        { id: 'a', content: '~A', label: '~Pier' },
        { id: 'b', content: '~B', label: '~Boat' },
      ]}
    />
  ),
  chart: (own, parts) => (
    <F.Chart
      {...own}
      parts={parts}
      title="~Visits"
      series={['~Web', '~Print']}
      data={[
        { label: '~May', values: [3, 5] },
        { label: '~June', values: [4, 2] },
      ]}
    />
  ),
  command: (own, parts) => (
    <F.CommandPalette
      {...own}
      parts={parts}
      label="~Find"
      trigger="~Search"
      items={[...rows, { value: 'four', label: '~Four', icon: <F.Badge dot /> }]}
    />
  ),
  context: (own, parts) => (
    <F.ContextMenu {...own} parts={parts} label="~Story" trigger="~Menu" items={rows}>
      <p>~Target</p>
    </F.ContextMenu>
  ),
  composer: (own, parts) => (
    <F.Composer
      {...own}
      parts={parts}
      label="~Reply"
      header="~To Ana"
      footer="~Hint"
      attachments={{ name: 'files', label: '~Attach' }}
    />
  ),
  'work-steps': (own, parts) => (
    <F.WorkSteps
      {...own}
      parts={parts}
      state="waiting"
      label="~Worked"
      steps={[
        { id: 1, label: '~Read it', detail: '~3 pages', state: 'done' },
        { id: 2, label: '~Send it?', state: 'waiting' },
      ]}
      ask={<Button type="submit">~Send</Button>}
      answer={
        <p>
          ~Ready
          <F.SourceMark parts={parts} count={1} name="~Book" href="#b" content="~Page 3" />
        </p>
      }
    />
  ),
  editor: (own, parts) => (
    <F.Editor
      {...own}
      parts={parts}
      maxLength={400}
      label="~Story"
      defaultText="~Once"
      name="story"
      wordCount
      tools={[
        ...['bold', 'italic', 'code', 'heading', 'paragraph', 'list', 'ordered', 'quote', 'lift'],
        ...['undo', 'redo'],
      ]}
    />
  ),
  'week-planner': (own, parts) => (
    <F.WeekPlanner
      {...own}
      parts={parts}
      label="~Week"
      day="2027-03-10"
      kinds={['~Work']}
      notes={{ '2027-03-10': '~Holiday' }}
      defaultEvents={[
        { id: '1', name: '~Proofs', day: '2027-03-10', start: '09:00', end: '11:00', kind: 1 },
      ]}
    />
  ),
  kanban: (own, parts) => (
    <F.Kanban
      {...own}
      parts={parts}
      label="~Desk"
      reorderable
      lanes={[
        { id: 'a', title: '~Draft', description: '~New', footer: '~Add' },
        { id: 'b', title: '~Ready' },
      ]}
      defaultCards={[
        { id: '1', title: '~Tides', lane: 'a', meta: '~Rui', details: '~Brief', footer: '~Sea' },
        { id: '2', title: '~Pico', lane: 'a' },
      ]}
    />
  ),
  gallery: (own, parts) => (
    <F.Gallery
      {...own}
      parts={parts}
      label="~Album"
      viewer
      sortable
      selectable
      items={[
        {
          value: 'a',
          src: picture.props.src,
          full: picture.props.src,
          title: '~Harbor',
          description: '~At six',
          over: '~New',
          actions: <Button>~Edit</Button>,
        },
        { value: 'b', title: '~Pico', href: '#pico' },
        {
          value: 'c',
          kind: 'video',
          src: picture.props.src,
          full: '/examples/html/art/crossing.webm',
          duration: 6,
          title: '~Crossing',
        },
      ]}
      empty="~Nothing"
      selection={
        <F.ActionBar selection message={<F.GalleryCount />}>
          <Button>~Delete</Button>
        </F.ActionBar>
      }
    />
  ),
  popover: (own, parts) => (
    <F.Popover {...own} parts={parts} label="~Filters" trigger="~Filter">
      ~Text
    </F.Popover>
  ),
  tooltip: (own, parts) => (
    <F.Tooltip {...own} parts={parts} content="~Saves the draft">
      <Button>~Save</Button>
    </F.Tooltip>
  ),
  brand: (own, parts) => (
    <F.Brand {...own} parts={parts} href="#home" mark={icon}>
      ~Island Journal
    </F.Brand>
  ),
  breadcrumbs: (own, parts) => (
    <F.Breadcrumbs
      {...own}
      parts={parts}
      maxItems={3}
      items={[
        { label: '~Stories', href: '#s' },
        { label: '~Sea', href: '#e' },
        { label: '~Coast', href: '#c' },
        { label: '~Tides' },
      ]}
    />
  ),
  callout: (own, parts) => (
    <F.Callout {...own} parts={parts} heading="~Note" icon={icon} dismissible actions="~Read">
      ~Text
    </F.Callout>
  ),
  flag: (own) => <F.Flag {...own} country="PT" label="~Portugal" />,
  heading: (own) => <F.Heading {...own}>~Title</F.Heading>,
  icon: (own) => <Icon {...own} name="star" label="~Star" />,
  item: (own, parts) => (
    <F.Item
      {...own}
      parts={parts}
      href="#i"
      leading={icon}
      trailing={icon}
      description="~Second line"
      actions={<Button>~Edit</Button>}
    >
      ~Item
    </F.Item>
  ),
  link: (own, parts) => (
    <F.Link {...own} parts={parts} href="#l" external>
      ~Tides
    </F.Link>
  ),
  'page-header': (own, parts) => (
    <F.PageHeader
      {...own}
      parts={parts}
      above={<a href="#s">~Back</a>}
      title="~Stories"
      count={12}
      beside={icon}
      description="~In June"
      actions={<Button>~Add</Button>}
    >
      ~Below
    </F.PageHeader>
  ),
  navbar: (own, parts) => (
    <F.Navbar {...own} parts={parts} label="~Main" actions="~New">
      <a href="#a">~Stories</a>
    </F.Navbar>
  ),
  pagination: (own, parts) => (
    <F.Pagination
      {...own}
      parts={parts}
      current={2}
      count={12}
      href={(page) => '#p' + page}
      summary="~Rows"
      previousLabel="~Back"
      nextLabel="~On"
      pageSize={20}
      pageSizes={[20, 50]}
    />
  ),
  profile: (own, parts) => (
    <F.Profile
      {...own}
      parts={parts}
      name="~Ana Freitas"
      detail="~Editor"
      avatar={<Avatar>~A</Avatar>}
    />
  ),
  radio: (own) => (
    <F.RadioGroup {...own} legend="~Size">
      <label>
        <Radio name="size" /> ~Small
      </label>
    </F.RadioGroup>
  ),
  skeleton: (own) => <F.Skeleton {...own} />,
  slider: (own, parts) => (
    <F.Slider
      {...own}
      parts={parts}
      label="~Volume"
      defaultValue={[20, 60]}
      unit="%"
      marks={[0, 50, 100]}
      amounts={[1, 3, 2]}
      amountsLabel="~Most are in the middle"
    />
  ),
  knob: (own, parts) => (
    <F.Knob
      {...own}
      parts={parts}
      label="~Warmth"
      defaultValue={60}
      now={20}
      unit="%"
      line={{ above: '~Up to {value}' }}
    />
  ),
  ruler: (own, parts) => (
    <F.Ruler {...own} parts={parts} label="~Length" defaultValue={60} unit="~ cm" />
  ),
  text: (own) => <F.Text {...own}>~Text</F.Text>,
  timeline: (own, parts) => (
    <F.Timeline {...own}>
      <F.TimelineItem parts={parts} time="~Noon" heading="~Sent" state="current" icon={icon}>
        ~Text
      </F.TimelineItem>
    </F.Timeline>
  ),
  'hold-button': (own, parts) => (
    <F.HoldButton
      {...own}
      parts={parts}
      shape="round"
      icon={icon}
      holdingLabel="~Hold"
      againLabel="~Again"
      doneLabel="~Over"
    >
      ~Delete
    </F.HoldButton>
  ),
  'swipe-list': (own) => (
    <F.SwipeList {...own} actionsLabel="~Act on {name}">
      <F.SwipeListItem>
        <F.Item
          actions={
            <F.SwipeAction value="delete" label="~Delete" icon={icon} tone="danger" leaves />
          }
        >
          ~Row
        </F.Item>
      </F.SwipeListItem>
    </F.SwipeList>
  ),
  toggle: (own) => (
    <F.Toggle {...own} count={3}>
      ~Like
    </F.Toggle>
  ),
  sidebar: (own, parts) => (
    <F.Sidebar
      {...own}
      parts={parts}
      label="~Desk"
      header="~Head"
      search="~Search"
      footer="~Foot"
      bar="~Bar"
      groups={[
        {
          label: '~Work',
          items: [
            {
              label: '~Inbox',
              href: '#i',
              icon,
              count: 3,
              badge: '~2',
              action: <F.Button>~Edit</F.Button>,
            },
            { label: '~Review', icon, defaultOpen: true, items: [{ label: '~Facts', href: '#f' }] },
          ],
        },
        { label: '~Labels', layout: 'chips', items: [{ label: '~Travel', href: '#t' }] },
      ]}
    >
      ~Page
    </F.Sidebar>
  ),
  'contents-rail': (own, parts) => (
    <F.ContentsRail
      {...own}
      parts={parts}
      label="~In this text"
      items={[{ label: '~One', href: '#one', items: [{ label: '~Two', href: '#two' }] }]}
    />
  ),
  tree: (own, parts) => (
    <F.Tree
      {...own}
      parts={parts}
      label="~Files"
      selection="multiple"
      defaultExpanded={['a']}
      items={[
        {
          value: 'a',
          label: '~Issue',
          icon,
          items: [{ value: 'b', label: '~Cover', meta: '~4 MB' }],
        },
      ]}
    />
  ),
  resizable: (own, parts) => (
    <F.Resizable
      {...own}
      parts={parts}
      panels={[
        { label: '~List', content: '~A', collapsible: true },
        { label: '~Page', content: '~B' },
      ]}
    />
  ),
  stepper: (own, parts) => (
    <F.Stepper
      {...own}
      parts={parts}
      label="~Steps"
      current="b"
      steps={[
        { value: 'a', label: '~Write', description: '~Words', content: '~Fields' },
        { value: 'b', label: '~Check' },
        { value: 'c', label: '~Print' },
        { value: 'd', label: '~Send', state: 'error' },
      ]}
    />
  ),
  segmented: (own, parts) => (
    <F.Segmented
      {...own}
      parts={parts}
      legend="~View"
      defaultValue="a"
      options={[
        { value: 'a', label: '~List', icon, count: 4 },
        { value: 'b', label: '~Grid' },
      ]}
    />
  ),
  'number-input': (own, parts) => (
    <F.NumberInput
      {...own}
      parts={parts}
      aria-label="~Copies"
      prefix="~No"
      suffix="~pcs"
      defaultValue={2}
    />
  ),
  'password-input': (own, parts) => (
    <F.PasswordInput
      {...own}
      parts={parts}
      aria-label="~Password"
      capsLockLabel="~Caps"
      requirements={[{ label: '~Long', pattern: '.{12,}' }]}
    />
  ),
  rating: (own, parts) => <F.Rating {...own} parts={parts} legend="~Rating" defaultValue={3} />,
  'button-group': (own) => (
    <F.ButtonGroup {...own} label="~Edit">
      <Button>~Cut</Button>
      <Button>~Copy</Button>
    </F.ButtonGroup>
  ),
  stat: (own, parts) => (
    <F.Stat
      {...own}
      parts={parts}
      label="~Readers"
      value="1,204"
      unit="~people"
      change={{ value: '+4%', direction: 'up', period: '~since May' }}
      help="~Counted daily"
      icon={icon}
      href="#readers"
      target={{ value: 6, max: 10, label: '~Six of ten' }}
      trend={[3, 5, 4]}
    />
  ),
  'rolling-number': (own) => (
    <p>
      <F.RollingNumber {...own} value={1204.5} format={{ style: 'currency', currency: 'EUR' }} />
      <F.RollingText>~Counted daily</F.RollingText>
    </p>
  ),
  meter: (own) => (
    <F.Meter {...own} label="~Space" value={40} max={100} valueText="~40 GB" help="~Of 100" />
  ),
  timer: (own, parts) => (
    <F.Timer {...own} parts={parts} label="~Focus" duration={600} note="~Ten minutes" />
  ),
  'live-activity': (own, parts) => (
    <F.LiveActivity {...own} aria-label="~On">
      <F.LiveActivityItem
        parts={parts}
        leading={icon}
        label="~Upload"
        value="~5"
        note="~Two left"
        actions={<Button>~Stop</Button>}
      />
    </F.LiveActivity>
  ),
  dial: (own, parts) => (
    <F.Dial
      {...own}
      parts={parts}
      label="~Load"
      value={81}
      scale={4}
      unit="~percent"
      help="~Of 100"
    />
  ),
  heatmap: (own, parts) => (
    <F.Heatmap
      {...own}
      parts={parts}
      title="~Stories"
      summary="~Twelve"
      start="2026-01-05"
      values={Array.from({ length: 21 }, (_, index) => index % 5)}
      measure="~stories"
      locale="ja"
    />
  ),
  'description-list': (own, parts) => (
    <F.DescriptionList {...own}>
      <F.DescriptionItem parts={parts} term="~Author" action={<Button size="sm">~Change</Button>}>
        ~Rui Melo
      </F.DescriptionItem>
    </F.DescriptionList>
  ),
  'alert-dialog': (own, parts) => (
    <F.AlertDialog
      {...own}
      parts={parts}
      title="~Delete it?"
      description="~It is gone then."
      trigger="~Delete"
      confirmLabel="~Delete story"
      phrase="~tides"
      errorText="~Not deleted"
      icon={icon}
    />
  ),
  'hover-card': (own, parts) => (
    <F.HoverCard {...own} parts={parts} content="~Preview">
      <a href="#h">~Tides</a>
    </F.HoverCard>
  ),
  banner: (own, parts) => (
    <F.Banner
      {...own}
      parts={parts}
      heading="~News"
      icon={icon}
      action={<a href="#n">~Read</a>}
      dismissible
    >
      ~Text
    </F.Banner>
  ),
  'card-stack': (own, parts) => (
    <>
      <F.CardStack {...own} label="~Wallet">
        <F.CardStackItem
          parts={parts}
          title="~Harbor"
          detail="~Ferry"
          image={picture.props.src}
          figure="~Six"
          facts={[{ label: '~Pier', value: '~2' }]}
        >
          <Button>~Show</Button>
        </F.CardStackItem>
      </F.CardStack>
      <F.CardPile label="~Notices" parts={parts}>
        <F.CardPileItem parts={parts} dismissLabel="~Away" onDismiss={() => {}}>
          <F.Item>~Ready</F.Item>
        </F.CardPileItem>
        <F.CardPileItem>
          <F.Item>~Late</F.Item>
        </F.CardPileItem>
      </F.CardPile>
    </>
  ),
  'empty-state': (own, parts) => (
    <F.EmptyState
      {...own}
      parts={parts}
      title="~Nothing"
      description="~Yet"
      actions={<Button>~Write</Button>}
    />
  ),
  compare: (own, parts) => (
    <F.Compare {...own} parts={parts} before={picture} after={picture} caption="~Pier" />
  ),
  kbd: (own) => <F.Kbd {...own} keys={['command', 'K']} />,
};

// A word between brackets instead of each English one, so what is left in English shows.
export const bracket = (words) =>
  Object.fromEntries(
    Object.entries(words).map(([name, word]) => [
      name,
      typeof word === 'string' ? '⟦' + word + '⟧' : bracket(word),
    ]),
  );
