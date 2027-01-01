import { useRef, useState, type MouseEvent } from 'react';
import { Checkbox, Dropdown, Icon, Navbar, type IconProps } from 'formafui/react';

type Place = 'today' | 'week' | 'money' | 'notes';
interface Row {
  name: string;
  /** What is next to the name: a time or an amount. */
  at?: string;
  detail?: string;
  done?: boolean;
}

const places: { id: Place; label: string; icon: IconProps['name'] }[] = [
  { id: 'today', label: 'Today', icon: 'circle-check' },
  { id: 'week', label: 'Week', icon: 'calendar' },
  { id: 'money', label: 'Money', icon: 'credit-card' },
  { id: 'notes', label: 'Notes', icon: 'file-text' },
];
const pages: Record<Place, { above: string; title: string; groups: Record<string, Row[]> }> = {
  today: {
    above: '14 May',
    title: 'Thursday',
    groups: {
      Morning: [
        { name: 'Water the lemon tree', at: '07:30', done: true },
        { name: 'Boat to Cacilhas', at: '08:40', done: true },
        { name: 'Call Inês about the photos', at: '10:00' },
        { name: 'Send the boatyard story', at: '11:30' },
      ],
      Afternoon: [
        { name: 'Lunch with Tomé', at: '13:00' },
        { name: 'Pick up the bicycle', at: '15:15' },
        { name: 'Two rolls of film for Saturday' },
        { name: 'Pay the studio rent' },
      ],
      Evening: [
        { name: 'Swim', at: '18:30' },
        { name: 'Soup, bread, something green', at: '20:00' },
        { name: 'Read the last chapter' },
        { name: 'Pack for Vila do Conde' },
      ],
    },
  },
  week: {
    above: '11 to 17 May',
    title: 'This week',
    groups: {
      Friday: [
        { name: 'Train to Vila do Conde', detail: 'Campanhã, platform 4', at: '09:12' },
        { name: 'The boatyard', detail: 'António Brás', at: '11:00' },
        { name: 'Dinner at the harbor', detail: 'Table for three', at: '20:30' },
      ],
    },
  },
  money: {
    above: 'Spent this week',
    title: '€214.60',
    groups: {
      Today: [
        { name: 'Café Aurora', detail: 'Breakfast', at: '€3.80' },
        { name: 'Ferry', detail: 'Monthly pass', at: '€40.00' },
        { name: 'Casa Lima', detail: 'Lunch', at: '€14.50' },
      ],
    },
  },
  notes: {
    above: 'Newest first',
    title: 'Notes',
    groups: {
      'This week': [
        { name: 'Questions for António', detail: 'How long does the oak lie?' },
        { name: 'Opening line', detail: 'There were eleven yards here.' },
        { name: 'Books to give back', detail: 'Two, and the one about knots' },
      ],
    },
  },
};

export default function Example() {
  const screen = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place>('today');
  const [added, setAdded] = useState<{ place: Place; name: string }[]>([]);
  const { above, title, groups } = pages[place];

  // What the router of an app does: it shows a page and starts at its top.
  function go(next: Place) {
    setPlace(next);
    screen.current!.scrollTop = 0;
  }
  function follow(event: MouseEvent, next: Place) {
    // The bar has dealt with a press on the page that is there already.
    if (event.defaultPrevented) return;
    event.preventDefault();
    go(next);
  }
  function add(next: Place) {
    const name = { today: 'A task', week: 'An event', money: 'A payment', notes: 'A note' }[next];
    setAdded([{ place: next, name }, ...added]);
    go(next);
  }

  return (
    <div data-part="screen" tabIndex={0} role="region" aria-label="Planner" ref={screen}>
      <section key={place} aria-labelledby="planner-title">
        <p data-part="above">{above}</p>
        <h2 id="planner-title">{title}</h2>
        {Object.entries(groups).map(([group, rows], at) => (
          <div key={group}>
            <h3>{group}</h3>
            <div data-part="rows">
              {at === 0 &&
                added
                  .filter((row) => row.place === place)
                  .map(({ name }, index, all) => (
                    <Line key={all.length - index} name={name} isTask={place === 'today'} />
                  ))}
              {rows.map((row) => (
                <Line key={row.name} {...row} isTask={place === 'today'} />
              ))}
            </div>
          </div>
        ))}
      </section>
      <Navbar
        label="Planner"
        placement="bottom"
        appearance="floating"
        labels="current"
        actions={
          <Dropdown
            align="end"
            label={<Icon name="plus" />}
            menuLabel="New"
            triggerProps={{ iconOnly: true, 'aria-label': 'New' }}
            items={[
              { value: 'notes', label: 'Note', icon: <Icon name="file-text" /> },
              { value: 'week', label: 'Event', icon: <Icon name="calendar" /> },
              { value: 'today', label: 'Task', icon: <Icon name="circle-check" /> },
            ]}
            onSelect={(value) => add(value as Place)}
          />
        }
      >
        {places.map(({ id, label, icon }) => (
          <a
            key={id}
            href={'#' + id}
            aria-current={id === place ? 'page' : undefined}
            onClick={(event) => follow(event, id)}
          >
            <Icon name={icon} />
            <span data-part="label">{label}</span>
          </a>
        ))}
      </Navbar>
    </div>
  );
}

function Line({ name, detail, at, done, isTask }: Row & { isTask: boolean }) {
  if (isTask)
    return (
      <label>
        <Checkbox defaultChecked={done} />
        <span>{name}</span>
        {at && <time>{at}</time>}
      </label>
    );
  return (
    <p>
      <span>
        {name} {detail && <small>{detail}</small>}
      </span>
      {at && <b>{at}</b>}
    </p>
  );
}
