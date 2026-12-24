import { Avatar, HoverCard, Profile, Stack } from '@forma-ui/react';

const credits = [
  { id: 'marta', name: 'Marta Rocha', role: 'Words', note: 'Writes from Flores and Corvo.' },
  { id: 'rui', name: 'Rui Melo', role: 'Photographs', note: 'Works on film, mostly at dawn.' },
  { id: 'joao', name: 'João Costa', role: 'Maps', note: 'Walks every trail before drawing it.' },
];

export default function Example() {
  return (
    <Stack style={{ inlineSize: '22rem', maxInlineSize: '100%' }}>
      {credits.map(({ id, name, role, note }) => (
        <HoverCard
          key={id}
          id={'credit-' + id}
          position="right"
          content={
            <>
              <Profile
                avatar={<Avatar>{name.replace(/[^A-Z]/g, '')}</Avatar>}
                name={name}
                detail={role}
              />
              <span data-part="description">{note}</span>
            </>
          }
        >
          <a href={'/examples/html/?author=' + id}>{name}</a>
        </HoverCard>
      ))}
    </Stack>
  );
}
