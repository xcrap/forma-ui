import { Avatar, Icon, Profile } from '@forma-ui/react';

export default function Example() {
  return (
    <Profile
      avatar={
        <Avatar size="lg">
          <Icon name="user" />
        </Avatar>
      }
      name="Leonor Melo"
      detail="Photo editor"
    />
  );
}
