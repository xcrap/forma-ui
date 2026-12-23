import { FormField, Input } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Publication URL" hint="Use lowercase letters, numbers and hyphens.">
      <div data-part="prefix">
        <span>journal.site/</span>
        <Input name="slug" defaultValue="field-notes" spellCheck={false} />
      </div>
    </FormField>
  );
}
