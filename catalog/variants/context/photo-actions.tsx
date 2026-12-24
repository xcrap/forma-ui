import { useState } from 'react';
import { ContextMenu } from '@forma-ui/react';

export default function Example() {
  const [tone, setTone] = useState('color');
  return (
    <ContextMenu
      label="Photo proof actions"
      trigger="Proof options"
      onSelect={setTone}
      items={[
        { value: 'color', label: 'Use color proof' },
        { value: 'mono', label: 'Use monochrome proof' },
      ]}
    >
      <figure data-part="photo-proof" data-tone={tone}>
        <img
          src="/examples/html/art/horizon.webp"
          width={280}
          height={155}
          alt="First light on Faial"
        />
        <figcaption>
          <span role="status">Faial · {tone === 'mono' ? 'Monochrome' : 'Color'}</span>
        </figcaption>
      </figure>
    </ContextMenu>
  );
}
