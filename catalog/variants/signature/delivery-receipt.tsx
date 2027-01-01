import { useState } from 'react';
import { Button, Cluster, FormField, Input, Signature, Text } from 'formafui/react';

export default function Example() {
  const [saved, setSaved] = useState('');
  return (
    <form
      method="post"
      data-fui="stack"
      style={{ inlineSize: '24rem', maxInlineSize: '100%', gap: 'var(--fui-space-6)' }}
      onSubmit={(event) => {
        event.preventDefault();
        const signature = String(new FormData(event.currentTarget).get('signature'));
        const size = (signature.length / 1000).toFixed(1);
        setSaved(
          signature.startsWith('<svg')
            ? `Saved a drawing of ${size} KB.`
            : `Saved the name ${signature}.`,
        );
      }}
      onReset={() => setSaved('')}
    >
      <FormField label="Parcels">
        <Input type="number" name="parcels" min={1} defaultValue={2} required />
      </FormField>
      <FormField
        label="Received by"
        hint="A neighbor can sign for you."
        messages={{ required: 'Sign here, or type your name.' }}
      >
        <Signature name="signature" required style={{ '--fui-signature-height': '9rem' }} />
      </FormField>
      <Cluster align="between">
        <Text size="sm" tone="muted" role="status">
          {saved}
        </Text>
        <Cluster>
          <Button type="reset" appearance="ghost">
            Reset
          </Button>
          <Button type="submit">Save receipt</Button>
        </Cluster>
      </Cluster>
    </form>
  );
}
