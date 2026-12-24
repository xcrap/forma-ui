import { Table, TableScroll } from '@forma-ui/react';

export default function Example() {
  return (
    <TableScroll>
      <Table aria-label="Print inventory" density="comfortable" appearance="striped" narrow="cards">
        <caption>Print inventory</caption>
        <thead>
          <tr>
            <th scope="col">Edition</th>
            <th scope="col" data-numeric="">
              Copies
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Atlantic</th>
            <td data-numeric="">240</td>
          </tr>
          <tr>
            <th scope="row">Highlands</th>
            <td data-numeric="">185</td>
          </tr>
          <tr>
            <th scope="row">Harbor</th>
            <td data-numeric="">310</td>
          </tr>
        </tbody>
      </Table>
    </TableScroll>
  );
}
