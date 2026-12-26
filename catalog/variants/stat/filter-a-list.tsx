import { useState } from 'react';
import { Stack, Stat, StatGroup, Table } from 'formafui/react';

const orders = [
  { customer: 'Marta Rocha', state: 'To pack', total: '€84.00' },
  { customer: 'Rui Melo', state: 'On the way', total: '€32.50' },
  { customer: 'Ana Freitas', state: 'On the way', total: '€126.00' },
  { customer: 'João Costa', state: 'To pack', total: '€18.00' },
  { customer: 'Inês Duarte', state: 'Delivered', total: '€47.20' },
];

export default function Example() {
  const [state, setState] = useState('All orders');
  const rowsOf = (name: string) =>
    orders.filter((order) => name === 'All orders' || order.state === name);
  return (
    <Stack style={{ '--fui-stack-gap': '1.5rem' }}>
      <StatGroup label="Orders by state">
        {['All orders', 'To pack', 'On the way', 'Delivered'].map((name) => (
          <Stat
            key={name}
            size="sm"
            label={name}
            value={rowsOf(name).length}
            selected={state === name}
            onClick={() => setState(name)}
          />
        ))}
      </StatGroup>
      <Table aria-label="Orders">
        <thead>
          <tr>
            <th scope="col">Customer</th>
            <th scope="col">State</th>
            <th scope="col" data-numeric="">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {rowsOf(state).map(({ customer, state: now, total }) => (
            <tr key={customer}>
              <th scope="row">{customer}</th>
              <td>{now}</td>
              <td data-numeric="">{total}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Stack>
  );
}
