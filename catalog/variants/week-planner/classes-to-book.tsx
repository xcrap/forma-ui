'use client';
import { useState } from 'react';
import { Button, Dialog, DialogClose, DialogFooter, Stack, WeekPlanner } from 'formafui/react';

const classes = [
  { id: 'mat', name: 'Morning yoga', day: '2027-05-03', start: '09:00', end: '10:00' },
  { id: 'clay', name: 'Clay', day: '2027-05-03', start: '14:00', end: '16:00' },
  { id: 'ink', name: 'Linocut', day: '2027-05-04', start: '10:00', end: '12:00' },
  { id: 'mat-2', name: 'Morning yoga', day: '2027-05-05', start: '09:00', end: '10:00' },
  { id: 'bread', name: 'Sourdough', day: '2027-05-05', start: '11:00', end: '13:30' },
  { id: 'clay-2', name: 'Clay', day: '2027-05-06', start: '14:00', end: '16:00' },
  { id: 'mat-3', name: 'Morning yoga', day: '2027-05-07', start: '09:00', end: '10:00' },
  { id: 'song', name: 'Singing', day: '2027-05-07', start: '15:00', end: '16:30' },
];
/** Where it is, and how many places are free. */
const more = new Map<string, [place: string, seats: number]>([
  ['mat', ['Hall', 4]],
  ['clay', ['Workshop', 2]],
  ['ink', ['Workshop', 6]],
  ['mat-2', ['Hall', 9]],
  ['bread', ['Kitchen', 1]],
  ['clay-2', ['Workshop', 5]],
  ['mat-3', ['Hall', 7]],
  ['song', ['Hall', 12]],
]);

export default function Example() {
  const [mine, setMine] = useState<string[]>([]);
  const [id, setId] = useState('clay');
  const [open, setOpen] = useState(false);
  const seats = more.get(id)?.[1];
  return (
    <Stack>
      <WeekPlanner
        label="Classes in May"
        readOnly
        days={5}
        day="2027-05-04"
        first="2027-05-03"
        last="2027-05-07"
        now="2027-05-04T12:30"
        to="17:00"
        kinds={['Free places', 'You take part']}
        events={classes.map((one) => ({
          ...one,
          note: more.get(one.id)?.[0],
          // Another kind shows which ones are yours.
          kind: mine.includes(one.id) ? 2 : 1,
        }))}
        onEventOpen={(event) => {
          setId(event.id);
          setOpen(true);
        }}
      />
      <Dialog
        size="sm"
        open={open}
        onOpenChange={setOpen}
        dismissButton={false}
        title={classes.find((one) => one.id === id)?.name}
        description={seats === 1 ? 'One place left.' : `${seats} places left.`}
      >
        <DialogFooter>
          <DialogClose variant="secondary">Not now</DialogClose>
          <Button
            hidden={mine.includes(id)}
            onClick={() => {
              setMine([...mine, id]);
              setOpen(false);
            }}
          >
            Book a place
          </Button>
        </DialogFooter>
      </Dialog>
    </Stack>
  );
}
