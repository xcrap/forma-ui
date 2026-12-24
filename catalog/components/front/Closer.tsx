import { useState } from 'react';
import { Badge, Calendar, Chart, Segmented, Table } from '@forma-ui/react';
import { water } from './water';
import { addressOf } from '../../addresses';

const bookings = [
  ['Ana Freitas', 'Mar 5', 'Paid', 'success', '€605'],
  ['Emre Holt', 'Mar 13', 'Half paid', 'warning', '€420'],
  ['Freya Lind', 'Mar 21', 'Paid', 'success', '€735'],
  ['João Costa', 'Apr 2', 'Request', 'neutral', '€280'],
] as const;

const pieces = [
  {
    id: 'calendar',
    name: 'Calendar',
    text: 'One day, or all the days between two. It opens from any date field, and speaks the language of the page.',
    piece: (
      <Calendar
        name="from"
        label="From"
        defaultValue="2027-03-05"
        end={{ name: 'to', label: 'To', defaultValue: '2027-03-12' }}
      />
    ),
  },
  {
    id: 'chart',
    name: 'Chart',
    text: 'The data is a table in your page. The drawing reads it, and so does a screen reader.',
    piece: (
      <Chart
        title="Tide at the harbor"
        variant="area"
        data={water}
        labelHeading="Hour"
        valueHeading="Meters"
        format={{ minimumFractionDigits: 1 }}
      />
    ),
  },
  {
    id: 'table',
    name: 'Table',
    text: 'Rows that sort, filter and select. On a phone each one becomes a card.',
    piece: (
      <Table>
        <thead>
          <tr>
            <th scope="col">Guest</th>
            <th scope="col">Arrives</th>
            <th scope="col">Payment</th>
            <th scope="col" data-align="end">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {bookings.map(([guest, day, state, tone, total]) => (
            <tr key={guest}>
              <th scope="row">{guest}</th>
              <td>{day}</td>
              <td>
                <Badge dot variant={tone}>
                  {state}
                </Badge>
              </td>
              <td data-align="end">{total}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    ),
  },
];

/** Three components at twice their size, one at a time. All of them work. */
export function Closer() {
  const [shown, setShown] = useState('calendar');
  return (
    <section className="front-closer" aria-labelledby="front-closer">
      <h2 id="front-closer">Take a closer look.</h2>
      <div className="front-glass">
        {pieces.map(({ id, name, text, piece }) => (
          <article key={id} data-piece={id} data-shown={id === shown || undefined}>
            <header>
              <h3>
                <a href={addressOf(id)}>{name}</a>
              </h3>
              <p>{text}</p>
            </header>
            <div>{piece}</div>
          </article>
        ))}
      </div>
      <Segmented
        legend="Component"
        name="front-piece"
        hideLegend
        value={shown}
        onValueChange={setShown}
        options={pieces.map(({ id, name }) => ({ value: id, label: name }))}
      />
    </section>
  );
}
