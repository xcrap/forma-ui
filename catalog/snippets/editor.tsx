import { Editor } from '@forma-ui/react';

export default function Example() {
  return (
    <Editor
      name="story"
      label="Story introduction"
      defaultText="Morning light reaches the caldera before the first hikers arrive."
      tools={['bold', 'italic', 'heading', 'paragraph', 'list', 'undo', 'redo']}
    />
  );
}
