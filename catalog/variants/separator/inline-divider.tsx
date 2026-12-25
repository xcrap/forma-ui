import { Cluster, Separator } from 'formafui/react';

export default function Example() {
  return (
    <Cluster>
      <a href="/examples/html/?status=draft">Drafts</a>
      <Separator orientation="vertical" />
      <a href="/examples/html/?status=published">Published stories</a>
    </Cluster>
  );
}
