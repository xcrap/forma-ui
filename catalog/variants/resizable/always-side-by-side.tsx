import { Resizable, Stack } from '@forma-ui/react';

const glossary = [
  ['maré baixa', 'low tide'],
  ['farol', 'lighthouse'],
  ['cais', 'quay'],
  ['lagoa', 'lake'],
  ['caldeira', 'crater'],
];

function Words({ title, lang, column }: { title: string; lang?: string; column: number }) {
  return (
    <Stack style={{ gap: '0.5rem', padding: '1rem' }}>
      <strong>{title}</strong>
      <ul
        role="list"
        lang={lang}
        style={{ margin: 0, padding: 0, listStyle: 'none', lineHeight: '1.75rem' }}
      >
        {glossary.map((words) => (
          <li key={words[0]}>{words[column]}</li>
        ))}
      </ul>
    </Stack>
  );
}

export default function Example() {
  return (
    <Resizable
      id="glossary"
      stack="never"
      variant="framed"
      style={{ maxInlineSize: '30rem', marginInline: 'auto' }}
      panels={[
        {
          label: 'Portuguese',
          min: 35,
          max: 65,
          content: <Words title="Portuguese" lang="pt" column={0} />,
        },
        { label: 'English', content: <Words title="English" column={1} /> },
      ]}
    />
  );
}
