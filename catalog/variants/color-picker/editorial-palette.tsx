import { ColorPicker } from '@forma-ui/react';

export default function Example() {
  return (
    <ColorPicker
      name="cover_color"
      label="Cover palette"
      defaultValue="#27383b"
      swatches={[
        { value: '#27383b', label: 'Deep slate' },
        { value: '#536b66', label: 'Lichen' },
        { value: '#a5a18d', label: 'Limestone' },
        { value: '#d9d1bf', label: 'Parchment' },
        { value: '#765c4a', label: 'Walnut' },
      ]}
    />
  );
}
