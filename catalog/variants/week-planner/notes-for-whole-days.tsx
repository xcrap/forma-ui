import { WeekPlanner } from 'formafui/react';

export default function Example() {
  return (
    <WeekPlanner
      label="Shop in April"
      days={5}
      day="2027-04-05"
      now="2027-04-06T10:40"
      weekStartsOn="monday"
      hourCycle={24}
      from="09:00"
      to="17:00"
      notes={{
        '2027-04-05': 'Closed for Easter',
        '2027-04-06': 'Marta is away',
        '2027-04-07': 'Marta is away',
        '2027-04-09': 'Sale begins',
      }}
      defaultEvents={[
        { id: 'delivery', name: 'Delivery', day: '2027-04-06', start: '09:30', end: '10:30' },
        { id: 'window', name: 'New window', day: '2027-04-06', start: '13:00', end: '15:00' },
        { id: 'school', name: 'School visit', day: '2027-04-07', start: '10:00', end: '11:30' },
        { id: 'order', name: 'Order paper', day: '2027-04-08', start: '09:00', end: '10:00' },
        { id: 'sign', name: 'Book signing', day: '2027-04-08', start: '15:00', end: '16:30' },
        { id: 'count', name: 'Count the stock', day: '2027-04-09', start: '14:00', end: '16:00' },
      ]}
    />
  );
}
