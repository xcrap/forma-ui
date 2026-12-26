import { Cluster, Icon, Link } from 'formafui/react';

export default function Example() {
  return (
    <Cluster style={{ '--fui-cluster-gap': '1.25rem' }}>
      <Link href="/examples/html/?status=draft">Four drafts</Link>
      <Link tone="warning" href="/examples/html/?status=draft">
        <Icon name="clock" />
        Two are late
      </Link>
      <Link tone="danger" href="/examples/html/?status=draft">
        <Icon name="triangle-alert" />
        One has no credit
      </Link>
    </Cluster>
  );
}
