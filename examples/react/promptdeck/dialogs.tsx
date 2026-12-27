import {
  AlertDialog,
  Autocomplete,
  Badge,
  Button,
  DialogBody,
  DialogFooter,
  FormField,
  Input,
  Segmented,
  SelectMenu,
  TagsInput,
  Textarea,
} from 'formafui/react';
import { Attachments, MediaViewer, orderedMedia } from './Attachments';
import { TypeIcon } from './TypeIcon';
import { modelSuggestions } from './models';
import type { Modify } from './store';
import { useState, useRef, type FormEvent } from 'react';
import { Check, ChevronDown, Folder, Pencil, RotateCcw, StickyNote, Trash2, X } from 'lucide-react';
import { kinds, colors, unique, type Draft, type Prompt, type Category } from './library';
import { Modal, modelLogo, Model, CopyButton, KindBadge, message, swatch } from './ui';

type Close = { close: () => void };
export function Confirm({
  title,
  description,
  action,
  cancelLabel,
  confirm,
  close,
}: Close & {
  title: string;
  description: string;
  action: string;
  cancelLabel?: string;
  confirm: () => void | Promise<void>;
}) {
  const [error, setError] = useState('');
  return (
    <AlertDialog
      open
      title={title}
      description={description}
      confirmLabel={action}
      cancelLabel={cancelLabel}
      tone="danger"
      errorText={error || 'Please try again.'}
      onOpenChange={(next) => {
        if (!next) close();
      }}
      onConfirm={async () => {
        try {
          await confirm();
        } catch (err) {
          setError(message(err));
          throw err;
        }
      }}
    />
  );
}

export function CategoryEditor({
  category,
  modify,
  close,
  saved,
}: Close & {
  category?: Category;
  modify: Modify;
  saved: (deleted?: boolean) => void;
}) {
  const [name, setName] = useState(category?.name || '');
  const [color, setColor] = useState(category?.color || colors[0]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await modify({
        type: 'category',
        id: category?.id,
        revision: category?.revision,
        name,
        color,
      });
      saved();
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }
  return (
    <>
      <Modal title={category ? 'Edit category' : 'New category'} close={close} className="small">
        <form onSubmit={submit}>
          <div className="dialog-content">
            <label>
              Name
              <Input
                required
                autoFocus
                placeholder="Category name"
                maxLength={50}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <fieldset>
              <legend>Folder color</legend>
              <div className="color-options">
                {colors.map((c, i) => (
                  <Button
                    key={c}
                    type="button"
                    aria-label={['Violet', 'Blue', 'Peach', 'Mint', 'Pink', 'Yellow', 'Grey'][i]}
                    aria-pressed={color === c}
                    variant="ghost"
                    iconOnly
                    style={swatch(c)}
                    onClick={() => setColor(c)}
                  >
                    {color === c && <Check size={16} />}
                  </Button>
                ))}
              </div>
            </fieldset>
            {error && <div role="alert">{error}</div>}
          </div>
          <DialogFooter className="modal-actions">
            {category && (
              <Button
                iconOnly
                tone="danger"
                variant="ghost"
                className="left"
                type="button"
                aria-label="Delete category"
                onClick={() => setDeleting(true)}
              >
                <Trash2 size={17} />
              </Button>
            )}
            <Button variant="secondary" type="button" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {category ? 'Save changes' : 'Create category'}
            </Button>
          </DialogFooter>
        </form>
      </Modal>
      {deleting && category && (
        <Confirm
          title="Delete category?"
          action="Delete category"
          description="Your prompts will stay in the library without this category."
          close={() => setDeleting(false)}
          confirm={async () => {
            await modify({ type: 'deleteCategory', id: category.id, revision: category.revision });
            saved(true);
          }}
        />
      )}
    </>
  );
}

