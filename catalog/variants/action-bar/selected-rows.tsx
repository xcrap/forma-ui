import {
  ActionBar,
  Badge,
  Button,
  Checkbox,
  Table,
  TableFrame,
  TableScroll,
} from '@forma-ui/react';

const stories = [
  { id: 'sand', title: 'Working the black sand', status: 'Live', variant: 'success' },
  { id: 'tides', title: 'Tide tables from the harbor', status: 'Review', variant: 'warning' },
  { id: 'flores', title: 'A walking map of Flores', status: 'Draft' },
  { id: 'whales', title: 'The lookout at Capelinhos', status: 'Draft' },
] as const;

export default function Example() {
  return (
    <TableFrame>
      <TableScroll>
        <Table selectable aria-label="Stories">
          <thead>
            <tr>
              <th scope="col">
                <Checkbox aria-label="Select all stories" />
              </th>
              <th scope="col">Story</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {stories.map((story, index) => (
              <tr key={story.id}>
                <td>
                  <Checkbox
                    value={story.id}
                    defaultChecked={index < 2}
                    aria-label={`Select ${story.title}`}
                  />
                </td>
                <th scope="row">{story.title}</th>
                <td>
                  <Badge dot variant={'variant' in story ? story.variant : undefined}>
                    {story.status}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </TableScroll>
      <ActionBar
        selection
        layout="floating"
        theme="invert"
        aria-label="Selected stories"
        dismissLabel="Clear selection"
        message={
          <>
            <span data-part="count">2</span> selected
          </>
        }
      >
        <Button variant="ghost">Assign</Button>
        <Button variant="ghost">Archive</Button>
      </ActionBar>
    </TableFrame>
  );
}
