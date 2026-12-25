import { SettingsRow, Switch } from 'formafui/react';

export default function Example() {
  return (
    <SettingsRow>
      <strong>Enable notifications</strong>
      <Switch name="notifications" />
    </SettingsRow>
  );
}
