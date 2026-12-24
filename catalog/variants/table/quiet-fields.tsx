import { Input, Select, Table, TableScroll } from '@forma-ui/react';

const editions = [
  { name: 'Print', price: '9.50', copies: '12,000', state: 'open' },
  { name: 'Digital', price: '4.00', copies: '3,200', state: 'open' },
  { name: 'Large type', price: '11.00', copies: '400', state: 'closed' },
];

export default function Example() {
  return (
    <TableScroll>
      <Table fields="quiet" aria-label="Prices of the June issue">
        <thead>
          <tr>
            <th scope="col">Edition</th>
            <th scope="col">Orders</th>
            <th scope="col" data-numeric="">
              Price in euros
            </th>
            <th scope="col" data-numeric="">
              Copies
            </th>
          </tr>
        </thead>
        <tbody>
          {editions.map(({ name, price, copies, state }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>
                <Select aria-label={'Orders of ' + name} defaultValue={state}>
                  <option value="open">Open</option>
                  <option value="closed">Closed</option>
                </Select>
              </td>
              <td data-numeric="">
                <Input aria-label={'Price of ' + name} defaultValue={price} inputMode="decimal" />
              </td>
              <td data-numeric="">
                <Input aria-label={'Copies of ' + name} defaultValue={copies} inputMode="numeric" />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </TableScroll>
  );
}
