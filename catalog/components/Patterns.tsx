import { Title } from '../intros';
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
import { addressOf } from '../addresses';
import { onAddress, sectionInAddress } from '../navigate';
import { recipes, type RecipeId } from '../recipes';
import { entries } from '../registry';
import { SourceFold } from './SourceFold';
import '../styles/patterns.css';

const samples: Record<RecipeId, [Sample: ComponentType, source: string]> = {
  'story-table': [StoryTable, storyTable],
  'settings-page': [SettingsPage, settingsPage],
  'sign-in': [SignIn, signIn],
  'command-list': [CommandList, commandList],
  'team-access': [TeamAccess, teamAccess],
  'photo-form': [PhotoForm, photoForm],
};

export function Patterns() {
  useEffect(() => {
    // /patterns/#sign-in
    const follow = () => {
      const asked = sectionInAddress();
      if (recipes.some(({ id }) => id === asked))
        document.getElementById('pattern-' + asked)?.scrollIntoView({ behavior: 'instant' });
    };
    follow();
    return onAddress(follow);
  }, []);
  return (
    <div className="patterns">
      <header className="doc-heading">
        <Title of="patterns" />
      </header>
      {recipes.map((recipe) => {
        const { id, name, text, uses } = recipe;
        const [Sample, source] = samples[id];
        return (
          <section
            key={id}
            className="pattern"
            id={'pattern-' + id}
            aria-labelledby={'title-' + id}
          >
            <header>
              <h2 id={'title-' + id}>{name}</h2>
              <p>{text}</p>
            </header>
            <div className="recipe">
              <div className="recipe-stage">
                <div style={{ maxInlineSize: 'width' in recipe ? recipe.width : undefined }}>
                  <Sample />
                </div>
              </div>
              <SourceFold title="React code" label={id + '.tsx'} source={source} />
              <ul role="list" className="recipe-parts" aria-label="Made of">
                {uses.map((part) => (
                  <li key={part}>
                    <a href={addressOf(part)}>{entries.find((entry) => entry.id === part)!.name}</a>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </div>
  );
}
