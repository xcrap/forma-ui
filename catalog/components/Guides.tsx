import { version } from '../../package.json';
import { Title } from '../intros';
import { use, useEffect, useLayoutEffect, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { ButtonLink, Dialog, DialogClose, SettingsRow, Switch, Tabs } from 'formafui/react';
import { guideSections } from '../guide-sections';
import { isReturning } from '../place';
import { currentRoute, onAddress, sectionInAddress } from '../navigate';
import { ComponentDownload } from './ComponentDownload';
import { CodeBlock } from './CodeBlock';
import { GuideList } from './GuideList';
import { Dark, Result } from './GuidePage';
import { Accessibility } from './GuidesAccess';
import { Control } from './GuidesControl';
import { Validation } from './GuidesForms';
import { ServerHtml } from './GuidesServer';
import { StackAndCluster } from './GuidesStack';
import { Theming } from './GuidesTheming';
import { Uploads } from './GuidesUploads';
import { NativePreview } from './NativePreview';
import { ready, twoLines } from './setup';
import { saveLanguage, useLanguage, type Language } from './language';

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li>
      <h2>{title}</h2>
      {children}
    </li>
  );
}

/** The type and the colors of the theme for the page itself, which Forma leaves alone. */
const bodyRule = `body {
  background: var(--fui-bg);
  color: var(--fui-text);
  font: var(--fui-type-base) / 1.5 var(--fui-font, system-ui, sans-serif);
}`;
const bodyStyle = `<style>
${bodyRule.replace(/^/gm, '  ')}
</style>`;
const firstDialog = `<button type="button" data-fui="button" data-dialog-open="review">
  Review article
</button>

<dialog data-fui="dialog" id="review" aria-labelledby="review-title">
  <h2 id="review-title">Article review</h2>
  <p>Check the byline and photo credit before publishing.</p>
  <button type="button" data-fui="button" data-dialog-close>Done</button>
</dialog>`;
const layerNote = `<style>
  @layer reset, fui.tokens, fui.looks, fui.components;
  @layer reset {
    * { margin: 0; padding: 0; }
  }
</style>
<link rel="stylesheet" href="/forma/styles/index.css">`;

const tailwindDialog = firstDialog.replace(
  'data-dialog-open',
  'class="rounded-full" data-dialog-open',
);
const fromTemplates = 'fui build -i "./templates/**/*.html" -o ./public/';
const readyHead = `<link rel="stylesheet" href="${ready}/styles/index.css">
${bodyStyle}
<script type="module">
  import { enhance } from '${ready}/src/index.js';
  enhance();
</script>`;
const nativeHead = `<link rel="stylesheet" href="/forma.min.css">
${bodyStyle}
<script defer src="/forma.min.js"></script>`;

/** /guides/installation/#react opens on React, whatever was chosen before. */
function languageInAddress(): Language | undefined {
  const section = sectionInAddress();
  return section === 'html' || section === 'tailwind' || section === 'react' ? section : undefined;
}

// Only the release build ships the ZIP files next to the documentation.
const hasArchives = import.meta.env.MODE === 'release';
function Download({ name, children }: { name: 'standalone' | 'docs'; children: string }) {
  if (!hasArchives) return null;
  return (
    <ButtonLink
      href={`/release/forma-ui-${name}-${version}.zip`}
      download
      variant="secondary"
      size="sm"
    >
      {children}
    </ButtonLink>
  );
}

