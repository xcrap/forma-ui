import {
  Button,
  Heading,
  Icon,
  Item,
  ItemList,
  LiveActivity,
  LiveActivityItem,
  Navbar,
  Stack,
} from 'formafui/react';

const rows = [
  ['Editorial meeting', '09:30, the long table'],
  ['The boatyard at night', 'Photographs, 18 of them'],
  ['Call the harbor master', 'Before noon'],
  ['Ferry to Velas', '17:40 from gate 2'],
  ['Letters to the editor', 'Three are new'],
  ['Tide tables for August', 'Proofread by Marta'],
  ['Supper with the printers', '20:00, Porto Velho'],
];

/** A phone. The list scrolls, and the pill and the bar stay. */
export default function Example() {
  return (
    <div
      style={{
        overflowY: 'auto',
        scrollbarWidth: 'none',
        maxInlineSize: '24.5rem',
        blockSize: '26rem',
        marginInline: 'auto',
        borderRadius: 'var(--fui-radius-lg)',
        backgroundColor: 'var(--fui-surface)',
        boxShadow: 'var(--fui-shadow)',
      }}
    >
      <Stack style={{ padding: '1rem 1rem 4rem' }}>
        <Heading level={3} size="sm">
          Today
        </Heading>
        <ItemList aria-label="Today">
          {rows.map(([name, detail]) => (
            <li key={name}>
              <Item description={detail}>{name}</Item>
            </li>
          ))}
        </ItemList>
      </Stack>
      {/* Last before the bar. The offset is the height of the bar and a little air. */}
      <LiveActivity
        placement="bottom"
        aria-label="Your trip"
        style={{ '--fui-live-activity-offset': '4.75rem', marginBlockEnd: '0.75rem' }}
      >
        <LiveActivityItem
          leading={<Icon name="map-pin" />}
          label="Ferry to Velas"
          value="6 min"
          note="Boarding at gate 2, until 17:40"
          actions={<Button>Show the ticket</Button>}
        />
      </LiveActivity>
      <Navbar
        label="Newsroom"
        placement="bottom"
        style={{ '--fui-navbar-radius': '0 0 var(--fui-radius-lg) var(--fui-radius-lg)' }}
      >
        <a href="/components/live-activity/" aria-current="page">
          <Icon name="house" />
          Today
        </a>
        <a href="/components/navbar/">
          <Icon name="file-text" />
          Stories
        </a>
        <a href="/components/toast/">
          <Icon name="inbox" />
          Inbox
        </a>
      </Navbar>
    </div>
  );
}
