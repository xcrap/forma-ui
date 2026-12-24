import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '@forma-ui/react';

const line = '<link rel="stylesheet" href="/forma/styles/index.css">';

export function Begin() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <section className="front-begin" aria-labelledby="front-begin">
      <h2 id="front-begin">Begin with a stylesheet.</h2>
      <div className="front-paste">
        <code>{line}</code>
        <Button
          onClick={() =>
            navigator.clipboard?.writeText(line).then(
              () => setCopied(true),
              () => {},
            )
          }
        >
          <span role="status">{copied ? 'Copied' : 'Copy'}</span>
        </Button>
      </div>
      <p>
        <ButtonLink href="#/installation" variant="ghost">
          Read the installation guide
        </ButtonLink>
      </p>
    </section>
  );
}
