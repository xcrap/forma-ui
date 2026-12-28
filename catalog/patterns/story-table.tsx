import { useRef, useState } from 'react';
import { notifyUndo } from 'formafui/undo';
import {
  Badge,
  Button,
  Checkbox,
  FilterBar,
  Icon,
  Input,
  Pagination,
  SelectMenu,
  Table,
  TableCount,
  TableEmpty,
  TableFrame,
  TableScroll,
  TableSortHeader,
  ToastRegion,
  useList,
} from 'formafui/react';

const tones = { Draft: 'neutral', 'In review': 'warning', Published: 'success' } as const;
type Status = keyof typeof tones;
type Story = { id: string; title: string; author: string; status: Status; words: number };

const start: readonly Story[] = [
  ['Working the black sand', 'Marta Rocha', 'Published', 1840],
  ['Tide tables from the harbor', 'João Costa', 'Draft', 620],
  ['Seven months in the cheese cellar', 'Ana Freitas', 'In review', 2310],
  ['The whaling boats race again', 'Rui Melo', 'Published', 1475],
  ['What the lighthouse keeper wrote down', 'Leonor Melo', 'Draft', 980],
  ['Hydrangeas along the north road', 'Marta Rocha', 'In review', 1120],
  ['A dictionary of winds', 'João Costa', 'Published', 2065],
  ['Bread baked by a volcano', 'Ana Freitas', 'Draft', 730],
  ['The last ferry of the day', 'Rui Melo', 'In review', 1390],
  ['Repairing a drystone wall', 'Leonor Melo', 'Published', 1610],
  ['Tea from the only plantation', 'Marta Rocha', 'Draft', 890],
  ['Forty years of the festa', 'Ana Freitas', 'Published', 2540],
].map(([title, author, status, words], index) => ({
  id: 'story-' + index,
  title,
  author,
  status,
  words,
})) as Story[];

export default function StoryTable() {
  const [stories, setStories] = useState(start);
  const list = useList({
    filters: ['q', 'status'],
    sort: ['words'],
    defaultSort: '-words',
    pageSize: 5,
  });
  const { filters, pageSize, page } = list;
  const filter = { q: filters.get('q') ?? '', status: filters.get('status') ?? '' };
  const ascending = list.sort === 'words';
  const toasts = useRef<HTMLDivElement>(null);
  const lastUndo = useRef<ReturnType<typeof notifyUndo> | null>(null);

  const found = stories
    .filter(
      ({ title, author, status }) =>
        (title + ' ' + author).toLowerCase().includes(filter.q.trim().toLowerCase()) &&
        (!filter.status || status === filter.status),
    )
    .sort((a, b) => (ascending ? a.words - b.words : b.words - a.words));
  const pages = Math.max(1, Math.ceil(found.length / pageSize));
  const current = Math.min(page, pages);
  const first = (current - 1) * pageSize;
  const shown = found.slice(first, first + pageSize);
  const visible = shown.map((story) => story.id);
  const selected = list.selection.ids;

  function narrow(part: Partial<typeof filter>) {
    list.setFilters({ ...filter, ...part });
  }
  function change(next: readonly Story[], message: string) {
    const before = stories;
    setStories(next);
    list.clearSelection();
    // Only the latest snapshot can be restored without losing a later edit.
    lastUndo.current?.();
    if (toasts.current)
      lastUndo.current = notifyUndo(message, {
        region: toasts.current,
        undo: () => setStories(before),
      });
  }
  const chosen = selected.length === 1 ? '1 story' : selected.length + ' stories';

  return (
    <>
      <TableFrame
        aria-label="Stories"
        selected={selected}
        selectionCount={selected.length}
        onSelectedChange={(checked) => list.selectPage(visible, checked)}
        toolbar={
          <FilterBar
            layout="toolbar"
            style={{ flex: 1 }}
            aria-label="Filter stories"
            onSubmit={(event) => event.preventDefault()}
          >
            <Input
              type="search"
              name="q"
              aria-label="Title or author"
              placeholder="Title or author"
              value={filter.q}
              onChange={(event) => narrow({ q: event.currentTarget.value })}
            />
            <SelectMenu
              search="never"
              name="status"
              aria-label="Status"
              value={filter.status}
              options={[
                { value: '', label: 'Any status' },
                ...Object.keys(tones).map((status) => ({ value: status, label: status })),
              ]}
              onValueChange={(status) => narrow({ status })}
            />
          </FilterBar>
        }
        selection={
          <>
            <span>
              <TableCount /> selected
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                change(
                  stories.map((story) =>
                    selected.includes(story.id) ? { ...story, status: 'Published' } : story,
                  ),
                  chosen + ' published.',
                )
              }
            >
              <Icon name="send" /> Publish
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                change(
                  stories.filter((story) => !selected.includes(story.id)),
                  chosen + ' archived.',
                )
              }
            >
              <Icon name="archive" /> Archive
            </Button>
            <Button size="sm" variant="ghost" data-select="none" onClick={list.clearSelection}>
              Clear
            </Button>
          </>
        }
        footer={
          <>
            <span role="status">
              {found.length
                ? `${first + 1} to ${first + shown.length} of ${found.length}`
                : 'No stories'}
            </span>
            {pages > 1 && (
              <Pagination
                current={current}
                pages={Array.from({ length: pages }, (_, index) => ({
                  href: '#stories-' + (index + 1),
                }))}
                onClick={(event) => {
                  const link = (event.target as Element).closest<HTMLElement>('a[data-page]');
                  if (!link) return;
                  // These pages are in memory. With a server, let the link do its work.
                  event.preventDefault();
                  list.setPage(Number(link.dataset.page));
                }}
              />
            )}
          </>
        }
      >
        <TableScroll>
          <Table selectable narrow="cards" aria-label="Stories">
            <thead>
              <tr>
                <th scope="col">
                  <Checkbox aria-label="Select all on this page" />
                </th>
                <th scope="col">Story</th>
                <th scope="col">Author</th>
                <th scope="col">Status</th>
                <TableSortHeader
                  data-numeric=""
                  direction={ascending ? 'ascending' : 'descending'}
                  onSort={() => list.setSort(ascending ? '-words' : 'words')}
                >
                  Words
                </TableSortHeader>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ id, title, author, status, words }) => (
                <tr key={id}>
                  <td>
                    <Checkbox value={id} aria-label={'Select ' + title} />
                  </td>
                  <th scope="row" style={{ minInlineSize: '12rem' }}>
                    {title}
                  </th>
                  <td>{author}</td>
                  <td>
                    <Badge variant={tones[status]} dot>
                      {status}
                    </Badge>
                  </td>
                  <td data-numeric="">{words.toLocaleString('en-US')}</td>
                </tr>
              ))}
              {!shown.length && (
                <TableEmpty columns={5} title="No story matches">
                  Try another word, or any status.
                </TableEmpty>
              )}
            </tbody>
          </Table>
        </TableScroll>
      </TableFrame>
      <ToastRegion ref={toasts} />
    </>
  );
}
