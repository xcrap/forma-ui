import { useState } from 'react';
import { ContextMenu, Stack } from '@forma-ui/react';
const editions = [
  { title: 'Coastal walks', year: 2024 },
  { title: 'Black basalt', year: 2023 },
  { title: 'Island archive', year: 2025 },
];
export default function Example() {
  const [sort, setSort] = useState('title');
  return (
    <Stack>
      <ContextMenu
        label="Sort editions"
        trigger="Sort editions"
        items={[
          { value: 'title', label: 'Title', kind: 'radio', checked: sort === 'title' },
          { value: 'year', label: 'Newest first', kind: 'radio', checked: sort === 'year' },
        ]}
        onSelect={setSort}
      >
        <strong>Edition library</strong>
      </ContextMenu>
      <ol role="list" data-part="edition-list" aria-label="Sorted editions">
        {[...editions]
          .sort((a, b) => (sort === 'title' ? a.title.localeCompare(b.title) : b.year - a.year))
          .map((e) => (
            <li key={e.title} data-year={e.year}>
              <span>{e.title}</span>
              <small>{e.year}</small>
            </li>
          ))}
      </ol>
    </Stack>
  );
}
