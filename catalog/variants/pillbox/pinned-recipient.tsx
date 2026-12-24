import { Pillbox } from '@forma-ui/react';

export default function Example() {
  return (
    <Pillbox
      id="pinned-recipient-field"
      label="Send proofs to"
      name="recipients"
      summary="Manage recipients"
      appearance="outline"
      searchLabel="Find a recipient"
      emptyLabel="No recipients match"
      defaultValue={['desk', 'photo']}
      options={[
        { value: 'desk', label: 'Editorial desk', disabled: true },
        { value: 'photo', label: 'Photo editor' },
        { value: 'print', label: 'Print production' },
      ]}
    />
  );
}
