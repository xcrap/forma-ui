import { ColorPicker } from '@forma-ui/react';

export default function Example() {
  return (
    <ColorPicker
      id="expanded-mixer-field"
      label="Mix an accent"
      name="wash"
      mixer="expanded"
      defaultValue="#658ebb"
    />
  );
}
