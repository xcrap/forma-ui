import { Cluster, Separator } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <a href="/examples/html/?status=draft">Drafts</a>
      <Separator aria-orientation="vertical" />
      <a href="/examples/html/?status=published">Published stories</a>
    </Cluster>
  );
}
