import { useId } from 'react';
import { Pagination, Text } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  const stories = [
    '01 · A walking guide to Flores',
    '02 · At the foot of Pico',
    '03 · A morning in Horta',
  ];
  return (
    <div>
      <div id={id} aria-live="polite">
        {stories.map((story, i) => (
          <Text key={story} data-page={i + 1} id={id + '-' + i} hidden={i > 0}>
            {story}
          </Text>
        ))}
      </div>
      <Pagination
        targetId={id}
        label="Stories"
        pages={stories.map((_, i) => ({ href: '#' + id + '-' + i }))}
      />
    </div>
  );
}
