import type { CSSProperties, ReactNode } from 'react';

/*
  An element as the browser draws it, and the same element with one attribute. While the page
  scrolls, a line passes over it and leaves the finished one behind. Without that animation, and
  for whoever asked for less motion, the pairs stand below each other.
*/
function Pair({
  step,
  plain,
  formed,
  code,
}: {
  step: number;
  plain: ReactNode;
  formed: ReactNode;
  code: ReactNode;
}) {
  return (
    <li className="front-pair" style={{ '--step': step } as CSSProperties}>
      <div className="front-thing">
        <div className="front-plain" aria-hidden="true" inert>
          {plain}
        </div>
        <div className="front-formed">{formed}</div>
      </div>
      <code>{code}</code>
    </li>
  );
}

export function Forming() {
  return (
    <section className="front-forming" aria-labelledby="front-forming">
      <div className="front-pin">
        <h2 id="front-forming">Add one attribute.</h2>
        <ol>
          <Pair
            step={0}
            plain={<button type="button">Publish</button>}
            formed={
              <button type="button" data-ui="button">
                Publish
              </button>
            }
            code={
              <>
                &lt;button <b>data-ui="button"</b>&gt;
              </>
            }
          />
          <Pair
            step={1}
            plain={<input type="range" defaultValue="60" />}
            formed={
              <div data-ui="slider">
                <input type="range" defaultValue="60" aria-label="A slider" />
              </div>
            }
            code={
              <>
                &lt;div <b>data-ui="slider"</b>&gt;&lt;input type="range"&gt;
              </>
            }
          />
          <Pair
            step={2}
            plain={<input type="checkbox" />}
            formed={<input type="checkbox" role="switch" data-ui="switch" aria-label="A switch" />}
            code={
              <>
                &lt;input type="checkbox" <b>data-ui="switch"</b>&gt;
              </>
            }
          />
        </ol>
      </div>
    </section>
  );
}
