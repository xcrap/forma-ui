import { Dropdown, Icon, useAppearance, type Appearance } from '@forma-ui/react';

const modes = [
  { value: 'light', label: 'Light', icon: <Icon name="sun" /> },
  { value: 'dark', label: 'Dark', icon: <Icon name="moon" /> },
  { value: 'system', label: 'System', icon: <Icon name="settings" /> },
];

export default function Example() {
  const { appearance, dark, setAppearance } = useAppearance();
  return (
    <Dropdown
      label={<Icon name={dark ? 'moon' : 'sun'} />}
      triggerProps={{
        'aria-label': 'Appearance',
        'data-indicator': 'none',
        iconOnly: true,
        size: 'sm',
        variant: 'ghost',
      }}
      items={modes.map((mode) => ({ ...mode, kind: 'radio', checked: mode.value === appearance }))}
      onSelect={(value) => setAppearance(value as Appearance)}
    />
  );
}
