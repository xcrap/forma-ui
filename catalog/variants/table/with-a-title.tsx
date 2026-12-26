import { Badge, Button, Link, Table, TableFrame, TableScroll } from 'formafui/react';

const stories = [
  { title: 'Working the black sand', status: 'Live', tone: 'success', words: '2,140' },
  { title: 'Tide tables', status: 'In review', tone: 'warning', words: '860' },
  { title: 'A walking map of Pico', status: 'Draft', tone: undefined, words: '1,320' },
] as const;

export default function Example() {
  return (
    <TableFrame
      title="Stories in the June issue"
      description="At the printer on the 28th"
      actions={<Button size="sm">New story</Button>}
      footer={
        <>
          <span>3 of 8 stories</span>
          <Link href="/examples/html/">All stories</Link>
        </>
      }
    >
      <TableScroll>
        <Table>
          <thead>
            <tr>
              <th scope="col">Story</th>
              <th scope="col">Status</th>
              <th scope="col" data-numeric="">
                Words
              </th>
            </tr>
          </thead>
          <tbody>
            {stories.map(({ title, status, tone, words }) => (
              <tr key={title}>
                <th scope="row">{title}</th>
                <td>
                  <Badge dot tone={tone}>
                    {status}
                  </Badge>
                </td>
                <td data-numeric="">{words}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </TableScroll>
    </TableFrame>
  );
}
