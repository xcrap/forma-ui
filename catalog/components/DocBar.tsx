import { useEffect, useRef, type MouseEvent } from 'react';
import { Segmented } from '@forma-ui/react';
import type { Language } from './language';

const languages = [
  { value: 'html', label: 'HTML' },
  { value: 'react', label: 'React' },
] satisfies { value: Language; label: string }[];

/**
 * The keyboard goes along to the section, as it does with a link to an id. The address is a route
 * here, so the browser does not know where that is.
 */
function goAlong(event: MouseEvent, id: string) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const heading = document.querySelector<HTMLElement>(`#doc-${CSS.escape(id)} h2`);
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

/** Stays at the top of a page: its sections, and the version of the examples. */
export function DocBar({
  sections,
  active,
  language,
  onLanguage,
}: {
  sections: readonly { id: string; name: string; href: string }[];
  active: string;
  /** Left out where the examples have one version only. */
  language?: Language;
  onLanguage?: (value: Language) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  // The link of the section being read is always in view.
  useEffect(() => {
    const box = list.current;
    const link = box?.querySelector<HTMLElement>('[aria-current]');
    if (!box || !link) return;
    const from = link.offsetLeft - 48;
    const to = link.offsetLeft + link.offsetWidth + 48 - box.clientWidth;
    if (box.scrollLeft > from) box.scrollTo({ left: from });
    else if (box.scrollLeft < to) box.scrollTo({ left: to });
  }, [active]);
  return (
    <div className="doc-bar">
      <nav className="doc-index" aria-label="On this page">
        <div ref={list}>
          {sections.map((section) => (
            <a
              key={section.id}
              href={section.href}
              data-name={section.name}
              aria-current={active === section.id ? 'location' : undefined}
              onClick={(event) => {
                goAlong(event, section.id);
                // The address does not change on the second press, so nothing else would move.
                if (section.href === location.hash)
                  document.getElementById('doc-' + section.id)?.scrollIntoView({ block: 'start' });
              }}
            >
              {section.name}
            </a>
          ))}
        </div>
      </nav>
      {language && (
        <Segmented
          className="doc-language"
          legend="Example language"
          hideLegend
          size="sm"
          options={languages}
          value={language}
          onValueChange={(value) => onLanguage?.(value as Language)}
        />
      )}
    </div>
  );
}
