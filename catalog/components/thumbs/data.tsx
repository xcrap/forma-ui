import type { ReactNode } from 'react';
import {
  Avatar,
  AvatarGroup,
  Badge,
  Chart,
  Cluster,
  Compare,
  DescriptionItem,
  DescriptionList,
  Flag,
  Heatmap,
  Icon,
  Item,
  Kanban,
  Kbd,
  Meter,
  Profile,
  Stat,
  Table,
  Timeline,
  TimelineItem,
  Tree,
} from '@forma-ui/react';
import harbour from '../../../examples/html/art/harbour.webp';
import { page } from './live';

/** Thirty-one weeks of orders: quiet weekends, and a rush every fourth week when an issue closes. */
const orders = Array.from({ length: 217 }, (_, day) => {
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
  meter: (
    <Meter variant="ring" label="Pages sold" value={27} max={36} valueText="75%" help="27 of 36" />
  ),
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
            ['Working the black sand', '1,840', 'Published', 'success'],
            ['Tide tables from the harbor', '860', 'In review', 'warning'],
            ['A walking map of Flores', '1,210', 'Draft', undefined],
          ] as const
        ).map(([title, length, status, variant]) => (
          <tr key={title}>
            <th scope="row">{title}</th>
            <td data-numeric="">{length}</td>
            <td>
              <Badge appearance="frameless" variant={variant} dot>
                {status}
              </Badge>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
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
  heatmap: (
    <Heatmap title="Print orders" start="2026-04-27" values={orders} measure="Orders" size="lg" />
  ),
  compare: (
    <Compare
      before={<img src={harbour} alt="" className="specimen-proof" data-proof="" />}
      after={<img src={harbour} alt="" className="specimen-proof" />}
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
            { value: 'harbor', label: 'Harbor at first light', icon: <Icon name="image" /> },
            { value: 'vines', label: 'Pico vineyards', icon: <Icon name="image" /> },
          ],
        },
      ]}
    />
  ),
  'description-list': (
    <DescriptionList dividers>
      <DescriptionItem term="Status">
        <Badge appearance="frameless" variant="success" dot>
          Approved
        </Badge>
      </DescriptionItem>
      <DescriptionItem term="Editor">Ana Freitas</DescriptionItem>
      <DescriptionItem term="Print run">12,000 copies</DescriptionItem>
    </DescriptionList>
  ),
  'hover-card': (
    <span data-ui="hover-card">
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
      href={page('item')}
      leading={<Icon name="file-text" />}
      trailing={<Icon name="chevron-right" />}
      description="Waiting for review"
    >
      Draft stories
    </Item>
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
