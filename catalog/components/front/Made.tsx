import type { CSSProperties } from 'react';
import { siteAddress, sites } from '../sites';

const pictures = import.meta.glob<string>('../../art/*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
});
const picture = (name: string) => pictures['../../art/' + name + '.webp'];

/** The ground of each panel comes from the site it shows, and stays the same by day and night. */
const panels: Record<
  string,
  { span: number; ground: string; ink: string; night?: boolean; phone?: boolean }
> = {
  admin: { span: 12, ground: '#eceef2', ink: '#17171c' },
  norte: { span: 7, ground: '#0c0c0f', ink: '#f2f2f5', night: true },
  saldo: { span: 5, ground: '#e9e6de', ink: '#1c1d18', phone: true },
  turno: { span: 12, ground: '#e8ebe6', ink: '#171a17' },
};

/** A site takes its place here once there is a picture of it. */
const shown = sites
  .filter(({ id }) => picture(id + '-phone'))
  .map((site) => ({ ...site, ...panels[site.id] }));

/** The finished sites. Each panel opens the real one. */
export function Made() {
  return (
    <section className="front-made" aria-labelledby="front-made">
      <h2 id="front-made">See what it makes.</h2>
      <ul role="list">
        {shown.map((site) => (
          <li
            key={site.id}
            className="front-site"
            data-span={site.span}
            data-night={site.night || undefined}
            style={{ '--site-ground': site.ground, '--site-ink': site.ink } as CSSProperties}
          >
            <div>
              <h3>
                <a href={siteAddress(site)}>{site.name}</a>
              </h3>
              <p>{site.short}</p>
            </div>
            <picture>
              <source media="(width < 48rem)" srcSet={picture(site.id + '-phone')} />
              {/* On a tablet it has a whole row, which a phone does not fill. */}
              {site.phone && (
                <source
                  media="(width < 66rem)"
                  srcSet={picture(site.id)}
                  width={2560}
                  height={1600}
                />
              )}
              <img
                src={picture(site.id + (site.phone ? '-phone' : ''))}
                width={site.phone ? 780 : 2560}
                height={site.phone ? 1688 : 1600}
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
