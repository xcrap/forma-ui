import { Component, type ReactNode } from 'react';
import { Button } from '@forma-ui/react';
import { everything } from '../destinations';
import { find } from '../search';
import { addressOf } from '../addresses';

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

/** The address as an editor would correct it: struck out, with the page that was meant above it. */
export function PageNotFound({ route }: { route: string }) {
  const asked = route.slice(0, 48);
  const [meant, ...others] = find(everything, route.replace(/[^\w-]+/g, ' '))
    .slice(0, 4)
    .map(({ item }) => item);
  return (
    <article className="page-intro not-found">
      <header className="doc-heading">
        <h1>Page not found</h1>
      </header>
      <p className="not-found-address">
        {meant && (
          <a href={addressOf(meant.id)}>
            {meant.id}
            <svg viewBox="0 0 36 20" aria-hidden="true">
              <path d="M0 11.5 18 0l18 11.5-3 4.8L18 6.7 3 16.3z" />
            </svg>
          </a>
        )}
        <del>{asked}</del>
      </p>
      <p>
        {meant
          ? 'There is no page with this address. The closest one is ' + meant.name + '.'
          : 'There is no page with this address, and none with a name close to it.'}
      </p>
      <p className="not-found-ways">
        {others.map(({ id, name }) => (
          <a key={id} href={addressOf(id)}>
            {name}
          </a>
        ))}
        <a href="/components/">All components</a>
      </p>
    </article>
  );
}
