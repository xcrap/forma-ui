/*
  The money behind Saldo. Nothing here is real: no bank, no shop, no person. The payments are drawn
  from the date, so they end today. What you change is kept in this browser, on top of the drawn
  data, until you reset it from the account menu. From the first change on the payments of the days
  before it stay as they are, because what was changed belongs to one of them.
  Amounts are whole cents: below zero is spent, above zero is received.
*/
const key = 'saldo';

export const me = {
  name: 'Helena Voss',
  short: 'HV',
  email: 'helena.voss@example.com',
};

export const accounts = {
  everyday: { name: 'Everyday', now: 408_620, iban: 'BE71 9990 0417 2269' },
  household: { name: 'Household', now: 118_020, iban: 'BE49 9990 0418 8371' },
  savings: { name: 'Savings', now: 1_955_000, iban: 'BE27 9990 0420 5173' },
};

export const categories = {
  home: 'Home',
  groceries: 'Groceries',
  eating: 'Eating out',
  transport: 'Getting around',
  shopping: 'Shopping',
  culture: 'Culture and sport',
  health: 'Health',
  income: 'Income',
};

export const people = [
  { id: 'jonas', name: 'Jonas Albrecht', short: 'JA' },
  { id: 'marta', name: 'Marta Vidal', short: 'MV' },
  { id: 'pieter', name: 'Pieter de Wael', short: 'PW' },
  { id: 'aino', name: 'Aino Korhonen', short: 'AK' },
  { id: 'lucie', name: 'Lucie Fontaine', short: 'LF' },
  { id: 'davide', name: 'Davide Serra', short: 'DS' },
  { id: 'ingrid', name: 'Ingrid Solheim', short: 'IS' },
];
export const personOf = (id) => people.find((person) => person.id === id);

/* Two cards. The numbers are made up and fail the check that every real one passes. */
const cardList = [
  {
    id: 'everyday',
    number: '9900 6604 1830 4417',
    until: '09 / 29',
    code: '218',
    limits: { shops: 1500, online: 800, cash: 500 },
    uses: { online: true, abroad: true, contactless: true, cash: true },
  },
  {
    id: 'household',
    number: '9900 2175 0962 8802',
    until: '02 / 28',
    code: '640',
    limits: { shops: 600, online: 200, cash: 0 },
    uses: { online: true, abroad: false, contactless: true, cash: false },
  },
];

/* Days, in the time of the reader. */
export const dayOf = (at) => new Date(new Date(at).setHours(0, 0, 0, 0));
export const daysFrom = (at, count) => {
  const day = dayOf(at);
  day.setDate(day.getDate() + count);
  return day;
};
export const iso = (at) => new Date(at).toLocaleDateString('sv-SE');
const monthName = (at) => new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(at);
const at = (day, time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes).getTime();
};

/* What the savings are for. Every month on the 26th the same sum goes to each of them. */
const inMonths = (count) => {
  const today = new Date();
  return iso(new Date(today.getFullYear(), today.getMonth() + count, 1));
};
const goalList = [
  {
    id: 'japan',
    name: 'Japan',
    target: 480_000,
    monthly: 25_000,
    now: 312_000,
    months: 8,
    extra: [
      [38, 'Sold the old bicycle', 32_000],
      [165, 'Tax return', 50_000],
      [214, 'For your birthday', 30_000],
    ],
    by: inMonths(5),
  },
  { id: 'kitchen', name: 'Kitchen', target: 1_400_000, monthly: 40_000, now: 825_000, months: 13 },
  { id: 'bicycle', name: 'Cargo bike', target: 260_000, monthly: 10_000, now: 90_000, months: 9 },
  {
    id: 'rainy',
    name: 'Rainy days',
    target: 600_000,
    monthly: 0,
    now: 600_000,
    months: 0,
    extra: [[74, 'The last of it', 90_000]],
  },
];

