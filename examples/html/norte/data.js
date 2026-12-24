/*
  The work behind this example: nine people who make Cais, an app that sells ferry tickets. None of
  it is real. Days are counted from today, so the current cycle is always in its second week. What
  you change is kept in this browser, on top of what is written here, until you reset it.
*/
const key = 'norte';
const dayLength = 86_400_000;

/* Days are written as 2026-04-09, in the time of the reader. */
export const isoDay = (date) => new Date(date).toLocaleDateString('sv-SE');
export const fromIso = (day) => new Date(day + 'T12:00');
export const today = isoDay(Date.now());
const away = (days, from = today) => isoDay(fromIso(from).getTime() + days * dayLength);
const weekday = (day) => (fromIso(day).getDay() + 6) % 7;
export const daysUntil = (day) => Math.round((fromIso(day) - fromIso(today)) / dayLength);

/** A number of working days from today. */
export function workday(steps, from) {
  let day = from || today;
  const way = Math.sign(steps) || 1;
  // Today can be a weekend, and nothing is due then.
  while (weekday(day) > 4) day = away(way, day);
  for (let left = Math.abs(steps); left > 0;) {
    day = away(way, day);
    if (weekday(day) < 5) left--;
  }
  return day;
}

/* Two weeks, from the Monday of last week to the Sunday of this one. */
const monday = away(-weekday(today) - 7);
export const cycle = {
  number: Math.floor((fromIso(monday) - fromIso('2026-01-05')) / (14 * dayLength)) + 1,
  start: monday,
  end: away(13, monday),
};

export const people = [
  { id: 'ines', name: 'Inês Vidal', role: 'Product' },
  { id: 'freja', name: 'Freja Lindholm', role: 'Design' },
  { id: 'aoife', name: 'Aoife Kerrigan', role: 'iPhone app' },
  { id: 'tomasz', name: 'Tomasz Wilk', role: 'Android app' },
  { id: 'joris', name: 'Joris van Dam', role: 'Website' },
  { id: 'nikos', name: 'Nikos Stathakis', role: 'Timetables' },
  { id: 'lorenzo', name: 'Lorenzo Basile', role: 'Payments' },
  { id: 'amina', name: 'Amina Haddou', role: 'Testing' },
  { id: 'pilar', name: 'Pilar Echevarría', role: 'Passenger support' },
].map((person) => ({
  ...person,
  first: person.name.split(' ')[0],
  initials: person.name[0] + person.name.split(' ').at(-1)[0],
}));
/** Whoever sits at this screen. */
export const me = 'ines';
export const personOf = ({ person }) => people.find(({ id }) => id === person);

export const states = {
  doing: 'In progress',
  next: 'Next',
  later: 'Later',
  done: 'Done',
};
export const priorities = ['No priority', 'Low', 'Medium', 'High', 'Urgent'];
export const labels = {
  bug: 'Bug',
  booking: 'Booking',
  tickets: 'Tickets',
  payments: 'Payments',
  crossings: 'Crossings',
  boarding: 'Boarding',
  search: 'Search',
  access: 'Accessibility',
  account: 'Account',
};
/**
 * What the work adds up to. It starts on a Monday, so many weeks from this one, and lasts a number
 * of weeks. What was finished for it before the tasks of this list is in days.
 */