function TailwindSteps() {
  return (
    <>
      <ol role="list" className="steps">
        <Step title="Add it to your project">
          <p>
            One command adds the package and writes one line into the stylesheet that imports
            Tailwind.
          </p>
          <CodeBlock label="Terminal" collapsible={false} source="bunx formafui init" />
          <p>
            To do it by hand, run <code>bun add formafui</code> and write the second line yourself.
            It is the same line for the Tailwind CLI and for Vite.
          </p>
          <CodeBlock label="src/site.css" collapsible={false} source={twoLines} />
        </Step>
        <Step title="Use a component">
          <p>
            Write native HTML and say what it is with <code>data-fui</code>. Your utilities win over
            the styles of a component.
          </p>
          <CodeBlock label="templates/article.html" collapsible={false} source={tailwindDialog} />
          <p>
            Forma leaves the page itself alone. These classes give it the type and the colors of the
            theme.
          </p>
          <CodeBlock
            label="templates/layout.html"
            collapsible={false}
            source={`<body class="bg-fui-bg font-fui text-fui-base text-fui-text leading-normal">`}
          />
        </Step>
        <Step title="Start the behavior">
          <p>
            A button needs no JavaScript. For dialogs, menus and other parts that react, call this
            once in your script.
          </p>
          <CodeBlock
            label="src/site.js"
            collapsible={false}
            source={`import { enhance } from 'formafui';

enhance();`}
          />
          <p>
            Without a bundler, Bun makes it ready for the page. Load the result with{' '}
            <code>type="module"</code>. Larger parts, such as the editor, get files of their own and
            load only where they are used.
          </p>
          <CodeBlock
            label="Terminal"
            collapsible={false}
            source="bun build src/site.js --outdir public --minify --splitting"
          />
        </Step>
      </ol>
      <Result>
        <Dialog
          title="Article review"
          trigger="Review article"
          triggerProps={{ className: 'rounded-full' }}
          dismissButton={false}
        >
          <p>Check the byline and photo credit before publishing.</p>
          <DialogClose>Done</DialogClose>
        </Dialog>
      </Result>
      <div className="install-notes">
        <h2>What ends up in your files</h2>
        <p>
          The Tailwind CLI keeps only the components that your templates use, and tells you how many
          it found. It copies icons to <code>forma-assets/</code> beside the stylesheet, so deploy
          them together. With <code>--watch</code> and in Vite, every component is included.
        </p>
        <p>
          The build reads the <code>@source</code> paths of your stylesheet. If a CMS or PHP fills
          in a component name, it shows you the file and the line. Name the ones it can be:
        </p>
        <CodeBlock
          label="src/site.css"
          collapsible={false}
          source={`@source inline("fui-dialog fui-toast");`}
        />
        <p>For a smaller script, import only the behaviors you use.</p>
        <CodeBlock
          label="src/site.js"
          collapsible={false}
          source={`import { enhanceWith, dialogBehaviors } from 'formafui/behaviors';

enhanceWith(dialogBehaviors);`}
        />
        <p>
          Where Tailwind runs through PostCSS, as in Next.js, import <code>formafui/full.css</code>{' '}
          in place of <code>formafui</code>. You need Tailwind CSS 4.3.0 or later.
        </p>
      </div>
    </>
  );
}

function HtmlSteps() {
  const dark = use(Dark);
  return (
    <>
      <ol role="list" className="steps">
        <Step title="Paste this into the head">
          <p>
            The rule for the body gives a new page the system font and the colors of the theme. If
            your page already sets its font, keep it.
          </p>
          <CodeBlock label="index.html" collapsible={false} source={readyHead} />
        </Step>
        <Step title="Use a component">
          <p>
            Write native HTML and say what it is with <code>data-fui</code>.
          </p>
          <CodeBlock label="Page body" collapsible={false} source={firstDialog} />
        </Step>
      </ol>
      <Result framed>
        <NativePreview title="Result" source={firstDialog} dark={dark} />
      </Result>
      <div className="install-notes">
        <h2>Only what you use, from your own server</h2>
        <p>
          The lines above bring every component. The <code>fui</code> command reads your templates
          and builds one stylesheet and one script with the components in them. Install it once on
          your computer. Nothing is added to the project.
        </p>
        <CodeBlock label="Terminal" collapsible={false} source="bunx formafui install" />
        <p>
          Keep the quotes around the pattern and change <code>.html</code> to <code>.php</code> if
          needed. Add <code>--watch</code> to rebuild on edits.
        </p>
        <CodeBlock label="Terminal" collapsible={false} source={fromTemplates} />
        <p>
          These lines take the place of the ones above. Deploy <code>forma-assets/</code> beside the
          CSS. The script starts by itself. Without interactive components, you can leave it out.
        </p>
        <CodeBlock label="Page head" collapsible={false} source={nativeHead} />
        <p>
          Put the command in your scripts, then use <code>bun run dev</code> to watch and{' '}
          <code>bun run build</code> to build once.
        </p>
        <CodeBlock
          label="package.json"
          collapsible={false}
          source={JSON.stringify(
            { scripts: { dev: fromTemplates + ' --watch', build: fromTemplates } },
            null,
            2,
          )}
        />
        <p>
          For a site and an admin with files of their own, run the command once for each, with
          another output folder. If a CMS chooses a component name, add{' '}
          <code>--include dialog,toast</code> with the names it can be.
        </p>
        <h2>Every component, from your own server</h2>
        <p>
          The <code>forma</code> folder in the package has the same files as the first lines. Copy
          it to your public folder, keep its files together and serve the page over HTTP.
        </p>
        <CodeBlock
          label="Terminal"
          collapsible={false}
          source={`bun add formafui
cp -R node_modules/formafui/forma public/`}
        />
        <p>
          In the lines for the head, both addresses then start with <code>/forma/</code> in place of{' '}
          <code>{ready}/</code>.
        </p>
        <Download name="standalone">Download as ZIP</Download>
      </div>
    </>
  );
}

