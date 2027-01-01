import { Title } from '../intros';
import { useEffect } from 'react';
import { Accordion, ContentsRail } from 'formafui/react';
import { dayInWords, releases, type ChangeGroup, type Release } from '../changelog';
import { isAgain, onAddress, sectionInAddress } from '../navigate';
import { isReturning } from '../place';
import { Changes, Words } from './Changes';
import '../styles/guides.css';
import '../styles/changelog.css';

const nameOf = (id: string) => (id === 'next' ? 'Next' : id);

/** What is new stands open. The rest of a version is a line for each group, to open. */
function Groups({ release: { id, groups } }: { release: Release }) {
  const isOpen = ({ title }: ChangeGroup) => !title || title.startsWith('New');
  const closed = groups.filter((group) => !isOpen(group));
  return (
    <>
      {groups.filter(isOpen).map(({ title, items }) => (
        <section key={title}>
          {title && <h3>{title}</h3>}
          <Changes items={items} />
        </section>
      ))}
      {closed.length > 0 && (
        <Accordion
          className="release-more"
          items={closed.map(({ title, items }) => ({
            value: id + title,
            title: (
              <span className="release-group">
                {title} <span>{items.length}</span>
              </span>
            ),
            content: <Changes items={items} />,
          }))}
        />
      )}
    </>
  );
}

export function Changelog() {
  useEffect(() => {
    // /changelog/#0.2.0 is for the browser, but it does not look again once the page is drawn.
    const follow = () => {
      if (!isReturning())
        document.getElementById(sectionInAddress())?.scrollIntoView({ behavior: 'instant' });
    };
    follow();
    return onAddress(() => isAgain() && follow());
  }, []);
  return (
    <article className="component-doc guide">
      <ContentsRail
        label="Versions"
        items={releases.map(({ id }) => ({ label: nameOf(id), href: '#' + id }))}
      />
      <header className="doc-heading">
        <Title of="changelog" />
      </header>
      {releases.map((release) => {
        const { id, day, about } = release;
        return (
          <section className="release" id={id} aria-labelledby={'name-' + id} key={id}>
            <header>
              <h2 id={'name-' + id}>
                <a href={'/changelog/#' + id}>{nameOf(id)}</a>
              </h2>
              {day ? <time dateTime={day}>{dayInWords(day)}</time> : <p>Not on npm yet</p>}
            </header>
            <div className="guide-section release-body">
              {about.map((line) => (
                <p className="release-about" key={line}>
                  <Words text={line} />
                </p>
              ))}
              <Groups release={release} />
            </div>
          </section>
        );
      })}
    </article>
  );
}
