'use client';
import { useState } from 'react';
import { Table, TableDetail, TableExpand, TableScroll } from '@forma-ui/react';

const issues = [
  {
    id: 'spring',
    name: 'Spring',
    copies: '12,000',
    note: 'Printed in Ponta Delgada on uncoated paper.',
  },
  {
    id: 'summer',
    name: 'Summer',
    copies: '14,500',
    note: 'With a folded map of the walking trails.',
  },
  {
    id: 'autumn',
    name: 'Autumn',
    copies: '11,800',
    note: 'The cover is a woodcut from the archive.',
  },
];

export default function Example() {
  const [open, setOpen] = useState('summer');
  return (
    <TableScroll>
      <Table aria-label="Print runs">
        <thead>
          <tr>
            <td />
            <th scope="col">Issue</th>
            <th scope="col" data-numeric="">
              Copies
            </th>
          </tr>
        </thead>
        <tbody>
          {issues.flatMap(({ id, name, copies, note }) => [
            <tr key={id}>
              <td>
                <TableExpand
                  controls={'run-' + id}
                  open={open === id}
                  onClick={() => setOpen(open === id ? '' : id)}
                  aria-label={'Details of ' + name}
                />
              </td>
              <th scope="row">{name}</th>
              <td data-numeric="">{copies}</td>
            </tr>,
            <TableDetail key={id + '-detail'} id={'run-' + id} open={open === id}>
              <td colSpan={3}>{note}</td>
            </TableDetail>,
          ])}
        </tbody>
      </Table>
    </TableScroll>
  );
}