export const projects = {
  changes: {
    name: 'When plans change',
    goal: 'Money back and another boat, without writing to anyone.',
    lead: 'lorenzo',
    start: -5,
    weeks: 8,
    before: 11,
    marks: [[1, 'Faial and Pico join']],
  },
  departures: {
    name: 'Departures you can trust',
    goal: 'The right hour, the right berth and how full the boat is.',
    lead: 'nikos',
    start: -6,
    weeks: 11,
    before: 16,
    marks: [[3, 'Greek timetables arrive']],
  },
  offline: {
    name: 'Tickets without a signal',
    goal: 'A ticket that opens on any quay and on every boat.',
    lead: 'aoife',
    start: -4,
    weeks: 6,
    before: 9,
    marks: [[1, 'A day with the crew in Horta']],
  },
  search: {
    name: 'Search that forgives',
    goal: 'Ports are found as people write them.',
    lead: 'pilar',
    start: -7,
    weeks: 8,
    before: 9,
  },
  access: {
    name: 'Everyone books alone',
    goal: 'With one thumb, with large text and with a screen reader.',
    lead: 'freja',
    start: -3,
    weeks: 8,
    before: 3,
    marks: [[4, 'Review by the blind association']],
  },
  gate: {
    name: 'Boarding at the gate',
    goal: 'The crew looks at people and not at the phone.',
    lead: 'amina',
    start: -2,
    weeks: 7,
    before: 3,
    marks: [[2, 'New scanners in Madalena']],
  },
  cars: {
    name: 'Cars, bicycles and children',
    goal: 'Everyone pays for what they bring, and nothing else.',
    lead: 'joris',
    start: -1,
    weeks: 8,
    before: 0,
  },
  family: {
    name: 'One account for a family',
    goal: 'One person pays, everyone has a ticket, nobody has a password.',
    lead: 'tomasz',
    start: 3,
    weeks: 6,
    before: 0,
  },
  summer: {
    name: 'Ready for the summer',
    goal: 'A season pass, cabins, and two lines on one ticket.',
    lead: 'ines',
    start: 5,
    weeks: 8,
    before: 0,
    marks: [[8, 'Prices for the season are fixed']],
  },
  languages: {
    name: 'Three more languages',
    goal: 'Basque, Galician and Catalan, buttons included.',
    lead: 'pilar',
    start: 6,
    weeks: 5,
    before: 0,
  },
};
/** In days of one person. */
export const estimates = [0.5, 1, 2, 3, 5, 8];

