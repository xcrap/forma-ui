import { Button, ButtonLink } from '@forma-ui/react';
import { CopyStatus, useCopy } from '../copying';

const line = '<link rel="stylesheet" href="/forma/styles/index.css">';

export function Begin() {
  const { copied, failed, copy } = useCopy();
  return (
    <section className="front-begin" aria-labelledby="front-begin">
      <h2 id="front-begin">Begin with a stylesheet.</h2>
      <div className="front-paste">
        <code>{line}</code>
        <Button onClick={() => copy(line)}>
          <span>{copied ? 'Copied' : failed ? 'Not copied' : 'Copy'}</span>
        </Button>
        <CopyStatus copied={copied} failed={failed} />
      </div>
      <p>
        <ButtonLink href="#/installation" variant="ghost">
          Read the installation guide
        </ButtonLink>
      </p>
    </section>
  );
}
