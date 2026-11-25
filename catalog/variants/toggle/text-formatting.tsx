import { useState } from 'react';
import { Text, Toggle } from '@forma-ui/react';

export default function Example() {
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);
  return (
    <div>
      <div role="group" aria-label="Text formatting">
        <Toggle pressed={bold} onPressedChange={setBold}>
          <strong>Bold</strong>
        </Toggle>{' '}
        <Toggle pressed={italic} onPressedChange={setItalic}>
          <em>Italic</em>
        </Toggle>
      </div>
      <Text
        data-part="sample"
        style={{ fontWeight: bold ? 700 : 400, fontStyle: italic ? 'italic' : 'normal' }}
      >
        A postcard from the Atlantic.
      </Text>
    </div>
  );
}