/** The same numbers for the same day, on every visit. */
function drawn(text) {
  let seed = 2_166_136_261;
  for (const letter of text) seed = Math.imul(seed ^ letter.charCodeAt(0), 16_777_619);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/* What comes back every month. Energy costs more in winter. */
const energy = (day) =>
  -[8640, 8210, 7120, 5860, 4490, 3980, 3870, 3910, 4380, 5720, 7060, 8190][
    (day.getMonth() + 11) % 12
  ];
const before = (day) => new Date(day.getFullYear(), day.getMonth() - 1, 1);
const lastDay = (day) => new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
/** The 25th, or the Friday before it. */
function payDay(day) {
  const paid = new Date(day.getFullYear(), day.getMonth(), 25);
  while ([0, 6].includes(paid.getDay())) paid.setDate(paid.getDate() - 1);
  return paid.getDate();
}
const monthly = [
  [() => 1, '07:00', 'Van Aken Housing', (day) => `Rent, ${monthName(day)}`, () => -74_000, 'home'],
  [() => 5, '09:10', 'Kade Climbing Hall', () => 'Monthly pass', () => -3900, 'culture'],
  [
    () => 9,
    '08:00',
    'Wren Mobile',
    (day) => `Phone, ${monthName(before(day))}`,
    () => -1700,
    'home',
  ],
  [
    () => 15,
    '08:00',
    'Fairlead',
    (day) => `Internet, ${monthName(day)}`,
    () => -3900,
    'home',
    'household',
  ],
  [payDay, '06:30', 'Brandt & Lund', (day) => `Salary, ${monthName(day)}`, () => 268_000, 'income'],
  [
    () => 28,
    '08:00',
    'Halden Energy',
    (day) => `Electricity, ${monthName(day)}`,
    energy,
    'home',
    'household',
  ],
  [
    lastDay,
    '23:30',
    'Saldo',
    (day) => `Interest, ${monthName(day)}`,
    () => 2660,
    'income',
    'savings',
  ],
];
function planned(day) {
  return monthly
    .filter(([when]) => when(day) === day.getDate())
    .map(([, time, name, note, amount, category, account = 'everyday']) => ({
      at: at(day, time),
      name,
      note: note(day),
      amount: amount(day),
      category,
      account,
    }));
}
/** Money that stays with its owner: it leaves one account and arrives in another. */
const both = (from, to, amount, note) => [
  { name: `To ${accounts[to].name}`, note, amount: -amount, account: from, own: to },
  { name: `From ${accounts[from].name}`, note, amount, account: to, own: from },
];
/** Between accounts of one's own, so the total stays what it is. */
function moved(day) {
  const move = (from, to, amount, time) =>
    both(from, to, amount, 'Every month').map((half) => ({ at: at(day, time), ...half }));
  if (day.getDate() === 2)
    return [
      ...move('everyday', 'household', 24_000, '07:00'),
      {
        at: at(day, '09:24'),
        person: 'jonas',
        note: 'Share of the household',
        amount: 24_000,
        category: 'income',
        account: 'household',
      },
    ];
  return day.getDate() === 26 ? move('everyday', 'savings', 75_000, '07:00') : [];
}

/* What happens in between: on which days of the week, how likely, when, where, and what it costs. */
const habits = [
  ['6', 1, '10:42', 'Groenhof Market', 'groceries', { 'Weekly shop': [6400, 10_800] }, 'household'],
  [
    '3',
    0.8,
    '18:20',
    'Groenhof Market',
    'groceries',
    {
      'Vegetables and bread': [1480, 2260],
      'Milk, eggs and coffee': [1390, 1880],
      'Fish for tonight': [1720, 2640],
    },
  ],
  [
    '12345',
    0.32,
    '08:36',
    'Café Lente',
    'eating',
    {
      'Flat white': [380, 380],
      'Two coffees': [720, 760],
      'Coffee and a cardamom bun': [690, 690],
    },
  ],
  [
    '1245',
    0.24,
    '12:48',
    'Noon Canteen',
    'eating',
    {
      'Soup and a sandwich': [1120, 1240],
      'Lunch with Aino': [2380, 3160],
      'Lentil salad': [1090, 1090],
    },
  ],
  [
    '56',
    0.46,
    '20:52',
    'Osteria Lume',
    'eating',
    { 'Dinner for two': [5480, 7850], 'Pizza and a glass of red': [2150, 2480] },
  ],
  ['4', 0.3, '19:40', 'Kanto Noodles', 'eating', { 'Two bowls to take home': [2350, 2960] }],
  [
    '24',
    0.36,
    '07:41',
    'Regional Rail',
    'transport',
    { 'Ghent to Antwerp, return': [1980, 1980], 'Ghent to Brussels, return': [1940, 1940] },
  ],
  ['7', 0.3, '11:15', 'Velo Commons', 'transport', { 'Bicycle for the day': [1200, 1200] }],
  [
    '57',
    0.3,
    '20:05',
    'Cinema Aurora',
    'culture',
    { 'Two tickets': [2300, 2300], 'One ticket, late show': [950, 950] },
  ],
  [
    '6',
    0.28,
    '15:30',
    'Paperhouse Books',
    'culture',
    { 'Two novels': [2990, 3680], 'A cookbook': [3400, 3950], 'A map of Slovenia': [1450, 1450] },
  ],
  [
    '1356',
    0.1,
    '16:12',
    'Norrby Wool',
    'shopping',
    { 'Winter socks': [2400, 2400], 'A jumper for Jonas': [8900, 8900], Mittens: [3600, 3600] },
  ],
  [
    '26',
    0.12,
    '17:08',
    'Studio Tavel',
    'shopping',
    { 'Desk lamp': [7900, 7900], 'Four glasses': [3400, 3400], 'Linen bedding': [12_900, 12_900] },
  ],
  [
    '1234',
    0.09,
    '17:46',
    'Linden Pharmacy',
    'health',
    { 'Vitamin D and plasters': [1435, 1435], Prescription: [640, 1850] },
  ],
];
const back = [
  ['marta', 'Half of the concert tickets', 3200],
  ['pieter', 'Dinner on Friday', 2840],
  ['lucie', 'Train to Bruges', 1660],
  ['aino', 'Lunch and coffee', 1470],
];
/* The larger things of a year. */
const once = {
  '02-11': ['Maes Dental Practice', 'Check-up and cleaning', -8600, 'health'],
  '04-12': ['Regional Rail', 'Night train to Vienna, two berths', -31_800, 'transport'],
  '05-19': ['Hallam Bicycles', 'New chain and brake pads', -11_240, 'transport'],
  '06-08': ['Tax office', 'Tax return', 61_300, 'income'],
  '07-14': ['Casa Marea', 'Six nights in Trieste', -68_400, 'culture'],
  '09-03': ['Studio Tavel', 'Oak desk', -42_900, 'shopping'],
  '10-21': ['Maes Dental Practice', 'Check-up', -5400, 'health'],
};

function lived(day) {
  const chance = drawn(iso(day));
  const weekday = String(day.getDay() || 7);
  const list = habits.flatMap(
    ([days, likely, time, name, category, costs, account = 'everyday']) => {
      const [happens, which, size, late] = [chance(), chance(), chance(), chance()];
      if (!days.includes(weekday) || happens > likely) return [];
      const notes = Object.entries(costs);
      const [note, [from, to]] = notes[Math.floor(which * notes.length)];
      const amount = -Math.round(from + size * (to - from));
      const minutes = Math.floor(late * 40);
      return { at: at(day, time) + minutes * 60_000, name, note, amount, category, account };
    },
  );
  if (chance() < 0.08) {
    const [person, note, amount] = back[Math.floor(chance() * back.length)];
    list.push({
      at: at(day, '21:10'),
      person,
      note,
      amount,
      category: 'income',
      account: 'everyday',
    });
  }
  return list;
}

/* The last days are written by hand. They are what everybody sees first, and once something is
   changed they stay on their days. */
const recent = [
  [
    ['08:52', 'Café Lente', 'Flat whites, cardamom bun', -1140, 'eating'],
    ['12:26', 'Oude Dok Bakery', 'Rye bread and a lemon tart', -1435, 'groceries'],
  ],
  [
    ['07:41', 'Regional Rail', 'Ghent to Antwerp, return', -1980, 'transport'],
    ['18:05', 'Groenhof Market', 'Weekly shop', -8412, 'groceries', 'household'],
    ['19:34', 'marta', 'Half of the concert tickets', 3200, 'income'],
  ],
  [
    ['16:18', 'Paperhouse Books', 'Two novels and a map of Slovenia', -4190, 'culture'],
    ['20:47', 'Osteria Lume', 'Dinner for two', -6450, 'eating'],
  ],
  [['17:22', 'Linden Pharmacy', 'Vitamin D and plasters', -1435, 'health']],
  [
    ['08:40', 'Café Lente', 'Espresso and a croissant', -560, 'eating'],
    ['15:06', 'Norrby Wool', 'Grey scarf', -5800, 'shopping'],
  ],
  [['20:12', 'pieter', 'A birthday present for Lucie', -2500, 'shopping']],
].map((list) =>
  list.map(([time, who, note, amount, category, account = 'everyday']) => ({
    time,
    ...(personOf(who) ? { person: who } : { name: who }),
    note,
    amount,
    category,
    account,
  })),
);

function draw(now, first) {
  const list = [];
  const start = dayOf(first ? `${first}T00:00` : now);
  for (let ago = 0; ago <= 400; ago++) {
    const day = daysFrom(now, -ago);
    const written = recent[Math.round((start - day) / 864e5)];
    const large = once[iso(day).slice(5)];
    const found = [
      ...planned(day),
      ...moved(day),
      ...(written?.map(({ time, ...rest }) => ({ at: at(day, time), ...rest })) ?? lived(day)),
      ...(large
        ? [
            {
              at: at(day, '11:20'),
              name: large[0],
              note: large[1],
              amount: large[2],
              category: large[3],
              account: 'everyday',
            },
          ]
        : []),
    ];
    found.forEach((payment, index) => {
      if (payment.at <= now) list.push({ id: `${iso(day)}-${index}`, ...payment });
    });
  }
  return list;
}

/* What the reader changed. */
function read() {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? {};
  } catch {
    return {};
  }
}
const untouched = () => ({
  added: [],
  edited: {},
  requests: [],
  planned: [],
  cards: {},
  goals: { made: [], edited: {}, moves: [] },
});
const now = Date.now();
let changes = { ...untouched(), ...read() };
changes.day ??= dayOfOld(changes);
/**
 * Changes from before their day was kept. The newest moment in them is the best guess: things that
 * were made have it in their id, and payments that were changed the day they are of.
 */
