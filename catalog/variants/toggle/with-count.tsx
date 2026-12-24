import { Cluster, Icon, Toggle } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <Toggle defaultPressed count={128} tone="warning">
        <Icon name="star" />
        Favorite
      </Toggle>
      <Toggle count={9} appearance="solid">
        <Icon name="bell" />
        Follow
      </Toggle>
      <Toggle appearance="ghost" aria-label="Show the comments">
        <Icon name="message-square" />
      </Toggle>
    </Cluster>
  );
}
