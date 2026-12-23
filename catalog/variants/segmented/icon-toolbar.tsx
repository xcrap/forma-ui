import { Button, Cluster, Heading, Icon, Segmented } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster align="between">
      <Heading level={3} size="sm">
        48 photographs
      </Heading>
      <Cluster>
        <Segmented
          legend="Photograph view"
          hideLegend
          name="photograph-view"
          defaultValue="grid"
          size="sm"
          iconOnly
          options={[
            { value: 'list', label: 'List', icon: <Icon name="list" /> },
            { value: 'grid', label: 'Grid', icon: <Icon name="grid" /> },
            { value: 'single', label: 'Single image', icon: <Icon name="image" /> },
          ]}
        />
        <Button size="sm" variant="secondary">
          <Icon name="upload" />
          Upload
        </Button>
      </Cluster>
    </Cluster>
  );
}
