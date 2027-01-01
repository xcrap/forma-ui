import { Heading, Stack, Table, TableScroll, WorkSteps } from 'formafui/react';

export default function Example() {
  return (
    <Stack style={{ inlineSize: '34rem', maxInlineSize: '100%', gap: 'var(--fui-space-6)' }}>
      <Heading level={3} id="slow-question">
        Which requests are slow today?
      </Heading>
      <WorkSteps
        aria-labelledby="slow-question"
        state="done"
        label="Worked for 8 seconds"
        steps={[
          {
            id: 'log',
            label: 'Read the log since midnight',
            detail: '48,112 requests',
            state: 'done',
          },
          { id: 'slow', label: 'Looked at the two slowest', state: 'done' },
          { id: 'change', label: 'Did not change the database', state: 'skipped' },
        ]}
        // Your own Markdown renderer puts its elements here.
        answer={
          <>
            <p>Two of them take longer than a second. Both read every order there is:</p>
            <TableScroll>
              <Table appearance="plain" density="compact" aria-label="Slow requests">
                <thead>
                  <tr>
                    <th scope="col">Request</th>
                    <th scope="col" data-numeric="">
                      Time
                    </th>
                    <th scope="col" data-numeric="">
                      Rows
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">/orders</th>
                    <td data-numeric="">1.8 s</td>
                    <td data-numeric="">48,000</td>
                  </tr>
                  <tr>
                    <th scope="row">/orders/export</th>
                    <td data-numeric="">6.2 s</td>
                    <td data-numeric="">310,000</td>
                  </tr>
                </tbody>
              </Table>
            </TableScroll>
            <p>An index on the day of the order is enough:</p>
            <pre>
              <code>CREATE INDEX orders_day ON orders (created_at);</code>
            </pre>
            <p>It takes about a minute, and nobody has to stop working.</p>
          </>
        }
      />
    </Stack>
  );
}
