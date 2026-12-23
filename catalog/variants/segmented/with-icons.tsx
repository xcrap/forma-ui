import { Icon, Segmented } from '@forma-ui/react';

export default function Example() {
  return (
    <Segmented
      legend="Proof layout"
      name="proof-layout"
      defaultValue="spread"
      options={[
        { value: 'page', label: 'Page', icon: <Icon name="file" /> },
        { value: 'spread', label: 'Spread', icon: <Icon name="columns-2" /> },
        { value: 'grid', label: 'Grid', icon: <Icon name="grid" /> },
      ]}
    />
  );
}
