import { useEffect, useRef, useState, type FocusEvent, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { CardInput, CardType } from '../domain/card';
import {
  COLOUR_PRESETS,
  KIND_LABELS,
  NETWORKS,
  NETWORK_LABELS,
  PAYMENT_KINDS,
  TYPE_LABELS,
  colourPreset,
  emptyDraft,
  fieldsForType,
  validateDraft,
  validateField,
  type CardDraft,
  type DraftErrors,
  type DraftField,
} from '../domain/cardRules';
import { CardPreview } from './CardPreview';
import { AlertIcon, InfoIcon } from './Icons';

/** What the screen reports back after trying to store the card. */
export type CardFormOutcome = { ok: true } | { ok: false; errors?: Partial<Record<string, string>> };

export interface CardFormProps {
  /** Starting values; a new form starts empty with the first colour preset. */
  initial?: CardDraft;
  /** When set (Edit), the type is fixed and the type choice is not shown. */
  lockedType?: CardType;
  submitLabel?: string;
  cancelTo: string;
  /** Stores the card. The form stays locked after `{ ok: true }` (the screen navigates away). */
  onSubmit: (input: CardInput) => Promise<CardFormOutcome>;
  /** Optional message area shown above the actions (e.g. a save failure). */
  status?: ReactNode;
  /** Notified on every change, e.g. for an unsaved-changes guard. */
  onDraftChange?: (draft: CardDraft) => void;
}

const NETWORK_CHIP_LABELS = { ...NETWORK_LABELS, other: 'Other' };

/** Id of the element that receives focus when a field is the first invalid one. */
function focusTarget(field: DraftField, draft: CardDraft): string {
  if (field === 'kind') return `card-kind-${draft.kind || PAYMENT_KINDS[0]}`;
  if (field === 'network') return `card-network-${draft.network || NETWORKS[0]}`;
  if (field === 'colour') return `card-colour-${colourPreset(draft.colour).key}`;
  return `card-${field}`;
}

const inputClass = (invalid: boolean) =>
  `block min-h-11 w-full rounded-ctl border bg-surface px-3 py-2 text-base placeholder:text-muted/80 focus:outline-none focus:ring-3 ${
    invalid ? 'border-danger focus:border-danger focus:ring-danger/20' : 'border-line focus:border-accent focus:ring-accent/25'
  }`;

function ErrorText({ id, message }: { id: string; message?: string }) {
  // The alert element is always present so a message added later is announced.
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-start gap-1.5 text-[0.9375rem] font-medium text-danger empty:hidden">
      {message ? (
        <>
          <AlertIcon width={18} height={18} className="mt-0.5 shrink-0" />
          {message}
        </>
      ) : null}
    </p>
  );
}

/**
 * The single card form used by Add and Edit: type-specific fields, blur and
 * save validation through card-rules, aria-linked errors, focus on the first
 * invalid field, a live preview and a synchronous double-save guard.
 */
