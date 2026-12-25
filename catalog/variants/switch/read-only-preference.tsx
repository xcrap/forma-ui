import { SettingsRow, Switch } from 'formafui/react';

export default function Example() {
  return (
    <SettingsRow>
      <span>
        <strong>Security alerts</strong>
        <small>Required for every workspace administrator.</small>
      </span>
      <Switch defaultChecked disabled />
    </SettingsRow>
  );
}
