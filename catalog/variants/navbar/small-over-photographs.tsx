import { Icon, Navbar } from 'formafui/react';

const skies = [
  ['violet', 'A violet sky after sunset'],
  ['dawn', 'A calm sea under a pale sky'],
  ['sunset', 'Red clouds over a dark mountain'],
  ['horizon', 'The outline of an island at first light'],
  ['dusk', 'Pink clouds in a blue sky'],
  ['night', 'The channel at night'],
];

export default function Example() {
  return (
    <div data-part="screen" data-full-bleed="" tabIndex={0} role="region" aria-label="Skies">
      <section id="skies" aria-label="All skies">
        {skies.map(([name, alt]) => (
          <img
            key={name}
            src={'/examples/html/art/' + name + '.webp'}
            alt={alt}
            width="1120"
            height="747"
            loading="lazy"
          />
        ))}
      </section>
      <Navbar label="Skies" placement="bottom" appearance="floating" labels="none" size="sm">
        <a href="#skies" aria-current="page">
          <Icon name="image" />
          <span data-part="label">All skies</span>
        </a>
        <a href="/examples/html/?view=photos">
          <Icon name="map-pin" />
          <span data-part="label">Map</span>
        </a>
        <a href="/examples/html/?view=search">
          <Icon name="search" />
          <span data-part="label">Search</span>
        </a>
      </Navbar>
    </div>
  );
}
