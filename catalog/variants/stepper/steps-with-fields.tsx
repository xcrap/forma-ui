import { Button, Cluster, FormField, Input, Stack, Stepper } from '@forma-ui/react';

export default function Example() {
  return (
    <Stepper
      orientation="vertical"
      tone="success"
      label="Send a photograph"
      current="credit"
      steps={[
        { value: 'file', label: 'Choose the file', description: 'harbor-at-first-light.tif' },
        {
          value: 'credit',
          label: 'Add the credit',
          content: (
            <Stack>
              <FormField label="Photographer">
                <Input id="photographer" defaultValue="Rui Melo" />
              </FormField>
              <Cluster>
                <Button size="sm">Continue</Button>
                <Button size="sm" variant="ghost">
                  Back
                </Button>
              </Cluster>
            </Stack>
          ),
        },
        { value: 'send', label: 'Send it to the desk' },
      ]}
    />
  );
}
