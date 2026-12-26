import { addressOf } from '../addresses';
import type { ChangeGroup } from '../changelog';
import { entries } from '../registry';

const pageOf = new Map<string, string>(entries.map(({ id, name }) => [name, addressOf(id)]));

/** The little Markdown that a change is written in: code, a name in bold, a link and an address. */
export function Words({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|https:\/\/[^\s)]*[^\s).,])/);
  return parts.map((part, index) => {
    if (index % 2 === 0) return part;
    if (part.startsWith('`')) {
      const code = part.slice(1, -1);
      // A date or a name stays in one piece. A longer one may take two lines on a phone.
      return (
        <code key={index} data-short={code.length < 24 || undefined}>
          {code}
        </code>
      );
    }
    if (part.startsWith('**')) {
      const name = part.slice(2, -2);
      const page = pageOf.get(name);
      return <strong key={index}>{page ? <a href={page}>{name}</a> : name}</strong>;
    }
    const [, words = part, address = part] = /^\[(.+)\]\((.+)\)$/.exec(part) ?? [];
    return (
      <a key={index} href={address}>
        {words}
      </a>
    );
  });
}

export const Changes = ({ items }: Pick<ChangeGroup, 'items'>) => (
  <ul role="list">
    {items.map((item) => (
      <li key={item}>
        <Words text={item} />
      </li>
    ))}
  </ul>
);
