import { ContentsRail, SettingsGroup, SettingsRow, Stack, Switch } from 'formafui/react';

const sections = [
  {
    id: 'desk-profile',
    name: 'Profile',
    rows: [
      { title: 'Show my name', detail: 'Readers see who wrote a story.', name: 'name', on: true },
      {
        title: 'Show my photograph',
        detail: 'A small one, beside the name.',
        name: 'photo',
        on: true,
      },
    ],
  },
  {
    id: 'desk-reading',
    name: 'Reading',
    rows: [
      { title: 'Larger text', detail: 'One step up, in every story.', name: 'large', on: false },
      { title: 'Show photo credits', detail: 'Under each picture.', name: 'credits', on: true },
    ],
  },
  {
    id: 'desk-mail',
    name: 'Email',
    rows: [
      { title: 'Morning briefing', detail: 'Five stories at seven.', name: 'briefing', on: true },
      {
        title: 'When somebody answers',
        detail: 'At most once an hour.',
        name: 'answers',
        on: false,
      },
      { title: 'News from the desk', detail: 'A few times a year.', name: 'news', on: false },
    ],
  },
  {
    id: 'desk-sound',
    name: 'Sound',
    rows: [
      {
        title: 'Read stories aloud',
        detail: 'With the voice of this device.',
        name: 'aloud',
        on: false,
      },
      { title: 'A tone for breaking news', detail: 'Never at night.', name: 'tone', on: true },
    ],
  },
  {
    id: 'desk-privacy',
    name: 'Privacy',
    rows: [
      {
        title: 'Remember what I have read',
        detail: 'Only in this browser.',
        name: 'history',
        on: true,
      },
      { title: 'Count my visits', detail: 'Without your name.', name: 'visits', on: false },
    ],
  },
  {
    id: 'desk-devices',
    name: 'Devices',
    rows: [
      {
        title: 'Keep stories for the boat',
        detail: 'The last twenty, without a network.',
        name: 'offline',
        on: true,
      },
      { title: 'Only download on Wi-Fi', detail: 'Pictures too.', name: 'wifi', on: true },
    ],
  },
];

export default function Example() {
  return (
    <div data-part="reader" role="region" aria-label="Settings" tabIndex={0}>
      <ContentsRail
        label="Settings"
        items={sections.map(({ id, name }) => ({ label: name, href: '#' + id }))}
      />
      <form>
        <Stack>
          {sections.map(({ id, name, rows }) => (
            <SettingsGroup key={id} id={id}>
              <legend>{name}</legend>
              {rows.map((row) => (
                <SettingsRow key={row.name}>
                  <span>
                    <strong>{row.title}</strong>
                    <small>{row.detail}</small>
                  </span>
                  <Switch name={row.name} defaultChecked={row.on} />
                </SettingsRow>
              ))}
            </SettingsGroup>
          ))}
        </Stack>
      </form>
    </div>
  );
}
