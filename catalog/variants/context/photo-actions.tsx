import { useState } from 'react';
import { ContextMenu } from '@forma-ui/react';

export default function Example() {
  const [tone, setTone] = useState('colour');
  return (
    <ContextMenu
      label="Photo proof actions"
      trigger="Proof options"
      onSelect={setTone}
      items={[
        { value: 'colour', label: 'Use colour proof' },
        { value: 'mono', label: 'Use monochrome proof' },
      ]}
    >
      <figure data-part="photo-proof" data-tone={tone}>
        <img
          src="/examples/html/art/harbour.webp"
          width={280}
          height={155}
          alt="Harbour on Faial"
        />
        <figcaption>
          <span role="status">Faial · {tone === 'mono' ? 'Monochrome' : 'Colour'}</span>
        </figcaption>
      </figure>
    </ContextMenu>
  );
}
