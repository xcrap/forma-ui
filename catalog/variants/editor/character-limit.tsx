import { Editor } from '@forma-ui/react';

export default function Example() {
  return (
    <Editor
      label="Summary"
      name="summary"
      size="sm"
      maxLength={160}
      tools={['bold', 'italic', 'link']}
      defaultHTML="<p>What changes on the ferry from June, and what it costs.</p>"
    />
  );
}
