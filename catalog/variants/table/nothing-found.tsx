import { Table, TableEmpty, TableScroll } from '@forma-ui/react';

export default function Example() {
  return (
    <TableScroll>
      <Table aria-label="Search results">
        <thead>
          <tr>
            <th scope="col">Story</th>
            <th scope="col">Editor</th>
            <th scope="col">Issue</th>
          </tr>
        </thead>
        <tbody>
          <TableEmpty columns={3} title="No stories about lighthouses">
            Try another word, or look in the archive.
          </TableEmpty>
        </tbody>
      </Table>
    </TableScroll>
  );
}
