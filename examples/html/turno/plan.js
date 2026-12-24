/** The week of a café with five people, and the rules that a plan is checked against. */
export const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const dates = [11, 12, 13, 14, 15, 16, 17];
export const shifts = {
  early: { name: 'Early', from: 7, to: 15 },
  middle: { name: 'Middle', from: 10, to: 18 },
  late: { name: 'Late', from: 14, to: 22 },
};
export const people = [
  { id: 'ana', name: 'Ana Freitas', wage: 9.2 },
  { id: 'marta', name: 'Marta Rocha', wage: 7.4 },
  { id: 'joao', name: 'João Costa', wage: 7.4 },
  { id: 'rui', name: 'Rui Melo', wage: 7.1 },
  { id: 'leonor', name: 'Leonor Melo', wage: 8.1 },
];
export const first = {
  ana: ['early', 'early', 'early', 'early', 'middle', '', ''],
  marta: ['early', 'early', '', '', 'early', 'early', 'early'],
  joao: ['late', 'late', 'late', '', '', '', 'late'],
  rui: ['', '', 'early', 'late', 'late', 'early', 'early'],
  leonor: ['middle', '', 'middle', 'early', 'early', 'late', ''],
};
export const rules = { rest: 11, hours: 40, morning: 2, evening: 1 };

const hour = (value) => `${String(value).padStart(2, '0')}:00`;
export const times = (key) => `${hour(shifts[key].from)} to ${hour(shifts[key].to)}`;
export const length = (key) => (key ? shifts[key].to - shifts[key].from : 0);
export const hoursOf = (week) => week.reduce((sum, key) => sum + length(key), 0);
const firstName = (person) => person.name.split(' ')[0];
const number = (value) => ['no', 'one', 'two', 'three', 'four', 'five'][value] ?? String(value);

/** How many people are in the café at each hour of a day. */
export const crowd = (plan, day) =>
  Array.from(
    { length: 24 },
    (_, at) =>
      people.filter(({ id }) => {
        const shift = shifts[plan[id][day]];
        return shift && at >= shift.from && at < shift.to;
      }).length,
  );

function find(plan, set) {
  const found = [];
  for (const person of people) {
    const week = plan[person.id];
    for (let day = 1; day < 7; day++) {
      if (!week[day - 1] || !week[day]) continue;
      const rest = 24 - shifts[week[day - 1]].to + shifts[week[day]].from;
      if (rest < set.rest)
        found.push({
          kind: 'rest',
          person: person.id,
          day,
          text: `${firstName(person)} finishes at ${hour(shifts[week[day - 1]].to)} on ${days[day - 1]} and starts at ${hour(shifts[week[day]].from)} on ${days[day]}. That is ${rest} hours of rest, not ${set.rest}.`,
        });
    }
    const total = hoursOf(week);
    if (total > set.hours)
      found.push({
        kind: 'hours',
        person: person.id,
        text: `${firstName(person)} works ${total} hours, ${total - set.hours} more than you allow.`,
      });
  }
  for (const [day, name] of days.entries()) {
    const now = crowd(plan, day);
    for (const [part, need, at] of [
      ['morning', set.morning, 8],
      ['evening', set.evening, 20],
    ])
      if (now[at] < need)
        found.push({
          kind: part,
          day,
          text: `${name} ${part} has ${number(now[at])} ${now[at] === 1 ? 'person' : 'people'}. You need ${number(need)}.`,
        });
  }
  return found;
}

const withShift = (plan, id, day, key) => ({
  ...plan,
  [id]: plan[id].map((old, index) => (index === day ? key : old)),
});

/** The first change that solves a problem and makes no new one, or nothing. */
function repair(plan, problem, set, before) {
  const tries = [];
  const day = problem.day;
  if (problem.kind === 'rest') {
    const key = plan[problem.person][day];
    const without = withShift(plan, problem.person, day, '');
    for (const { id, name } of people)
      if (id !== problem.person && !plan[id][day])
        tries.push([
          withShift(without, id, day, key),
          `Give ${days[day]} to ${name.split(' ')[0]}`,
        ]);
    for (const other of Object.keys(shifts))
      if (other !== key)
        tries.push([
          withShift(plan, problem.person, day, other),
          `Start at ${hour(shifts[other].from)} instead`,
        ]);
    tries.push([without, `Give them ${days[day]} off`]);
  } else if (problem.kind === 'hours') {
    for (let index = 6; index >= 0; index--) {
      const key = plan[problem.person][index];
      if (!key) continue;
      const without = withShift(plan, problem.person, index, '');
      for (const { id, name } of people)
        if (id !== problem.person && !plan[id][index])
          tries.push([
            withShift(without, id, index, key),
            `Give ${days[index]} to ${name.split(' ')[0]}`,
          ]);
    }
  } else {
    const key = problem.kind === 'morning' ? 'early' : 'late';
    for (const { id, name } of people)
      if (!plan[id][day]) tries.push([withShift(plan, id, day, key), `Ask ${name.split(' ')[0]}`]);
    for (const { id, name } of people)
      if (plan[id][day] && plan[id][day] !== key)
        tries.push([
          withShift(plan, id, day, key),
          `Move ${name.split(' ')[0]} to the ${problem.kind}`,
        ]);
  }
  const good = tries.find(([next]) => find(next, set).length < before);
  return good && { plan: good[0], label: good[1] };
}

/** Everything that breaks a rule, each with the change that would solve it. */
export function check(plan, set = rules) {
  const found = find(plan, set);
  return found.map((problem) => ({ ...problem, fix: repair(plan, problem, set, found.length) }));
}

export const cost = (plan) =>
  Math.round(people.reduce((sum, { id, wage }) => sum + hoursOf(plan[id]) * wage, 0));
