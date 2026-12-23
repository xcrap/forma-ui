import { Checkbox, Select, SettingsGroup, SettingsRow, Switch } from '@forma-ui/react';

export default function Example() {
  return (
    <SettingsGroup>
      <legend>Reading preferences</legend>
      <SettingsRow>
        <span>
          <strong>Edition</strong>
          <small>Sets the stories on your front page.</small>
        </span>
        <Select controlSize="sm" name="edition">
          <option>Pico</option>
          <option>Faial</option>
          <option>Flores</option>
        </Select>
      </SettingsRow>
      <SettingsRow>
        <span>
          <strong>Morning briefing</strong>
          <small>Five stories by email at seven.</small>
        </span>
        <Switch name="briefing" defaultChecked />
      </SettingsRow>
      <SettingsRow>
        <span>
          <strong>Show photo credits</strong>
          <small>List photographers under each image.</small>
        </span>
        <Checkbox name="credits" defaultChecked />
      </SettingsRow>
    </SettingsGroup>
  );
}
