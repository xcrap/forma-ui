import { Editor, Stack, Description } from '@forma-ui/react';
export default function Example() {
  return (
    <Stack style={{ inlineSize: '28rem', maxInlineSize: '100%' }}>
      <Editor
        label="Markdown drafting"
        name="draft"
        placeholder="Write the first line…"
        tools={['bold', 'italic', 'code', 'undo', 'redo']}
        markdown
        wordCount
      />
      <Description>
        Start a line with #, &gt; or - followed by a space to create a heading, quote or list.
      </Description>
    </Stack>
  );
}
