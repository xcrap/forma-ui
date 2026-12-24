import { Button, ButtonLink } from '@forma-ui/react';

const line = `@layer theme, base, fui, components, utilities;
@import 'tailwindcss';
@import '@forma-ui/tailwind';`;

export function Begin() {
  return (
    <section className="front-begin" aria-labelledby="front-begin">
      <h2 id="front-begin">Start with Tailwind.</h2>
      <div className="front-paste">
        <code id="front-line">{line}</code>
        <Button copyFrom="front-line">Copy</Button>
      </div>
      <div data-fui="cluster">
        <ButtonLink href="/guides/installation/#tailwind" variant="ghost">
          Tailwind setup
        </ButtonLink>
        <ButtonLink href="/guides/installation/#html" variant="ghost">
          Standalone HTML
        </ButtonLink>
        <ButtonLink href="/guides/installation/#react" variant="ghost">
          React
        </ButtonLink>
      </div>
    </section>
  );
}
