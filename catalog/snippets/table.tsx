import { Badge, Table } from '@forma-ui/react';

export default function Example() {
  return (
    <div data-ui="table-scroll">
      <Table>
        <caption>Editorial queue</caption>
        <thead>
          <tr>
            <th scope="col">Story</th>
            <th scope="col">Status</th>
            <th scope="col">Editor</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Working the black sand</th>
            <td>
              <Badge data-dot="" variant="success">
                Live
              </Badge>
            </td>
            <td>Ana</td>
          </tr>
          <tr>
            <th scope="row">Tide tables</th>
            <td>
              <Badge data-dot="" variant="warning">
                Review
              </Badge>
            </td>
            <td>Marta</td>
          </tr>
          <tr>
            <th scope="row">A walking map</th>
            <td>
              <Badge data-dot="">Draft</Badge>
            </td>
            <td>João</td>
          </tr>
        </tbody>
      </Table>
    </div>
  );
}
