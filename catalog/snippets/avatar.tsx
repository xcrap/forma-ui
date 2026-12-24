import { Avatar, Profile, Stack } from '@forma-ui/react';

const contributors = [
  { initials: 'AF', name: 'Ana Freitas', role: 'Editor', tone: 'sage' },
  { initials: 'MR', name: 'Marta Rocha', role: 'Photographer', tone: 'ochre' },
  { initials: 'JC', name: 'João Costa', role: 'Writer', tone: 'iris' },
] as const;

export default function Example() {
  return (
    <Stack aria-label="Contributors">
      {contributors.map(({ initials, name, role, tone }) => (
        <Profile
          key={initials}
          avatar={<Avatar tone={tone}>{initials}</Avatar>}
          name={name}
          detail={role}
        />
      ))}
    </Stack>
  );
}
