import { ColorPicker } from '@forma-ui/react';

export default function Example() {
  return (
    <ColorPicker
      id="named-swatches-field"
      label="Print ink"
      name="ink"
      defaultValue="#294943"
      showSwatchLabels
      swatches={[
        { label: 'Pine', value: '#294943' },
        { label: 'Sienna', value: '#944e38' },
        { label: 'Ochre', value: '#977422' },
      ]}
    />
  );
}
