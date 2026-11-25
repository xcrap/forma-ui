import { Avatar, Cluster, Description, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack aria-label="Contributors">
      {[
        ['AF', 'Ana Freitas', 'Editor', 'sage'],
        ['MR', 'Marta Rocha', 'Photographer', 'ochre'],
        ['JC', 'João Costa', 'Writer', 'iris'],
      ].map(([initials, name, role, tone]) => (
        <Cluster key={initials}>
          <Avatar data-tone={tone} aria-hidden="true">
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
