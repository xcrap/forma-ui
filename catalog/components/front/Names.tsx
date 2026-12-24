import { entries, isPattern } from '../../registry';
import { addressOf } from '../../addresses';

const components = entries
  .filter((entry) => !isPattern(entry))
  .sort((one, other) => one.name.localeCompare(other.name));

/** Every component by its name, as one text. */
export function Names() {
  return (
    <section className="front-names" aria-labelledby="front-names">
      <h2 id="front-names">All of it.</h2>
      <ul role="list">
        {components.map(({ id, name }) => (
          <li key={id}>
            <a href={addressOf(id)}>{name}</a>
          </li>
        ))}
      </ul>
    </section>
  );
}
