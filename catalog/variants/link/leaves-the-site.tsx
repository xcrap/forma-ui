import { Cluster, Link } from 'formafui/react';

export default function Example() {
  return (
    <Cluster style={{ '--fui-cluster-gap': '1.25rem' }}>
      <Link external href="https://example.com/tides">
        Harbor office
      </Link>
      <Link external tone="muted" href="https://example.com/archive">
        Regional archive
      </Link>
    </Cluster>
  );
}
