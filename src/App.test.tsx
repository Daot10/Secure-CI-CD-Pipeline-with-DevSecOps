// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { db } from './db/db';
import { taxModeForTemplate } from './lib/draft';
import { totalsForReceipt } from './lib/totals';
import { BUILTIN_TEMPLATES, DEFAULT_TEMPLATE_ID, TEMPLATE_CATEGORIES, templatesByCategory } from './lib/templates';

/**
 * Component tests for the only part of the app that is not covered by the pure
 * library tests: the wiring between Dexie, the preview and the counter.
 *
 * The database is real (fake-indexeddb) rather than mocked, so these tests can
 * catch a receipt saved without its counter bump. `vi.resetModules()` between
 * tests is not needed because the module-level `db` is cleared explicitly.
 */

async function clearDatabase() {
  await db.transaction('rw', db.receipts, db.settings, db.templates, db.catalog, db.kv, async () => {
    await Promise.all([
      db.receipts.clear(),
      db.settings.clear(),
      db.templates.clear(),
      db.catalog.clear(),
      db.kv.clear(),
    ]);
  });
}

beforeEach(async () => {
  vi.restoreAllMocks();
  await clearDatabase();
});

afterEach(() => {
  // Leave navigator untouched for the next file; jsdom keeps it across tests.
  Reflect.deleteProperty(navigator, 'clipboard');
});

async function renderReady(beforeRender?: () => void) {
  const user = userEvent.setup();
  // Callback runs after setup() so test stubs win over userEvent's own.
  beforeRender?.();
  render(<App />);
  // The button stays disabled until settings have loaded.
  await waitFor(() => expect(screen.getByRole('button', { name: 'Use this template' })).toBeEnabled());
  return user;
}

