import { useId } from 'react';
import { Pagination, Text } from '@forma-ui/react';

export default function Example() {
  const listId = useId();
  const page1Id = useId();
  const page2Id = useId();
  const page3Id = useId();
  return (
    <div>
      <div id={listId} aria-live="polite">
        <Text id={page1Id} data-page={1} hidden>
          Into the caldera
        </Text>
        <Text id={page2Id} data-page={2}>
          The harbor at dusk
        </Text>
        <Text id={page3Id} data-page={3} hidden>
          A vineyard on lava
        </Text>
      </div>
      <Pagination
        label="Interior issue proofs"
        targetId={listId}
        current={2}
        pages={[{ href: '#' + page1Id }, { href: '#' + page2Id }, { href: '#' + page3Id }]}
      />
    </div>
  );
}
