import {
  Badge,
  Button,
  Checkbox,
  Table,
  TableCount,
  TableFrame,
  TableRow,
  TableScroll,
} from '@forma-ui/react';

const stories = [
  { title: 'Working the black sand', editor: 'Ana Freitas', words: '2,140', tone: 'success' },
  { title: 'Tide tables', editor: 'Marta Rocha', words: '860', tone: 'warning' },
  { title: 'A walking map of Pico', editor: 'João Costa', words: '1,320', tone: undefined },
  { title: 'Bread for the whole street', editor: 'Rui Melo', words: '1,075', tone: 'warning' },
] as const;
const words = { success: 'Live', warning: 'In review', draft: 'Draft' };

export default function Example() {
  return (
    <TableFrame
      toolbar={
        <>
          <div data-part="heading">
            <strong>Stories</strong>
            <span>Four in the June issue</span>
          </div>
          <Button size="sm">New story</Button>
        </>
      }
      selection={
        <>
          <span>
            <TableCount /> selected
          </span>
          <Button size="sm" variant="ghost">
            Archive
          </Button>
        </>
      }
    >
      <TableScroll>
        <Table selectable sortable aria-label="Stories in the June issue">
          <thead>
            <tr>
              <td>
                <Checkbox aria-label="All stories" />
              </td>
              <th scope="col" aria-sort="none">
                <button type="button">Story</button>
              </th>
              <th scope="col">Status</th>
              <th scope="col" aria-sort="none">
                <button type="button">Editor</button>
              </th>
              <th scope="col" aria-sort="none" data-numeric="">
                <button type="button">Words</button>
              </th>
            </tr>
          </thead>
          <tbody>
            {stories.map(({ title, editor, words: length, tone }) => (
              <TableRow key={title}>
                <td>
                  <Checkbox name="story" value={title} aria-label={title} />
                </td>
                <th scope="row">{title}</th>
                <td>
                  <Badge dot tone={tone}>
                    {words[tone ?? 'draft']}
                  </Badge>
                </td>
                <td>{editor}</td>
                <td data-numeric="">{length}</td>
              </TableRow>
            ))}
          </tbody>
        </Table>
      </TableScroll>
    </TableFrame>
  );
}
