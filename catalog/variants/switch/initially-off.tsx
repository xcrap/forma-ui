import { Switch } from '@forma-ui/react';

export default function Example() {
  return (
    <label data-ui="settings-row">
      <strong>Enable notifications</strong>
      <Switch name="notifications" />
    </label>
  );
}
