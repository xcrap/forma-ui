import { Button, ButtonLink } from 'formafui/react';

const line = `bunx formafui init`;

export function Begin() {
  return (
    <section className="front-begin" aria-labelledby="front-begin">
      <h2 id="front-begin">Start with one command.</h2>
      <div className="front-paste">
        <code id="front-line">{line}</code>
        <Button copyFrom="front-line">Copy</Button>
      </div>
      <div data-fui="cluster">
        <ButtonLink href="/guides/installation/#tailwind" variant="ghost">
          Tailwind
        </ButtonLink>
        <ButtonLink href="/guides/installation/#html" variant="ghost">
          HTML
        </ButtonLink>
        <ButtonLink href="/guides/installation/#react" variant="ghost">
          React
        </ButtonLink>
      </div>
    </section>
  );
}
