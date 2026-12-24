import { useEffect, useState } from 'react';
import { FormField, Input } from '@forma-ui/react';

const taken = ['field-notes', 'culture'];

export default function Example() {
  const [address, setAddress] = useState('harbor-notes');
  const [checked, setChecked] = useState('harbor-notes');
  const loading = address !== '' && address !== checked;
  const free = !taken.includes(address);

  useEffect(() => {
    // Ask your server here.
    const timer = setTimeout(() => setChecked(address), 600);
    return () => clearTimeout(timer);
  }, [address]);

  const hint = !address
    ? 'Letters and hyphens.'
    : loading
      ? 'Checking…'
      : free
        ? 'This address is free.'
        : 'Another story has this address.';

  return (
    <FormField label="Story address" hint={<span role="status">{hint}</span>}>
      <Input
        name="address"
        autoCapitalize="none"
        spellCheck={false}
        clearable
        loading={loading}
        tone={!address || loading ? undefined : free ? 'success' : 'warning'}
        value={address}
        onChange={(event) => setAddress(event.target.value)}
      />
    </FormField>
  );
}
