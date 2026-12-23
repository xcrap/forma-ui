import { Avatar, Cluster, Description, Stack } from '@forma-ui/react';

const contributors = [
  { initials: 'AF', name: 'Ana Freitas', role: 'Editor', tone: 'sage' },
  { initials: 'MR', name: 'Marta Rocha', role: 'Photographer', tone: 'ochre' },
  { initials: 'JC', name: 'João Costa', role: 'Writer', tone: 'iris' },
] as const;

export default function Example() {
  return (
    <Stack aria-label="Contributors">
      {contributors.map(({ initials, name, role, tone }) => (
        <Cluster key={initials}>
          <Avatar tone={tone} aria-hidden="true">
            {initials}
          </Avatar>
          <div>
            <strong>{name}</strong>
            <Description>{role}</Description>
          </div>
        </Cluster>
      ))}
    </Stack>
  );
}
