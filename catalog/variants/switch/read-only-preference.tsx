import { Switch } from '@forma-ui/react';

export default function Example() {
  return (
    <label data-ui="settings-row">
      <span>
        <strong>Security alerts</strong>
        <small>Required for every workspace administrator.</small>
      </span>
      <Switch defaultChecked disabled />
    </label>
  );
}
