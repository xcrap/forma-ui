import { Avatar, Cluster } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <Avatar name="Ana Freitas" presence="online" />
      <Avatar name="Marta Rocha" presence="away" />
      <Avatar name="João Costa" presence="busy" />
      <Avatar name="Rui Melo" presence="offline" />
    </Cluster>
  );
}
