import { Editor } from '@forma-ui/react';
export default function Example() {
  return (
    <Editor
      label="Feature story"
      name="article"
      wordCount
      tools={[
        'paragraph',
        'heading',
        'bold',
        'italic',
        'quote',
        'list',
        'ordered',
        'lift',
        'undo',
        'redo',
      ]}
      defaultHTML="<h2>The island harvest</h2><p>At sunrise, the crews gather by the stone walls.</p><blockquote><p>We work with the tide.</p></blockquote>"
    />
  );
}
