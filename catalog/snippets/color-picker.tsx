import { ColorPicker } from '@forma-ui/react';

export default function Example() {
  return (
    <ColorPicker
      name="accent"
      label="Accent color"
      defaultValue="#5146b7"
      swatches={[
        { value: '#5146b7', label: 'Iris' },
        { value: '#196652', label: 'Forest' },
        { value: '#b54c39', label: 'Clay' },
        { value: '#b37a24', label: 'Ochre' },
      ]}
    />
  );
}
