import { useState } from 'react';
import { Button, Cluster, Editor } from '@forma-ui/react';

export default function Example() {
  const [message, setMessage] = useState('');
  return (
    <form
      data-fui="stack"
      style={{ inlineSize: '27rem', maxInlineSize: '100%' }}
      onSubmit={(event) => {
        event.preventDefault();
        const html = String(new FormData(event.currentTarget).get('caption') ?? '');
        const text = new DOMParser().parseFromString(html, 'text/html').body.textContent.trim();
        setMessage('Caption saved · ' + text);
      }}
    >
      <Editor
        label="Photo caption"
        name="caption"
        defaultHTML="<p><strong>Pico</strong>: morning above the vineyards.</p>"
        tools={['bold', 'italic', 'undo', 'redo']}
      />
      <Cluster>
        <Button type="submit" size="sm">
          Save caption
        </Button>
        <Button type="reset" size="sm" variant="ghost">
          Restore original
        </Button>
      </Cluster>
      <p role="status">{message}</p>
    </form>
  );
}