function dayOfOld({ added, edited, requests, planned, goals }) {
  const made = [...added, ...requests, ...planned, ...goals.made, ...goals.moves]
    .map(({ id }) => Number(/-(\d{13})/.exec(id)?.[1]))
    .filter(Boolean)
    .map(iso);
  const days = Object.keys(edited).map((id) => /^\d{4}-\d\d-\d\d(?=-)/.exec(id)?.[0]);
  return [...made, ...days].filter(Boolean).sort().at(-1);
}
function keep() {
  changes.day ??= iso(now);
  try {
    localStorage.setItem(key, JSON.stringify(changes));
  } catch {
    // Without storage the changes last as long as the page.
  }
}
export function reset() {
  changes = untouched();
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing was kept.
  }
}

const base = draw(now, changes.day);
/** Change the fields of one thing, and return what puts back those fields alone. */
function edit(kept, id, fields) {
  const before = { ...kept[id] };
  kept[id] = { ...kept[id], ...fields };
  keep();
  return () => {
    for (const name of Object.keys(fields))
      if (name in before) kept[id][name] = before[name];
      else delete kept[id][name];
    keep();
  };
}
/** Take an entry back out of a list. */
const without = (list, id) => {
  const at = list.findIndex((entry) => entry.id === id);
  if (at >= 0) list.splice(at, 1);
  keep();
};
// What was planned for a day that has come is a payment now.
for (const payment of changes.planned.filter(({ at }) => at <= now)) {
  changes.added.push(payment);
  without(changes.planned, payment.id);
}
/** The newest first. A person has the name and the letters of a person. */
export function payments(account) {
  return [...changes.added, ...base]
    .filter((payment) => !account || payment.account === account)
    .map((payment) => {
      const person = personOf(payment.person);
      return {
        ...payment,
        ...(person && { name: person.name }),
        ...changes.edited[payment.id],
      };
    })
    .sort((one, other) => other.at - one.at);
}
/** Add payments and return what takes them away again. */
export function add(...list) {
  const made = list.map((payment, index) => ({
    id: `own-${Date.now()}-${index}`,
    at: Date.now(),
    account: 'everyday',
    ...payment,
  }));
  changes.added.push(...made);
  keep();
  return () => {
    changes.added = changes.added.filter(({ id }) => !made.some((payment) => payment.id === id));
    keep();
  };
}
export const editPayment = (id, fields) => edit(changes.edited, id, fields);
/** What a payment without a line of its own says. */
export const byYou = 'Sent by you';
/** Send money today, or plan it for another day. */
export function send({ on, ...payment }) {
  if (!on || on <= Date.now()) return add(payment);
  const planned = { id: `plan-${Date.now()}`, account: 'everyday', ...payment, at: on };
  changes.planned.push(planned);
  keep();
  return () => without(changes.planned, planned.id);
}
/** Stop what was planned, and return what plans it again. */
export function stop(id) {
  const planned = changes.planned.find((payment) => payment.id === id);
  without(changes.planned, id);
  return () => {
    changes.planned.push(planned);
    keep();
  };
}
export const move = (from, to, amount) => add(...both(from, to, amount, 'Moved by you'));

