import { Table, TableScroll } from '@forma-ui/react';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const islands = [
  ['São Miguel', 420, 410, 455, 470, 520, 610, 690, 720, 580, 490, 440, 460],
  ['Terceira', 180, 175, 190, 205, 240, 280, 310, 325, 260, 210, 190, 200],
  ['Pico', 90, 85, 95, 110, 130, 160, 185, 190, 150, 115, 95, 100],
] as const;

export default function Example() {
  return (
    <TableScroll sticky="column" tabIndex={0} role="region" aria-label="Copies sold by island">
      <Table density="compact">
        <thead>
          <tr>
            <th scope="col">Island</th>
            {months.map((month) => (
              <th key={month} scope="col" data-numeric="">
                {month}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {islands.map(([name, ...copies]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {copies.map((copy, month) => (
                <td key={months[month]} data-numeric="">
                  {copy}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
    </TableScroll>
  );
}
