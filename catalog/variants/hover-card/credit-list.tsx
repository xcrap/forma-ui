import { Avatar, HoverCard, Profile, Stack } from '@forma-ui/react';

const credits = [
  { id: 'ines', name: 'Inês Furtado', role: 'Words', note: 'Writes from Flores and Corvo.' },
  {
    id: 'tomas',
    name: 'Tomás Avelar',
    role: 'Photographs',
    note: 'Works on film, mostly at dawn.',
  },
  { id: 'rui', name: 'Rui Bettencourt', role: 'Maps', note: 'Draws every trail he has walked.' },
];

export default function Example() {
  return (
    <Stack>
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