/** Ask somebody for money. It counts when it arrives, and until then it can be taken back. */
export function ask(person, amount, note, about) {
  const id = `ask-${Date.now()}-${person}`;
  const request = { id, at: Date.now(), person, amount, note, about };
  changes.requests.unshift(request);
  keep();
  return () => takeBack(id);
}
/** Ask no longer, and return what asks again. */
export function takeBack(...ids) {
  const taken = changes.requests.filter(({ id }) => ids.includes(id));
  for (const id of ids) without(changes.requests, id);
  return () => {
    changes.requests = [...changes.requests, ...taken].sort((one, other) => other.at - one.at);
    keep();
  };
}
export const requests = () =>
  changes.requests.map((request) => ({ ...request, name: personOf(request.person).name }));

const sum = (list) => list.reduce((all, { amount }) => all + amount, 0);
/** What an account holds, or all of them, now or at the end of a day. */
export function balance(account, day) {
  const names = account ? [account] : Object.keys(accounts);
  const today = names.reduce((all, name) => all + accounts[name].now, 0);
  const own = (list) => list.filter((payment) => names.includes(payment.account));
  const added = sum(own(changes.added));
  if (!day) return today + added;
  const end = daysFrom(day, 1).getTime();
  return today + added - sum(own([...changes.added, ...base]).filter(({ at }) => at >= end));
}