describe('<App />', () => {
  it('shows the gallery and the default selection', async () => {
    await renderReady();
    expect(screen.getByRole('heading', { name: 'ReceiptForge' })).toBeInTheDocument();
    const pressed = screen.getByRole('button', { pressed: true });
    expect(pressed).toBeInTheDocument();
    expect(pressed.textContent).toContain(screen.getByRole('heading', { level: 2 }).textContent!);
  });

  it('saves a receipt, previews it and advances the counter', async () => {
    const user = await renderReady();
    await user.click(screen.getByRole('button', { name: 'Use this template' }));

    const preview = await screen.findByRole('heading', { name: /^Receipt \S+/ });
    expect(preview).toBeInTheDocument();
    expect(preview.textContent).toMatch(/Receipt RF-000001/);

    const rows = await db.receipts.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe('draft');

    const settings = await db.settings.get('app');
    expect(settings?.nextReceiptNumber).toBe(2);

    // The saved receipt is listed and clicking it reopens the preview.
    expect(await screen.findByText('Recent receipts')).toBeInTheDocument();
  });

  it('removes a recent receipt with its close button', async () => {
    const user = await renderReady();
    await user.click(screen.getByRole('button', { name: 'Use this template' }));
    await screen.findByText('Recent receipts');
    expect(await db.receipts.count()).toBe(1);

    const remove = await screen.findByRole('button', { name: /^Remove receipt / });
    await user.click(remove);

    // The row goes away and the receipt is deleted from the database.
    await waitFor(() => expect(screen.queryByText('Recent receipts')).not.toBeInTheDocument());
    await waitFor(() => expect(db.receipts.count()).resolves.toBe(0));
    // Deleting a receipt does not give its number back.
    expect((await db.settings.get('app'))?.nextReceiptNumber).toBe(2);
  });

  it('numbers a second receipt without repeating the first', async () => {
    const user = await renderReady();
    await user.click(screen.getByRole('button', { name: 'Use this template' }));
    await screen.findByRole('heading', { name: /Receipt RF-000001/ });

    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Use this template' }));

    const second = await screen.findByRole('heading', { name: /Receipt RF-000002/ });
    expect(second).toBeInTheDocument();

    const numbers = (await db.receipts.toArray()).map((r) => r.meta.receiptNumber).sort();
    expect(numbers).toEqual(['RF-000001', 'RF-000002']);
  });

  it('selects templates from the gallery and switches category', async () => {
    const user = await renderReady();
    // The blank template is the only member of the Generic category.
    await user.click(screen.getByRole('tab', { name: 'Generic' }));
    const blank = screen.getByRole('button', { name: /Blank Receipt/ });
    await user.click(blank);
    await waitFor(() => expect(blank).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Blank Receipt');

    await user.click(screen.getByRole('tab', { name: 'Food & drink' }));
    expect(screen.getByRole('tab', { name: 'Food & drink' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: /Corner Coffee/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Blank Receipt/ })).not.toBeInTheDocument();
  });

  it('copies the plain-text receipt to the clipboard', async () => {
    // Order matters: userEvent.setup() installs its own navigator.clipboard
    // stub, so our spy has to be defined *after* it to be the one called.
    // jsdom has no clipboard at all, so the whole object has to be defined.
    const writeText = vi.fn(async (_text: string) => undefined);

    const user = await renderReady(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });
    });
    await user.click(screen.getByRole('button', { name: 'Use this template' }));
    await screen.findByRole('heading', { name: /^Receipt / });

    // fireEvent rather than userEvent: userEvent installs its own clipboard
    // stub, which would hide whether the app calls ours.
    fireEvent.click(screen.getByRole('button', { name: 'Copy as text' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const text = writeText.mock.calls[0][0];
    expect(text).toContain('Total');
    // 32 columns, so no rendered line may exceed it.
    for (const line of text.split('\n')) expect(line.length).toBeLessThanOrEqual(32);
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it('keeps the copy button quiet when the clipboard is unavailable', async () => {
    const writeText = vi.fn(async () => {
      throw new Error('denied');
    });

    const user = await renderReady(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });
    });
    await user.click(screen.getByRole('button', { name: 'Use this template' }));
    await screen.findByRole('heading', { name: /^Receipt / });

    fireEvent.click(screen.getByRole('button', { name: 'Copy as text' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    // The rejection must not escape into an unhandled promise.
    await Promise.resolve();
    expect(screen.getByRole('button', { name: 'Copy as text' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copied' })).not.toBeInTheDocument();
  });

  it('reports a database failure instead of pretending the receipt was saved', async () => {
    const user = await renderReady();
    // Simulate a blocked / quota-failed write.
    const put = vi.spyOn(db, 'transaction').mockRejectedValueOnce(new Error('QuotaExceededError'));

    await user.click(screen.getByRole('button', { name: 'Use this template' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('QuotaExceededError');
    expect(screen.queryByRole('heading', { name: /^Receipt / })).not.toBeInTheDocument();
    expect(await db.receipts.count()).toBe(0);

    put.mockRestore();
  });

  it('marks the default template as selected on first load', async () => {
    await renderReady();
    const pressed = screen.getByRole('button', { pressed: true });
    expect(pressed).toHaveAttribute('aria-pressed', 'true');
    expect(DEFAULT_TEMPLATE_ID).toBe('corner-market');
    expect(BUILTIN_TEMPLATES.find((t) => t.id === DEFAULT_TEMPLATE_ID)?.isDefault).toBe(true);
    // The detail panel echoes the selected template's name.
    const panel = screen.getByRole('heading', { level: 2 });
    expect(pressed.textContent).toContain(panel.textContent!);
  });

  it('keeps exactly one template selected while switching back and forth', async () => {
    const user = await renderReady();

    await user.click(screen.getByRole('tab', { name: 'Food & drink' }));
    const bistro = screen.getByRole('button', { name: /Neighbourhood Bistro/ });
    await user.click(bistro);
    await waitFor(() => expect(bistro).toHaveAttribute('aria-pressed', 'true'));

    // Switching back must release the previous selection, not add to it.
    await user.click(screen.getByRole('tab', { name: 'Generic' }));
    const blank = screen.getByRole('button', { name: /Blank Receipt/ });
    await user.click(blank);
    await waitFor(() => expect(blank).toHaveAttribute('aria-pressed', 'true'));

    const pressed = screen.getAllByRole('button', { pressed: true });
    expect(pressed).toHaveLength(1);
    expect(pressed[0]).toHaveTextContent('Blank Receipt');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Blank Receipt');

    // The detail panel is shared state: going back restores the bistro.
    await user.click(screen.getByRole('tab', { name: 'Food & drink' }));
    await user.click(screen.getByRole('button', { name: /Neighbourhood Bistro/ }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Neighbourhood Bistro'),
    );
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1);
  });

  it('only offers templates from the active category', async () => {
    const user = await renderReady();

    for (const [index, tab] of screen.getAllByRole('tab').entries()) {
      await user.click(tab);
      expect(tab).toHaveAttribute('aria-selected', 'true');
      // Exactly one tab stays selected at a time.
      const others = screen.getAllByRole('tab').filter((t) => t !== tab);
      for (const other of others) expect(other).toHaveAttribute('aria-selected', 'false');

      // Every card in the gallery belongs to the open category.
      const expected = templatesByCategory(TEMPLATE_CATEGORIES[index].id).map((t) => t.name);
      const cards = within(screen.getByRole('list')).getAllByRole('button');
      expect(cards.map((c) => c.querySelector('span')!.textContent)).toEqual(expected);
    }
  });

  it('creates the receipt from the selected template, not the default one', async () => {
    const user = await renderReady();
    await user.click(screen.getByRole('tab', { name: 'Generic' }));
    await user.click(screen.getByRole('button', { name: /Blank Receipt/ }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Blank Receipt'),
    );

    await user.click(screen.getByRole('button', { name: 'Use this template' }));
    await screen.findByRole('heading', { name: /^Receipt / });

    const rows = await db.receipts.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0].templateId).toBe('blank');
    expect(rows[0].templateId).not.toBe(DEFAULT_TEMPLATE_ID);
  });

  it('surfaces an inclusive tax mode in the detail panel', async () => {
    const user = await renderReady();
    await user.click(screen.getByRole('tab', { name: 'Food & drink' }));
    const bistro = screen.getByRole('button', { name: /Neighbourhood Bistro/ });
    await user.click(bistro);
    await waitFor(() => expect(bistro).toHaveAttribute('aria-pressed', 'true'));

    const section = screen.getByRole('heading', { name: /Neighbourhood Bistro/ }).closest('section')!;
    // Bistro declares inclusive prices; the panel must say so, not imply an add-on.
    expect(within(section).getByText(/of price/)).toBeInTheDocument();
  });

  it('shows the tax mode of every template before saving anything', async () => {
    const user = await renderReady();

    for (const tab of screen.getAllByRole('tab')) {
      await user.click(tab);
      for (const template of templatesByCategory(
        TEMPLATE_CATEGORIES.find((c) => c.label === tab.textContent)!.id,
      )) {
        await user.click(screen.getByRole('button', { name: new RegExp(template.name) }));
        const section = screen
          .getByRole('heading', { level: 2, name: template.name })
          .closest('section')!;
        const taxes = within(section).getByText(/^Taxes:/);
        if (template.taxes.length === 0) {
          // A template without taxes must not claim a mode at all.
          expect(taxes).toHaveTextContent('none');
          expect(taxes.textContent).not.toMatch(/of price/);
        } else {
          expect(taxes).toHaveTextContent(
            `${taxModeForTemplate(template)} of price`,
          );
        }
      }
    }
  });

  it('saves an inclusive template as tax-inclusive, not as an add-on', async () => {
    const user = await renderReady();
    await user.click(screen.getByRole('tab', { name: 'Food & drink' }));
    await user.click(screen.getByRole('button', { name: /Neighbourhood Bistro/ }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Neighbourhood Bistro'),
    );

    await user.click(screen.getByRole('button', { name: 'Use this template' }));
    await screen.findByRole('heading', { name: /^Receipt / });

    const [row] = await db.receipts.toArray();
    expect(row.templateId).toBe('bistro');
    expect(row.totals.taxMode).toBe('inclusive');
    // Inclusive: the VAT line is a share of the prices, never added on top.
    const totals = totalsForReceipt(row);
    expect(totals.taxTotal).toBeGreaterThan(0);
    expect(totals.grandTotal).toBe(totals.discountedSubtotal);
    expect(totals.netBeforeTax + totals.taxTotal).toBe(totals.grandTotal);
  });

  it('saves an exclusive template with the tax added on top', async () => {
    const user = await renderReady();
    // Corner Market is the default, exclusive template.
    await user.click(screen.getByRole('button', { name: 'Use this template' }));
    await screen.findByRole('heading', { name: /^Receipt / });

    const [row] = await db.receipts.toArray();
    expect(row.totals.taxMode).toBe('exclusive');
    const totals = totalsForReceipt(row);
    expect(totals.taxTotal).toBeGreaterThan(0);
    expect(totals.grandTotal).toBe(totals.discountedSubtotal + totals.taxTotal);
    expect(totals.netBeforeTax).toBe(totals.discountedSubtotal);
  });

  it('rebuilds the tax mode after the receipt is stored and reloaded', async () => {
    const user = await renderReady();
    await user.click(screen.getByRole('tab', { name: 'Food & drink' }));
    await user.click(screen.getByRole('button', { name: /Neighbourhood Bistro/ }));
    await waitFor(() =>
      expect(screen.getByRole('button', { pressed: true })).toHaveTextContent('Neighbourhood Bistro'),
    );
    await user.click(screen.getByRole('button', { name: 'Use this template' }));
    await screen.findByRole('heading', { name: /^Receipt / });
    await user.click(screen.getByRole('button', { name: 'Close' }));

    const [stored] = await db.receipts.toArray();
    // Scope to the list row: the close button now also names the receipt number.
    const numberCell = await screen.findByText(stored.meta.receiptNumber);
    const row = numberCell.closest('li');
    expect(row).not.toBeNull();
    await user.click(
      within(row as HTMLElement).getByRole('button', {
        name: new RegExp(`^(?!Remove receipt).*${stored.meta.receiptNumber}`),
      }),
    );

    // The reopened draft keeps the mode it was created with.
    expect(await screen.findByRole('heading', { name: /^Receipt / })).toBeInTheDocument();
    const [reread] = await db.receipts.toArray();
    expect(reread.totals.taxMode).toBe('inclusive');
    const totals = totalsForReceipt(reread);
    expect(totals.grandTotal).toBe(totals.discountedSubtotal);
  });

  it('opens the settings panel pre-filled from the store', async () => {
    const user = await renderReady();
    const toggle = screen.getByRole('button', { name: 'Settings' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('region', { name: 'Settings' })).not.toBeInTheDocument();

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const panel = screen.getByRole('region', { name: 'Settings' });
    // Defaults on first launch: RF / 1 / USD. Nothing is saved just by opening.
    expect(within(panel).getByLabelText('Receipt prefix')).toHaveValue('RF');
    expect(within(panel).getByLabelText('Next receipt number')).toHaveValue('1');
    expect(within(panel).getByLabelText('Default currency')).toHaveValue('USD');
    expect(within(panel).queryByRole('alert')).not.toBeInTheDocument();
    expect(await db.settings.get('app')).toMatchObject({ receiptPrefix: 'RF', nextReceiptNumber: 1 });
  });

  it('saves the edited numbering and uses it for the next receipt', async () => {
    const user = await renderReady();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const panel = screen.getByRole('region', { name: 'Settings' });

    // Lower case and spaces are normalised, not rejected.
    await user.clear(within(panel).getByLabelText('Receipt prefix'));
    await user.type(within(panel).getByLabelText('Receipt prefix'), 'corner store');
    await user.clear(within(panel).getByLabelText('Next receipt number'));
    await user.type(within(panel).getByLabelText('Next receipt number'), '10');
    await user.selectOptions(within(panel).getByLabelText('Default currency'), 'EUR');
    await user.click(within(panel).getByRole('button', { name: 'Save settings' }));

    await waitFor(async () =>
      expect(await db.settings.get('app')).toMatchObject({
        receiptPrefix: 'CORNER-STORE',
        nextReceiptNumber: 10,
        defaultCurrency: 'EUR',
      }),
    );
    // The store is the source of truth, so the form shows the saved value.
    await waitFor(() =>
      expect(within(panel).getByLabelText('Receipt prefix')).toHaveValue('CORNER-STORE'),
    );

    await user.click(screen.getByRole('button', { name: 'Use this template' }));
    await screen.findByRole('heading', { name: /Receipt CORNER-STORE-000010/ });

    const [row] = await db.receipts.toArray();
    expect(row.meta.receiptNumber).toBe('CORNER-STORE-000010');
    expect(row.currency.code).toBe('EUR');
    expect((await db.settings.get('app'))?.nextReceiptNumber).toBe(11);
  });

  it('refuses an invalid counter and writes nothing', async () => {
    const user = await renderReady();
    // A receipt is saved first so the counter sits at 2 and cannot go back.
    await user.click(screen.getByRole('button', { name: 'Use this template' }));
    await screen.findByRole('heading', { name: /Receipt RF-000001/ });
    await user.click(screen.getByRole('button', { name: 'Close' }));

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const panel = screen.getByRole('region', { name: 'Settings' });
    const counter = within(panel).getByLabelText('Next receipt number');
    await waitFor(() => expect(counter).toHaveValue('2'));

    await user.clear(counter);
    await user.type(counter, '1');

    const alert = await within(panel).findByRole('alert');
    expect(alert).toHaveTextContent('cannot go below 2');
    expect(counter).toHaveAttribute('aria-invalid', 'true');
    expect(within(panel).getByRole('button', { name: 'Save settings' })).toBeDisabled();
    expect((await db.settings.get('app'))?.nextReceiptNumber).toBe(2);

    // Correcting the value clears the error and re-enables saving.
    await user.clear(counter);
    await user.type(counter, '7');
    await waitFor(() => expect(within(panel).queryByRole('alert')).not.toBeInTheDocument());
    expect(within(panel).getByRole('button', { name: 'Save settings' })).toBeEnabled();
    expect((await db.settings.get('app'))?.nextReceiptNumber).toBe(2);
  });
});
