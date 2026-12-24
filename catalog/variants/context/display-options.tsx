import { useState } from 'react';
import { ContextMenu } from '@forma-ui/react';
export default function Example() {
  const [credit, setCredit] = useState(true),
    [place, setPlace] = useState(false);
  return (
    <ContextMenu
      label="Display options"
      trigger="Display options"
      items={[
        { value: 'credit', label: 'Show credit', kind: 'checkbox', checked: credit },
        { value: 'place', label: 'Show location', kind: 'checkbox', checked: place },
      ]}
      onSelect={(value) => (value === 'credit' ? setCredit(!credit) : setPlace(!place))}
    >
      <figure data-part="photo-proof">
        <img
          src="/examples/html/art/dusk.webp"
          alt="A pink and blue sky over Flores"
          width={280}
          height={150}
        />
        <figcaption>
          <span>
            Walking map
            <small data-credit="" hidden={!credit}>
              {' '}
              · Photo desk
            </small>
            <small data-place="" hidden={!place}>
              {' '}
              · Flores
            </small>
          </span>
        </figcaption>
      </figure>
    </ContextMenu>
  );
}
