import { useState } from 'react';
import {
  Button,
  Checkbox,
  FilterBar,
  Input,
  MoreFilters,
  SelectMenu,
  Stack,
  Table,
  TableEmpty,
  TableFrame,
  TableScroll,
} from '@forma-ui/react';

const stories = [
  { title: 'Working the black sand', status: 'Live', cover: true, photos: true },
  { title: 'Tide tables from the harbor', status: 'Live', cover: false, photos: true },
  { title: 'A walking map of Flores', status: 'Draft', cover: false, photos: false },
];

export default function Example() {
  const [params, setParams] = useState(new URLSearchParams());
  const query = (params.get('q') ?? '').toLowerCase();
  const found = stories.filter(
    (story) =>
      story.title.toLowerCase().includes(query) &&
      (!params.has('status') || params.get('status') === story.status) &&
      (!params.has('cover') || story.cover) &&
      (!params.has('photos') || story.photos),
  );
  return (
    <TableFrame
      toolbar={
        <FilterBar
          aria-label="Filter stories"
          layout="toolbar"
          autoSubmit
          onFilterChange={(event) => {
            // Without this line the browser asks the server for the list.
            event.preventDefault();
            setParams(event.detail.params);
          }}
        >
          <Input type="search" name="q" aria-label="Title" placeholder="Search titles…" />
          <SelectMenu
            layout="inline"
            label="Status"
            name="status"
            options={[
              { value: '', label: 'All' },
              { value: 'Draft', label: 'Draft' },
              { value: 'Live', label: 'Live' },
            ]}
          />
          <MoreFilters trigger="More" applyLabel="Show stories">
            <Stack>
              <label>
                <Checkbox name="cover" value="yes" /> On the cover
              </label>
              <label>
                <Checkbox name="photos" value="yes" /> Has photographs
              </label>
            </Stack>
          </MoreFilters>
          <Button variant="ghost" data-part="clear" hidden>
            Clear filters
          </Button>
        </FilterBar>
      }
      // Its role lets a screen reader say the number too.
      footer={
        <span role="status">{found.length === 1 ? '1 story' : found.length + ' stories'}</span>
      }
    >
      <TableScroll>
        <Table aria-label="Stories">
          <thead>
            <tr>
              <th scope="col">Story</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {found.map(({ title, status }) => (
              <tr key={title}>
                <th scope="row">{title}</th>
                <td>{status}</td>
              </tr>
            ))}
            {!found.length && (
              <TableEmpty columns={2} title="No stories found">
                Try another word, or clear the filters.
              </TableEmpty>
            )}
          </tbody>
        </Table>
      </TableScroll>
    </TableFrame>
  );
}
