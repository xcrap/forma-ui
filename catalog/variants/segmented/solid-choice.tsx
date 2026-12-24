import { Segmented } from '@forma-ui/react';

export default function Example() {
  return (
    <Segmented
      legend="Reading size"
      name="reading-size"
      appearance="solid"
      defaultValue="regular"
      options={[
        { value: 'small', label: 'Small' },
        { value: 'regular', label: 'Regular' },
        { value: 'large', label: 'Large' },
      ]}
    />
  );
}
