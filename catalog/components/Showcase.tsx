import { Title } from '../intros';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { siteAddress, sites, type Site } from './sites';

/**
 * Whether the page in a frame can be shown: parsed, styled and with its scripts run, while its
 * images may still be on their way. Undefined until that is known. An address without a page is
 * answered with this site, which must not appear inside itself.
 */
function arrived({ contentWindow: view }: HTMLIFrameElement) {
  if (!view || view.location.href === 'about:blank') return;
  const [visit] = view.performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (visit?.domContentLoadedEventEnd) return !view.document.getElementById('root');
}

/**
 * The page itself, at the width that it was drawn for, scaled to its place. It loads one window
 * ahead of the reader and then stays, so it is there on the way back as well.
 */
function Frame({ site }: { site: Site }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [width, setWidth] = useState(0);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const size = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    size.observe(box.current!);
    const place = new IntersectionObserver(
      // A busy page tells of several changes at once.
      (changes) => {
        if (!changes.some(({ isIntersecting }) => isIntersecting)) return;
        setNear(true);
        place.disconnect();
      },
      { rootMargin: '100% 0px' },
    );
    place.observe(box.current!);
    return () => {
      size.disconnect();
      place.disconnect();
    };
  }, []);
  useEffect(() => {
    if (!near) return;
    const timer = setInterval(() => {
      const answer = frame.current ? arrived(frame.current) : undefined;
      if (answer === undefined) return;
      clearInterval(timer);
      setReady(answer);
    }, 50);
    return () => clearInterval(timer);
  }, [near]);
  // Never drawn smaller than four fifths, so its text can be read here as well.
  const drawn = width < 560 ? 390 : Math.min(1440, Math.round(width * 1.2));
  return (
    <div
      className="show-frame"
      ref={box}
      style={{ background: site.paper, color: site.ink }}
      inert
      aria-hidden="true"
    >
      <strong data-gone={ready || undefined}>{site.name}</strong>
      {near && width > 0 && (
        <iframe
          ref={frame}
          src={siteAddress(site)}
          aria-label={site.name}
          tabIndex={-1}
          data-ready={ready || undefined}
          style={{
            width: drawn,
            height: (100 * drawn) / width + '%',
            scale: String(width / drawn),
            // Round by itself, so nothing of it is ever drawn beyond the corners of the frame.
            borderRadius: (1.25 * drawn) / width + 'rem',
          }}
        />
      )}
    </div>
  );
}

export function Showcase() {
  return (
    <div className="showcase">
      <header>
        <Title of="showcase" />
      </header>
      {sites.map((site) => (
        <article className="show" key={site.id} aria-labelledby={'show-' + site.id}>
          <div className="show-text">
            <h2 id={'show-' + site.id}>
              <a href={siteAddress(site)}>{site.name}</a>
            </h2>
            <p>{site.text}</p>
            <span className="show-link" aria-hidden="true">
              Open it <ArrowRight />
            </span>
          </div>
          <Frame site={site} />
        </article>
      ))}
    </div>
  );
}
