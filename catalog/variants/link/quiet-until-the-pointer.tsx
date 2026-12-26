import { Cluster, Link } from 'formafui/react';

export default function Example() {
  return (
    <Cluster role="navigation" aria-label="Help" style={{ '--fui-cluster-gap': '1.25rem' }}>
      <Link tone="muted" underline="hover" href="/examples/html/">
        Shipping
      </Link>
      <Link tone="muted" underline="hover" href="/examples/html/?status=draft">
        Returns
      </Link>
      <Link tone="muted" underline="hover" href="/examples/html/?view=inbox">
        Care of glazed bowls
      </Link>
    </Cluster>
  );
}
