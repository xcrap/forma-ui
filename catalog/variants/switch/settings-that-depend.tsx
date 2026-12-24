import {
  FormField,
  Input,
  SettingsGroup,
  SettingsOptions,
  SettingsRow,
  Switch,
} from '@forma-ui/react';

export default function Example() {
  return (
    <SettingsGroup layout="cards">
      <legend>Delivery</legend>
      <SettingsRow>
        <span>
          <strong>Collect at the harbor</strong>
          <small>Readers pick up their copy themselves.</small>
        </span>
        <Switch name="collect" defaultChecked />
      </SettingsRow>
      <SettingsOptions>
        <FormField label="Opening hours">
          <Input name="hours" defaultValue="09:00 to 17:00" />
        </FormField>
      </SettingsOptions>
      <SettingsRow>
        <span>
          <strong>Send by post</strong>
          <small>Two to four days between the islands.</small>
        </span>
        <Switch name="post" />
      </SettingsRow>
      <SettingsOptions>
        <FormField label="Price in euros">
          <Input name="price" inputMode="decimal" defaultValue="4.50" />
        </FormField>
      </SettingsOptions>
    </SettingsGroup>
  );
}
