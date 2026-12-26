import { addressOf } from '../addresses';
import { guides } from '../registry';

type GuideId = (typeof guides)[number]['id'];
const groups: { name: string; ids: GuideId[] }[] = [
  { name: 'Start', ids: ['installation', 'stack', 'patterns'] },
  { name: 'Make it yours', ids: ['theming', 'control', 'tokens'] },
  { name: 'On a real site', ids: ['validation', 'server-html', 'uploads', 'accessibility'] },
];

/** Every page that explains something. scripts/build-pages.mjs writes it into the file as well. */
export function GuideList() {
  return (
    <nav className="guide-list" aria-label="All guides">
      {groups.map((group) => (
        <section className="group" key={group.name}>
          <h2>{group.name}</h2>
          <ul role="list">
            {group.ids.map((id) => {
              const { name, description } = guides.find((guide) => guide.id === id)!;
              return (
                <li key={id}>
                  <h3>
                    <a href={addressOf(id)} aria-describedby={'line-' + id}>
                      {name}
                    </a>
                  </h3>
                  <p id={'line-' + id}>{description}</p>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}
