import { useId } from 'react';
import { Pagination, Text } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <div>
      <div id={id} aria-live="polite">
        {['Cover proof', 'Contents proof', 'Credits proof'].map((title, i) => (
          <Text key={title} data-page={i + 1} id={id + '-' + i} hidden={i > 0}>
            {title}
          </Text>
        ))}
      </div>
      <Pagination
        label="Proof sequence"
        previousLabel="Previous"
        nextLabel="Next"
        targetId={id}
        pages={[0, 1, 2].map((i) => ({ href: '#' + id + '-' + i }))}
      />
    </div>
  );
}
