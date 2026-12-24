'use client';
import { composerBehaviors, editorBehaviors } from '@forma-ui/core/behaviors';
import {
  useId,
  useImperativeHandle,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react';
import { Button } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';

export type ComposerProps = Omit<ComponentPropsWithRef<'form'>, 'children'> & {
  label: string;
  name?: string;
  placeholder?: string;
  defaultMessage?: string;
  maxLength?: number;
  rows?: number;
  maxRows?: number;
  inline?: boolean;
  variant?: 'default' | 'input';
  submitKey?: 'enter' | 'mod-enter';
  hideLabel?: boolean;
  sendLabel?: string;
  localReceipt?: string;
  sendIcon?: ReactNode;
  clearLabel?: string | false;
  clearIcon?: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  attachments?: {
    name: string;
    label: string;
    accept?: string;
    multiple?: boolean;
    icon?: ReactNode;
  };
  actions?: ReactNode;
  actionsLeading?: ReactNode;
  actionsTrailing?: ReactNode;
  onSend?: (text: string, formData: FormData, form: HTMLFormElement) => void;
};
export function Composer({
  label,
  name = 'message',
  placeholder,
  defaultMessage,
  maxLength,
  rows = 2,
  maxRows,
  inline,
  variant,
  submitKey = 'mod-enter',
  hideLabel,
  sendLabel = 'Send',
  localReceipt,
  sendIcon,
  clearLabel = 'Clear',
  clearIcon,
  header,
  footer,
  attachments,
  actions,
  actionsLeading,
  actionsTrailing,
  onSend,
  id,
  ref,
  ...props
}: ComposerProps) {
  const generated = useId();
  const messageId = (id ?? generated) + '-message';
  const root = useBehavior<HTMLFormElement>(composerBehaviors, {
    event: 'ui:compose',
    onEvent(event) {
      if (!onSend) return;
      event.preventDefault();
      onSend(event.detail.text, event.detail.formData, event.target as HTMLFormElement);
    },
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <form
      method="post"
      encType={attachments ? 'multipart/form-data' : undefined}
      {...props}
      id={id}
      data-ui="composer"
      data-inline={inline || undefined}
      data-variant={variant}
      data-submit-key={submitKey}
      ref={root}
    >
      <label htmlFor={messageId} data-part={hideLabel ? 'sr-label' : 'label'}>
        {label}
      </label>
      {header && <div data-part="header">{header}</div>}
      {attachments && (
        <div data-part="attachments" hidden>
          <span data-part="attachment-names" aria-live="polite" />
          <button type="button" data-clear-files="" aria-label="Remove attachments">
            ×
          </button>
        </div>
      )}
      <textarea
        data-part="message"
        id={messageId}
        name={name}
        rows={inline ? 1 : rows}
        data-max-rows={maxRows}
        required
        defaultValue={defaultMessage}
        placeholder={placeholder}
        maxLength={maxLength}
      />
      <div data-part="actions">
        <div data-part="leading">
          {attachments && (
            <label data-part="attach">
              {attachments.icon ?? <span data-ui="icon" data-icon="paperclip" aria-hidden="true" />}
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
        <div data-part="trailing">
          {actionsTrailing}
          {clearLabel && (
            <Button
              size="sm"
              variant="ghost"
              type="reset"
              aria-label={clearIcon ? clearLabel : undefined}
              data-part={clearIcon ? 'icon-action' : undefined}
            >
              {clearIcon ?? clearLabel}
            </Button>
          )}
          <Button
            size="sm"
            type="submit"
            aria-label={sendIcon ? sendLabel : undefined}
            data-part={sendIcon ? 'icon-send' : undefined}
          >
            {sendIcon ?? sendLabel}
          </Button>
        </div>
      </div>
      {footer && <div data-part="footer">{footer}</div>}
      {localReceipt && <output data-part="receipt" data-label={localReceipt} aria-live="polite" />}
    </form>
  );
}
/** Name, spoken label, letters without an icon, and the keys the engine answers to. */
const formats = [
  ['bold', 'Bold', 'B', 'Meta+B Control+B'],
  ['italic', 'Italic', 'I', 'Meta+I Control+I'],
  ['code', 'Inline code', '</>', 'Meta+E Control+E'],
  ['heading', 'H2 – Heading level 2', 'H2', 'Alt+Meta+2 Control+Alt+2'],
  ['paragraph', 'Paragraph', '¶', 'Alt+Meta+0 Control+Alt+0'],
  ['list', 'Bullet list', '• List', 'Shift+Meta+8 Control+Shift+8'],
  ['ordered', '1. List – Numbered list', '1. List', 'Shift+Meta+7 Control+Shift+7'],
  ['quote', 'Block quote', '❝'],
  ['lift', 'Outdent', 'Outdent'],
  ['undo', 'Undo', '↶', 'Meta+Z Control+Z'],
  ['redo', 'Redo', '↷', 'Shift+Meta+Z Control+Y'],
] as const;
export type EditorFormat = (typeof formats)[number][0];
export type EditorProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  label: string;
  name?: string;
  defaultText?: string;
  defaultHTML?: string;
  markdown?: boolean;
  wordCount?: boolean;
  tools?: readonly EditorFormat[];
  /** Shown while the document is empty. */
  placeholder?: string;
  onContentChange?: (html: string) => void;
};
export function Editor({
  label,
  name,
  defaultText = '',
  defaultHTML,
  markdown,
  wordCount,
  tools = ['bold', 'italic', 'heading', 'list', 'undo', 'redo'],
  placeholder,
  onContentChange,
  ref,
  ...props
}: EditorProps) {
  const [initial] = useState(() => ({ text: defaultText, html: defaultHTML }));
  const root = useBehavior<HTMLDivElement>(editorBehaviors, {
    event: 'ui:editor-change',
    onEvent: (event) => onContentChange?.(event.detail.html),
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <div {...props} ref={root} data-ui="editor" data-markdown={markdown || undefined}>
      <div role="group" aria-label="Text formatting" data-part="toolbar">
        {tools.map((tool) => {
          const spec = formats.find(([id]) => id === tool)!;
          return (
            <button
              type="button"
              key={tool}
              data-format={tool}
              aria-label={spec[1]}
              aria-keyshortcuts={spec[3]}
            >
              {spec[2]}
            </button>
          );
        })}
      </div>
      <div
        data-part="document"
        aria-label={label}
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder}
        contentEditable
        suppressContentEditableWarning
      >
        <p>{initial.text}</p>
      </div>
      {wordCount && <small data-part="word-count" />}
      {(name || initial.html != null) && (
        <textarea name={name} data-part="value" defaultValue={initial.html} hidden readOnly />
      )}
    </div>
  );
}
