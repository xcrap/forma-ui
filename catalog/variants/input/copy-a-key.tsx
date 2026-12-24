import { FormField, Input } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="API key" hint="Only reads published stories.">
      <Input
        name="api-key"
        copyable
        readOnly
        spellCheck={false}
        value="edition_test_7Qx2Lr9Vb4Tn"
      />
    </FormField>
  );
}
