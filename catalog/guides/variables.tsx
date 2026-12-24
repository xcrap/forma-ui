import { Button, Cluster } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <Button>Untouched</Button>
      <Button style={{ '--fui-button-radius': '100vmax' }}>On itself</Button>
      <Cluster style={{ '--fui-button-bg': 'var(--fui-info-solid)', '--fui-button-radius': 0 }}>
        <Button>From around</Button>
        <Button>From around</Button>
      </Cluster>
    </Cluster>
  );
}
