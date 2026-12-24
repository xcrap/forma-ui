import { ColorPicker } from '@forma-ui/react';

export default function Example() {
  return (
    <ColorPicker
      id="caption-color-field"
      label="Caption color"
      name="caption"
      defaultValue="#1f4d3c"
      alpha={{ name: 'opacity', defaultValue: 90 }}
      contrastWith="#ffffff"
      mixer="popover"
      swatches={[
        { label: 'Fern', value: '#1f4d3c' },
        { label: 'Harbor', value: '#2452b8' },
        { label: 'Hydrangea', value: '#8a4a92' },
      ]}
    />
  );
}
