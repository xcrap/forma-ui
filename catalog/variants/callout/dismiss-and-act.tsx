import { ButtonLink, Callout, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Callout
      tone="accent"
      appearance="outline"
      icon={<Icon name="image" />}
      heading="Three pictures have no alt text"
      actions={
        <ButtonLink href="/examples/html/?status=draft" size="sm">
          Write alt text
        </ButtonLink>
      }
      dismissible
    >
      Readers who use a screen reader hear only the file name.
    </Callout>
  );
}
