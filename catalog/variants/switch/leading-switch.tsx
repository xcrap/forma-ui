import { SettingsGroup, SettingsRow, Switch } from '@forma-ui/react';

export default function Example() {
  return (
    <SettingsGroup>
      <legend>Before publishing</legend>
      <SettingsRow controlPosition="leading">
        <span>
          <strong>Notify subscribers</strong>
          <small>Send the story to everyone following this section.</small>
        </span>
        <Switch name="notify" defaultChecked />
      </SettingsRow>
      <SettingsRow controlPosition="leading">
        <span>
          <strong>Allow comments</strong>
          <small>Readers can reply for thirty days.</small>
        </span>
        <Switch name="comments" />
      </SettingsRow>
    </SettingsGroup>
  );
}
