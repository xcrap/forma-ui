import type { CSSProperties, ReactNode } from 'react';
import {
  Avatar,
  AvatarGroup,
  Badge,
  Chart,
  Cluster,
  Compare,
  DescriptionItem,
  DescriptionList,
  Dial,
  Flag,
  Gallery,
  Heatmap,
  Icon,
  Item,
  Kanban,
  Kbd,
  Meter,
  Profile,
  RollingNumber,
  RollingText,
  Stat,
  Table,
  Text,
  Timeline,
  TimelineItem,
  Tree,
  WeekPlanner,
} from 'formafui/react';
import dawn from '../../../examples/html/art/dawn.webp';
import dusk from '../../../examples/html/art/dusk.webp';
import horizon from '../../../examples/html/art/horizon.webp';
import night from '../../../examples/html/art/night.webp';
import sunset from '../../../examples/html/art/sunset.webp';
import violet from '../../../examples/html/art/violet.webp';

/** Fourteen weeks of orders: quiet weekends, and a rush every fourth week when an issue closes. */
const orders = Array.from({ length: 98 }, (_, day) => {
  const weekend = day % 7 > 4;
  const rush = Math.floor(day / 7) % 4 === 2 ? 8 : 0;
  const noise = (day * 37 + ((day * day) % 11)) % 9;
  return weekend ? noise % 4 : noise + rush;
});

