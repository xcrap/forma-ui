import { useEffect, useRef } from 'react';
import type { Language } from './language';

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
              onClick={() => {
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
        <div
          className="doc-language"
          role="group"
          aria-label="Example language"
          data-language={language}
        >
          {(['html', 'react'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={language === value}
              onClick={() => onLanguage?.(value)}
            >
              {value === 'html' ? 'HTML' : 'React'}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
