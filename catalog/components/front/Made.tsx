import type { CSSProperties } from 'react';

const pictures = import.meta.glob<string>('../../art/*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
});
const picture = (name: string) => pictures['../../art/' + name + '.webp'];

/** The ground of each panel comes from the site it shows, and stays the same by day and night. */
const sites = [
  {
    id: 'admin',
    name: 'Tidewheel',
    text: 'Orders, stock and customers of a pottery shop, in one admin.',
    span: 12,
    ground: '#eceef2',
    ink: '#17171c',
  },
  {
    id: 'norte',
    name: 'Norte',
    text: 'Where a team plans its next two weeks, by keyboard.',
    span: 7,
    ground: '#0c0c0f',
    ink: '#f2f2f5',
    night: true,
  },
  {
    id: 'saldo',
    name: 'Saldo',
    text: 'A bank account that is calm to look at.',
    span: 5,
    ground: '#e9e6de',
    ink: '#1c1d18',
    phone: true,
  },
  {
    id: 'turno',
    name: 'Turno',
    text: 'The shifts of a café, set before the first coffee.',
    span: 12,
    ground: '#e8ebe6',
    ink: '#171a17',
  },
] as const;

/** A site takes its place here once there is a picture of it. */
const shown = sites.filter((site) => picture(site.id + '-phone'));

/** The finished sites. Each panel opens the real one. */
export function Made() {
  return (
    <section className="front-made" aria-labelledby="front-made">
      <h2 id="front-made">See what it makes.</h2>
      <ul>
        {shown.map((site) => (
          <li
            key={site.id}
            className="front-site"
            data-span={site.span}
            data-night={'night' in site || undefined}
            style={{ '--site-ground': site.ground, '--site-ink': site.ink } as CSSProperties}
          >
            <div>
              <h3>
                <a href={'/examples/html/' + site.id + '/'}>{site.name}</a>
              </h3>
              <p>{site.text}</p>
            </div>
            <picture>
              <source media="(width < 48rem)" srcSet={picture(site.id + '-phone')} />
              <img
                src={picture(site.id + ('phone' in site ? '-phone' : ''))}
                width={'phone' in site ? 780 : 2560}
                height={'phone' in site ? 1688 : 1600}
                loading="lazy"
                alt=""
              />
            </picture>
          </li>
        ))}
      </ul>
    </section>
  );
}