export const data = {
  chart: (
    <Chart
      title="Weekly readership"
      variant="area"
      labelHeading="Day"
      valueHeading="Readers"
      data={[
        { label: 'Mon', value: 640 },
        { label: 'Tue', value: 820 },
        { label: 'Wed', value: 730 },
        { label: 'Thu', value: 940 },
        { label: 'Fri', value: 1120 },
        { label: 'Sat', value: 1060 },
      ]}
    />
  ),
  stat: (
    <Stat
      label="Readers"
      value="48,210"
      change={{ value: '+12.4%', direction: 'up', tone: 'success', period: 'vs last week' }}
      trend={[31, 32, 34, 35, 35, 37, 40, 42, 45, 48]}
      layout="split"
    />
  ),
  'rolling-number': (
    <div>
      <RollingNumber
        size="md"
        emphasis="whole"
        value={1023.7}
        format={{ style: 'currency', currency: 'EUR' }}
      />
      <Text size="sm" tone="muted">
        <RollingText>€37.20 received</RollingText>
      </Text>
    </div>
  ),
  meter: (
    <Meter variant="ring" label="Pages sold" value={27} max={36} valueText="75%" help="27 of 36" />
  ),
  dial: <Dial label="Upload" value={64} unit="Mbps" scale={4} />,
  table: (
    <Table>
      <thead>
        <tr>
          <th scope="col">Story</th>
          <th scope="col" data-numeric="">
            Words
          </th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        {(
          [
            ['Black sand', '1,840', 'Published', 'success'],
            ['Tide tables', '860', 'In review', 'warning'],
            ['Walking Flores', '1,210', 'Draft', undefined],
          ] as const
        ).map(([title, length, status, variant]) => (
          <tr key={title}>
            <th scope="row">{title}</th>
            <td data-numeric="">{length}</td>
            <td>
              <Badge variant={variant} dot>
                {status}
              </Badge>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  ),
  gallery: (
    <Gallery
      label="Evenings"
      size="sm"
      columns={3}
      items={Object.entries({ sunset, dawn, violet, horizon, night, dusk }).map(([value, src]) => ({
        value,
        src,
        width: 1120,
        height: 747,
      }))}
    />
  ),
  kanban: (
    <Kanban
      label="Production"
      lanes={[
        { id: 'draft', title: 'Draft' },
        { id: 'review', title: 'In review' },
      ]}
      defaultCards={[
        { id: 'guide', title: 'Field guide', lane: 'draft', meta: 'Travel' },
        { id: 'boats', title: 'Whaleboat race', lane: 'draft', meta: 'Dispatches' },
        { id: 'tide', title: 'Tide tables', lane: 'review', meta: 'Dispatches' },
      ]}
    />
  ),
  'week-planner': (
    <WeekPlanner
      label="Week"
      title={null}
      parts={{ header: { hidden: true } }}
      readOnly
      size="sm"
      columns={['Mon', 'Tue', 'Wed'].map((id) => ({ id, title: id }))}
      from="09:00"
      to="14:00"
      defaultEvents={[
        { id: 'a', name: 'Proofs', column: 'Mon', start: '09:00', end: '11:00', kind: 1 },
        { id: 'b', name: 'Lunch', column: 'Mon', start: '12:30', end: '13:30', kind: 3 },
        { id: 'c', name: 'Layout', column: 'Tue', start: '10:00', end: '13:00', kind: 2 },
        { id: 'd', name: 'Press check', column: 'Wed', start: '09:30', end: '11:00', kind: 1 },
      ]}
    />
  ),
  heatmap: <Heatmap title="Print orders" start="2026-08-31" values={orders} measure="Orders" />,
  compare: (
    <Compare
      before={<img src={horizon} alt="" className="specimen-proof" data-proof="" />}
      after={<img src={horizon} alt="" className="specimen-proof" />}
      beforeLabel="Proof"
      afterLabel="Print"
    />
  ),
  timeline: (
    <Timeline>
      <TimelineItem state="complete" heading="Draft submitted">
        <small>Monday, 09:15</small>
      </TimelineItem>
      <TimelineItem state="current" heading="Copy review">
        <small>With Marta Rocha</small>
      </TimelineItem>
      <TimelineItem state="upcoming" heading="Publication">
        <small>Friday, 06:00</small>
      </TimelineItem>
    </Timeline>
  ),
  tree: (
    <Tree
      size="sm"
      label="Issue 12"
      defaultExpanded={['stories']}
      defaultSelected="tides"
      items={[
        {
          value: 'stories',
          label: 'Stories',
          icon: <Icon name="folder" />,
          items: [
            { value: 'sand', label: 'Black sand', icon: <Icon name="file-text" /> },
            { value: 'tides', label: 'Tide tables', icon: <Icon name="file-text" /> },
          ],
        },
        {
          value: 'photos',
          label: 'Photographs',
          icon: <Icon name="folder" />,
          items: [
            { value: 'harbor', label: 'The sea at first light', icon: <Icon name="image" /> },
            { value: 'vines', label: 'Sunset on Pico', icon: <Icon name="image" /> },
          ],
        },
      ]}
    />
  ),
  'description-list': (
    <DescriptionList dividers>
      <DescriptionItem term="Status">
        <Badge variant="success" dot>
          Approved
        </Badge>
      </DescriptionItem>
      <DescriptionItem term="Editor">Ana Freitas</DescriptionItem>
      <DescriptionItem term="Print run">12,000 copies</DescriptionItem>
    </DescriptionList>
  ),
  'hover-card': (
    <span data-fui="hover-card">
      <span data-part="surface" data-open="">
        <Profile
          avatar={<Avatar tone="ochre">LM</Avatar>}
          name="Leonor Melo"
          detail="Photo editor, Horta"
        />
        <span data-part="meta">
          <span>
            <strong>48</strong> stories
          </span>
          <span>
            <strong>312</strong> photographs
          </span>
        </span>
      </span>
    </span>
  ),
  profile: (
    <Profile name="Marta Rocha" detail="Photographer" avatar={<Avatar tone="sage">MR</Avatar>} />
  ),
  item: (
    <Item
      href="/components/item/"
      leading={<Icon name="file-text" />}
      trailing={<Icon name="chevron-right" />}
      description="Waiting for review"
    >
      Draft stories
    </Item>
  ),
  // Pulled open, as its script would leave it.
  'swipe-list': (
    <ul data-fui="swipe-list" style={{ inlineSize: '17.5rem' }}>
      <li>
        <Item description="Lunch on Thursday?" trailing="8:30">
          Inês Moura
        </Item>
      </li>
      <li data-pulled style={{ '--_swipe-pull': -124 } as CSSProperties}>
        <Item description="Your bike has a new chain" trailing="9:12">
          Rui Carvalho
        </Item>
        {(['trash-2', 'archive'] as const).map((icon, at) => (
          <span
            key={icon}
            data-part="tile"
            data-at="right"
            data-tone={at ? 'neutral' : 'danger'}
            style={{ '--_at': at, '--_count': 2 } as CSSProperties}
          >
            <span data-part="face">
              <Icon name={icon} />
              <span data-part="label">{at ? 'Archive' : 'Delete'}</span>
            </span>
          </span>
        ))}
      </li>
    </ul>
  ),
  avatar: (
    <AvatarGroup aria-label="Four people">
      <Avatar tone="sage">AF</Avatar>
      <Avatar tone="ochre">MR</Avatar>
      <Avatar tone="iris">JC</Avatar>
      <Avatar>+1</Avatar>
    </AvatarGroup>
  ),
  flag: (
    <Cluster>
      <Flag country="PT" label="Portugal" size="lg" />
      <Flag country="CA" label="Canada" size="lg" />
      <Flag country="JP" label="Japan" size="lg" />
    </Cluster>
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
          'send',
        ] as const
      ).map((name) => (
        <Icon key={name} name={name} />
      ))}
    </div>
  ),
  kbd: (
    <Cluster>
      <Kbd size="lg" keys={['command', 'K']} />
      <Kbd size="lg" keys={['shift', 'P']} />
    </Cluster>
  ),
} satisfies Record<string, ReactNode>;