/** What went out between two moments, by category, the largest first. */
export function spending(from, to, account) {
  const sums = new Map();
  for (const { at, amount, category } of payments(account))
    if (at >= from && at < to && amount < 0 && category)
      sums.set(category, (sums.get(category) ?? 0) - amount);
  return [...sums].sort((one, other) => other[1] - one[1]);
}

/** What is known to come, the next first. */
export function upcoming(account, days = 32) {
  const known = Array.from({ length: days }, (_, index) => planned(daysFrom(now, index))).flat();
  const own = changes.planned.map((payment) => {
    const name = payment.name ?? personOf(payment.person).name;
    return { ...payment, planned: true, name, note: `To ${name}`, words: payment.note };
  });
  return [...known, ...own]
    .sort((one, other) => one.at - other.at)
    .filter(
      (payment) =>
        payment.at > now &&
        // Interest is no news, except where there is nothing else.
        (account ? payment.account === account : payment.account !== 'savings'),
    );
}

/* How a payment was made, from who is on the other side. */
const paidByItself = new Set(monthly.map(([, , name]) => name));
export function wayOf({ name, own, person, iban, amount }) {
  if (own) return 'Between your accounts';
  if (person || iban) return amount < 0 ? 'Transfer' : 'Received';
  if (name === 'Saldo') return 'Interest';
  if (amount > 0) return 'Received';
  return paidByItself.has(name) ? 'Direct debit' : 'Card';
}
export const cardPayments = (account) =>
  payments(account).filter((payment) => wayOf(payment) === 'Card');

