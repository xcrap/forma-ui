import { WeekPlanner } from 'formafui/react';

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const hours = [
  ['08:30', '09:30'],
  ['09:40', '10:40'],
  ['11:00', '12:00'],
  ['13:00', '14:30'],
] as const;
// The day, the lesson of the day, its kind, its name and its room.
const lessons: [string, 0 | 1 | 2 | 3, number, string, string][] = [
  ['Monday', 0, 1, 'Portuguese', 'Room 4'],
  ['Monday', 1, 2, 'Mathematics', 'Room 4'],
  ['Monday', 2, 2, 'Biology', 'Lab'],
  ['Monday', 3, 3, 'Drawing', 'Studio'],
  ['Tuesday', 0, 2, 'Mathematics', 'Room 4'],
  ['Tuesday', 1, 1, 'English', 'Room 7'],
  ['Tuesday', 2, 1, 'History', 'Room 4'],
  ['Wednesday', 0, 1, 'Portuguese', 'Room 4'],
  ['Wednesday', 1, 2, 'Physics', 'Lab'],
  ['Wednesday', 2, 1, 'English', 'Room 7'],
  ['Wednesday', 3, 4, 'Swimming', 'Pool'],
  ['Thursday', 1, 2, 'Mathematics', 'Room 4'],
  ['Thursday', 2, 1, 'Geography', 'Room 2'],
  ['Thursday', 3, 3, 'Music', 'Hall'],
  ['Friday', 0, 2, 'Chemistry', 'Lab'],
  ['Friday', 1, 1, 'Portuguese', 'Room 4'],
  ['Friday', 2, 3, 'Choir', 'Hall'],
];

export default function Example() {
  return (
    <WeekPlanner
      label="Timetable of class 8B"
      title="Class 8B"
      readOnly
      columns={days.map((day) => ({ id: day.toLowerCase(), title: day }))}
      kinds={['Languages and people', 'Science', 'Arts', 'Sport']}
      to="15:00"
      defaultEvents={lessons.map(([day, lesson, kind, name, note]) => ({
        id: `${day}-${lesson}`,
        name,
        note,
        kind,
        column: day.toLowerCase(),
        start: hours[lesson][0],
        end: hours[lesson][1],
      }))}
      style={{ '--fui-week-planner-hour': '3.5rem' }}
    />
  );
}
