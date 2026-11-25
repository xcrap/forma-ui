import { Avatar, Dropdown, Profile } from '@forma-ui/react';

export default function Example() {
  return (
    <Dropdown
      label={
        <Profile avatar={<Avatar size="sm">AR</Avatar>} name="Ana Rocha" detail="Contributor" />
      }
      triggerProps={{ variant: 'secondary' }}
    >
      <a href="/examples/html/?status=draft">My drafts</a>
      <a href="/examples/html/">Editorial desk</a>
    </Dropdown>
  );
}
