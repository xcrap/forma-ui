import { useState } from 'react';
import { Button, Popover, Stack } from '@forma-ui/react';
const editions = [
  { title: 'Grass on the lava coast', state: 'Published' },
  { title: 'The island printmakers', state: 'Draft' },
  { title: 'After the last ferry', state: 'Draft' },
];
export default function Example() {
  const [filter, setFilter] = useState('All stories');
  return (
    <Stack>
      <Popover trigger="Filter editions" position="right" gap={10} label="Edition filter">
        <Stack>
          <strong>Show editions</strong>
          {['All stories', 'Published only', 'Drafts only'].map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="edition-filter"
                value={value}
                checked={filter === value}
                onChange={() => setFilter(value)}
              />{' '}
              {value}
            </label>
          ))}
          <Button size="sm" data-popover-close="">
            Done
          </Button>
        </Stack>
      </Popover>
      <small role="status">{filter}</small>
      <ul data-part="edition-list" aria-label="Matching editions">
        {editions
          .filter(
            (edition) =>
              filter === 'All stories' ||
              edition.state === (filter === 'Published only' ? 'Published' : 'Draft'),
          )
          .map((edition) => (
            <li key={edition.title} data-state={edition.state}>
              <span>{edition.title}</span>
              <small>{edition.state}</small>
            </li>
          ))}
      </ul>
    </Stack>
  );
}
