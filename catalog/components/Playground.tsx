import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { loadLook } from 'formafui/theme';
import type { Lab } from '../playground/model';
import { readSetup, shareSetup, writeSetup, type Setup, type Stage } from '../playground/address';
import { targetIn } from '../playground/knobs';
import { addressOf } from '../addresses';
import { currentRoute, onAddress, rewriteAddress } from '../navigate';
import { onHeld } from '../held-forms';
import { htmlCode, reactCode } from '../playground/source';
import type { Knob } from '../styling';
import { SourceFold } from './SourceFold';
import { LabControls } from './LabControls';
import type { Language } from './language';
import { languageNames, tailwindCode, tailwindFrame } from '../tailwind';
import { LayoutStyles, useStylesFor } from './LayoutStyles';
import { NativePreview } from './NativePreview';
import { StageBar, StageEdge } from './StageControls';
import { StageMarks } from './StageMarks';
import '../styles/playground.css';

export default function Playground({
  id,
  lab,
  knobs,
  name,
  dark,
  mode,
}: {
  id: string;
  lab: Lab;
  knobs: readonly Knob[];
  name: string;
  dark: boolean;
  mode: Language;
}) {
  const defaults = useMemo<Setup>(
    () => ({ options: lab.choices.map((choice) => choice.initial), knobs: {}, stage: {} }),
    [lab],
  );
  const read = () => readSetup(location.search, lab.choices, knobs);
  const [setup, setSetup] = useState(() => read() ?? defaults);
  const { options, knobs: values, stage } = setup;
  const query = useMemo(() => writeSetup(setup, lab.choices, knobs), [setup, lab, knobs]);
  const changeStage = (part: Partial<Stage>) =>
    setSetup((current) => ({ ...current, stage: { ...current.stage, ...part } }));

  /* The sample, with the variables on the element that carries them. */
  const sample = useMemo(() => lab.render(options), [lab, options]);
  const target = useMemo(
    () => (knobs.length ? targetIn(sample, id) : undefined),
    [sample, id, knobs],
  );
  const dressed = (set: Setup['knobs']) =>
    target && Object.keys(set).length ? target.dress(set) : sample;
  const element = useMemo(() => dressed(values), [target, sample, values]);
  // While a slider moves, the stage goes first and the source follows as soon as it can.
  const settled = useDeferredValue(values);
  const written = useMemo(() => dressed(settled), [target, sample, settled]);
  // The frame and the code share the same markup until someone sets a style variable.
  const bare = useMemo(() => htmlCode(sample, lab.nativeScript), [sample, lab]);
  const markup = useMemo(
    () => (written === sample ? bare : htmlCode(written, lab.nativeScript, true)),
    [written, sample, bare, lab],
  );
  const frameClasses = useMemo(
    () => (mode === 'tailwind' ? tailwindFrame(bare) : undefined),
    [mode, bare],
  );
  const code = useMemo(() => {
    if (frameClasses) return tailwindCode(markup, frameClasses);
    return mode === 'react' ? reactCode(written) : markup;
  }, [written, markup, mode, frameClasses]);
  const styles = useStylesFor(markup);
  const carrier = useMemo(
    () => (target ? { path: target.path, values } : undefined),
    [target, values],
  );

  /* What the page draws marks around and measures defaults on. */
  const [drawn, setDrawn] = useState<HTMLElement | null>(null);
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (mode !== 'react' || !target) return;
    let node: Element | null | undefined = content.current;
    for (const index of target.path) node = node?.children[index];
    setDrawn((node as HTMLElement | null) ?? null);
  }, [mode, target]);
  const [shown, setShown] = useState<Knob>();

  /* The address says what is set, a moment after the last change. Safari counts how often it moves. */
  useEffect(() => {
    if (stage.look) loadLook(stage.look);
  }, [stage.look]);
  useEffect(() => shareSetup(query), [query]);
  useEffect(() => () => shareSetup(''), []);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const timer = setTimeout(() => {
      // This page stays until the next one has arrived, and by then the address is the next one's.
      if (currentRoute() !== id) return;
      if (query !== location.search.slice(1))
        rewriteAddress(addressOf(id + '?' + query) + location.hash);
    }, 250);
    return () => clearTimeout(timer);
  }, [query, id]);
  useEffect(() => {
    // Another link to this same page. One that names no settings only moves the reader.
    const follow = () => {
      const asked = read();
      if (asked) setSetup(asked);
    };
    return onAddress(follow);
  }, [lab, knobs]);

  /* On a phone the stage stays in view above its controls, unless it would leave them no room. */
  const tray = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = tray.current;
    if (!node) return;
    const measure = () => {
      // Pinning only changes the layout. Keep the controls and sample out of resize updates.
      const height = node.offsetHeight;
      const pinned = height < window.innerHeight * 0.42;
      if (pinned !== node.hasAttribute('data-pinned')) {
        if (pinned) node.dataset.pinned = 'true';
        else delete node.dataset.pinned;
      }
      // What gets the focus stops below it, with a little room for the ring.
      room.current?.style.setProperty('--pinned-stage', pinned ? height + 12 + 'px' : '0px');
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  /* A button of the sample can answer, and the choices above say what it has done. */
  useEffect(() => {
    const { reply, choices } = lab;
    if (!reply) return;
    const index = choices.findIndex(({ label }) => label === reply.choice);
    let timer = 0;
    // Unless the reader has chosen something else in the meantime.
    const show = ([next, ...later]: readonly string[], from?: string) => {
      setSetup((current) =>
        from && current.options[index] !== from
          ? current
          : { ...current, options: current.options.map((old, at) => (at === index ? next : old)) },
      );
      clearTimeout(timer);
      if (later.length) timer = window.setTimeout(show, 1200, later, next);
    };
    const stop = onHeld((button, value) => {
      const frame = button.ownerDocument.defaultView?.frameElement;
      if (tray.current?.contains(frame ?? button)) show(reply.to(value));
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [lab]);

  // Beside the controls the source has room from the start. Above them it waits to be opened.
  const [roomy] = useState(() => matchMedia('(width >= 62rem)').matches);

  const onStageDark = stage.mode ? stage.mode === 'dark' : dark;
  const width = stage.width ? { inlineSize: stage.width } : undefined;
  return (
    <div className="lab-frame" data-playground={id}>
      <div className="lab-room" ref={room}>
        <div className="lab-side">
          <div
            ref={tray}
            className="detail-stage lab-stage"
            data-example={id}
            data-theme={stage.mode}
            data-look={stage.look}
          >
            <StageBar
              stage={stage}
              dark={onStageDark}
              onChange={changeStage}
              note={shown && shown.name + ': ' + (values[shown.name] ?? shown.initial)}
              address={addressOf(id + '?' + query)}
            />
            <div className="stage-sheet" style={width} data-narrow={stage.width ? '' : undefined}>
              {mode !== 'react' ? (
                <NativePreview
                  key={mode}
                  title={name + ' configured ' + languageNames[mode] + ' example'}
                  source={bare}
                  frameClasses={frameClasses}
                  dark={onStageDark}
                  stage={stage}
                  carrier={carrier}
                  onDrawn={setDrawn}
                />
              ) : (
                <div className="react-example" dir={stage.direction} data-density={stage.density}>
                  <div ref={content} key={JSON.stringify(options)} data-preview-content="">
                    {element}
                  </div>
                </div>
              )}
              <StageEdge width={stage.width} onChange={(value) => changeStage({ width: value })} />
            </div>
            <StageMarks knob={shown} element={drawn} id={id} />
          </div>
          <SourceFold
            title={languageNames[mode] + ' code'}
            label={id + (mode === 'react' ? '.tsx' : '.html')}
            source={code}
            styles={mode === 'react' ? undefined : styles}
            open={roomy}
            live
          />
        </div>
        <LabControls
          choices={lab.choices}
          options={options}
          onOption={(index, value) =>
            setSetup((current) => ({
              ...current,
              options: current.options.map((old, at) => (at === index ? value : old)),
            }))
          }
          changed={!!query}
          onReset={() => setSetup(defaults)}
          style={{
            id,
            knobs,
            values,
            markup: bare,
            path: target?.path,
            element: drawn,
            // A default can follow the mode, the look and the options.
            scene: [mode, onStageDark, stage.look, stage.density, ...options].join(),
            onChange: (knob, value) =>
              setSetup((current) => {
                const { [knob.name]: _, ...others } = current.knobs;
                return {
                  ...current,
                  knobs: value === undefined ? others : { ...others, [knob.name]: value },
                };
              }),
            onShow: setShown,
          }}
        />
      </div>
      <LayoutStyles styles={styles} name={id} copied={mode !== 'react'} />
    </div>
  );
}