/*
  Number, title, state, priority, labels, estimate, person, day (due, or finished when it is done),
  whether it is in this cycle, and its parts. A part that is done starts with "+".
*/
const written = [
  [
    312,
    'Refund when a crossing is canceled for weather',
    'doing',
    4,
    'payments crossings',
    5,
    'lorenzo',
    1,
    1,
    '+Read the cancellation from the harbor office|+Refund the card without a request|+Refund vouchers as vouchers|Tell the passenger before the money moves|Show it on the receipt',
  ],
  [
    298,
    'Payment is lost when the bank app takes over',
    'doing',
    4,
    'bug payments',
    2,
    'tomasz',
    -1,
    1,
    '+Repeat it with three banks|Keep the booking while the app sleeps|Ask the bank again on return',
  ],
  [
    287,
    'Ticket stays readable in sunlight',
    'doing',
    3,
    'tickets access',
    2,
    'freja',
    0,
    1,
    '+Measure at noon on the quay in Horta|+Black on white, also in dark mode|+Larger boarding code|Check with two scanners',
  ],
  [
    305,
    'Boarding code opens without a signal',
    'doing',
    3,
    'tickets boarding',
    3,
    'aoife',
    3,
    1,
    '+Keep the ticket on the phone|+Renew the code from the clock of the phone|Say when it was last checked|Clear it two days after the crossing',
  ],
  [
    309,
    'Search accepts “Sao Jorge” without the tilde',
    'doing',
    2,
    'search',
    1,
    'nikos',
    0,
    1,
    '+Compare names without accents|+Add the names people use, like “Zante”|Put the closest port first',
  ],
  [
    314,
    'Show how full the next three boats are',
    'doing',
    2,
    'crossings',
    3,
    'nikos',
    4,
    1,
    '+Agree on the numbers with the ferry lines|Three words instead of a percentage|Leave it out when a line does not send it',
  ],
  [
    293,
    'Screen reader says the departure before the price',
    'doing',
    2,
    'access booking',
    1,
    'amina',
    2,
    1,
    '+Write down what VoiceOver says today|Same order in TalkBack',
  ],
  [
    301,
    'Ask for the length of the car before showing a price',
    'doing',
    2,
    'booking',
    2,
    'joris',
    4,
    1,
    '+Lengths of the forty most common cars|Remember the car for the next trip|Explain the roof box',
  ],

  [
    310,
    'Timetable follows the clock of the port, not of the phone',
    'next',
    3,
    'bug crossings',
    2,
    'nikos',
    5,
    1,
  ],
  [
    303,
    'Tell people at the gate when the berth changes',
    'next',
    3,
    'crossings boarding',
    3,
    'tomasz',
    6,
    1,
  ],
  [302, 'Greek names break the passenger list', 'next', 3, 'bug boarding', 2, 'lorenzo', 5, 1],
  [316, 'Move a ticket to a later boat in two taps', 'next', 3, 'booking tickets', 5, 'aoife', 9],
  [
    296,
    'Children under five travel free, so stop asking for a card',
    'next',
    2,
    'booking payments',
    1,
    'joris',
    7,
  ],
  [313, 'Seat map works with one thumb', 'next', 2, 'access booking', 2, 'freja', 8],
  [299, 'Receipt with a VAT number for company trips', 'next', 2, 'payments', 2, 'lorenzo', 10],
  [307, 'Crew can scan tickets with gloves on', 'next', 2, 'boarding', 3, 'amina', 11],
  [290, 'Bicycle ticket that does not pretend to be a car', 'next', 2, 'booking', 2, 'joris', 12],
  [279, 'Add the ticket to the wallet of the phone', 'next', 2, 'tickets', 3, 'aoife', 14],
  [317, 'Say why a card was refused', 'next', 2, 'payments', 1, '', 0],
  [285, 'Start from the port of the last trip', 'next', 1, 'search', 0.5, 'tomasz', 0],

  [271, 'Return trip on another ferry line', 'later', 2, 'booking', 8, '', 0],
  [
    276,
    'Season pass for people who live on the islands',
    'later',
    2,
    'tickets payments',
    8,
    'ines',
    0,
  ],
  [265, 'One person pays for the whole family', 'later', 2, 'account payments', 5, '', 0],
  [259, 'Sign in with a code instead of a password', 'later', 2, 'account', 3, 'tomasz', 0],
  [273, 'Large text no longer cuts the price', 'later', 2, 'access', 2, 'amina', 0],
  [294, 'Say what tomorrow’s wind means for the crossing', 'later', 1, 'crossings', 3, 'pilar', 0],
  [268, 'Choose a cabin on the plan of the deck', 'later', 1, 'booking', 5, 'freja', 0],
  [281, 'Next boat on the lock screen in the morning', 'later', 1, 'crossings', 5, '', 0],
  [254, 'Pets get a line of their own on the ticket', 'later', 1, 'tickets', 1, 'joris', 0],
  [262, 'The app in Basque, Galician and Catalan', 'later', 1, 'account', 3, 'pilar', 0],
  [248, 'Close an account without writing to us', 'later', 1, 'account', 2, '', 0],

  [
    308,
    'Slow connections no longer charge a card twice',
    'done',
    4,
    'bug payments',
    2,
    'lorenzo',
    -1,
    1,
  ],
  [311, '“Buy” stays in view when the keyboard opens', 'done', 2, 'booking', 1, 'tomasz', -1, 1],
  [304, 'The last boat of the day says so', 'done', 2, 'crossings', 1, 'nikos', -2, 1],
  [
    300,
    'Opening a ticket turns the screen to full brightness',
    'done',
    2,
    'tickets',
    1,
    'aoife',
    -3,
    1,
  ],
  [
    297,
    'Prices include the port tax from the start',
    'done',
    3,
    'booking payments',
    2,
    'joris',
    -4,
    1,
  ],
  [291, 'Sold-out departures are easier to read', 'done', 1, 'access', 1, 'freja', -4, 1],
  [
    288,
    'Scanner keeps counting when the crew change phones',
    'done',
    3,
    'bug boarding',
    2,
    'amina',
    -5,
    1,
  ],
  [
    295,
    'Support sees the same ticket as the passenger',
    'done',
    2,
    'tickets account',
    3,
    'pilar',
    -6,
    1,
  ],
  [284, 'Find a booking with a name and a date', 'done', 2, 'search', 2, 'pilar', -7],
];

