import { Button, Cluster, FormField, Icon, Input, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <Cluster tips role="toolbar" aria-label="Photo">
        <Button variant="secondary" iconOnly aria-label="Crop">
          <Icon name="image" />
        </Button>
        <Button variant="secondary" iconOnly aria-label="Remove photo">
          <Icon name="trash-2" />
        </Button>
      </Cluster>
      <FormField label="Description" hint="Read aloud in place of the photo.">
        <Input defaultValue="Two boats pulled up on black sand" />
      </FormField>
    </Stack>
  );
}
