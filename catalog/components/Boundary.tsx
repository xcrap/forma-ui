import { Component, type ReactNode } from 'react';
import { Button } from '@forma-ui/react';

/** Keeps a file that did not arrive from taking everything around it along. */
export class Boundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Reloading also helps when the site was replaced by a newer one while this tab was open. */
export function PageNotLoaded() {
  return (
    <article className="page-intro not-loaded" role="alert">
      <h1>This page did not load</h1>
      <p>One of its files did not arrive. Check your connection, then reload the page.</p>
      <Button type="button" onClick={() => location.reload()}>
        Reload
      </Button>
    </article>
  );
}

export function ExampleNotLoaded() {
  return (
    <div className="example-loading not-loaded" role="alert">
      <p>This example did not load.</p>
      <Button type="button" variant="secondary" size="sm" onClick={() => location.reload()}>
        Reload
      </Button>
    </div>
  );
}