/*
  What each task is about: who wrote it, its project, the text, and what people said about it, as
  who, how many working days ago, when, and the words.
*/
const about = {
  312: [
    'pilar',
    'changes',
    `When the harbor office cancels a crossing, every passenger gets the money back without asking for it. Today they write to us, and I answer two hundred messages on a windy Tuesday.|The refund goes back to the card or the voucher that paid. The message goes out first, because money that appears without a word worries people.`,
    [
      [
        'pilar',
        5,
        '16:20',
        'After the last storm it was 214 messages in one day, and 180 of them only asked when the money comes.',
      ],
      [
        'lorenzo',
        3,
        '11:05',
        'The card part works in the test shop. Banks take one to three days, so the message has to say that.',
      ],
      ['ines', 2, '9:40', '“One to three days” is good. Please never “shortly”.'],
    ],
  ],
  298: [
    'amina',
    '',
    `The bank app opens, the phone closes ours to save memory, and the passenger comes back to an empty basket. The money is gone and there is no ticket.`,
    [
      [
        'amina',
        4,
        '10:15',
        'Every time on a phone with 4 GB of memory. On newer ones about one time in ten.',
      ],
      [
        'tomasz',
        1,
        '17:30',
        'The booking is kept now. What is missing is to ask the bank what happened once we are back.',
      ],
    ],
  ],
  287: [
    'pilar',
    'offline',
    `At noon on a quay the screen is a mirror. The code has to scan with the brightness at half, and people have to read the hour with sunglasses on.`,
    [
      [
        'freja',
        4,
        '14:10',
        'Measured in Horta at noon. The gray we use for the date disappears completely.',
      ],
      [
        'aoife',
        3,
        '9:55',
        'The larger code still fits on the smallest phone, with the name above it.',
      ],
    ],
  ],
  305: [
    'aoife',
    'offline',
    `There is no signal on most quays and none on the boat. The ticket has to open from the phone itself, and the crew has to be able to trust it.`,
    [
      [
        'aoife',
        4,
        '12:00',
        'The code changes every thirty seconds without a connection, so a picture of it does not work twice.',
      ],
      ['nikos', 4, '12:25', 'And when the clock of the phone is wrong?'],
      [
        'aoife',
        2,
        '10:30',
        'Then it says so and asks for a signal once. I tried it two hours off.',
      ],
    ],
  ],
  309: [
    'pilar',
    'search',
    `People type what their keyboard has. “Sao Jorge”, “Sao Miguel” and “Zante” should find the right port at once.`,
    [
      [
        'pilar',
        5,
        '15:45',
        '“Zante” is one search in nine on the Greek lines, and it finds nothing today.',
      ],
    ],
  ],
  314: [
    'nikos',
    'departures',
    `“Plenty of room”, “filling up” and “last places” are enough to choose another boat. A percentage only starts a discussion at the gate.`,
    [
      [
        'freja',
        1,
        '11:50',
        'Three words and no colors. In the test, red made people think that the boat was canceled.',
      ],
    ],
  ],
  293: [
    'amina',
    'access',
    `VoiceOver reads the price four times before it says when the boat leaves. The departure comes first, then the arrival, then the price.`,
    [
      [
        'amina',
        2,
        '13:15',
        'Dona Graça tried it with me on the phone. She books in two minutes now and used to give up.',
      ],
    ],
  ],
  301: [
    'pilar',
    'cars',
    `Half of the cars that turn up are longer than what was booked, and the difference is paid at the gate with a queue behind it. Ask first, and show the price after that.`,
    [
      [
        'joris',
        2,
        '16:05',
        'On two lines a roof box counts as well. I put it under the length, not on a page of its own.',
      ],
    ],
  ],
  310: [
    'pilar',
    'departures',
    `A phone that is still on Lisbon time shows the boat from Corvo an hour late. The timetable has to follow the port, wherever the phone thinks it is.`,
    [['pilar', 6, '9:10', 'Eleven people missed the 7:15 last month because of this.']],
  ],
  303: [
    'amina',
    'gate',
    `The screens in the hall change too late, and people run from one berth to the other. Everyone with a ticket for that boat gets a message as soon as the harbor office knows.`,
    [],
  ],
  302: [
    'amina',
    'gate',
    `“Παπαδοπούλου” arrives at the gate as a row of question marks, and the crew cannot find the passenger.`,
    [
      [
        'lorenzo',
        3,
        '15:20',
        'It is the list for the crew and not the app. It is written in a very old format.',
      ],
    ],
  ],
  316: [
    'ines',
    'changes',
    `Moving a ticket takes nine steps and a message to support. It should be the ticket, the next boat, and done. A difference in price is shown before the second tap.`,
    [
      [
        'aoife',
        2,
        '14:35',
        'Two taps work when the price is the same. With a difference it needs a third one, and I think that is right.',
      ],
    ],
  ],
  296: [
    'pilar',
    'cars',
    `We ask for a card for a child who pays nothing. One family in four stops there.`,
    [],
  ],
  313: [
    'freja',
    'access',
    `The plan of the deck is too wide for a thumb, so people pick the wrong seat and write to us. One row at a time is enough.`,
    [],
  ],
  299: [
    'pilar',
    'changes',
    `People who travel for work need a receipt with the VAT number of their company. Today they ask for it, and I make each one by hand.`,
    [],
  ],
  307: [
    'amina',
    'gate',
    `The crew wears gloves in January, and the button to scan again is as large as a fingernail.`,
    [],
  ],
  290: [
    'joris',
    'cars',
    `There is no ticket for a bicycle, so people book a small car for €38 and ask for the money back at the gate.`,
    [],
  ],
  279: [
    'aoife',
    'offline',
    `Passengers ask for this more than for anything else: the ferry ticket beside the boarding passes they already keep on the phone.`,
    [],
  ],
  317: [
    'pilar',
    'changes',
    `“Something went wrong” is what we say for an old card, for too little money and for a bank that is asleep. Each of them needs something else from the passenger.`,
    [],
  ],
  285: [
    'tomasz',
    'search',
    `Most people leave from the port they arrived at. Start there, and keep the change one tap away.`,
    [],
  ],
  271: [
    'ines',
    'summer',
    `Out with one line and back with another, in one payment. The lines have to agree on refunds first.`,
    [],
  ],
  276: [
    'ines',
    'summer',
    `People who live on the islands cross eighty times a year. One pass, one price, and no booking for those who walk on.`,
    [
      [
        'ines',
        4,
        '10:00',
        'Two of the five ferry lines said yes. The others want to see the numbers of a full winter.',
      ],
    ],
  ],
  265: [
    'pilar',
    'family',
    `Four tickets, four phones and one card. Whoever pays gets one receipt, and everyone gets a ticket of their own.`,
    [],
  ],
  259: [
    'tomasz',
    'family',
    `One message in four is about a forgotten password. Send a code to the phone and forget about passwords.`,
    [],
  ],
  273: [
    'amina',
    'access',
    `With the largest text the price ends in three dots, and that is the one thing nobody wants to guess.`,
    [],
  ],
  294: [
    'pilar',
    'departures',
    `“West, 40 km/h” says nothing to most people. Say how likely it is that the boat sails, and when we will know for certain.`,
    [],
  ],
  268: [
    'freja',
    'summer',
    `The deck as the crew draws it, with the cabins that are still free. The stairs and the noisy side are on it too.`,
    [],
  ],
  281: [
    'nikos',
    'departures',
    `For those who take the same boat every morning: the next departure on the lock screen, until nine o’clock.`,
    [],
  ],
  254: [
    'joris',
    'cars',
    `The crew has to know about the dog before it stands on the ramp: how large it is, and whether it travels in a box.`,
    [],
  ],
  262: [
    'pilar',
    'languages',
    `The words are ready and the buttons are not. “Reserve” is four letters longer in Basque.`,
    [],
  ],
  248: [
    'ines',
    'family',
    `One page and one question. Tickets that are still valid stay on the phone.`,
    [],
  ],
  308: [
    'pilar',
    '',
    `A second tap on a slow connection sent the payment again. The button waits now, and the bank gets one number for one payment.`,
    [['pilar', 1, '18:10', 'Not one message about this since Monday.']],
  ],
  311: [
    'tomasz',
    'access',
    `On small phones the keyboard covered the only button of the page.`,
    [],
  ],
  304: [
    'nikos',
    'departures',
    `“Last boat today” stands beside the departure from four hours before it leaves.`,
    [],
  ],
  300: [
    'aoife',
    'offline',
    `The screen goes to full brightness while the code is open, and back to where it was afterwards.`,
    [],
  ],
  297: [
    'joris',
    'cars',
    `The tax of the port used to appear on the last page. The first price is now the one that people pay.`,
    [],
  ],
  291: [
    'freja',
    'access',
    `Crossed out was hard to read. A boat that is full stays in the list with the words “Sold out”.`,
    [],
  ],
  288: [
    'amina',
    'gate',
    `The count started again from zero when the next shift signed in. It belongs to the boat now and not to the phone.`,
    [],
  ],
  295: [
    'pilar',
    'offline',
    `My screen shows the ticket as the passenger sees it, with the same words, so “the button below” means the same to both of us.`,
    [],
  ],
  284: [
    'pilar',
    'search',
    `For people who lost the mail: a name and a date find the booking, and a code to the phone opens it.`,
    [],
  ],
};
/** Written with a line between two paragraphs. The editor keeps it as HTML from then on. */
const paragraphs = (text) =>
  text
    .split('|')
    .map((line) => `<p>${line}</p>`)
    .join('');
