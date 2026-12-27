import { useEffect, useRef, type MouseEvent } from 'react';
import { Segmented } from 'formafui/react';
import type { Language } from './language';
import { languageNames } from '../tailwind';

const languages = Object.entries(languageNames).map(([value, label]) => ({ value, label }));

/**
 * The keyboard goes along to the section, as it does with a link to an id. The browser
 * does not know this one, because its id has another word in front.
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
  const drawn = useRef(false);
  // The link of the section being read is always in view.
  useEffect(() => {
    const box = list.current;
    const link = box?.querySelector<HTMLElement>('[aria-current]');
    if (!box || !link) return;
    const from = link.offsetLeft - 48;
    const to = link.offsetLeft + link.offsetWidth + 48 - box.clientWidth;
    const still =
      !drawn.current ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !parseFloat(getComputedStyle(box).getPropertyValue('--fui-motion-duration'));
    drawn.current = true;
    const left = box.scrollLeft > from ? from : box.scrollLeft < to ? to : undefined;
    if (left !== undefined) box.scrollTo({ left, behavior: still ? 'instant' : 'smooth' });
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
              onClick={(event) => goAlong(event, section.id)}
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
