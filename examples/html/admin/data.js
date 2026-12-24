/*
  The shop behind this admin: Tidewheel, a small pottery. Nothing here is real. The orders are drawn
  from a fixed seed and end today, so "Last 7 days" always has something in it. What you change is
  kept in this browser, on top of the drawn data, until you reset it from the account menu.
*/
const key = 'tidewheel-admin';
const hour = 3_600_000;
const now = Date.now();

/* Days are written as 2026-04-09, in the time of the shop and not in UTC. */
export const isoDay = (at) => new Date(at).toLocaleDateString('sv-SE');
export const fromIso = (day) => new Date(day + 'T00:00');
/** The beginning of a day, so many days before today or before another one. */
export function daysAgo(days, from = now) {
  const date = new Date(from);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - days);
}

function saved() {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? {};
  } catch {
    return {};
  }
}
const changes = {
  orders: {},
  products: {},
  customers: {},
  promotions: {},
  settings: {},
  ...saved(),
};
/*
  The day that all of this is drawn for. The first change keeps it, so tomorrow the order with a note
  still has its number, its customer and its date, and the orders of the new day follow after it.
*/
const drawnOn = changes.day ? fromIso(changes.day) : daysAgo(0, lastMoment());
/** Changes from before their day was kept with them: the last moment they know is the best guess. */
function lastMoment() {
  const moments = Object.values(changes.orders).flatMap(({ sentAt, log = [] }) => [
    sentAt ?? 0,
    ...log.map(({ at }) => at),
  ]);
  return Math.max(0, ...moments) || now;
}
/** False when there was no room, and then a change lasts as long as the page. */
export let isKept = true;
const keep = () => {
  changes.day ??= isoDay(drawnOn);
  try {
    localStorage.setItem(key, JSON.stringify(changes));
    isKept = true;
  } catch {
    isKept = false;
  }
};
export function reset() {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing was kept.
  }
}
// What was shipped from the list is not in the log of older changes, and otherwise in other words.
for (const order of Object.values(changes.orders)) {
  if (!order || order.history) continue;
  order.log ??= [];
  const line = order.log.find(({ title }) => /^(Marked as s|S)hipped$/.test(title));
  if (line) line.title = 'Shipped';
  else if (order.sent && order.sentAt) order.log.push({ at: order.sentAt, title: 'Shipped' });
}
const before = (days) => isoDay(daysAgo(days, drawnOn));
// The days of a code were counted back from today once, and then it never came to its end.
for (const code of Object.values(changes.promotions).filter(Boolean))
  for (const name of ['starts', 'ends'])
    if (typeof code[name] === 'number') code[name] = before(code[name]);