/** The heading of a note. /guides/installation/#reset leads to it. */
function NoteTitle({ id }: { id: keyof typeof guideSections.installation }) {
  return <h3 id={'doc-' + id}>{guideSections.installation[id]}</h3>;
}

const guides = {
  installation: Install,
  theming: Theming,
  control: Control,
  stack: StackAndCluster,
  validation: Validation,
  'server-html': ServerHtml,
  uploads: Uploads,
  accessibility: Accessibility,
};
export type GuideId = keyof typeof guides;

export default function Guide({ id, dark }: { id?: GuideId; dark: boolean }) {
  if (!id)
    return (
      <section className="gallery" aria-labelledby="guides-title">
        <header className="doc-heading">
          <Title of="guides" id="guides-title" />
        </header>
        <GuideList />
      </section>
    );
  const Page = guides[id];
  return (
    <Dark value={dark}>
      <Page />
    </Dark>
  );
}

function Install() {
  const language = useLanguage();
  useEffect(() => {
    const follow = () => {
      const asked = sectionInAddress();
      if (asked && asked in guideSections.installation && !isReturning())
        document.getElementById('doc-' + asked)?.scrollIntoView({ behavior: 'instant' });
    };
    const frame = requestAnimationFrame(follow);
    const stop = onAddress(follow);
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, []);
  useLayoutEffect(() => {
    const follow = () => {
      const linked = languageInAddress();
      if (linked) {
        saveLanguage(linked);
        if (!isReturning()) window.scrollTo({ top: 0, behavior: 'instant' });
      }
    };
    follow();
    return onAddress(follow);
  }, []);
  return (
    <article className="install">
      <div className="install-heading">
        <header className="doc-heading">
          <Title of="installation" />
        </header>
        <ComponentDownload />
      </div>
      <Tabs
        label="Installation method"
        value={language}
        onValueChange={(value) => {
          saveLanguage(value as Language);
          // The address says which guide is open, so it can be sent to somebody.
          if (currentRoute() === 'installation')
            history.replaceState(history.state, '', '/guides/installation/#' + value);
        }}
        items={[
          {
            value: 'html',
            label: 'HTML',
            content: <HtmlSteps />,
          },
          {
            value: 'tailwind',
            label: 'Tailwind',
            content: <TailwindSteps />,
          },
          {
            value: 'react',
            label: 'React',
            content: (
              <>
                <ol role="list" className="steps">
                  <Step title="Add it to your project">
                    <CodeBlock label="Terminal" collapsible={false} source="bun add formafui" />
                  </Step>
                  <Step title="Import the styles">
                    <p>With Tailwind, in the stylesheet that imports it.</p>
                    <CodeBlock label="site.css" collapsible={false} source={twoLines} />
                    <p>Without Tailwind, once where your app starts.</p>
                    <CodeBlock
                      label="main.tsx"
                      collapsible={false}
                      source={`import 'formafui/styles.css';
import './site.css';`}
                    />
                    <p>
                      For a new page, this rule gives it the system font and the colors of the
                      theme. If your page already sets its font, keep it.
                    </p>
                    <CodeBlock label="site.css" collapsible={false} source={bodyRule} />
                  </Step>
                  <Step title="Use a component">
                    <p>
                      React components set up their own behavior, so you do not call{' '}
                      <code>enhance()</code>.
                    </p>
                    <CodeBlock
                      label="Preferences.tsx"
                      collapsible={false}
                      source={`import { SettingsRow, Switch } from 'formafui/react';

export function Preferences() {
  return (
    <SettingsRow>
      <span>
        <strong>Weekly digest</strong>
        <small>A summary each Friday morning.</small>
      </span>
      <Switch name="digest" defaultChecked />
    </SettingsRow>
  );
}`}
                    />
                  </Step>
                </ol>
                <Result>
                  <SettingsRow>
                    <span>
                      <strong>Weekly digest</strong>
                      <small>A summary each Friday morning.</small>
                    </span>
                    <Switch name="digest" defaultChecked />
                  </SettingsRow>
                </Result>
              </>
            ),
          },
        ]}
      />
      <section className="install-notes" aria-labelledby="notes-title">
        <h2 id="notes-title">Good to know</h2>
        <NoteTitle id="agents" />
        <p>
          Find a working example without leaving your project. The <code>fui</code> command has the
          reference of its version. It works offline.
        </p>
        <CodeBlock
          label="Terminal"
          collapsible={false}
          source={`fui search "confirm delete"
fui docs alert-dialog --format ${language}
fui check -i ${language === 'tailwind' ? './src/site.css' : language === 'react' ? './src' : '"./templates/**/*.html"'} --json`}
        />
        <p>
          Use the same input as your build. The check reports problems and lists the behaviors the
          build would include. Add <code>--why dialog</code> to see which files and lines bring
          Dialog into your CSS or JavaScript. It writes no files. For React props, use your
          TypeScript checks too.
        </p>
        <p>
          To share these steps with a coding agent, run <code>fui skill install</code> in your
          project. Add <code>--claude</code> for Claude Code. You can also read the{' '}
          <a href="/skills/forma-ui/SKILL.md">skill</a> and the{' '}
          <a href="/llms.txt">Markdown index</a> without installing anything.
        </p>
        <Download name="docs">Download offline docs</Download>
        <NoteTitle id="page" />
        <p>
          Components use the font of your page. To match this site,{' '}
          <a href="/guides/theming/#font">use Waka Sans</a>.
        </p>
        <p>
          Put <code>data-fui="page"</code> on the <code>html</code> element to start with a system
          font and give your theme to selected text, scrollbars, the caret, list markers, focus
          rings and native controls.
        </p>
        <CodeBlock
          label="index.html"
          collapsible={false}
          source={`<html lang="en" data-fui="page" data-theme="system">`}
        />
        <NoteTitle id="reset" />
        <p>
          Forma’s styles are in cascade layers. CSS outside a layer overrides them, so put your
          reset in an earlier layer.
        </p>
        <CodeBlock label="index.html" collapsible={false} source={layerNote} />
        <p>
          With Tailwind there is nothing to set. Forma comes after its reset and before your
          utilities. The reset can still change unstyled elements inside a component. To keep them
          as in the catalog, import Tailwind without it:
        </p>
        <CodeBlock
          label="site.css"
          collapsible={false}
          source={`@layer theme, base, fui.tokens, fui.looks, fui.components, components, utilities;
@import 'tailwindcss/theme.css' layer(theme);
@import 'tailwindcss/utilities.css' layer(utilities);
@import 'formafui';`}
        />
        <NoteTitle id="browsers" />
        <p>
          Forma works in Chrome and Edge 123, Firefox 125, Safari 17.5 and all later ones. The React
          components need React 19 and bring their types.
        </p>
        <p>
          In the Next.js App Router, import the stylesheet in <code>app/layout.tsx</code>. Forma
          marks its interactive components with <code>'use client'</code>. When a Server Component
          directly imports a copied example that uses state, event handlers or browser APIs, put{' '}
          <code>'use client'</code> before the example’s imports. Our checks cover server rendering
          and hydration. They do not run Next.js.
        </p>
        <p>
          <code>fui build</code> preserves <code>:dir(rtl)</code>. If you process the CSS again,
          target the browsers listed above so that <code>dir="rtl"</code> still works independently
          of the page language.
        </p>
        <NoteTitle id="files" />
        <p>
          A few examples import a function, such as <code>notify</code> or <code>showProblem</code>.
          Their address starts with <code>/forma/</code>, the folder on your own server. With the
          lines from the CDN, write <code>{ready}/</code> in its place. With a bundler, import from{' '}
          <code>formafui</code> or <code>formafui/theme</code>. The script of <code>fui build</code>{' '}
          has nothing to import, so copy the <code>forma</code> folder beside it.
        </p>
        <p>
          When copying examples, replace links under <code>/examples/html/</code> with your own
          destinations. The demo photos live in <code>examples/html/art/</code> in the repository.
          Use your own images or copy that folder to the same path under your public directory.
        </p>
        <p>
          A host other than the one of your page, such as a CDN, has to send{' '}
          <code>Access-Control-Allow-Origin</code> with the files. Without it the script does not
          start, and ticks, arrows and icons are missing. A page opened from <code>file://</code>{' '}
          has the same problem.
        </p>
        <p>
          Let browsers keep icons and any fonts you use for a day or longer, for example with{' '}
          <code>Cache-Control: max-age=86400</code>. With <code>no-cache</code>, Safari asks for
          them again on every page, and icons can be missing for a moment.
        </p>
        <NoteTitle id="policy" />
        <p>
          Forma works with <code>default-src 'self'</code>, if your own script and style are in
          files and not in the page. File upload shows its pictures with{' '}
          <code>img-src 'self' blob:</code>. With Trusted Types, the text editor needs two policies,{' '}
          <code>trusted-types forma-editor ProseMirrorClipboard</code>. The second one is for
          pasting.
        </p>
      </section>
      <nav className="install-next" aria-label="Next steps">
        <a href="/guides/theming/">
          <span>
            <strong>Theming</strong>
            <small>Choose a look, your color and dark mode</small>
          </span>
          <ArrowRight aria-hidden="true" />
        </a>
        <a href="/guides/control/">
          <span>
            <strong>Styling components</strong>
            <small>Options, sizes, variables and parts</small>
          </span>
          <ArrowRight aria-hidden="true" />
        </a>
      </nav>
    </article>
  );
}
