import { Avatar, AvatarGroup } from '@forma-ui/react';

export default function Example() {
  return (
    <AvatarGroup aria-label="Editors of the June issue" max={4} total={9}>
      <Avatar name="Ana Freitas" />
      <Avatar name="Marta Rocha" />
      <Avatar name="João Costa" />
      <Avatar name="Rui Melo" />
    </AvatarGroup>
  );
}
