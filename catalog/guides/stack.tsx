import { Button, Card, CardBody, FormField, Input, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <CardBody>
        <Stack>
          <FormField label="Title">
            <Input name="title" defaultValue="A walking map of Flores" />
          </FormField>
          <FormField label="Place">
            <Input name="place" defaultValue="Santa Cruz" />
          </FormField>
          <Button>Save story</Button>
        </Stack>
      </CardBody>
    </Card>
  );
}
