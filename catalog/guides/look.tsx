import '@forma-ui/core/styles/themes/mist.css';
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardTitle,
  Cluster,
  Description,
  FormField,
  Input,
  SettingsRow,
  Stack,
  Switch,
  Theme,
} from '@forma-ui/react';

export default function Example() {
  return (
    <Theme look="mist">
      <Issue />
    </Theme>
  );
}

export function Issue() {
  return (
    <Card layout="panel">
      <CardHeader>
        <CardTitle>Winter issue</CardTitle>
        <Description>Three stories are still open.</Description>
      </CardHeader>
      <CardBody>
        <Stack>
          <FormField label="Cover line">
            <Input defaultValue="The islands in December" />
          </FormField>
          <SettingsRow>
            <span>
              <strong>Publish on schedule</strong>
              <small>Friday at 07:30.</small>
            </span>
            <Switch defaultChecked />
          </SettingsRow>
        </Stack>
      </CardBody>
      <CardFooter>
        <Cluster>
          <Button>Send to print</Button>
          <Button variant="secondary">Preview</Button>
        </Cluster>
      </CardFooter>
    </Card>
  );
}