interface EditorProps extends Close {
  prompt?: Prompt;
  initial: Omit<Draft, 'title' | 'body' | 'notes'>;
  categories: Category[];
  labels: string[];
  models: string[];
  modify: Modify;
  saved: (kind: Draft['kind']) => void;
}
export function Editor({
  prompt,
  categories,
  initial,
  labels,
  models,
  modify,
  close,
  saved,
}: EditorProps) {
  const [draft, setDraft] = useState<Draft>(
    prompt || { ...initial, title: '', body: '', notes: '' },
  );
  const [modelQuery, setModelQuery] = useState('');
  const modelInput = useRef<HTMLInputElement>(null);
  const [newCategory, setNewCategory] = useState(false);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const cancel = () => {
    if (!busy) {
      if (dirty || label) setDiscard(true);
      else close();
    }
  };
  function update(patch: Partial<Draft>) {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const media = orderedMedia(e.currentTarget);
      if (!draft.body.trim() && !media.length)
        throw Error('Add prompt text or at least one attachment.');
      const value = label.trim().replace(/^#+/, '');
      await modify({
        type: 'prompt',
        id: prompt?.id,
        revision: prompt?.revision,
        draft: { ...draft, labels: unique(value ? [...draft.labels, value] : draft.labels) },
        media,
      });
      saved(draft.kind);
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }
  return (
    <>
      <Modal title={prompt ? 'Edit prompt' : 'New prompt'} close={cancel} className="editor">
        <form
          onSubmit={submit}
          onPaste={(e) => {
            if (picker.current && e.clipboardData.files.length) {
              e.preventDefault();
              picker.current.files = e.clipboardData.files;
              picker.current.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.requestSubmit();
            }
          }}
        >
          <DialogBody>
            <fieldset disabled={busy} className="dialog-content">
              <div className="writing-pane">
                <FormField label="Title">
                  <Input
                    maxLength={160}
                    autoFocus
                    value={draft.title}
                    placeholder="Untitled prompt"
                    onChange={(e) => update({ title: e.target.value })}
                  />
                </FormField>
                <div className="draft-text">
                  <FormField label="Prompt">
                    <Textarea
                      rows={9}
                      maxLength={200000}
                      placeholder="Write or paste your prompt…"
                      value={draft.body}
                      onChange={(e) => update({ body: e.target.value })}
                    />
                  </FormField>
                  <div className="length" aria-hidden="true">
                    {draft.body.length.toLocaleString()}{' '}
                    {draft.body.length === 1 ? 'character' : 'characters'}
                  </div>
                </div>
                <Attachments
                  media={prompt?.media ?? []}
                  picker={picker}
                  changed={() => {
                    setDirty(true);
                    setError('');
                  }}
                />
              </div>
              <div className="details-pane">
                <Segmented
                  className="kinds"
                  legend="Prompt type"
                  fullWidth
                  value={draft.kind}
                  onValueChange={(kind) => update({ kind })}
                  options={kinds.map((k) => ({ label: k, value: k, icon: <TypeIcon kind={k} /> }))}
                />
                <div className="model-input">
                  <Autocomplete
                    ref={modelInput}
                    filter={false}
                    onFocus={() => setModelQuery('')}
                    onChange={(e) => setModelQuery(e.currentTarget.value)}
                    label="Model"
                    id="model"
                    placeholder="Choose or type a model"
                    autoComplete="off"
                    maxLength={100}
                    value={draft.model}
                    onValueChange={(model) => update({ model })}
                    minQueryLength={0}
                    suggestions={modelSuggestions(draft.kind, models, modelQuery).map((model) => ({
                      label: model,
                      value: model,
                      image: modelLogo(model),
                    }))}
                  />
                  <Button
                    variant="ghost"
                    type="button"
                    iconOnly
                    size="sm"
                    aria-label={draft.model ? 'Clear model' : 'Show models'}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      const input = modelInput.current!;
                      if (draft.model) {
                        update({ model: '' });
                        setModelQuery('');
                      } else if (document.activeElement === input) {
                        input.blur();
                        return;
                      }
                      input.focus();
                    }}
                  >
                    {draft.model ? <X size={15} /> : <ChevronDown size={16} />}
                  </Button>
                </div>
                <SelectMenu
                  label="Category"
                  value={draft.category || ''}
                  options={[
                    { value: '', label: 'Uncategorized' },
                    ...categories.map((c) => ({ value: c.id, label: c.name })),
                    { value: 'new', label: '+ New category' },
                  ]}
                  onValueChange={(v) =>
                    v === 'new' ? setNewCategory(true) : update({ category: v || null })
                  }
                />
                <TagsInput
                  label="Labels"
                  id="labels"
                  placeholder="Add a label…"
                  value={draft.labels}
                  ignoreCase
                  maxLength={40}
                  onSearchChange={setLabel}
                  onValueChange={(labels) => {
                    update({ labels });
                    setLabel('');
                  }}
                  suggestions={labels}
                />
                <FormField label="Notes">
                  <Textarea
                    rows={3}
                    maxLength={200000}
                    placeholder="Settings, variations, results…"
                    value={draft.notes}
                    onChange={(e) => update({ notes: e.target.value })}
                  />
                </FormField>
              </div>
            </fieldset>
          </DialogBody>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          <DialogFooter className="modal-actions">
            <Button type="button" variant="secondary" disabled={busy} onClick={cancel}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Saving…' : prompt ? 'Save changes' : 'Save prompt'}
            </Button>
          </DialogFooter>
        </form>
      </Modal>
      {newCategory && (
        <CategoryEditor
          modify={async (change) => {
            const next = await modify(change);
            update({ category: next.categories.at(-1)!.id });
            return next;
          }}
          saved={() => setNewCategory(false)}
          close={() => setNewCategory(false)}
        />
      )}
      {discard && (
        <Confirm
          title="Discard changes?"
          action="Discard"
          description="Your changes to this prompt have not been saved."
          close={() => setDiscard(false)}
          confirm={close}
        />
      )}
    </>
  );
}

