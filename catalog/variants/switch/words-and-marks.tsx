import { SettingsGroup, SettingsRow, Switch } from '@forma-ui/react';

export default function Example() {
  return (
    <SettingsGroup>
      <legend>Print run</legend>
      <SettingsRow>
        <span>
          <strong>Color cover</strong>
        </span>
        <Switch name="color" onLabel="On" offLabel="Off" defaultChecked />
      </SettingsRow>
      <SettingsRow>
        <span>
          <strong>Numbered copies</strong>
        </span>
        <Switch name="numbered" mark defaultChecked />
      </SettingsRow>
    </SettingsGroup>
  );
}
