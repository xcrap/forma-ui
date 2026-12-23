import {
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Description,
  Separator,
  SettingsRow,
  Switch,
} from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
        <Description>Choose which updates reach your inbox.</Description>
      </CardHeader>
      <CardBody>
        <SettingsRow>
          <span>
            <strong>Review requests</strong>
            <small>When an editor assigns you a story.</small>
          </span>
          <Switch name="review" defaultChecked />
        </SettingsRow>
        <Separator />
        <SettingsRow>
          <span>
            <strong>Weekly digest</strong>
            <small>A summary each Friday morning.</small>
          </span>
          <Switch name="digest" />
        </SettingsRow>
      </CardBody>
    </Card>
  );
}
