import {
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Description,
  Separator,
  Switch,
} from '@forma-ui/react';

export default function Example() {
  return (
    <Card data-layout="panel">
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
        <Description>Choose which updates reach your inbox.</Description>
      </CardHeader>
      <CardBody>
        <label data-ui="settings-row">
          <span>
            <strong>Review requests</strong>
            <small>When an editor assigns you a story.</small>
          </span>
          <Switch name="review" defaultChecked />
        </label>
        <Separator />
        <label data-ui="settings-row">
          <span>
            <strong>Weekly digest</strong>
            <small>A summary each Friday morning.</small>
          </span>
          <Switch name="digest" />
        </label>
      </CardBody>
    </Card>
  );
}