export function CardForm({
  initial,
  lockedType,
  submitLabel = 'Save card',
  cancelTo,
  onSubmit,
  status,
  onDraftChange,
}: CardFormProps) {
  const [draft, setDraft] = useState<CardDraft>(() => initial ?? emptyDraft(lockedType));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const submitRef = useRef<HTMLButtonElement>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  // Save is disabled while saving (and while a screen's dialog, e.g. the
  // duplicate warning, is open), which can drop focus to <body>. When saving
  // ends without leaving the screen, give focus back to Save.
  const wasSaving = useRef(false);
  useEffect(() => {
    if (wasSaving.current && !saving) {
      const active = document.activeElement;
      if (active === null || active === document.body || active === submitRef.current) {
        submitRef.current?.focus();
      }
    }
    wasSaving.current = saving;
  }, [saving]);

  const visible = fieldsForType(draft.type);
  const errorFor = (field: DraftField) => (visible.includes(field) ? errors[field] : undefined);

  function update<K extends keyof CardDraft>(key: K, value: CardDraft[K]) {
    const next = { ...draftRef.current, [key]: value };
    draftRef.current = next;
    setDraft(next);
    onDraftChange?.(next);
  }

  function check(field: DraftField, current: CardDraft = draftRef.current) {
    const message = validateField(field, current);
    setErrors((prev) => {
      if ((prev[field] ?? null) === message) return prev;
      const next = { ...prev };
      if (message) next[field] = message;
      else delete next[field];
      return next;
    });
  }

  /** Validate a radio group once focus leaves the whole group. */
  const groupBlur = (field: DraftField) => (event: FocusEvent<HTMLFieldSetElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) check(field);
  };

  function showErrors(next: DraftErrors, current: CardDraft) {
    setErrors(next);
    const first = fieldsForType(current.type).find((f) => next[f]);
    if (first) document.getElementById(focusTarget(first, current))?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    const current = draftRef.current;
    const result = validateDraft(current);
    if (!result.ok) {
      showErrors(result.errors, current);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setErrors({});
    const outcome = await onSubmit(result.input);
    if (outcome.ok) return;
    savingRef.current = false;
    setSaving(false);
    if (outcome.errors) {
      const known: DraftErrors = {};
      for (const field of fieldsForType(current.type)) {
        const message = outcome.errors[field];
        if (message) known[field] = message;
      }
      showErrors(known, current);
    }
  }

  const describedBy = (field: DraftField, helpId?: string) =>
    [helpId, `card-${field}-error`].filter(Boolean).join(' ');

  const textField = (
    field: 'nickname' | 'issuer' | 'last4' | 'expiry' | 'nameOnCard' | 'loyaltyNumber',
    label: ReactNode,
    extra: { hint?: string; inputMode?: 'numeric' | 'text'; placeholder?: string; mono?: boolean; autoComplete?: string } = {},
  ) => {
    const error = errorFor(field);
    const hintId = extra.hint ? `card-${field}-hint` : undefined;
    return (
      <div>
        <label htmlFor={`card-${field}`} className="mb-1.5 block text-[0.9375rem] font-medium">
          {label}
        </label>
        {extra.hint ? (
          <p id={hintId} className="-mt-1 mb-1.5 text-[0.8125rem] text-muted">
            {extra.hint}
          </p>
        ) : null}
        <input
          id={`card-${field}`}
          name={field}
          type="text"
          value={draft[field]}
          inputMode={extra.inputMode}
          placeholder={extra.placeholder}
          autoComplete={extra.autoComplete ?? 'off'}
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(field, hintId)}
          onChange={(e) => update(field, e.target.value)}
          onBlur={() => check(field)}
          className={`${inputClass(Boolean(error))} ${extra.mono ? 'font-mono tabular-nums tracking-wider' : ''}`}
        />
        <ErrorText id={`card-${field}-error`} message={error} />
      </div>
    );
  };

  const chip =
    'flex min-h-11 cursor-pointer items-center justify-center rounded-ctl border border-line bg-surface px-4 text-[0.9375rem] font-medium transition-colors duration-150 hover:bg-sunken peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent-strong peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent';
  const legend = 'mb-1.5 p-0 text-[0.9375rem] font-medium';

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
      <form noValidate onSubmit={handleSubmit} aria-label="Card details" className="min-w-0 max-w-xl space-y-6">
        {lockedType ? null : (
          <fieldset className="min-w-0">
            <legend className={legend}>Card type</legend>
            <div className="flex w-full rounded-ctl border border-line bg-sunken p-1 sm:w-fit">
              {(['payment', 'loyalty'] as const).map((type) => (
                <label key={type} className="flex-1 sm:flex-none">
                  <input
                    type="radio"
                    name="type"
                    id={`card-type-${type}`}
                    value={type}
                    checked={draft.type === type}
                    onChange={() => update('type', type)}
                    className="peer sr-only"
                  />
                  <span className="flex min-h-9 cursor-pointer items-center justify-center rounded-[6px] px-5 text-[0.9375rem] font-medium text-muted transition-colors duration-150 hover:text-ink peer-checked:bg-surface peer-checked:text-ink peer-checked:shadow-card peer-focus-visible:outline-3 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-accent">
                    {TYPE_LABELS[type]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div className="space-y-5">
          {textField('nickname', 'Nickname', { hint: 'How you will recognise it, e.g. Everyday debit' })}
          {textField('issuer', 'Bank or store', { autoComplete: 'organization' })}
        </div>

        {draft.type === 'payment' ? (
          <div className="space-y-5 border-t border-line pt-6">
            <fieldset className="min-w-0" onBlur={groupBlur('kind')}>
              <legend className={legend}>Credit or debit</legend>
              <div className="flex flex-wrap gap-2">
                {PAYMENT_KINDS.map((kind) => (
                  <label key={kind}>
                    <input
                      type="radio"
                      name="kind"
                      id={`card-kind-${kind}`}
                      value={kind}
                      checked={draft.kind === kind}
                      aria-invalid={errorFor('kind') ? true : undefined}
                      aria-describedby="card-kind-error"
                      onChange={() => {
                        update('kind', kind);
                        check('kind');
                      }}
                      className="peer sr-only"
                    />
                    <span className={`${chip} min-w-24`}>{KIND_LABELS[kind]}</span>
                  </label>
                ))}
              </div>
              <ErrorText id="card-kind-error" message={errorFor('kind')} />
            </fieldset>

            <fieldset className="min-w-0" onBlur={groupBlur('network')}>
              <legend className={legend}>Network</legend>
              <div className="flex flex-wrap gap-2">
                {NETWORKS.map((network) => (
                  <label key={network}>
                    <input
                      type="radio"
                      name="network"
                      id={`card-network-${network}`}
                      value={network}
                      checked={draft.network === network}
                      aria-invalid={errorFor('network') ? true : undefined}
                      aria-describedby="card-network-error"
                      onChange={() => {
                        update('network', network);
                        check('network');
                      }}
                      className="peer sr-only"
                    />
                    <span className={chip}>{NETWORK_CHIP_LABELS[network]}</span>
                  </label>
                ))}
              </div>
              <ErrorText id="card-network-error" message={errorFor('network')} />
            </fieldset>

            <div className="grid gap-5 sm:grid-cols-2">
              {textField('last4', 'Last 4 digits', {
                hint: 'Only the last four, never the full number',
                inputMode: 'numeric',
                placeholder: '4821',
                mono: true,
              })}
              {textField('expiry', 'Expiry (MM/YY)', {
                hint: 'Month and year, e.g. 09/28',
                inputMode: 'numeric',
                placeholder: 'MM/YY',
                mono: true,
              })}
            </div>

            {textField('nameOnCard', (
              <>
                Name on card <span className="font-normal text-muted">(optional)</span>
              </>
            ))}
          </div>
        ) : (
          <div className="space-y-5 border-t border-line pt-6">
            {textField('loyaltyNumber', 'Loyalty number', {
              hint: 'Letters, digits, spaces or hyphens',
              mono: true,
            })}
          </div>
        )}

        <div className="space-y-5 border-t border-line pt-6">
          <fieldset className="min-w-0">
            <legend className={legend}>Colour</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {COLOUR_PRESETS.map((preset) => (
                <label key={preset.key} className="min-w-0">
                  <input
                    type="radio"
                    name="colour"
                    id={`card-colour-${preset.key}`}
                    value={preset.key}
                    checked={colourPreset(draft.colour).key === preset.key}
                    onChange={() => update('colour', preset.key)}
                    className="peer sr-only"
                  />
                  <span className="flex cursor-pointer flex-col items-center gap-1.5 rounded-ctl border border-transparent px-1 py-2 text-[0.8125rem] text-muted transition-colors duration-150 hover:bg-sunken peer-checked:border-accent peer-checked:bg-surface peer-checked:font-semibold peer-checked:text-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
                    <span aria-hidden="true" className={`block h-7 w-11 rounded-[5px] shadow-card ${preset.face}`} />
                    {preset.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="card-note" className="mb-1.5 block text-[0.9375rem] font-medium">
              Note <span className="font-normal text-muted">(optional)</span>
            </label>
            <p id="card-note-hint" className="-mt-1 mb-1.5 flex items-center gap-1.5 text-[0.8125rem] text-warning">
              <InfoIcon width={16} height={16} className="shrink-0" />
              Don't store PINs or passwords here
            </p>
            <textarea
              id="card-note"
              name="note"
              rows={3}
              value={draft.note}
              aria-invalid={errorFor('note') ? true : undefined}
              aria-describedby={describedBy('note', 'card-note-hint')}
              onChange={(e) => update('note', e.target.value)}
              onBlur={() => check('note')}
              className={`${inputClass(Boolean(errorFor('note')))} resize-y`}
            />
            <ErrorText id="card-note-error" message={errorFor('note')} />
          </div>
        </div>

        {status}

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
          <button ref={submitRef} type="submit" className="btn-primary min-w-32" disabled={saving}>
            {saving ? 'Saving…' : submitLabel}
          </button>
          <Link to={cancelTo} className="btn-secondary">
            Cancel
          </Link>
        </div>
      </form>

      <aside aria-label="Card preview" className="order-first min-w-0 lg:order-none">
        <div className="max-w-sm lg:sticky lg:top-6">
          <CardPreview draft={draft} />
        </div>
      </aside>
    </div>
  );
}
