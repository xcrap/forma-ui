import { Segmented, useAppearance } from '@forma-ui/react';

export default function Example() {
  const { appearance, setAppearance } = useAppearance();
  return (
    <Segmented
      legend="Appearance"
      options={[
        { value: 'light', label: 'Light' },
        { value: 'dark', label: 'Dark' },
        { value: 'system', label: 'System' },
      ]}
      value={appearance}
      onValueChange={setAppearance}
    />
  );
}
