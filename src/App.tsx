import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Logo } from '@/components/Logo';
import { useId } from 'react';
import { createReceipt, deleteReceipt, loadSettings, listReceipts, saveSettings } from '@/db/store';
import { CURRENCIES } from '@/lib/currencies';
import { buildReceiptDocument, renderPlainText } from '@/lib/document';
import { templateSummary, taxModeForTemplate } from '@/lib/draft';
import {
  draftFromSettings,
  validateSettingsDraft,
  type SettingsDraft,
} from '@/lib/settings';
import {
  BUILTIN_TEMPLATES,
  DEFAULT_TEMPLATE_ID,
  TEMPLATE_CATEGORIES,
  getTemplate,
  templatesByCategory,
} from '@/lib/templates';
import type { Receipt, Settings, TemplateCategory } from '@/types';

export const APP_VERSION = 1;

export function App() {
  const [category, setCategory] = useState<TemplateCategory>(TEMPLATE_CATEGORIES[0].id);
  const [selectedId, setSelectedId] = useState(DEFAULT_TEMPLATE_ID);
  const [created, setCreated] = useState<Receipt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Receipt[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadSettings(), listReceipts(5)])
      .then(([loaded, recent]) => {
        if (cancelled) return;
        setSettings(loaded);
        setSaved(recent);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? `Could not open the local database: ${err.message}`
            : 'Could not open the local database.',
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = useMemo(() => templatesByCategory(category), [category]);
  const selected = useMemo(
    () => visible.find((t) => t.id === selectedId) ?? visible[0],
    [visible, selectedId],
  );

  async function handleUse(templateId: string) {
    // Always build from a fresh lookup so a stale copy can never leak in.
    const template = getTemplate(templateId, BUILTIN_TEMPLATES);
    if (!template) {
      setCreated(null);
      setError('That template is no longer available.');
      return;
    }

    setSaving(true);
    try {
      const receipt = await createReceipt({ template, settings });
      setCreated(receipt);
      setError(null);
      // Reload settings so the next receipt gets the advanced number.
      const [refreshed, recent] = await Promise.all([loadSettings(), listReceipts(5)]);
      setSettings(refreshed);
      setSaved(recent);
    } catch (err) {
      setCreated(null);
      setError(err instanceof Error ? err.message : 'Could not save this receipt.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(receipt: Receipt) {
    setDeletingId(receipt.id);
    // Hide the row straight away; put it back if the delete fails.
    setSaved((rows) => rows.filter((r) => r.id !== receipt.id));
    try {
      await deleteReceipt(receipt.id);
      if (created?.id === receipt.id) setCreated(null);
      setError(null);
    } catch (err) {
      setSaved((rows) =>
        rows.some((r) => r.id === receipt.id)
          ? rows
          : [...rows, receipt].sort((a, b) => b.updatedAt - a.updatedAt),
      );
      setError(err instanceof Error ? err.message : 'Could not delete this receipt.');
    } finally {
      setDeletingId(null);
    }
  }

  if (!selected) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <p className="mx-auto max-w-5xl text-slate-600">No templates available.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <header className="mx-auto flex max-w-5xl items-center gap-3">
        <Logo id={selected.businessDefaults.logoId} />
        <div className="flex-1">
          <h1 className="text-2xl font-semibold">ReceiptForge</h1>
          <p className="text-slate-500">Pick a template to start a receipt.</p>
        </div>
        <button
          type="button"
          aria-expanded={showSettings}
          aria-controls="settings-panel"
          onClick={() => setShowSettings((open) => !open)}
          disabled={!settings}
          className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400"
        >
          Settings
        </button>
      </header>

      <main className="mx-auto mt-6 max-w-5xl">
        <div role="tablist" aria-label="Template categories" className="flex flex-wrap gap-2">
          {TEMPLATE_CATEGORIES.map((c) => (
            <button
              key={c.id}
              role="tab"
              type="button"
              aria-selected={category === c.id}
              onClick={() => setCategory(c.id)}
              className={
                category === c.id
                  ? 'rounded-full bg-slate-900 px-4 py-1.5 text-sm font-medium text-white'
                  : 'rounded-full bg-white px-4 py-1.5 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
              }
            >
              {c.label}
            </button>
          ))}
        </div>

        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                aria-pressed={selectedId === t.id}
                onClick={() => setSelectedId(t.id)}
                className={
                  selectedId === t.id
                    ? 'h-full w-full rounded-xl bg-white p-4 text-left ring-2 ring-slate-900'
                    : 'h-full w-full rounded-xl bg-white p-4 text-left ring-1 ring-slate-200 hover:ring-slate-300'
                }
              >
                <span className="block font-medium">{t.name}</span>
                <span className="mt-1 block text-sm text-slate-500">{t.description}</span>
                <span className="mt-2 block text-xs uppercase tracking-wide text-slate-400">
                  {templateSummary(t)}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <section className="mt-6 rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-medium">{selected.name}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {selected.businessDefaults.name || 'No business name'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleUse(selected.id)}
              disabled={saving || !settings}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {saving ? 'Saving…' : 'Use this template'}
            </button>
          </div>
          <p className="mt-3 text-sm text-slate-600">
            Taxes:{' '}
            {selected.taxes.length
              ? selected.taxes.map((t) => `${t.name} ${t.rate}%`).join(', ')
              : 'none'}
            {selected.taxes.length > 0 && (
              <span className="text-slate-400"> ({taxModeForTemplate(selected)} of price)</span>
            )}
          </p>
          {selected.footerMessage && (
            <p className="mt-1 text-sm text-slate-600">Footer: {selected.footerMessage}</p>
          )}
        </section>

        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {showSettings && settings && (
          <SettingsPanel
            settings={settings}
            onSaved={(next) => {
              setSettings(next);
              setError(null);
            }}
            onError={(message) => setError(message)}
          />
        )}

        {created && <ReceiptPreview receipt={created} onClose={() => setCreated(null)} />}

        {saved.length > 0 && (
          <section className="mt-6 rounded-xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="font-medium">Recent receipts</h2>
            <ul className="mt-2 divide-y divide-slate-100 text-sm">
              {saved.map((r) => (
                <li key={r.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCreated(r)}
                    className="flex min-w-0 flex-1 items-center justify-between py-1.5 text-left hover:text-slate-900"
                  >
                    <span>{r.meta.receiptNumber}</span>
                    <span className="truncate pl-3 text-slate-500">
                      {r.business.name || 'Untitled'} · {r.meta.date}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(r)}
                    disabled={deletingId === r.id}
                    aria-label={`Remove receipt ${r.meta.receiptNumber}`}
                    title="Remove"
                    className="shrink-0 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}

interface SettingsPanelProps {
  settings: Settings;
  onSaved: (next: Settings) => void;
  onError: (message: string) => void;
}

/**
 * Receipt numbering and currency. The rules live in `src/lib/settings.ts`; this
 * panel only wires them to the form and the store, and never writes a value the
 * validator rejected.
 */
function SettingsPanel({ settings, onSaved, onError }: SettingsPanelProps) {
  const [draft, setDraft] = useState<SettingsDraft>(() => draftFromSettings(settings));
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  // Explicit ids keep the error text out of the field's accessible name.
  const prefixId = useId();
  const counterId = useId();
  const currencyId = useId();

  // Re-fill the form when the store moves on (a saved receipt takes a number).
  useEffect(() => {
    setDraft(draftFromSettings(settings));
    setTouched(false);
  }, [settings]);

  const validation = validateSettingsDraft(draft, settings);

  function update(field: keyof SettingsDraft, value: string) {
    setTouched(true);
    setSavedAt(null);
    setDraft((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!validation.ok) return;
    setSaving(true);
    try {
      const next = await saveSettings(validation.patch);
      onSaved(next);
      setSavedAt(Date.now());
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save your settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      id="settings-panel"
      aria-label="Settings"
      className="mt-4 rounded-xl bg-white p-4 ring-1 ring-slate-200"
    >
      <h2 className="font-medium">Settings</h2>
      <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={(e) => void handleSubmit(e)}>
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor={prefixId} className="font-medium text-slate-700">
            Receipt prefix
          </label>
          <input
            id={prefixId}
            name="receiptPrefix"
            value={draft.receiptPrefix}
            aria-invalid={touched && Boolean(validation.errors.receiptPrefix)}
            aria-describedby={
              touched && validation.errors.receiptPrefix ? `${prefixId}-error` : undefined
            }
            onChange={(e) => update('receiptPrefix', e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-1.5"
          />
          {touched && validation.errors.receiptPrefix && (
            <span id={`${prefixId}-error`} role="alert" className="text-xs text-red-700">
              {validation.errors.receiptPrefix}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor={counterId} className="font-medium text-slate-700">
            Next receipt number
          </label>
          <input
            id={counterId}
            name="nextReceiptNumber"
            inputMode="numeric"
            value={draft.nextReceiptNumber}
            aria-invalid={touched && Boolean(validation.errors.nextReceiptNumber)}
            aria-describedby={
              touched && validation.errors.nextReceiptNumber ? `${counterId}-error` : undefined
            }
            onChange={(e) => update('nextReceiptNumber', e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-1.5"
          />
          {touched && validation.errors.nextReceiptNumber && (
            <span id={`${counterId}-error`} role="alert" className="text-xs text-red-700">
              {validation.errors.nextReceiptNumber}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor={currencyId} className="font-medium text-slate-700">
            Default currency
          </label>
          <select
            id={currencyId}
            name="defaultCurrency"
            value={draft.defaultCurrency}
            aria-invalid={touched && Boolean(validation.errors.defaultCurrency)}
            aria-describedby={
              touched && validation.errors.defaultCurrency ? `${currencyId}-error` : undefined
            }
            onChange={(e) => update('defaultCurrency', e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-1.5"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>
          {touched && validation.errors.defaultCurrency && (
            <span id={`${currencyId}-error`} role="alert" className="text-xs text-red-700">
              {validation.errors.defaultCurrency}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 sm:col-span-3">
          <button
            type="submit"
            disabled={saving || (touched && !validation.ok)}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {saving ? 'Saving…' : 'Save settings'}
          </button>
          {savedAt !== null && (
            <span role="status" className="text-sm text-slate-600">
              Saved. Next receipt will be {validation.patch.receiptPrefix ?? settings.receiptPrefix}-
              {String(validation.patch.nextReceiptNumber ?? settings.nextReceiptNumber).padStart(6, '0')}.
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

function ReceiptPreview({ receipt, onClose }: { receipt: Receipt; onClose: () => void }) {
  const doc = useMemo(() => buildReceiptDocument(receipt), [receipt]);
  const [copied, setCopied] = useState(false);

  async function copyText() {
    try {
      // 32 columns fits the thermal-style preview without wrapping.
      await navigator.clipboard.writeText(renderPlainText(doc, 32));
      setCopied(true);
      // Reset the confirmation so a second copy still gives feedback.
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="mt-6 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-medium">Receipt {receipt.meta.receiptNumber}</h2>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void copyText()}
            className="text-sm text-slate-500 hover:text-slate-900"
          >
            {copied ? 'Copied' : 'Copy as text'}
          </button>
          <button type="button" onClick={onClose} className="text-sm text-slate-500 hover:text-slate-900">
            Close
          </button>
        </div>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        From {receipt.templateName} · status {receipt.status}
      </p>

      <div className="mx-auto mt-3 max-w-xs rounded-lg bg-white p-3 font-mono text-xs ring-1 ring-slate-200">
        {doc.business.name && (
          <p className="text-center font-semibold">{doc.business.name}</p>
        )}
        {doc.business.addressLines.map((line) => (
          <p key={line} className="text-center text-slate-500">
            {line}
          </p>
        ))}
        {doc.business.contact.map((line) => (
          <p key={line} className="text-center text-slate-500">
            {line}
          </p>
        ))}

        <dl className="mt-2 border-t border-dashed border-slate-300 pt-2">
          {doc.meta.map((row) => (
            <div key={row.label} className="flex justify-between gap-2">
              <dt className="text-slate-500">{row.label}</dt>
              <dd className="tabular-nums">{row.value}</dd>
            </div>
          ))}
        </dl>

        <table className="mt-2 w-full border-t border-dashed border-slate-300 pt-2">
          <tbody>
            {doc.lines.map((line, i) => (
              <tr key={`${line.description}-${i}`}>
                <td className="py-0.5">
                  {line.quantity !== null && (
                    <span className="text-slate-400">{line.quantity} × </span>
                  )}
                  {line.description}
                  {line.note && <span className="block pl-3 text-slate-400">{line.note}</span>}
                </td>
                <td className="py-0.5 text-right align-top tabular-nums">{line.amountText}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-2 space-y-0.5 border-t border-solid border-slate-800 pt-2">
          {doc.amounts.map((amount) => (
            <div
              key={amount.label}
              className={amount.emphasis ? 'flex justify-between font-semibold' : 'flex justify-between'}
            >
              <dt className={amount.emphasis ? '' : 'text-slate-500'}>{amount.label}</dt>
              <dd className="tabular-nums">{amount.text}</dd>
            </div>
          ))}
        </dl>

        {doc.payments.length > 0 && (
          <dl className="mt-2 space-y-0.5 border-t border-dashed border-slate-300 pt-2">
            {doc.payments.map((payment) => (
              <div key={payment.label} className="flex justify-between">
                <dt className="text-slate-500">{payment.label}</dt>
                <dd className="tabular-nums">{payment.text}</dd>
              </div>
            ))}
          </dl>
        )}

        {doc.footer.length > 0 && (
          <div className="mt-2 border-t border-dashed border-slate-300 pt-2 text-center text-slate-500">
            {doc.footer.map((block) => (
              <p key={`${block.label}-${block.text}`}>
                {block.label && <span className="font-medium">{block.label}: </span>}
                {block.text}
              </p>
            ))}
          </div>
        )}
      </div>

      <p className="mt-3 text-xs text-slate-400">
        Saved as a draft in this browser. Amounts in {doc.currency} ({doc.decimals} decimals),{' '}
        {doc.totals.taxMode} of price.
      </p>
    </section>
  );
}

export default App;
