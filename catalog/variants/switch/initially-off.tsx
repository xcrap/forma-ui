import { SettingsRow, Switch } from '@forma-ui/react';

export default function Example() {
  return (
    <SettingsRow>
      <strong>Enable notifications</strong>
      <Switch name="notifications" />
    </SettingsRow>
  );
}
