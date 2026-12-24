import { useId, useState } from 'react';
import { Button, Card, Cluster, Field, Rating, Textarea } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  const [sent, setSent] = useState<FormDataEntryValue | null>(null);
  return (
    <Card layout="panel">
      <form
        data-part="body"
        data-fui="stack"
        onSubmit={(event) => {
          event.preventDefault();
          setSent(new FormData(event.currentTarget).get('guide-rating'));
        }}
      >
        <Rating
          legend="How was the island guide?"
          name="guide-rating"
          size="lg"
          required
          data-error-required="Choose from one to five stars."
        />
        <Field>
          <label htmlFor={id}>Anything to add?</label>
          <Textarea id={id} name="note" rows={2} />
        </Field>
        <Cluster align="between">
          <span data-fui="text" data-size="sm" data-tone="muted" role="status">
            {sent ? 'Sent with a rating of ' + sent + '.' : 'The rating is required.'}
          </span>
          <Button type="submit">Send feedback</Button>
        </Cluster>
      </form>
    </Card>
  );
}
