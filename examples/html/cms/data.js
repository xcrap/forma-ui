// The studio is a single local demo. No invitation, upload or published story leaves this browser.
const photos = [
  ['horizon', 'Open water', 'Blue light spreading across the horizon'],
  ['dawn', 'First light', 'Apricot light fading into blue'],
  ['night', 'After hours', 'Dark bands of blue above the sea'],
  ['violet', 'Twilight', 'Soft violet sky over the water'],
  ['sunset', 'Last boat', 'Warm orange light on the horizon'],
  ['dusk', 'Deep water', 'An indigo sky at dusk'],
].map(([id, name, alt]) => ({ id, name, alt }));

const team = [
  { id: 'ana', name: 'Ana Freitas', email: 'ana@example.com', role: 'Editor' },
  { id: 'luis', name: 'Luís Costa', email: 'luis@example.com', role: 'Writer' },
  { id: 'sara', name: 'Sara Melo', email: 'sara@example.com', role: 'Editor' },
  { id: 'rita', name: 'Rita Sousa', email: 'rita@example.com', role: 'Reader' },
];

const articles = [
  [
    'Where the ferries sleep',
    'ana',
    'Published',
    0,
    2840,
    'At five in the morning the crew is already on the pier. By six, the first boat is ready for Pico.',
  ],
  [
    'The gardens above the harbour',
    'luis',
    'Review',
    1,
    0,
    'A walk through the walled gardens starts with a key borrowed from the bakery.',
  ],
  [
    'A field guide to the night sky',
    'sara',
    'Draft',
    2,
    0,
    'Beyond the last streetlamp, the Milky Way runs down to the sea.',
  ],
  [
    'Our favourite reading rooms',
    'sara',
    'Published',
    3,
    1890,
    'From the former convent to a tiny lending library, these are our quiet places to read.',
  ],
  [
    'An afternoon at the print shop',
    'ana',
    'Published',
    4,
    1520,
    'Each colour needs a separate plate. The last layer goes on after sunset.',
  ],
  [
    'Returning to the old lighthouse',
    'luis',
    'Draft',
    5,
    0,
    'The keeper’s house has a new life as a weather station.',
  ],
  [
    'The road to Fajã Grande',
    'ana',
    'Review',
    0,
    0,
    'The road crosses the plateau before dropping towards a curtain of waterfalls.',
  ],
  [
    'Notes from the Saturday market',
    'sara',
    'Published',
    4,
    735,
    'The first pineapples arrive an hour before the shutters go up.',
  ],
  [
    'Making a map of Graciosa',
    'luis',
    'Review',
    3,
    0,
    'The map starts at the old windmill and follows the coastal footpath.',
  ],
  [
    'A swim before breakfast',
    'ana',
    'Published',
    1,
    1420,
    'The tide was low enough to see the bottom of the pool.',
  ],
].map(([title, author, status, cover, readers, body], i) => ({
  id: String(i + 1),
  title,
  author,
  status,
  cover: photos[cover].id,
  body,
  readers,
}));

const sample = {
  name: 'Atlantic Journal',
  requireCover: true,
  status: 'Draft',
  articles,
  team,
  photos,
};
const key = 'fui-folio-v1';
let saved;
export let desk = sample;
try {
  saved = localStorage.getItem(key);
  if (saved) {
    const stored = JSON.parse(saved);
    if ([stored.articles, stored.team, stored.photos].every(Array.isArray)) desk = stored;
    else throw new Error();
  }
} catch {
  document.querySelector('#storage').textContent =
    'The saved edition is unavailable. Showing the sample in read only mode.';
  saved = undefined;
}

// Work on a copy. Failed writes leave the form and the last saved edition intact.
export function save(change) {
  if (saved === undefined)
    return 'Browser storage is unavailable. Allow storage and reload to save changes.';
  const next = structuredClone(desk);
  change(next);
  try {
    if (localStorage.getItem(key) !== saved)
      return 'Another tab changed this edition. Copy your edits and reload to continue.';
    const value = JSON.stringify(next);
    localStorage.setItem(key, value);
    saved = value;
    desk = next;
  } catch {
    return 'Could not save this edition. Free some browser storage and try again.';
  }
}

export const authorOf = (article) => desk.team.find((person) => person.id === article.author);
export const photoOf = (article) => desk.photos.find((photo) => photo.id === article.cover);
export const articlesUsing = (id) => desk.articles.filter((article) => article.cover === id);
export function issue(article) {
  if (!authorOf(article) || authorOf(article).role === 'Reader')
    return 'Assign a writer or editor.';
  if (article.status !== 'Published') return;
  if (authorOf(article).role !== 'Editor')
    return 'Only editors can publish. Assign an editor first.';
  if (desk.requireCover && !photoOf(article)) return 'Choose a cover before publishing.';
  if (!article.body.trim()) return 'Write the article before publishing.';
}
