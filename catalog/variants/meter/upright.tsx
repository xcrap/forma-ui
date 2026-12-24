import { Cluster, Meter, Table, TableScroll } from '@forma-ui/react';

const stories = [
  { title: 'Working the black sand', urgency: 'Urgent', value: 100 },
  { title: 'Tide tables', urgency: 'Medium', value: 57 },
  { title: 'A walking map of Pico', urgency: 'Low', value: 29 },
];

export default function Example() {
  return (
    <TableScroll>
      <Table>
        <caption>What has to be ready first</caption>
        <thead>
          <tr>
            <th scope="col">Story</th>
            <th scope="col">Urgency</th>
          </tr>
        </thead>
        <tbody>
          {stories.map(({ title, urgency, value }) => (
            <tr key={title}>
              <th scope="row">{title}</th>
              <td>
                <Cluster>
                  <Meter
                    variant="upright"
                    label="Urgency"
                    value={value}
                    valueText={urgency}
                    tone={urgency === 'Urgent' ? 'danger' : undefined}
                  />
                  {urgency}
                </Cluster>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </TableScroll>
  );
}
