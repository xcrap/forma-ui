import { Pillbox } from '@forma-ui/react';

export default function Example() {
  return (
    <Pillbox
      name="topics"
      label="Story topics"
      summary="Choose topics"
      defaultValue={['culture']}
      options={[
        { value: 'culture', label: 'Culture' },
        { value: 'nature', label: 'Nature' },
        { value: 'travel', label: 'Travel' },
      ]}
    />
  );
}