/* The cards. */
export const cards = () =>
  cardList.map((card) => {
    const changed = changes.cards[card.id];
    return {
      ...card,
      ...changed,
      limits: { ...card.limits, ...changed?.limits },
      uses: { ...card.uses, ...changed?.uses },
    };
  });
export const editCard = (id, fields) => edit(changes.cards, id, fields);

/* The goals. */
export function goals() {
  const all = [...goalList, ...changes.goals.made];
  return all
    .map((goal) => {
      const moves = changes.goals.moves.filter((move) => move.goal === goal.id);
      const paid = goal.monthly;
      return { ...goal, ...changes.goals.edited[goal.id], now: goal.now + sum(moves), moves, paid };
    })
    .filter(({ gone }) => !gone);
}
export const editGoal = (id, fields) => edit(changes.goals.edited, id, fields);
/** What it holds stays in the savings, for nothing yet. */
export const removeGoal = (id) => editGoal(id, { gone: true });
export function addGoal(goal) {
  const made = { id: `goal-${Date.now()}`, now: 0, months: 0, ...goal };
  changes.goals.made.push(made);
  keep();
  return { id: made.id, undo: () => without(changes.goals.made, made.id) };
}
/** What the savings hold that is for nothing yet. */
export const spare = () =>
  balance('savings') - goals().reduce((all, { now: holds }) => all + holds, 0);
/** What can leave an account. The savings keep what the goals hold. */
export const free = (account) => (account === 'savings' ? Math.max(0, spare()) : balance(account));
/** Put money into a goal, or take it out with an amount below zero. */
export function moveToGoal(goal, amount, note, from) {
  const entry = { id: `move-${Date.now()}`, at: Date.now(), goal, amount, note };
  const back = from === 'everyday' ? move('everyday', 'savings', amount) : undefined;
  changes.goals.moves.push(entry);
  keep();
  return () => {
    without(changes.goals.moves, entry.id);
    back?.();
  };
}
/** Everything that went into a goal, the newest first, and what it held after each. */
export function historyOf({ now: holds, paid, months, extra = [], moves }) {
  const list = moves.map(({ at, amount, note }) => ({ at, amount, note }));
  const today = dayOf(now);
  for (let ago = 0, found = 0; found < months; ago++) {
    const day = new Date(today.getFullYear(), today.getMonth() - ago, 26, 7);
    if (day > now) continue;
    found++;
    list.push({ at: day.getTime(), amount: paid, note: 'Monthly transfer' });
  }
  for (const [ago, note, amount] of extra) list.push({ at: +daysFrom(now, -ago), amount, note });
  list.sort((one, other) => other.at - one.at);
  const first = holds - sum(list);
  if (first > 0)
    list.push({
      at: +daysFrom(list.at(-1)?.at ?? now, -9),
      amount: first,
      note: 'What you began with',
    });
  let after = holds;
  return list.map((entry) => {
    const line = { ...entry, after };
    after -= entry.amount;
    return line;
  });
}