/** These came into the cycle after it had begun, so many days later. */
const joined = { 298: 3, 302: 7 };

const first = written.map(
  ([id, title, state, priority, names, estimate, person, day, inCycle, parts]) => ({
    id: String(id),
    title,
    state,
    priority,
    labels: names.split(' '),
    estimate,
    person,
    due: state === 'done' || (!day && state !== 'doing') ? '' : workday(day),
    closed: state === 'done' ? workday(day) : '',
    cycle: !!inCycle,
    joined: away(joined[id] ?? 0, cycle.start),
    by: about[id][0],
    project: about[id][1],
    text: paragraphs(about[id][2]),
    written: away(-Math.round((320 - id) * 0.7 + 6)),
    parts: (parts ? parts.split('|') : []).map((part, at) => ({
      words: part.replace(/^\+/, ''),
      done: part.startsWith('+'),
      // One a day, and the last one yesterday or the day before.
      day: part.startsWith('+')
        ? workday(-Math.max(1, (parts.match(/(^|\|)\+/g) ?? []).length * 2 - at * 2 - (id % 2)))
        : '',
    })),
  }),
);

/* Before the office opens, what came this morning came yesterday morning. */
const morning = workday(new Date().getHours() < 10 ? -1 : 0);
/* Three questions wait in the inbox. Each has two answers, and an answer does something. */
export const messages = [
  {
    id: 'faial',
    from: 'lorenzo',
    task: '312',
    day: morning,
    at: '9:12',
    line: 'Faial sends its cancellations as a picture',
    text: 'The harbor office on Faial sends its cancellations as a picture in an email. I can read them by hand until that changes, or we leave Faial out of the first version. Which one do you prefer?',
    answers: [
      {
        words: 'Read them by hand',
        says: 'Read them by hand for now. Leaving an island out is worse.',
      },
      {
        words: 'Leave Faial out',
        says: 'Leave Faial out for now, and say so in the app.',
        part: 'Add Faial once it sends a file',
      },
    ],
  },
  {
    id: 'scanner',
    from: 'amina',
    task: '287',
    day: morning,
    at: '8:40',
    line: 'Two of three scanners read the new code',
    text: 'Two of the three scanners read the new code at noon, from an arm’s length. The old one in Madalena needs the ticket held closer. It is replaced in two weeks anyway. Is that good enough to finish this?',
    answers: [
      {
        words: 'Good enough',
        says: 'Good enough. Thank you for standing in the sun.',
        state: 'done',
      },
      { words: 'Not yet', says: 'Not yet. Madalena is the busiest gate we have.', days: 3 },
    ],
  },
  {
    id: 'box',
    from: 'joris',
    task: '301',
    day: workday(-1, morning),
    at: '17:25',
    line: 'The roof box costs extra on two lines',
    text: 'I only heard today that a roof box costs extra on two of the lines. I need two more days for it, or we start without the roof box and people pay for it at the gate, as they do now.',
    answers: [
      {
        words: 'Take two more days',
        says: 'Take the two days. The gate is where it hurts.',
        days: 2,
      },
      {
        words: 'Start without it',
        says: 'Start without it. We add it when we know the prices.',
        drop: 'Explain the roof box',
      },
    ],
  },
];

