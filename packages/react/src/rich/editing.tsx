'use client';
import { composerBehaviors, editorBehaviors } from 'formafui/behaviors';
import {
  useEffect,
  useId,
  useImperativeHandle,
  useState,
  type ChangeEvent,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react';
import type { IconName } from '../essentials/icon-names.js';
import { styleOptions } from '../essentials/options.js';
import { join, type Parts } from '../parts.js';
import { Button, type ComponentSize, type Tone } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';
import { useEvents } from '../use-events.js';
import { useWords } from '../words.js';

/** Someone or something that a message can name. */
export type Mention = { value: string; detail?: string | undefined };
export type ComposerProps = Omit<ComponentPropsWithRef<'form'>, 'children'> & {
  label: string;
  name?: string | undefined;
  placeholder?: string | undefined;
  defaultMessage?: string | undefined;
  /** Decide yourself what the message is. Every change arrives in `onMessageChange`. */
  message?: string | undefined;
  onMessageChange?: ((message: string) => void) | undefined;
  size?: ComponentSize | undefined;
  /** Tints the box, so an internal note does not look like an answer. */
  tone?: Tone | undefined;
  appearance?: 'outline' | 'soft' | undefined;
  /** What a sign brings up while someone writes, such as `{ '@': people }`. */
  mentions?: Readonly<Record<string, readonly Mention[]>> | undefined;
  maxLength?: number | undefined;
  rows?: number | undefined;
  maxRows?: number | undefined;
  inline?: boolean | undefined;
  variant?: 'default' | 'input' | undefined;
  submitKey?: 'enter' | 'mod-enter' | undefined;
  hideLabel?: boolean | undefined;
  sendLabel?: string | undefined;
  localReceipt?: string | undefined;
  sendIcon?: ReactNode;
  clearLabel?: string | false | undefined;
  clearIcon?: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  attachments?:
    | {
        name: string;
        label: string;
        accept?: string | undefined;
        multiple?: boolean | undefined;
        icon?: ReactNode;
      }
    | undefined;
  actions?: ReactNode;
  actionsLeading?: ReactNode;
  actionsTrailing?: ReactNode;
  /** Return a promise, and the composer is busy until it settles. */
  onSend?:
    | ((text: string, formData: FormData, form: HTMLFormElement) => void | Promise<unknown>)
    | undefined;
  /** The message is on its way. Without it, the promise of `onSend` decides. */
  busy?: boolean | undefined;
  /** While it is busy, a button to stop takes the place of the one to send. */
  onStop?: (() => void) | undefined;
  stopLabel?: string | undefined;
  parts?:
    | Parts<{
        label: 'label';
        header: 'div';
        attachments: 'div';
        message: 'textarea';
        actions: 'div';
        leading: 'div';
        attach: 'label';
        trailing: 'div';
        clear: 'button';
        send: 'button';
        footer: 'div';
      }>
    | undefined;
};
export function Composer({
  label,
  name = 'message',
  placeholder,
  defaultMessage,
  message,
  onMessageChange,
  size,
  tone,
  appearance,
  mentions,
  maxLength,
  rows = 2,
  maxRows,
  inline,
  variant,
  submitKey = 'mod-enter',
  hideLabel,
  sendLabel,
  localReceipt,
  sendIcon,
  clearLabel,
  clearIcon,
  header,
  footer,
  attachments,
  actions,
  actionsLeading,
  actionsTrailing,
  onSend,
  busy,
  onStop,
  stopLabel,
  parts,
  id,
  ref,
  ...props
}: ComposerProps) {
  const say = useWords('composer');
  const send = sendLabel ?? say('sendLabel');
  const clear = clearLabel ?? say('clearLabel');
  const generated = useId();
  const messageId = (id ?? generated) + '-message';
  const [sending, setSending] = useState(false);
  const working = busy ?? sending;
  const root = useBehavior<HTMLFormElement>(composerBehaviors, { refresh: message !== undefined });
  useEvents(root, {
    'fui:compose': (event) => {
      if (!onSend) return;
      event.preventDefault();
      const { text, formData } = event.detail;
      const sent = onSend(text, formData, event.target as HTMLFormElement);
      if (!(sent instanceof Promise)) return;
      setSending(true);
      const settle = () => setSending(false);
      sent.then(settle, settle);
    },
    'fui:stop': () => onStop?.(),
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <form
      // React sends the form itself when its action is a function, and wants no other way.
      {...(typeof props.action !== 'function' && {
        method: 'post',
        encType: attachments ? 'multipart/form-data' : undefined,
      })}
      {...props}
      id={id}
      data-fui="composer"
      data-inline={inline || undefined}
      data-variant={variant}
      data-submit-key={submitKey}
      {...styleOptions({ size, tone, appearance, busy: working })}
      ref={root}
    >
      <label {...parts?.label} htmlFor={messageId} data-part={hideLabel ? 'sr-label' : 'label'}>
        {label}
      </label>
      {header && (
        <div {...parts?.header} data-part="header">
          {header}
        </div>
      )}
      {attachments && (
        <div {...parts?.attachments} data-part="attachments" hidden>
          <span data-part="attachment-names" aria-live="polite" />
          <button type="button" data-clear-files="" aria-label={say('removeFilesLabel')}>
            ×
          </button>
        </div>
      )}
      <textarea
        {...join(parts?.message, {
          onChange: (event: ChangeEvent<HTMLTextAreaElement>) =>
            onMessageChange?.(event.currentTarget.value),
        })}
        data-part="message"
        id={messageId}
        name={name}
        rows={inline ? 1 : rows}
        data-max-rows={maxRows}
        required
        {...(message === undefined
          ? { defaultValue: defaultMessage }
          : { value: message, readOnly: !onMessageChange })}
        placeholder={placeholder}
        maxLength={maxLength}
      />
      <div {...parts?.actions} data-part="actions">
        <div {...parts?.leading} data-part="leading">
          {attachments && (
            <label {...parts?.attach} data-part="attach">
              {attachments.icon ?? (
                <span data-fui="icon" data-icon="paperclip" aria-hidden="true" />
              )}
              <input
                type="file"
                data-attachments=""
                name={attachments.name}
                aria-label={attachments.label}
                accept={attachments.accept}
                multiple={attachments.multiple}
              />
            </label>
          )}
          {actionsLeading}
          {actions}
        </div>
        <div {...parts?.trailing} data-part="trailing">
          {actionsTrailing}
          {clear && (
            <Button
              size="sm"
              variant="ghost"
              {...parts?.clear}
              type="reset"
              aria-label={clearIcon ? clear : undefined}
              data-part={clearIcon ? 'icon-action' : undefined}
            >
              {clearIcon ?? clear}
            </Button>
          )}
          <Button
            size="sm"
            {...parts?.send}
            type="submit"
            aria-label={sendIcon ? send : undefined}
            data-part={sendIcon ? 'icon-send' : undefined}
          >
            {sendIcon ?? send}
          </Button>
          {onStop && (
            <Button
              size="sm"
              type="button"
              data-part="stop"
              aria-label={stopLabel ?? say('stopLabel')}
              hidden
            />
          )}
        </div>
      </div>
      {footer && (
        <div {...parts?.footer} data-part="footer">
          {footer}
        </div>
      )}
      {mentions &&
        Object.entries(mentions).map(([sign, options]) => (
          <datalist key={sign} data-mention={sign}>
            {options.map(({ value, detail }) => (
              <option key={value} value={value} label={detail} />
            ))}
          </datalist>
        ))}
      {localReceipt && <output data-part="receipt" data-label={localReceipt} aria-live="polite" />}
    </form>
  );
}
/** Name, letters without an icon, and the keys the engine answers to. The words are in words.js. */
const formats = [
  ['bold', 'B', 'Meta+B Control+B'],
  ['italic', 'I', 'Meta+I Control+I'],
  ['code', '</>', 'Meta+E Control+E'],
  ['underline', 'U', 'Meta+U Control+U'],
  ['strike', 'S', 'Shift+Meta+X Control+Shift+X'],
  ['highlight', 'H', 'Shift+Meta+H Control+Shift+H'],
  ['align-start', '⇤', 'Shift+Meta+L Control+Shift+L'],
  ['align-center', '↔', 'Shift+Meta+E Control+Shift+E'],
  ['align-end', '⇥', 'Shift+Meta+R Control+Shift+R'],
  ['align-justify', '≡', 'Shift+Meta+J Control+Shift+J'],
  ['link', '', 'Meta+K Control+K'],
  ['heading', 'H2', 'Alt+Meta+2 Control+Alt+2'],
  ['paragraph', '¶', 'Alt+Meta+0 Control+Alt+0'],
  ['list', '•', 'Shift+Meta+8 Control+Shift+8'],
  ['ordered', '1.', 'Shift+Meta+7 Control+Shift+7'],
  ['quote', '❝'],
  ['lift', ''],
  ['undo', '↶', 'Meta+Z Control+Z'],
  ['redo', '↷', 'Shift+Meta+Z Control+Y'],
] as const;
/** `style` is the menu for the style of a paragraph. */
export type EditorFormat = (typeof formats)[number][0] | 'style';
/** What that menu can hold beside the styles of your own. */
export type EditorTextStyle = 'paragraph' | 'heading' | 'subheading' | 'quote' | 'codeblock';
/** A format of your own. The editor keeps its class or its attribute, and no other one. */
export type EditorCustomFormat<Name extends string = string> = {
  /** For `tools` and `textStyles`, and the class in the HTML as long as you give no other one. */
  name: Name;
  label: string;
  /** A mark is for words, as bold is. A paragraph has one style at a time, as a heading. */
  type?: 'mark' | 'paragraph' | undefined;
  /** One class or several, when the class is not the name. */
  className?: string | undefined;
  /** An attribute in place of a class, with the name as its value. */
  attribute?: `data-${string}` | undefined;
  /** Without one, the button of a mark shows two letters that wear it. */
  icon?: IconName | undefined;
  /** Such as `Mod+Shift+K`. Mod is ⌘ on a Mac and Ctrl elsewhere. */
  keys?: string | undefined;
};
/** A button of your own in the toolbar. `insert` puts markup where the cursor is. */
export type EditorTool = {
  id: string;
  label: string;
  icon: ReactNode;
  run: (insert: (html: string) => void) => void;
};
/**
 * `id`, `aria-describedby` and `aria-invalid` belong to the control of the form, as in every other
 * field. Everything else goes to the outer element.
 */
export type EditorProps<Name extends string = never> = Omit<
  ComponentPropsWithRef<'div'>,
  'children'
> & {
  /** Leave it out only inside a FormField, which brings its own label. */
  label?: string | undefined;
  name?: string | undefined;
  /** There has to be a word in it before the form is sent. */
  required?: boolean | undefined;
  /** Not to be used now, and not sent. A fieldset that is disabled does the same. */
  disabled?: boolean | undefined;
  defaultText?: string | undefined;
  /** The first text as saved markup. A form sends it from the start. */
  defaultHTML?: string | undefined;
  /**
   * The first text as elements. A server writes them into the page, so there is something to read
   * before the editor has loaded. Later changes are left to the editor.
   */
  children?: ReactNode;
  markdown?: boolean | undefined;
  wordCount?: boolean | undefined;
  tools?: readonly (EditorFormat | NoInfer<Name> | EditorTool)[] | undefined;
  /** Marks and paragraph styles of your own. `tools` and `textStyles` take their names. */
  formats?: readonly EditorCustomFormat<Name>[] | undefined;
  /** What the menu of the tool `style` holds, in this order. */
  textStyles?: readonly (EditorTextStyle | NoInfer<Name>)[] | undefined;
  /** How the HTML keeps an alignment: `text-align` in a style, or `data-align`. */
  alignAs?: 'style' | 'attribute' | undefined;
  /** `bubble` shows the tools beside a selection and leaves the text alone otherwise. */
  toolbar?: 'top' | 'bubble' | undefined;
  /** A slash at the start of an empty paragraph lists the blocks that can go there. */
  slash?: boolean | undefined;
  readOnly?: boolean | undefined;
  /** The most characters, counted under the text. */
  maxLength?: number | undefined;
  size?: ComponentSize | undefined;
  appearance?: 'outline' | 'soft' | 'frameless' | undefined;
  /** Shown while the document is empty. */
  placeholder?: string | undefined;
  onContentChange?: ((html: string) => void) | undefined;
  /** `tool` is every button of the toolbar. */
  parts?:
    | Parts<{
        toolbar: 'div';
        tool: 'button';
        document: 'div';
        'word-count': 'small';
        'character-count': 'small';
      }>
    | undefined;
};
export function Editor<Name extends string = never>({
  label,
  name,
  required,
  disabled,
  id,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  defaultText = '',
  defaultHTML,
  children,
  markdown,
  wordCount,
  tools = ['bold', 'italic', 'heading', 'list', 'undo', 'redo'],
  formats: own,
  textStyles,
  alignAs,
  toolbar,
  slash,
  readOnly,
  maxLength,
  size,
  appearance,
  placeholder,
  onContentChange,
  parts,
  ref,
  ...props
}: EditorProps<Name>) {
  const say = useWords('editor');
  const [content] = useState(() => children ?? <p>{defaultText}</p>);
  const root = useBehavior<HTMLDivElement>(editorBehaviors, {
    event: 'fui:editor-change',
    onEvent: (event) => onContentChange?.(event.detail.html),
  });
  // Text that came as children is written into the field by the behavior. React has to know it too,
  // or it empties what the field goes back to at the next render.
  const [saved, setSaved] = useState(defaultHTML);
  useEffect(() => {
    const field = root.current?.querySelector<HTMLTextAreaElement>('[data-part="value"]');
    setSaved((html) => html ?? field?.defaultValue);
  }, [root]);
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <div
      {...props}
      ref={root}
      data-fui="editor"
      data-markdown={markdown || undefined}
      {...styleOptions({
        toolbar: toolbar === 'bubble' && toolbar,
        slash,
        readonly: readOnly,
        'max-length': maxLength,
        size,
        appearance,
        'align-as': alignAs === 'attribute' && alignAs,
      })}
    >
      <div {...parts?.toolbar} role="group" aria-label={say('toolbarLabel')} data-part="toolbar">
        {tools.map((tool) => {
          if (typeof tool === 'object')
            return (
              <button
                {...join(parts?.tool, {
                  onClick: () =>
                    tool.run((html) =>
                      root.current?.dispatchEvent(
                        new CustomEvent('fui:editor-insert', { detail: { html } }),
                      ),
                    ),
                })}
                type="button"
                key={tool.id}
                data-format=""
                aria-label={tool.label}
              >
                {tool.icon}
              </button>
            );
          if (tool === 'style')
            return <div key={tool} data-part="styles" data-styles={textStyles?.join(' ')} />;
          const format = own?.find(({ name }) => name === tool);
          if (format)
            // The editor adds the letters and the keys.
            return (
              <button
                {...parts?.tool}
                type="button"
                key={tool}
                data-format={tool}
                aria-label={format.label}
              >
                {format.icon && <span data-fui="icon" data-icon={format.icon} aria-hidden="true" />}
              </button>
            );
          const [, letters, keys] = formats.find(([id]) => id === tool)!;
          const text = tool === 'list' || tool === 'ordered' || tool === 'lift';
          return (
            <button
              {...parts?.tool}
              type="button"
              key={tool}
              data-format={tool}
              aria-label={say(tool.replace(/-./, ([, letter]) => letter!.toUpperCase()) + 'Label')}
              aria-keyshortcuts={keys}
            >
              {tool === 'link' ? (
                <span data-fui="icon" data-icon="link" aria-hidden="true" />
              ) : text ? (
                [letters, say(tool + 'Text')].filter(Boolean).join(' ')
              ) : (
                letters
              )}
            </button>
          );
        })}
      </div>
      <div
        {...parts?.document}
        data-part="document"
        aria-label={label}
        aria-labelledby={labelledBy}
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder}
        contentEditable={!readOnly && !disabled}
        suppressContentEditableWarning
      >
        {content}
      </div>
      {wordCount && maxLength === undefined && (
        <small {...parts?.['word-count']} data-part="word-count" />
      )}
      {maxLength !== undefined && (
        <div data-part="footer">
          {wordCount && <small {...parts?.['word-count']} data-part="word-count" />}
          <small {...parts?.['character-count']} data-part="character-count" />
        </div>
      )}
      <textarea
        id={id}
        name={name}
        required={required}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-invalid={invalid}
        data-part="value"
        defaultValue={saved}
        hidden
        readOnly
      />
      {own && own.length > 0 && (
        <datalist data-part="formats">
          {own.map(({ name, label, type, className, attribute, icon, keys }) => (
            <option
              key={name}
              value={name}
              label={label}
              data-type={type}
              data-class={className}
              data-attribute={attribute}
              data-icon={icon}
              data-keys={keys}
            />
          ))}
        </datalist>
      )}
    </div>
  );
}
