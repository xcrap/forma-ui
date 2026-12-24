import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Description,
  Table,
  TableScroll,
} from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel" fullWidth>
      <CardHeader
        actions={
          <>
            <Button variant="secondary" size="sm">
              Export
            </Button>
            <Button size="sm">Invite</Button>
          </>
        }
      >
        <CardTitle>Contributors</CardTitle>
        <Description>Issue 12</Description>
      </CardHeader>
      <CardBody flush>
        <TableScroll aria-label="Contributors">
          <Table>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Work</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Marta Rocha</td>
                <td>Text</td>
              </tr>
              <tr>
                <td>Rui Melo</td>
                <td>Photographs</td>
              </tr>
              <tr>
                <td>Leonor Melo</td>
                <td>Maps</td>
              </tr>
            </tbody>
          </Table>
        </TableScroll>
      </CardBody>
    </Card>
  );
}
