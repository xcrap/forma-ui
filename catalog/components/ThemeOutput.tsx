import { useEffect, useId, useState } from 'react';
import { Download, Link } from 'lucide-react';
import { Button, Input, Segmented } from 'formafui/react';
import {
  defaultTheme,
  lookCss,
  lookUrl,
  looks,
  themeCss,
  type Look,
  type ThemeSettings,
} from 'formafui/theme';
import { CodeBlock } from './CodeBlock';
import { sameTheme } from './theme-store';

const sources = new Map<Look, Promise<string>>();
/** The text of the file a look comes in, which a look of your own starts from. */
function sourceOf(look: Look) {
  if (look === defaultTheme.look) return Promise.resolve('');
  let source = sources.get(look);
  if (!source) {
    source = fetch(lookUrl(look)).then((answer) => {
      if (!answer.ok) throw new Error('The file of this look did not arrive.');
      return answer.text();
    });
    source.catch(() => sources.delete(look));
    sources.set(look, source);
  }
  return source;
}

const slug = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^[^a-z]+|-+$/g, '');

const link = (href: string) => `  <link rel="stylesheet" href="${href}">`;

/** The theme to take away: as a few lines on top of a look, or as a look with a name of its own. */
export function ThemeOutput({
  theme,
  link: address,
}: {
  theme: ThemeSettings;
  /** What its button says, which is the same as that of the one at the top. */
  /** The address of the page with this theme. */
  link: () => string;
}) {
  const id = useId();
  const [form, setForm] = useState<'css' | 'look'>('css');
  const [name, setName] = useState('My look');
  const [source, setSource] = useState<string | null>();
  useEffect(() => {
    let current = true;
    setSource(undefined);
    sourceOf(theme.look).then(
      (text) => current && setSource(text),
      () => current && setSource(null),
    );
    return () => {
      current = false;
    };
  }, [theme.look]);
  const own = slug(name) || 'my-look';
  const file = form === 'css' ? 'theme.css' : own + '.css';
  const css =
    form === 'css' ? themeCss(theme) : lookCss(theme, { name: own, source: source ?? undefined });
  // A look file without the look it starts from would be half a look.
  const lost = form === 'look' && source === null;
  const look = form === 'css' ? theme.look : own;
  const attributes = [
    look === defaultTheme.look ? '' : ` data-look="${look}"`,
    theme.density === 'default' ? '' : ` data-density="${theme.density}"`,
  ].join('');
  const page = [
    `<html lang="en"${attributes}>`,
    link(form === 'look' ? '/forma.min.css' : '/forma/styles/index.css'),
    ...(form === 'css' && look !== defaultTheme.look
      ? [link(`/forma/styles/themes/${look}.css`)]
      : []),
    link('/' + file),
  ].join('\n');

  function save() {
    const address = URL.createObjectURL(new Blob([css], { type: 'text/css' }));
    const anchor = document.createElement('a');
    anchor.href = address;
    anchor.download = file;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(address), 1000);
  }
  return (
    <section className="output" aria-labelledby={id + 'title'}>
      <header>
        <h2 id={id + 'title'}>Take it with you</h2>
        <p>
          {form === 'css'
            ? sameTheme(theme, { look: theme.look })
              ? `${looks[theme.look].label} as it comes. Change something, and this file follows.`
              : `Your changes, as a few lines on top of ${looks[theme.look].label}.`
            : lost
              ? `The file of ${looks[theme.look].label} did not arrive. Reload the page to try again.`
              : 'A complete look with a name of its own. Set it on a page, or on one section of it.'}
        </p>
      </header>
      <div className="output-form">
        <Segmented
          legend="Form of the file"
          hideLegend
          size="sm"
          appearance="ghost"
          options={[
            { value: 'css', label: 'CSS' },
            { value: 'look', label: 'Look file' },
          ]}
          value={form}
          onValueChange={(value) => setForm(value as typeof form)}
        />
        {form === 'look' && (
          <label className="output-name">
            Name
            <Input
              size="sm"
              value={name}
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
        )}
        <div className="output-actions">
          <Button variant="ghost" size="sm" copy={address}>
            <Link aria-hidden="true" /> Copy link
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={save}
            disabled={form === 'look' && !source && theme.look !== defaultTheme.look}
          >
            <Download aria-hidden="true" /> Save {file}
          </Button>
        </div>
      </div>
      <p>
        {form === 'look' ? (
          <>
            This example uses <code>fui build</code>. With the ready-made files, replace{' '}
            <code>/forma.min.css</code> with <code>/forma/styles/index.css</code>.
          </>
        ) : (
          <>
            This example uses the ready-made files. With <code>fui build</code>, choose Look file to
            include the base look.
          </>
        )}
      </p>
      <div className="output-code">
        <CodeBlock label={file} source={css} live />
        <CodeBlock label="index.html" source={page} live collapsible={false} />
      </div>
    </section>
  );
}
