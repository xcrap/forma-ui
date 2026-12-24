import { FormField, Input, PhoneInput, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <PhoneInput
        id="office-extension-field"
        label="Switchboard"
        name="switchboard"
        defaultCountry="GB"
        defaultValue="+442079460321"
      />
      <FormField label="Extension">
        <Input
          name="extension"
          type="text"
          autoComplete="tel-extension"
          inputMode="numeric"
          pattern="[0-9]{1,6}"
          maxLength={6}
          placeholder="e.g. 204"
        />
      </FormField>
    </Stack>
  );
}
