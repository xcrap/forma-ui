import { Editor } from '@forma-ui/react';

export default function Example() {
  return (
    <Editor
      label="Story"
      name="story"
      appearance="frameless"
      toolbar="bubble"
      slash
      placeholder="Write, or type / for a heading or a list"
      defaultHTML="<h2>The first boat</h2><p>Select a few words to format them.</p>"
      tools={['bold', 'italic', 'link', 'heading', 'quote', 'list']}
    />
  );
}
