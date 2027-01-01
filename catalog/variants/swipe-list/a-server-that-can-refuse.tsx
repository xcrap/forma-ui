import { useRef, useState } from 'react';
import { notify } from 'formafui';
import {
  Avatar,
  Icon,
  Item,
  SwipeAction,
  SwipeList,
  SwipeListItem,
  ToastRegion,
} from 'formafui/react';

const desk = [
  { name: 'Ana Freitas', role: 'Owner' },
  { name: 'Marta Rocha', role: 'Photographer' },
  { name: 'João Costa', role: 'Writer' },
];

// Stands in for a request to your server.
const send = () => new Promise((resolve) => setTimeout(resolve, 900));

export default function Example() {
  const [people, setPeople] = useState(desk);
  const notices = useRef<HTMLDivElement>(null);

  async function remove(person: (typeof desk)[number]) {
    await send();
    if (person.role === 'Owner') {
      if (notices.current) notify(notices.current, 'A desk needs its owner.', { tone: 'danger' });
      return false;
    }
    setPeople((all) => all.filter((one) => one !== person));
  }

  return (
    <div data-fui="stack" style={{ inlineSize: '30rem', maxInlineSize: '100%' }}>
      <SwipeList aria-label="People on the desk">
        {people.map((person) => (
          <SwipeListItem key={person.name} onAction={() => remove(person)}>
            <Item
              leading={<Avatar name={person.name} aria-hidden="true" />}
              description={person.role}
              actions={
                <SwipeAction
                  value="remove"
                  label="Remove"
                  icon={<Icon name="x" />}
                  tone="danger"
                  leaves
                />
              }
            >
              {person.name}
            </Item>
          </SwipeListItem>
        ))}
      </SwipeList>
      <ToastRegion ref={notices} />
    </div>
  );
}
