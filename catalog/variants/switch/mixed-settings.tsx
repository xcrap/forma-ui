import { Checkbox, SelectMenu, SettingsGroup, SettingsRow, Switch } from 'formafui/react';

export default function Example() {
  return (
    <SettingsGroup>
      <legend>Reading preferences</legend>
      <SettingsRow>
        <span>
          <strong>Edition</strong>
          <small>Sets the stories on your front page.</small>
        </span>
        <SelectMenu
          search="never"
          size="sm"
          name="edition"
          aria-label="Edition"
          defaultValue="Pico"
          options={[
            { value: 'Pico', label: 'Pico' },
            { value: 'Faial', label: 'Faial' },
            { value: 'Flores', label: 'Flores' },
          ]}
        />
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
