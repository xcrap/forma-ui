import { guides } from '../registry';
import { Wordmark } from './Brand';

const library = [
  ['Components', '#/components'],
  ['Patterns', '#/patterns'],
  ['Themes', '#/themes'],
  ['Design tokens', '#/tokens'],
  ['Showcase', '#/showcase'],
];
const finished = [
  ['Tidewheel', '/examples/html/admin/'],
  ['Island Journal', '/examples/html/'],
  ['Turno', '/examples/html/turno/'],
  ['Correio', '/examples/html/mail/'],
];
const elsewhere = new Set<string>([
  'overview',
  'components',
  'patterns',
  'themes',
  'tokens',
  'showcase',
]);
const read = guides.filter(({ id }) => !elsewhere.has(id)).map(({ id, name }) => [name, '#/' + id]);

function Links({ title, items }: { title: string; items: string[][] }) {
  return (
    <section>
      <h2>{title}</h2>
      <ul>
        {items.map(([name, href]) => (
          <li key={href}>
            <a href={href}>{name}</a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-about">
        <Wordmark />
        <p>Components made of native HTML elements and one attribute.</p>
        <p>
          In Portuguese, <i lang="pt">forma</i> is a shape and <i lang="pt">fôrma</i> is the mold
          that gives it.
        </p>
      </div>
      <nav aria-label="All pages">
        <Links title="Library" items={library} />
        <Links title="Guides" items={read} />
        <Links title="Finished pages" items={finished} />
      </nav>
      <p className="footer-legal">
        <span>Version 0.1. Free to use under the MIT license.</span>
        <a href="/examples/html/#photo-credits">Photograph credits</a>
      </p>
    </footer>
  );
}
