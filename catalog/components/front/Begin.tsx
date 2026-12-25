import { Button, ButtonLink } from '@forma-ui/react';

// For the Tailwind CLI. It brings the icons and the font along, which the full import leaves to Vite.
const line = `@import 'tailwindcss';
@import '@forma-ui/tailwind/auto.css';`;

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
