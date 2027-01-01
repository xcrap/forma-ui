'use client';
import { workStepsBehaviors } from 'formafui/behaviors';
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { join, type Parts, type PartProps } from '../parts.js';
import { HoverCard, type HoverCardProps } from '../surfaces.js';
import { useBehavior } from '../use-behavior.js';
import { useOpenState, type OpenStateProps } from '../use-open-state.js';
import { useWords } from '../words.js';

export type WorkState = 'working' | 'waiting' | 'done' | 'stopped' | 'failed';
export interface WorkStep {
  id: string | number;
  label: ReactNode;
  /** A little more beside it: what it found, or why it failed. */
  detail?: ReactNode;
  /** Leave it out for a step that has not begun. */
  state?: WorkState | 'skipped' | undefined;
  /** Steps of this step, under it. */
  steps?: readonly WorkStep[] | undefined;
  /** Attributes for this step alone, such as `data-testid`. */
  props?: PartProps<'li'> | undefined;
}
/** Text, and elements such as a `SourceMark`, as they arrive. Keep the same object between renders. */
export type AnswerStream =
  ReadableStream<ReactNode | Uint8Array> | AsyncIterable<ReactNode | Uint8Array>;
export interface AnswerEnd {
  /** `stopped` is an answer that somebody has cut short, and `failed` a stream that broke. */
  reason: 'done' | 'stopped' | 'failed';
  error?: unknown;
}

export type WorkStepsProps = Omit<ComponentPropsWithRef<'section'>, 'children'> &
  OpenStateProps & {
    state: WorkState;
    /** The line above the steps. Without it the library says how things stand, such as "Working". */
    label?: ReactNode;
    /** Leave it out for an answer that comes without any work. An empty list shows the line alone. */
    steps?: readonly WorkStep[] | undefined;
    /**
     * A question, or what to do after a failure. It is a form that shows while the state is `waiting`
     * or `failed`: a paragraph, and buttons with a `type="submit"` and a `value`.
     */
    ask?: ReactNode;
    /** Receives the `value` of the button that was pressed in `ask`. */
    onReply?: ((value: string, event: FormEvent<HTMLFormElement>) => void) | undefined;
    /** Your own elements, or a stream that is written as it arrives. */
    answer?: ReactNode | AnswerStream;
    /** Called once when a stream is over. */
    onAnswerEnd?: ((end: AnswerEnd) => void) | undefined;
    /**
     * `item` is every step, `label` its words, `detail` what it has found, and `line` the words of the
     * one line above them.
     */
    parts?:
      | Parts<{
          details: 'details';
          summary: 'summary';
          line: 'span';
          list: 'ol';
          item: 'li';
          label: 'span';
          detail: 'small';
          ask: 'form';
          answer: 'div';
        }>
      | undefined;
  };

const isStream = (answer: WorkStepsProps['answer']): answer is AnswerStream =>
  typeof answer === 'object' &&
  answer !== null &&
  ('getReader' in answer || Symbol.asyncIterator in answer);

let writing: typeof import('./answer-stream.js') | undefined;
const loadWriting = async () => (writing ??= await import('./answer-stream.js'));

function WrittenAnswer({
  from,
  box,
  state,
  onEnd,
}: {
  from: AnswerStream;
  box: RefObject<HTMLElement | null>;
  state: WorkState;
  onEnd: WorkStepsProps['onAnswerEnd'];
}) {
  const [shown, show] = useState<ReactNode>(() => writing?.shownOf(from));
  const latest = useRef(onEnd);
  useLayoutEffect(() => {
    latest.current = onEnd;
  });
  useEffect(() => {
    let isHere = true;
    let leave: (() => void) | undefined;
    loadWriting().then(({ follow }) => {
      if (isHere) leave = follow(from, box.current!, show, (end) => latest.current?.(end));
    }, reportError);
    return () => {
      isHere = false;
      leave?.();
    };
  }, [from, box]);
  useEffect(() => {
    if (state === 'stopped') writing?.stop(from);
  }, [from, state]);
  return shown;
}

