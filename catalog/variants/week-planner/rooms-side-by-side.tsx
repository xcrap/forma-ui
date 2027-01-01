'use client';
import { notify } from 'formafui';
import { useRef, useState } from 'react';
import {
  Stack,
  ToastRegion,
  WeekPlanner,
  type PlannerChange,
  type WeekPlannerEvent,
} from 'formafui/react';

const rooms = [
  { id: 'garden', title: 'Garden room', note: '12 chairs' },
  { id: 'blue', title: 'Blue room', note: '6 chairs' },
  { id: 'studio', title: 'Studio', note: 'With a screen' },
  { id: 'attic', title: 'Attic', note: '4 chairs' },
];
const booked: WeekPlannerEvent[] = [
  { id: 'editors', name: 'Editors', column: 'garden', start: '09:00', end: '10:30' },
  { id: 'reading', name: 'Reading group', column: 'garden', start: '13:00', end: '15:00' },
  { id: 'interviews', name: 'Interviews', column: 'blue', start: '10:00', end: '12:30' },
  {
    id: 'cleaning',
    name: 'Cleaning',
    column: 'studio',
    start: '08:00',
    end: '09:00',
    locked: true,
  },
  { id: 'photos', name: 'Photo session', column: 'studio', start: '11:00', end: '14:00' },
  { id: 'ana', name: 'Ana and Rui', column: 'attic', start: '14:00', end: '15:30' },
];

export default function Example() {
  const [bookings, setBookings] = useState(booked);
  const region = useRef<HTMLDivElement>(null);
  function book(next: WeekPlannerEvent[], { type, id, column, start, end }: PlannerChange) {
    const isTaken = next.some(
      (other) =>
        other.id !== id && other.column === column && other.start < end && start < other.end,
    );
    if (type === 'remove' || !isTaken) return setBookings(next);
    // Without a new list the booking goes back to where it was.
    const room = rooms.find((one) => one.id === column)?.title;
    if (region.current) notify(region.current, `The ${room} is taken at that time.`);
  }
  return (
    <Stack>
      <WeekPlanner
        label="Rooms on Wednesday"
        title="Rooms on Wednesday"
        columns={rooms}
        events={bookings}
        onEventsChange={book}
        to="17:00"
      />
      <ToastRegion ref={region} />
    </Stack>
  );
}