/*
  What was changed here, on top of what is written above: tasks by number, what happened to them,
  the answers in the inbox and the weeks that projects were moved.
*/
const nothing = { tasks: {}, log: [], answers: {}, moved: {} };
let kept = nothing;
try {
  kept = { ...nothing, ...JSON.parse(localStorage.getItem(key)) };
} catch {
  // Private windows can refuse, and the list then starts as it was written.
}
export let tasks = [];
function build() {
  const known = new Set(first.map(({ id }) => id));
  tasks = [
    ...first.map((task) => ({ ...task, ...kept.tasks[task.id] })),
    ...Object.values(kept.tasks).filter(({ id }) => id && !known.has(id)),
  ].filter(({ gone }) => !gone);
}
build();
export const taskOf = (id) => tasks.find((task) => task.id === id);

/** Keep a new state of everything, and give back the way to undo it. */
function keep(next) {
  const before = kept;
  const store = (state) => {
    kept = state;
    build();
    try {
      localStorage.setItem(key, JSON.stringify(kept));
    } catch {
      // The change still counts for as long as the page is open.
    }
  };
  store({ ...kept, ...next });
  return () => store(before);
}
// Another tab with Norte changes this one too.
export function follow(run) {
  addEventListener('storage', (event) => {
    if (event.key !== key) return;
    kept = { ...nothing, ...JSON.parse(event.newValue) };
    build();
    run();
  });
}

