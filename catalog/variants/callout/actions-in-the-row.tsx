import { ButtonLink, Callout, Icon, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <Callout
        aria-label="Proof"
        layout="inline"
        tone="warning"
        icon={<Icon name="clock" />}
        heading="The proof is waiting for you"
        actions={
          <ButtonLink href="/examples/html/?status=review" size="sm" variant="secondary">
            Read the proof
          </ButtonLink>
        }
      />
      <Callout
        aria-label="Photo credits"
        layout="inline"
        icon={<Icon name="image" />}
        heading="Two photographs have no credit"
        actions={
          <ButtonLink href="/examples/html/?status=draft" size="sm" variant="secondary">
            Add credits
          </ButtonLink>
        }
        dismissible
      >
        Name who took them before the issue closes.
      </Callout>
    </Stack>
  );
}
