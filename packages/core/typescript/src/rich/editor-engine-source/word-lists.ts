const IGNORE = /mso-list:\s*ignore/i;
const LEVEL = /mso-list:[^;]*level(\d)/i;

/**
 * Word sends a list as paragraphs with a typed marker: `mso-list` in the style of the paragraph or
 * of the marker, or a class such as MsoListBullet2. This gives the items back as nested lists.
 * `parse` turns markup into an inert document.
 */
export function listsFromWord(html: string, parse: (html: string) => Document) {
  if (!/mso-list/i.test(html)) return html;
  const { body } = parse(html);
  // The lists that the next item can go into, from the outermost to the innermost.
  let open: {
    list: HTMLOListElement | HTMLUListElement;
    level: number;
    ordered: boolean;
    next: number;
  }[] = [];
  for (const line of body.querySelectorAll('p')) {
    const style = line.getAttribute('style') ?? '';
    const marker = Array.from(line.querySelectorAll<HTMLElement>('[style*="mso-list" i]')).find(
      (part) => IGNORE.test(part.getAttribute('style')!),
    );
    if (open.length && line.previousElementSibling !== open[0].list) open = [];
    if (!marker && !LEVEL.test(style)) {
      // Without a marker it is a further paragraph of the item above.
      if (open.length && line.classList[0]?.startsWith('MsoListParagraph'))
        open.at(-1)!.list.lastElementChild!.append(line);
      continue;
    }
    const level = Number(
      LEVEL.exec(style)?.[1] ?? /^MsoList\D*(\d)$/.exec(line.className)?.[1] ?? 1,
    );
    const sign = marker?.textContent.trim() ?? '';
    marker?.remove();
    // 1. or (a) or iv) or 2.1. counts. A dot, a dash or a lone letter o is a bullet.
    const ordered = /^\(?(\d+|[a-z]+)[.)]/i.test(sign);
    const number = ordered ? Number(/(\d+)\D*$/.exec(sign)?.[1] ?? 0) : 0;
    while (open.length && open.at(-1)!.level > level) open.pop();
    const last = open.at(-1);
    if (last?.level === level) {
      last.next++;
      // Another kind of marker, or a count that starts again, is another list.
      if (last.ordered !== ordered || (number && number !== last.next)) open.pop();
    }
    if (open.at(-1)?.level !== level) {
      const list = body.ownerDocument.createElement(ordered ? 'ol' : 'ul');
      if (number > 1)
        (list.setAttribute as (name: string, value: string | number) => void)('start', number);
      if (open.length) open.at(-1)!.list.lastElementChild!.append(list);
      else line.before(list);
      open.push({ list, level, ordered, next: number || 1 });
    }
    const item = body.ownerDocument.createElement('li');
    item.append(line);
    open.at(-1)!.list.append(item);
  }
  return body.innerHTML;
}