/* What is worth telling in the history of a task. */
const told = [
  'state',
  'person',
  'priority',
  'labels',
  'estimate',
  'due',
  'cycle',
  'project',
  'title',
];
/** Change some tasks at once. Gives back the way to undo it. */
export function change(ids, patch) {
  const at = Date.now();
  const next = { ...kept.tasks };
  const log = [...kept.log];
  for (const id of ids) {
    const task = taskOf(id);
    const more = { ...(typeof patch === 'function' ? patch(task) : patch) };
    // A task that is finished has the day it was finished, and no other.
    if (more.state && more.state !== task.state) more.closed = more.state === 'done' ? today : '';
    if (more.cycle && !task.cycle) more.joined = today;
    // Its own place in the order ends where the order would say something new.
    if ('priority' in more || 'due' in more) more.rank ??= null;
    next[id] = { ...next[id], ...more };
    for (const name of told)
      if (name in more && String(more[name]) !== String(task[name]))
        log.push({ task: id, by: me, at, name, to: more[name] });
    for (const part of more.parts ?? [])
      if (part.done && !task.parts.find(({ words }) => words === part.words)?.done)
        log.push({ task: id, by: me, at, name: 'part', to: part.words });
  }
  return keep({ tasks: next, log });
}
export function add(task) {
  // A number belongs to one task for good, also when that was deleted.
  const id = String(Math.max(317, ...Object.keys(kept.tasks).map(Number)) + 1);
  const undo = keep({
    tasks: {
      ...kept.tasks,
      [id]: {
        due: '',
        person: '',
        labels: [],
        parts: [],
        estimate: 0,
        cycle: false,
        project: '',
        text: '',
        by: me,
        written: today,
        joined: today,
        ...task,
        id,
        closed: '',
      },
    },
    log: [...kept.log, { task: id, by: me, at: Date.now(), name: 'written' }],
  });
  return { id, undo };
}
export const comment = (id, text) =>
  keep({ log: [...kept.log, { task: id, by: me, at: Date.now(), name: 'comment', text }] });
export function reset() {
  keep(nothing);
}

/*
  The place of a task in the order: the priority, then the day, then the number. A card that was put
  between two others keeps a place of its own, until its priority or its day changes.
*/
export const place = ({ rank, priority, due, id }) =>
  rank ?? -priority * 1e6 + (due ? Math.min(daysUntil(due), 9e3) : 9e3) * 1e2 - id / 1e2;
const byPlace = (a, b) => place(a) - place(b);
export const lastFirst = (a, b) => b.closed.localeCompare(a.closed) || b.id - a.id;
/** All tasks as the list shows them when nobody has asked for something else. */
export const inOrder = () =>
  Object.keys(states).flatMap((state) =>
    tasks.filter((task) => task.state === state).sort(state === 'done' ? lastFirst : byPlace),
  );

