import { Button, ButtonLink } from '@forma-ui/react';

const line = '<link rel="stylesheet" href="/forma/styles/index.css">';

export function Begin() {
  return (
    <section className="front-begin" aria-labelledby="front-begin">
      <h2 id="front-begin">Begin with a stylesheet.</h2>
      <div className="front-paste">
        <code id="front-line">{line}</code>
        <Button copyFrom="front-line">Copy</Button>
      </div>
      <p>
        <ButtonLink href="/guides/installation/" variant="ghost">
          Read the installation guide
        </ButtonLink>
      </p>
    </section>
  );
}