/** The same numbers on every visit. */
function drawn(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
const random = drawn(20);
const pick = (list, chance = random()) => list[Math.floor(chance * list.length)];

export const glazes = {
  Oat: ['#e9dfcc', '#c9b897'],
  Salt: ['#f3f4f1', '#cfd4cf'],
  Kelp: ['#5d7565', '#42574a'],
  Tide: ['#4c7f94', '#335f72'],
  Rust: ['#b4643f', '#8b4728'],
  Slate: ['#66717b', '#475059'],
  Butter: ['#ecca74', '#c79f3f'],
  Ink: ['#2c343b', '#161b20'],
};

export const categories = [
  'Mugs and cups',
  'Bowls',
  'Plates',
  'Jugs and teapots',
  'Vases and planters',
  'Kitchen',
];

// Name, category, kind, price, price before, weight in grams, glazes, sizes, stock, state, featured.
const shelf = [
  ['Harbor mug', 0, 'mug', 24, 0, 380, 'Oat Tide Kelp Rust', '300 ml|400 ml', 86, 'live', 1],
  ['Tasting cup, set of four', 0, 'cup', 42, 0, 620, 'Salt Ink', '', 23, 'live', 0],
  ['Espresso cup', 0, 'cup', 16, 0, 160, 'Oat Slate Rust', '', 4, 'live', 0],
  ['Night watch mug', 0, 'mug', 28, 34, 410, 'Ink Slate', '400 ml', 41, 'live', 0],
  ['Breakfast bowl', 1, 'bowl', 26, 0, 540, 'Oat Tide Butter', '', 64, 'live', 1],
  ['Noodle bowl', 1, 'bowl', 34, 0, 820, 'Kelp Salt', '', 18, 'live', 0],
  ['Serving bowl', 1, 'bowl', 68, 0, 1640, 'Tide Oat', '26 cm|32 cm', 9, 'live', 1],
  ['Pinch bowl, set of three', 1, 'bowl', 21, 27, 310, 'Butter Rust Oat', '', 0, 'live', 0],
  ['Dinner plate', 2, 'plate', 32, 0, 780, 'Salt Oat Slate', '', 112, 'live', 1],
  ['Side plate', 2, 'plate', 22, 0, 460, 'Salt Oat Slate', '', 97, 'live', 0],
  ['Cake stand', 2, 'stand', 74, 0, 1720, 'Salt', '', 3, 'live', 0],
  ['Oval platter', 2, 'plate', 58, 0, 1380, 'Tide Kelp', '34 cm|42 cm', 14, 'live', 0],
  ['Low-tide jug', 3, 'jug', 46, 0, 890, 'Tide Oat', '600 ml|1.2 l', 27, 'live', 1],
  ['Milk jug', 3, 'jug', 24, 0, 340, 'Salt Butter', '', 31, 'live', 0],
  ['Teapot for two', 3, 'teapot', 78, 0, 940, 'Kelp Ink', '', 6, 'live', 1],
  ['Teapot for six', 3, 'teapot', 112, 0, 1720, 'Kelp', '', 0, 'live', 0],
  ['Bud vase', 4, 'bud', 19, 0, 240, 'Rust Tide Butter Ink', '', 73, 'live', 0],
  ['Shoulder vase', 4, 'vase', 64, 0, 1260, 'Oat Slate', '18 cm|26 cm', 11, 'live', 1],
  ['Hanging planter', 4, 'planter', 38, 46, 760, 'Rust Kelp', '', 22, 'live', 0],
  ['Window-sill planter', 4, 'planter', 44, 0, 1180, 'Salt Kelp', '', 5, 'live', 0],
  ['Butter dish', 5, 'dish', 36, 0, 610, 'Butter Salt', '', 34, 'live', 0],
  ['Salt cellar', 5, 'jar', 22, 0, 330, 'Oat Ink', '', 48, 'live', 0],
  ['Utensil jar', 5, 'jar', 34, 0, 980, 'Slate Oat', '', 26, 'live', 0],
  ['Spoon rest', 5, 'plate', 12, 0, 140, 'Tide Rust Butter', '', 58, 'live', 0],
  ['Lidded storage jar', 5, 'jar', 52, 0, 1130, 'Kelp', '0.8 l|1.5 l', 0, 'draft', 0],
  ['Glaze sample tiles', 5, 'tile', 9, 0, 120, 'Oat Tide Kelp Rust Butter', '', 140, 'hidden', 0],
];

export const slug = (text) =>
  text
    .normalize('NFD')
    .replace(/[^a-z\d\s-]/gi, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-');

const firstProducts = shelf.map(
  ([name, category, kind, price, before, weight, colors, sizes, stock, state, featured], i) => {
    const glaze = colors.split(' ');
    const size = sizes ? sizes.split('|') : [''];
    const ref = kind.slice(0, 2).toUpperCase() + String(101 + i);
    const variants = size.flatMap((s, n) =>
      glaze.map((g, m) => ({
        glaze: g,
        size: s,
        sku: [ref, g.slice(0, 3).toUpperCase(), s.replace(/[^\d.]/g, '')].filter(Boolean).join('-'),
        price: price + n * Math.round(price * 0.3),
        stock: 0,
        share: 1 + ((i + n + m) % 3),
      })),
    );
    const shares = variants.reduce((sum, { share }) => sum + share, 0);
    let left = stock;
    for (const variant of variants) {
      variant.stock = Math.min(left, Math.round((stock * variant.share) / shares));
      left -= variant.stock;
      delete variant.share;
    }
    variants[0].stock += left;
    return {
      id: ref,
      name,
      category: categories[category],
      price,
      before,
      weight,
      variants,
      photos: glaze.map((g, n) => ({ id: ref + '-' + n, glaze: g, alt: `The glaze ${g}` })),
      state,
      featured: !!featured,
      path: slug(name),
      added: 760 - i * 27,
      text: `<p>Thrown by hand and fired twice, so no two are quite the same. ${name} comes in ${new Intl.ListFormat('en').format(glaze)}.</p><ul><li>Stoneware, lead-free glaze</li><li>Fine in the dishwasher and the microwave</li></ul>`,
      search: `${name} in hand-thrown stoneware. Made in small batches and sent within two days.`,
    };
  },
);

const people = [
  ['Ingrid Solheim', 'Bergen', 'NO', '5003', 'Fjellveien 18'],
  ['Tomás Arriaga', 'Bilbao', 'ES', '48005', 'Calle Somera 9, 3.º izq.'],
  ['Wanjiru Kamau', 'Bristol', 'GB', 'BS6 5TW', '41 Cotham Brow'],
  ['Pascal Morvan', 'Brest', 'FR', '29200', '6 rue de Siam'],
  ['Aoife Brannigan', 'Galway', 'IE', 'H91 E2K3', '12 Dock Road'],
  [
    'Maximiliane Schönberger-Wittenau',
    'Garmisch-Partenkirchen',
    'DE',
    '82467',
    'Bahnhofstraße 112b, Hinterhaus',
  ],
  ['Li Na', 'Rotterdam', 'NL', '3011 GA', 'Wijnhaven 60'],
  ['Joaquim Pestana', 'Horta', 'PT', '9900-017', 'Rua do Mar 22'],
  ['ليلى حدّاد', 'Marseille', 'FR', '13002', '14 quai du Port'],
  ['Søren Ægidius Lindqvist', 'Aarhus', 'DK', '8000', 'Mejlgade 71'],
  ['Beatrix Van den Heuvel', 'Antwerp', 'BE', '2000', 'Kloosterstraat 5'],
  ['Ó', 'Budapest', 'HU', '1052', 'Váci utca 20'],
  ['Rosalind Achterberg', 'Leith', 'GB', 'EH6 6SU', '3 Shore Place'],
  ['Matteo Sgarbi', 'Trieste', 'IT', '34121', 'Via San Nicolò 11'],
  ['Yewande Ogunleye', 'London', 'GB', 'SE15 4QL', 'Flat 7, 88 Choumert Road'],
  ['Krzysztof Wróblewski', 'Gdańsk', 'PL', '80-831', 'ul. Długa 47/3'],
  ['Hanne Vestergaard', 'Copenhagen', 'DK', '1208', 'Kompagnistræde 2'],
  ['Dafydd Prys', 'Aberystwyth', 'GB', 'SY23 2AX', '9 Marine Terrace'],
  ['Eszter Kovács', 'Szeged', 'HU', '6720', 'Oroszlán utca 4'],
  ['Nuno Vilaverde', 'Porto', 'PT', '4050-253', 'Rua das Flores 130'],
  ['Marguerite Delacour', 'Nantes', 'FR', '44000', '2 place Royale'],
  ['Otto Raskó', 'Turku', 'FI', '20100', 'Aurakatu 8'],
  ['Imogen Tregarthen', 'Penzance', 'GB', 'TR18 4AE', '17 Chapel Street'],
  ['Vasiliki Papadimitriou', 'Thessaloniki', 'GR', '546 24', 'Tsimiski 51'],
  ['Jeroen Kuipers', 'Groningen', 'NL', '9712 HM', 'Oude Kijk in ’t Jatstraat 26'],
  ['Clara Montserrat Puig', 'Girona', 'ES', '17004', 'Carrer de la Força 15'],
  ['Emeka Nwosu', 'Lisbon', 'PT', '1200-195', 'Rua da Boavista 84'],
  ['Freya Holmström', 'Gothenburg', 'SE', '411 07', 'Magasinsgatan 3'],
  ['Alasdair Mackinnon', 'Oban', 'GB', 'PA34 4LR', '1 Stafford Street'],
  ['Sidonie Lachapelle', 'Liège', 'BE', '4000', 'rue Hors-Château 40'],
  ['Zdeněk Hrubý', 'Brno', 'CZ', '602 00', 'Kobližná 24'],
  ['Pilar Echevarría', 'San Sebastián', 'ES', '20003', 'Calle Mayor 6'],
  ['Tobias Engelhardt', 'Freiburg', 'DE', '79098', 'Konviktstraße 33'],
  ['Mairead Ní Dhomhnaill', 'Dingle', 'IE', 'V92 K6X4', 'Green Street'],
];
export const countries = {
  NO: 'Norway',
  ES: 'Spain',
  GB: 'United Kingdom',
  FR: 'France',
  IE: 'Ireland',
  DE: 'Germany',
  NL: 'Netherlands',
  PT: 'Portugal',
  DK: 'Denmark',
  BE: 'Belgium',
  HU: 'Hungary',
  IT: 'Italy',
  PL: 'Poland',
  FI: 'Finland',
  GR: 'Greece',
  SE: 'Sweden',
  CZ: 'Czechia',
};
const dials = {
  NO: 47,
  ES: 34,
  GB: 44,
  FR: 33,
  IE: 353,
  DE: 49,
  NL: 31,
  PT: 351,
  DK: 45,
  BE: 32,
  HU: 36,
  IT: 39,
  PL: 48,
  FI: 358,
  GR: 30,
  SE: 46,
  CZ: 420,
};
/* Everyone else is put together from first names, last names and places of one country. */
const more = {
  PT: [
    'Inês Duarte Beatriz Tiago Matilde Lourenço',
    'Quintela Sarmento Falcão Barroso Teles Pimenta',
    [
      ['Coimbra', '3000-150', 'Rua da Sofia'],
      ['Évora', '7000-508', 'Rua de Avis'],
      ['Ponta Delgada', '9500-050', 'Rua de Lisboa'],
    ],
  ],
  GB: [
    'Harriet Callum Priya Rhys Eleanor Jamal',
    'Penhaligon Ashworth Sandhu Thackeray Burridge Lockhart',
    [
      ['Sheffield', 'S1 2HE', 'Division Street'],
      ['Falmouth', 'TR11 3DE', 'Market Street'],
      ['Cardiff', 'CF11 9LJ', 'Cathedral Road'],
    ],
  ],
  DE: [
    'Lena Jonas Mareike Emre Friederike Paul',
    'Brinkmann Yıldız Osterkamp Hollerbach Tiedemann Vogt',
    [
      ['Leipzig', '04109', 'Gottschedstraße'],
      ['Bremen', '28203', 'Ostertorsteinweg'],
      ['Köln', '50674', 'Aachener Straße'],
    ],
  ],
  NL: [
    'Sanne Daan Fenna Ruben Noor Thijs',
    'Hoekstra Verbruggen Dijkgraaf Postma Zwart Kloosterman',
    [
      ['Utrecht', '3511 LN', 'Oudegracht'],
      ['Haarlem', '2011 RD', 'Grote Houtstraat'],
      ['Leiden', '2312 HA', 'Haarlemmerstraat'],
    ],
  ],
  FR: [
    'Camille Bastien Inès Lucien Maëlle Théo',
    'Kerguelen Fournel Astier Benhaddou Vasseur Perrault',
    [
      ['Lyon', '69001', 'rue de la Martinière'],
      ['Rennes', '35000', 'rue Saint-Michel'],
      ['Lille', '59800', 'rue de Gand'],
    ],
  ],
};
for (const [country, [first, last, places]] of Object.entries(more))
  first.split(' ').forEach((name, i) =>
    last.split(' ').forEach((family, j) => {
      const [city, postcode, street] = places[(i + j) % places.length];
      const house = 3 + ((i * 17 + j * 29) % 90);
      const line = /^(FR|GB)$/.test(country) ? house + ' ' + street : street + ' ' + house;
      people.push([name + ' ' + family, city, country, postcode, line]);
    }),
  );
const mail = (name, i) => (slug(name).replace(/-/g, '.') || 'customer.' + i) + '@example.com';
const firstCustomers = people.map(([name, city, country, postcode, street], i) => ({
  id: 'c' + (i + 1),
  name,
  email: mail(name, i),
  phone: i % 4 ? `+${dials[country]} 5550 01${String(i % 100).padStart(2, '0')}` : '',
  city,
  country,
  postcode,
  street,
  account: i % 3 !== 1,
  news: i % 2 === 0,
  note: i === 5 ? 'Courier must ring at the rear building.' : '',
}));

// How often a code was used before the oldest order here. The orders add their own.
const firstPromotions = [
  {
    code: 'FIRSTFIRE',
    name: 'First order',
    kind: 'percent',
    value: 10,
    minimum: 0,
    uses: 184,
    limit: 0,
    once: true,
    starts: before(420),
    ends: null,
    on: true,
  },
  {
    code: 'WINTERTABLE',
    name: 'Winter table',
    kind: 'percent',
    value: 15,
    minimum: 80,
    uses: 0,
    limit: 200,
    starts: before(21),
    ends: before(-11),
    on: true,
  },
  {
    code: 'FREEPOST30',
    name: 'Free delivery from €30',
    kind: 'shipping',
    value: 0,
    minimum: 30,
    uses: 0,
    limit: 0,
    starts: before(140),
    ends: null,
    on: true,
  },
  {
    code: 'SECONDS',
    name: 'Kiln seconds sale',
    kind: 'amount',
    value: 12,
    minimum: 40,
    uses: 0,
    limit: 40,
    starts: before(64),
    ends: before(50),
    on: true,
  },
  {
    code: 'SPRINGCLAY',
    name: 'Spring opening',
    kind: 'percent',
    value: 20,
    minimum: 50,
    uses: 0,
    limit: 150,
    starts: before(-74),
    ends: before(-81),
    on: true,
  },
  {
    code: 'STUDIOFRIENDS',
    name: 'Friends of the studio',
    kind: 'percent',
    value: 25,
    minimum: 0,
    uses: 12,
    limit: 40,
    starts: before(300),
    ends: null,
    on: false,
  },
];

export const methods = ['Card', 'Bank transfer', 'Invoice'];

const passed = Math.round((daysAgo(0) - drawnOn) / (24 * hour));
/** How many days the orders go back. */
export const orderDays = 180 + passed;

function drawOrders(products) {
  const orders = [];
  const known = new Set();
  const live = products.filter(({ state }) => state === 'live');
  let number = 4207;
  for (let ago = 179; ago >= -passed; ago--) {
    const date = daysAgo(ago, drawnOn);
    const weekend = [0, 6].includes(date.getDay());
    // More people buy presents, and the last month went a little better than the one before.
    const season = (date.getMonth() > 9 ? 1.6 : 1) * (ago < 30 ? 1.25 : 1);
    const many = Math.round((0.6 + random() * 2.4) * season * (weekend ? 1.35 : 1));
    for (let n = 0; n < many; n++) {
      const created = date.getTime() + (8 + ((n + random()) / many) * 14) * hour;
      if (created > now) break;
      const items = [];
      for (let k = 1 + Math.floor(random() ** 2 * 4); k > 0; k--) {
        const product = pick(live, random() ** 1.5);
        const variant = pick(product.variants);
        if (items.some(({ sku }) => sku === variant.sku)) continue;
        items.push({
          product: product.id,
          name: product.name,
          glaze: variant.glaze,
          size: variant.size,
          sku: variant.sku,
          price: variant.price,
          count: random() > 0.72 ? 2 + Math.floor(random() * 3) : 1,
        });
      }
      const goods = items.reduce((sum, { price, count }) => sum + price * count, 0);
      // A few people come back again and again, and most buy once or twice.
      const customer = pick(firstCustomers, random() < 0.3 ? random() * 0.12 : random()).id;
      const codes = firstPromotions.filter(
        ({ on, once, minimum, starts, ends }) =>
          on &&
          goods >= minimum &&
          isoDay(date) >= starts &&
          !(ends && isoDay(date) > ends) &&
          !(once && known.has(customer)),
      );
      const code = random() > 0.75 ? pick(codes) : undefined;
      known.add(customer);
      const off = { percent: (goods * code?.value) / 100, amount: code?.value }[code?.kind] ?? 0;
      const discount = Math.round(off * 100) / 100;
      const method = pick(['Card', 'Card', 'Card', 'Bank transfer', 'Invoice']);
      const shipping = goods - discount >= 60 || code?.kind === 'shipping' ? 0 : 6.5;
      const chance = random();
      const old = ago > 3;
      const payment =
        chance > 0.965
          ? 'refunded'
          : chance > 0.92
            ? 'canceled'
            : !old && chance > 0.62
              ? 'unpaid'
              : 'paid';
      const sent = payment === 'paid' && (ago > 5 || (ago > 1 && random() > 0.45));
      const order = {
        id: String(number++),
        created,
        customer,
        items,
        promo: code?.code ?? '',
        discount,
        shipping,
        total: goods - discount + shipping,
        method,
        payment,
        sent,
        sentAt: sent ? created + (8 + random() * (ago > 2 ? 40 : 18)) * hour : 0,
        tracking: sent ? 'TW' + String(10_000_000 + Math.floor(random() * 89_999_999)) : '',
        note:
          random() > 0.94
            ? pick([
                'Gift. Leave the invoice out.',
                'Asked for two of the same batch.',
                'Call before delivery.',
              ])
            : '',
        log: [],
      };
      // An order that somebody has changed goes on only when somebody changes it.
      const days = changes.orders[order.id] ? ago : ago + passed;
      orders.push({ ...order, ...goneOn(order, ago, days) });
    }
  }
  return orders.reverse();
}
/*
  What became of an order until today, if nobody has touched it, and the lines in its history. The
  numbers for this are of the order itself, so those of all others stay what they are.
*/
function goneOn(order, ago, days) {
  const own = drawn(Number(order.id));
  const { created } = order;
  const history = [];
  const add = (at, title) => history.push({ at: Math.min(at, now), title });
  add(created, 'Order placed');
  if (order.payment === 'canceled') {
    add(created + (0.2 + own()) * hour, 'Canceled');
    return { history };
  }
  let { payment, sent, sentAt, tracking } = order;
  let paidAt = created + 60_000;
  if (payment === 'unpaid') {
    if (days <= 3) return { history };
    // Money that did not come at once came in the days after it.
    paidAt = created + (24 + own() * 48) * hour;
    payment = 'paid';
  }
  add(paidAt, 'Paid');
  if (!sent && days > 5 && (payment === 'paid' || ago > 5)) {
    sent = true;
    sentAt = paidAt + (8 + own() * 40) * hour;
    tracking = 'TW' + String(10_000_000 + Math.floor(own() * 89_999_999));
  }
  if (sent) add(sentAt, 'Shipped');
  if (payment === 'refunded') add(sent ? sentAt + 48 * hour : created + 5 * hour, 'Refunded');
  return { payment, sent, sentAt, tracking, history };
}

export const firstSettings = {
  shop: 'Tidewheel',
  email: 'orders@tidewheel.example',
  unpaid: true,
  unpaidHours: 24,
  cancel: true,
  cancelHours: 72,
  shippingFree: true,
  shippingFreeFrom: 60,
  shippingPrice: 6.5,
  pickup: true,
  pickupNote: 'Open Tuesday to Saturday, 10 to 18.',
  low: true,
  lowLimit: 6,
  lowEmail: 'studio@tidewheel.example',
  notify: true,
  cart: false,
  cartHours: 4,
  review: true,
  reviewDays: 14,
  twoStep: true,
  backup: true,
  backupDays: 30,
};

/** The drawn list with the saved changes laid over it, new rows first and removed ones left out. */
function laid(list, name, id) {
  const over = changes[name];
  const known = new Set(list.map((entry) => entry[id]));
  // A part of a row that is not drawn any more is not a row.
  const added = Object.entries(over).filter(([at, change]) => change?.[id] && !known.has(at));
  return [...added.map(([, change]) => change).reverse(), ...list]
    .filter((entry) => over[entry[id]] !== null)
    .map((entry) => ({ ...entry, ...over[entry[id]] }));
}
const drawnOrders = drawOrders(firstProducts);
for (const promotion of firstPromotions)
  promotion.uses += drawnOrders.filter(({ promo }) => promo === promotion.code).length;

export const customers = laid(firstCustomers, 'customers', 'id');
export const products = laid(firstProducts, 'products', 'id');
export const orders = laid(drawnOrders, 'orders', 'id');
export const promotions = laid(firstPromotions, 'promotions', 'code');
export const settings = { ...firstSettings, ...changes.settings };

const lists = {
  orders: [orders, 'id'],
  products: [products, 'id'],
  customers: [customers, 'id'],
  promotions: [promotions, 'code'],
};

const stateOf = ({ payment, sent, sentAt, tracking, history }) => ({
  payment,
  sent,
  sentAt,
  tracking,
  history,
});
/**
 * Change some rows at once. Returns a function that puts them back as they were, for the Undo of a
 * toast. A change of null removes the row, and a row that is not there yet is added.
 */
export function change(name, ids, patch) {
  const [list, id] = lists[name];
  const before = ids.map((at) => {
    const index = list.findIndex((entry) => entry[id] === at);
    return { at, index, entry: list[index], over: changes[name][at] };
  });
  for (const { at, entry } of before) {
    const next = typeof patch === 'function' ? patch(entry) : patch;
    // From here on nothing happens to an order by itself.
    const still = name === 'orders' && !changes.orders[at]?.history && stateOf(entry);
    changes[name][at] = next && { ...still, ...changes[name][at], ...next };
    const index = list.findIndex((other) => other[id] === at);
    if (!next) list.splice(index, 1);
    else if (entry) list[index] = { ...entry, ...next };
    else list.unshift(next);
  }
  keep();
  return () => {
    for (const { at, index, entry, over } of before.reverse()) {
      if (over === undefined) delete changes[name][at];
      else changes[name][at] = over;
      const now = list.findIndex((other) => other[id] === at);
      if (now >= 0) list.splice(now, 1);
      if (entry) list.splice(index, 0, entry);
    }
    keep();
  };
}
/** Change orders, and add a line to the history of each one. */
export const record = (ids, patch, title) =>
  change('orders', ids, (order) => ({
    ...(typeof patch === 'function' ? patch(order) : patch),
    log: [...order.log, { at: Date.now(), title }],
  }));
export function saveSettings(next) {
  const before = { ...settings };
  Object.assign(settings, next);
  changes.settings = { ...settings };
  keep();
  return () => saveSettings(before);
}

export const customerOf = (order) => customers.find(({ id }) => id === order.customer);
export const productOf = (id) => products.find((product) => product.id === id);
export const stockOf = (product) => product.variants.reduce((sum, { stock }) => sum + stock, 0);
export const piecesOf = (order) => order.items.reduce((sum, { count }) => sum + count, 0);
/** Only what is paid can leave the shop, and only once. */
export const canShip = ({ payment, sent }) => payment === 'paid' && !sent;
export const isLow = (product) => product.state === 'live' && stockOf(product) <= settings.lowLimit;
/** What the shop warns about, unless that is turned off. */
export const lowStock = () => (settings.low ? products.filter(isLow) : []);

/** Two letters of the name, and a number that no product has had, not even one that is gone. */
export function newProductId(name) {
  const letters =
    slug(name)
      .replace(/[^a-z]/g, '')
      .slice(0, 2)
      .toUpperCase() || 'PR';
  const numbers = [...firstProducts.map(({ id }) => id), ...Object.keys(changes.products)].map(
    (id) => Number(id.match(/\d+$/)),
  );
  return letters + (Math.max(...numbers) + 1);
}

/** What a promotion is doing today. */
export function phaseOf({ on, starts, ends, uses, limit }) {
  const today = isoDay(now);
  if (!on) return 'off';
  if (starts > today) return 'planned';
  if (ends && ends < today) return 'ended';
  return limit && uses >= limit ? 'used up' : 'active';
}
