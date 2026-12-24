const pictures = import.meta.glob<string>('../../art/*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
});
const picture = (name: string) => pictures['../../art/' + name + '.webp'];

const sites = [
  ['admin', 'admin/', 'Tidewheel', 'The back room of a pottery shop'],
  ['journal', '', 'Island Journal', 'A magazine to read'],
  ['turno', 'turno/', 'Turno', 'Shifts for a café'],
  ['mail', 'mail/', 'Correio', 'Mail for a small team'],
] as const;

/** The finished sites, side by side. Each picture opens the real one. */
export function Made() {
  return (
    <section className="front-made" aria-labelledby="front-made">
      <h2 id="front-made">See what it makes.</h2>
      <ul>
        {sites.map(([id, folder, name, text]) => (
          <li key={id}>
            <a href={'/examples/html/' + folder}>
              <picture>
                <source media="(width < 48rem)" srcSet={picture(id + '-phone')} />
                <img src={picture(id)} width="1600" height="1000" loading="lazy" alt="" />
              </picture>
              <strong>{name}</strong> <span>{text}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
