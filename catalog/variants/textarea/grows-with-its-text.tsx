import type { CSSProperties } from 'react';
import { FormField, Textarea } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField label="Reply" hint="Sent to Rui Melo." showCount>
      <Textarea
        name="reply"
        rows={2}
        resize="auto"
        style={{ '--fui-textarea-max-height': '12rem' } as CSSProperties}
        maxLength={280}
        defaultValue="Thank you for the photographs. The one of the lighthouse goes on the cover."
      />
    </FormField>
  );
}
