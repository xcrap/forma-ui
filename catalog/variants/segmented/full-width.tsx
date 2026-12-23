import { Segmented } from '@forma-ui/react';

export default function Example() {
  return (
    <Segmented
      legend="Send the desk digest"
      name="digest"
      defaultValue="weekly"
      fullWidth
      options={[
        { value: 'daily', label: 'Daily' },
        { value: 'weekly', label: 'Weekly' },
        { value: 'never', label: 'Never' },
      ]}
    />
  );
}
