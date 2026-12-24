import { useEffect, type ComponentType } from 'react';
import CommandList from '../patterns/command-list';
import commandList from '../patterns/command-list.tsx?raw';
import PhotoForm from '../patterns/photo-form';
import photoForm from '../patterns/photo-form.tsx?raw';
import SettingsPage from '../patterns/settings-page';
import settingsPage from '../patterns/settings-page.tsx?raw';
import SignIn from '../patterns/sign-in';
import signIn from '../patterns/sign-in.tsx?raw';
import StoryTable from '../patterns/story-table';
import storyTable from '../patterns/story-table.tsx?raw';
import TeamAccess from '../patterns/team-access';
import teamAccess from '../patterns/team-access.tsx?raw';
import { parametersIn } from '../playground/address';
import { entries, type EntryId } from '../registry';
import { CodeBlock } from './CodeBlock';
import '../styles/documentation.css';
import '../styles/patterns.css';

type Recipe = {
  id: string;
  name: string;
  text: string;
  source: string;
  Sample: ComponentType;
  /** What it is made of, the main parts first. */
  uses: readonly EntryId[];
  /** As wide as it would be in a page. */
  width?: string;
};

/** Each one is a file of its own: what runs here is the source below it. */
const recipes: readonly Recipe[] = [
  {
    id: 'story-table',
    name: 'Table with bulk actions',
    text: 'Search, filter, sort, turn pages, and act on the rows that are checked. Every action can be undone.',
    source: storyTable,
    Sample: StoryTable,
    uses: ['table', 'filter-bar', 'pagination', 'toast'],
  },
  {
    id: 'settings-page',
    name: 'Settings page',
    text: 'Change anything and a bar comes up with Save and Discard. It leaves when nothing is left to save.',
    source: settingsPage,
    Sample: SettingsPage,
    uses: ['action-bar', 'switch', 'field', 'card'],
    width: '36rem',
  },
  {
    id: 'sign-in',
    name: 'Sign-in with errors',
    text: 'Send it empty, with half an address, and with the wrong password. Each time it says what to do next.',
    source: signIn,
    Sample: SignIn,
    uses: ['field', 'password-input', 'callout'],
    width: '25rem',
  },
  {
    id: 'command-list',
    name: 'List with commands',
    text: 'Every task can be finished or given to somebody from the keyboard. Open the commands and type a part of its name.',
    source: commandList,
    Sample: CommandList,
    uses: ['command', 'item', 'avatar'],
    width: '36rem',
  },
  {
    id: 'team-access',
    name: 'Team with roles',
    text: 'A role changes in its row. Removing somebody asks first, and says what happens to their work.',
    source: teamAccess,
    Sample: TeamAccess,
    uses: ['item', 'select', 'alert-dialog'],
    width: '36rem',
  },
  {
    id: 'photo-form',
    name: 'Form with files',
    text: 'The files go with the rest of the form. Nothing is uploaded before it is sent.',
    source: photoForm,
    Sample: PhotoForm,
    uses: ['file-picker', 'field', 'textarea'],
    width: '30rem',
  },
];

export function Patterns() {
  useEffect(() => {
    // #/patterns?section=sign-in
    const follow = () => {
      const asked = parametersIn(location.hash).get('section');
      if (recipes.some(({ id }) => id === asked))
        document.getElementById('pattern-' + asked)?.scrollIntoView({ behavior: 'instant' });
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  return (
    <div className="patterns">
      <header className="doc-heading">
        <h1>Patterns</h1>
        <p>
          Components put together for a job, at work and ready to copy. For whole pages, see the{' '}
          <a href="#/showcase">showcase</a>.
        </p>
      </header>
      {recipes.map(({ id, name, text, source, Sample, uses, width }) => (
        <section key={id} className="pattern" id={'pattern-' + id} aria-labelledby={'title-' + id}>
          <header>
            <h2 id={'title-' + id}>{name}</h2>
            <p>{text}</p>
          </header>
          <div className="recipe">
            <div className="recipe-stage">
              <div style={{ maxInlineSize: width }}>
                <Sample />
              </div>
            </div>
            <details className="lab-code">
              <summary>React code</summary>
              <CodeBlock label={id + '.tsx'} source={source} />
            </details>
            <ul className="recipe-parts" aria-label="Made of">
              {uses.map((part) => (
                <li key={part}>
                  <a href={'#/' + part}>{entries.find((entry) => entry.id === part)!.name}</a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}
    </div>
  );
}