/** What an assistant does while it works, one question that needs a yes, and the answer. */
export function WorkSteps({
  state,
  label,
  steps,
  ask,
  onReply,
  answer,
  onAnswerEnd,
  open,
  defaultOpen,
  onOpenChange,
  parts,
  ref,
  ...props
}: WorkStepsProps) {
  const say = useWords('work-steps');
  const structure = steps ? 'steps' : '';
  const root = useBehavior<HTMLElement>(workStepsBehaviors, { structure });
  useImperativeHandle(ref, () => root.current!, []);
  // The script folds the steps, so what React writes stays as it was at first.
  const [isOpen] = useState(open ?? defaultOpen ?? state !== 'done');
  useOpenState(root, { open, defaultOpen: isOpen, onOpenChange }, structure);
  const box = useRef<HTMLDivElement>(null);
  // The question leaves with its words, a moment after the page has taken them away.
  const asked = useRef<ReactNode>(undefined);
  const question = ask || asked.current;
  useLayoutEffect(() => {
    asked.current = question;
  });

  const list = (rows: readonly WorkStep[]): ReactNode => (
    <ol {...parts?.list} role="list">
      {rows.map(({ id, label, detail, state, steps, props }) => (
        <li {...join(parts?.item, props)} key={id} data-state={state}>
          <span {...parts?.label} data-part="label">
            {label}
          </span>
          <span data-part="state">{say((state ?? 'next') + 'Label')}</span>
          {detail != null && <small {...parts?.detail}>{detail}</small>}
          {steps && list(steps)}
        </li>
      ))}
    </ol>
  );
  return (
    <section {...props} ref={root} data-fui="work-steps" data-state={state}>
      {steps && (
        <details {...parts?.details} data-empty={steps.length ? undefined : ''} open={isOpen}>
          <summary {...parts?.summary}>
            <span {...parts?.line} data-part="label">
              {label ?? say(state + 'Label')}
            </span>
          </summary>
          {list(steps)}
        </details>
      )}
      {question && (
        <form
          {...join(parts?.ask, {
            onSubmit: onReply
              ? (event: FormEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  const { submitter } = event.nativeEvent as SubmitEvent;
                  onReply((submitter as HTMLButtonElement | null)?.value ?? '', event);
                }
              : undefined,
          })}
          data-part="ask"
        >
          {question}
        </form>
      )}
      {answer != null && answer !== false && (
        <div
          {...join(parts?.answer, { ref: box })}
          data-part="answer"
          data-fui="text"
          data-layout="article"
        >
          {isStream(answer) ? (
            <WrittenAnswer from={answer} box={box} state={state} onEnd={onAnswerEnd} />
          ) : (
            answer
          )}
        </div>
      )}
    </section>
  );
}

export type SourceMarkProps = Omit<HoverCardProps, 'children' | 'tap' | 'parts'> & {
  /** What stands in the mark, which is mostly the number of the source. */
  count: string | number;
  /** What a screen reader says after the number. */
  name: string;
  /** Where the source is. Without it the mark is a button that only shows the card. */
  href?: string | undefined;
  /** `source` is the mark itself. */
  parts?: (HoverCardProps['parts'] & Parts<{ source: 'a' }>) | undefined;
};

/** A small mark in an answer, with a card that shows the source. The first tap shows it too. */
export function SourceMark({ count, name, href, parts, ...props }: SourceMarkProps) {
  const own = {
    ...parts?.source,
    'data-part': 'source',
    'aria-label': useWords('work-steps')('sourceLabel', { count, name }),
  };
  return (
    <HoverCard position="top" align="center" openDelay={120} {...props} parts={parts} tap="open">
      {href === undefined ? (
        <button {...(own as PartProps<'button'>)} type="button">
          {count}
        </button>
      ) : (
        <a {...own} href={href}>
          {count}
        </a>
      )}
    </HoverCard>
  );
}
