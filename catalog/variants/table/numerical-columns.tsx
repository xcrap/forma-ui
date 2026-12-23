import { Table, TableScroll } from '@forma-ui/react';

export default function Example() {
  return (
    <TableScroll>
      <Table>
        <caption>Print run</caption>
        <thead>
          <tr>
            <th scope="col">Format</th>
            <th scope="col" data-numeric="">
              Copies
            </th>
            <th scope="col" data-numeric="">
              Pages
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Pocket guide</th>
            <td data-numeric="">350</td>
            <td data-numeric="">48</td>
          </tr>
          <tr>
            <th scope="row">Annual edition</th>
            <td data-numeric="">120</td>
            <td data-numeric="">128</td>
          </tr>
        </tbody>
      </Table>
    </TableScroll>
  );
}
