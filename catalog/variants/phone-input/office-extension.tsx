import { PhoneInput, Stack, Field, Input } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <PhoneInput
        id="office-extension"
        label="Switchboard"
        name="switchboard"
        layout="joined"
        countries={[
          { code: 'PT', prefix: '+351', label: 'Portugal' },
          { code: 'ES', prefix: '+34', label: 'Spain' },
          { code: 'GB', prefix: '+44', label: 'UK', nationalPrefix: '0' },
        ]}
        defaultCountry="GB"
        defaultValue="+442079460321"
      />
      <Field>
        <label htmlFor="desk-extension">Extension</label>
        <Input
          id="desk-extension"
          name="extension"
          type="text"
          autoComplete="tel-extension"
          inputMode="numeric"
          pattern="[0-9]{1,6}"
          maxLength={6}
          placeholder="e.g. 204"
        />
      </Field>
    </Stack>
  );
}