/* What happened to a task, the oldest first. */
const moment = (day, time) => fromIso(day).setHours(...time.split(':').map(Number), 0, 0);
export function historyOf(task) {
  const known = about[task.id];
  const own = kept.log.filter((entry) => entry.task === task.id);
  if (!known) return own;
  const entries = [
    { by: task.by, at: moment(task.written, '10:30'), name: 'written' },
    ...known[3].map(([by, ago, time, text]) => ({
      by,
      at: moment(workday(-ago), time),
      name: 'comment',
      text,
    })),
  ];
  const { parts, person, closed } = first.find(({ id }) => id === task.id);
  parts
    .filter(({ done }) => done)
    .forEach(({ words, day }, at) =>
      entries.push({ by: person, at: moment(day, `11:${20 + at * 7}`), name: 'part', to: words }),
    );
  if (closed) entries.push({ by: person, at: moment(closed, '16:45'), name: 'state', to: 'done' });
  for (const message of messages)
    if (message.task === task.id)
      entries.push({
        by: message.from,
        at: moment(message.day, message.at),
        name: 'comment',
        text: message.text,
      });
  return [...entries, ...own].sort((a, b) => a.at - b.at);
}

/* The inbox. An answer is said under the task, and can change it. */
export const answerTo = ({ id }) => kept.answers[id];
export const waiting = () => messages.filter((message) => !answerTo(message));
export function answer(message, { says, words, state, days, part, drop }) {
  const task = taskOf(message.task);
  const patch = {
    ...(state && { state }),
    ...(days && { due: workday(days, task?.due) }),
    ...((part || drop) && {
      parts: [
        ...(task?.parts.filter((one) => one.words !== drop) ?? []),
        ...(part ? [{ words: part, done: false, day: '' }] : []),
      ],
    }),
  };
  const before = kept;
  if (task) {
    comment(message.task, says);
    if (Object.keys(patch).length) change([message.task], patch);
  }
  const undo = keep({ answers: { ...kept.answers, [message.id]: { says, words } } });
  return () => {
    undo();
    keep(before);
  };
}

/* The cycle, in days of work. */
const partsLeft = ({ parts }, day = today) =>
  parts.length ? parts.filter((part) => !part.done || part.day > day).length / parts.length : 1;
/** What is left of a task at the end of a day. A task is as far as its parts are. */
export const leftOf = (task, day = today) =>
  task.closed && task.closed <= day ? 0 : task.estimate * partsLeft(task, day);
export const inCycle = () => tasks.filter((task) => task.cycle);
export const total = (list, of) => list.reduce((sum, item) => sum + of(item), 0);
/** The working days of the cycle, with what was left on each of them until today. */
export function burn() {
  const list = inCycle();
  const days = [];
  for (let day = cycle.start; day <= cycle.end; day = away(1, day))
    if (weekday(day) < 5) days.push(day);
  const planned = total(
    list.filter((task) => task.joined <= cycle.start),
    ({ estimate }) => estimate,
  );
  return {
    planned,
    added: total(list, ({ estimate }) => estimate) - planned,
    days: days.map((day, at) => ({
      day,
      even: planned * (1 - (at + 1) / days.length),
      left:
        day <= today
          ? total(
              list.filter((task) => task.joined <= day),
              (task) => leftOf(task, day),
            )
          : undefined,
      closed: list.filter((task) => task.closed === day),
      joined: list.filter((task) => task.joined === day && day !== cycle.start),
    })),
  };
}
/** Working days until the end of the cycle, with today. */
export const daysLeft = () => {
  let left = 0;
  for (let day = today; day <= cycle.end; day = away(1, day)) if (weekday(day) < 5) left++;
  return left;
};

/* The projects. */
const thisMonday = away(-weekday(today));
export const addDays = away;
export function projectOf(id) {
  const project = projects[id];
  if (!project) return;
  const moved = kept.moved[id] ?? 0;
  const list = tasks.filter((task) => task.project === id);
  const all = project.before + total(list, ({ estimate }) => estimate);
  const left = total(list, (task) => leftOf(task));
  const start = away((project.start + moved) * 7, thisMonday);
  const days = project.weeks * 7;
  return {
    ...project,
    id,
    start,
    // The Friday of its last week.
    end: away(days - 3, start),
    days,
    list,
    left,
    share: all ? (all - left) / all : 0,
    marks: (project.marks ?? []).map(([week, words]) => ({
      day: away((week + moved) * 7 + 2, thisMonday),
      words,
    })),
  };
}
export const moveProject = (id, weeks) =>
  keep({ moved: { ...kept.moved, [id]: (kept.moved[id] ?? 0) + weeks } });