export function Viewer({
  prompt: p,
  category,
  close,
  edit,
  restore,
}: Close & {
  prompt: Prompt;
  category?: Category;
  edit: () => void;
  restore: () => void;
}) {
  return (
    <Modal title={p.title} className="viewer" close={close}>
      <DialogBody className="dialog-content">
        {!!p.media.length && <MediaViewer media={p.media} />}
        <div className="metadata">
          <KindBadge kind={p.kind} />
          <Model name={p.model} />
          {category && (
            <span>
              <Folder size={15} color={category.color} />
              {category.name}
            </span>
          )}
        </div>
        {p.body && <p className="full-prompt">{p.body}</p>}
        {p.notes && (
          <section className="prompt-notes">
            <h2>
              <StickyNote size={15} aria-hidden="true" />
              Notes
            </h2>
            <p>{p.notes}</p>
          </section>
        )}
        {!!p.labels.length && (
          <div className="labels">
            {p.labels.map((l) => (
              <Badge key={l}>#{l}</Badge>
            ))}
          </div>
        )}
      </DialogBody>
      <DialogFooter className="modal-actions">
        <small className="left">
          Edited{' '}
          {new Date(p.updated).toLocaleDateString(undefined, {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </small>
        {p.trashed ? (
          <Button variant="secondary" onClick={restore}>
            <RotateCcw size={15} />
            Restore
          </Button>
        ) : (
          <Button variant="secondary" onClick={edit}>
            <Pencil size={15} />
            Edit
          </Button>
        )}
        <CopyButton text={p.body} full />
      </DialogFooter>
    </Modal>
  );
}

export function Settings({
  close,
  reset,
  temporary,
}: Close & { reset: () => void; temporary?: boolean }) {
  return (
    <Modal title="Settings" close={close} className="small">
      <div className="dialog-content settings">
        <section className="between">
          <div>
            <h2>Demo</h2>
            <p>
              {temporary
                ? 'Sample data, kept until you reload.'
                : 'Sample data, kept in this browser.'}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={reset}>
            Reset demo
          </Button>
        </section>
        <section>
          <h2>Keyboard shortcuts</h2>
          <p>
            Search prompts <kbd>/</kbd>
          </p>
          <p>
            New prompt <kbd>N</kbd>
          </p>
          <p>
            Save prompt <kbd>{/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'} Enter</kbd>
          </p>
        </section>
      </div>
    </Modal>
  );
}
