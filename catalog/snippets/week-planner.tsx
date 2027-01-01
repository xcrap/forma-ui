import { WeekPlanner, type WeekPlannerEvent } from 'formafui/react';

const events: WeekPlannerEvent[] = [
  {
    id: 'week-start',
    name: 'Week start',
    day: '2027-03-08',
    start: '09:00',
    end: '10:00',
    kind: 2,
  },
  {
    id: 'layout',
    name: 'Layout, chapter two',
    day: '2027-03-08',
    start: '11:00',
    end: '13:00',
    kind: 1,
  },
  { id: 'printer', name: 'Printer call', day: '2027-03-09', start: '10:00', end: '11:00', kind: 2 },
  {
    id: 'pictures',
    name: 'Choose pictures',
    day: '2027-03-09',
    start: '14:00',
    end: '16:30',
    kind: 1,
  },
  {
    id: 'preface',
    name: 'Write the preface',
    day: '2027-03-10',
    start: '09:00',
    end: '10:30',
    kind: 1,
  },
  { id: 'lunch', name: 'Lunch with Rui', day: '2027-03-10', start: '12:30', end: '13:30', kind: 3 },
  { id: 'ines', name: 'Call Inês', day: '2027-03-10', start: '14:00', end: '14:15', kind: 2 },
  { id: 'stand-up', name: 'Stand-up', day: '2027-03-10', start: '14:30', end: '15:00', kind: 2 },
  { id: 'proofs', name: 'Proofs', day: '2027-03-11', start: '10:00', end: '12:00', kind: 2 },
  { id: 'dentist', name: 'Dentist', day: '2027-03-11', start: '16:00', end: '17:00', kind: 3 },
  { id: 'press', name: 'Press check', day: '2027-03-12', start: '09:00', end: '11:00', kind: 2 },
  { id: 'invoices', name: 'Invoices', day: '2027-03-12', start: '15:00', end: '16:00', kind: 4 },
];

export default function Example() {
  return (
    <WeekPlanner
      label="Studio week"
      day="2027-03-10"
      now="2027-03-10T11:20"
      weekStartsOn="monday"
      kinds={['On my own', 'Together', 'Private', 'Money']}
      defaultEvents={events}
    />
  );
}
