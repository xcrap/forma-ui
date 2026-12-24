import { Suspense, type KeyboardEvent } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@forma-ui/react';
import { attributeOf, entries, isPattern, type EntryId } from '../registry';
import { stylesFor, withStyles } from '../example-styles';
import { fetchExamples, useExamples, variantsFor } from '../examples';
import type { Destination } from '../search';
import { Boundary } from './Boundary';
import { CopyStatus, useCopy } from './copying';
import { useLanguage } from './language';
import Thumb from './thumbs';
import '../styles/preview.css';

const nameOf = (slug: string) =>
  (slug[0].toUpperCase() + slug.slice(1).replaceAll('-', ' '))
    .replace(/^Uk\b/, 'UK')
    .replace(/\bpin\b/, 'PIN');

/** Every example of every component, as a place the search can lead to. */
export const examples: Destination[] = entries.flatMap(({ id, name }) =>
  variantsFor(id).map((slug) => ({
    id: id + '?section=' + slug,
    name: nameOf(slug),
    category: name,
    description: 'An example of ' + name + '.',
  })),
);

/** Copies the whole example, in the language that the pages are read in. */
function CopySource({ id, slug }: { id: string; slug: string }) {
  const language = useLanguage();
  const { copied, failed, copy } = useCopy();
  const label = language === 'html' ? 'Copy HTML' : 'Copy React';
  /** With the rules it needs, as on its page. React has no place for them, so there it says where. */
  const source = async () => {
    const examples = await fetchExamples(id, language);
    const text = examples.source[slug].trim() + '\n';
    const styles = stylesFor(examples.html[slug]);
    if (language === 'html') return withStyles(text, styles);
    return (styles && '// Its layout styles are under the code on its page.\n') + text;
  };
  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => copy(source())}>
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {/* The longest text keeps the width, so the button does not move under the pointer. */}
        <span className="search-copy" data-label={label}>
          {copied ? 'Copied' : failed ? 'Not copied' : label}
        </span>
      </Button>
      <CopyStatus copied={copied} failed={failed}>
        The example was not copied.
      </CopyStatus>
    </>
  );
}

function Example({ id, slug }: { id: string; slug: string }) {
  const Drawn = useExamples(id, 'react').components![slug];
  return <Drawn />;
}

/** The marked result as it looks on a page, and what can be done with it from here. */
export default function SearchPreview({
  item,
  onLeave,
  onBack,
}: {
  item: Destination;
  onLeave: () => void;
  onBack: () => void;
}) {
  const [id, section] = item.id.split('?section=');
  const entry = entries.find((entry) => entry.id === id);
  // Pattern parts have no specimen in the gallery, so their first example stands in.
  const example = entry && (section || isPattern(entry));
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    // Not the links and buttons of the component on show: those are only to look at.
    const actions = event.currentTarget.lastElementChild!;
    const stops = [...actions.querySelectorAll<HTMLElement>('a, button')];
    const next = stops.indexOf(document.activeElement as HTMLElement);
    event.preventDefault();
    const stop = stops[next + (event.key === 'ArrowRight' ? 1 : -1)];
    if (stop) stop.focus();
    else if (event.key === 'ArrowLeft') onBack();
  }
  return (
    <div className="search-preview" role="group" aria-label={item.name} onKeyDown={onKeyDown}>
      <div className="search-stage" inert>
        {entry ? (
          <Boundary key={item.id} fallback={null}>
            <Suspense>
              {example ? (
                <div className="search-example" data-example={id} data-preview-content="">
                  <Example id={id} slug={section ?? ''} />
                </div>
              ) : (
                <div className="specimen-stage" data-thumb={id}>
                  <Thumb id={id as EntryId} />
                </div>
              )}
            </Suspense>
          </Boundary>
        ) : (
          <strong>{item.name}</strong>
        )}
      </div>
      <div className="search-about">
        <p>{item.description}</p>
        {entry && <code>{attributeOf(entry)}</code>}
      </div>
      <div className="search-actions">
        <a data-fui="button" data-size="sm" href={'#/' + item.id} onClick={onLeave}>
          Open
        </a>
        {entry && <CopySource id={id} slug={section ?? ''} />}
        {entry && !section && (
          <nav aria-label={'Examples of ' + entry.name}>
            {/* Two lines at most. The search finds every other one by its name. */}
            {variantsFor(id)
              .slice(0, 4)
              .map((slug) => (
                <a key={slug} href={'#/' + id + '?section=' + slug} onClick={onLeave}>
                  {nameOf(slug)}
                </a>
              ))}
          </nav>
        )}
      </div>
    </div>
  );
}
