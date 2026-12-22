import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dialog } from './Dialog';
import { axeViolations } from '../test/renderApp';

function DeleteHarness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button">Before</button>
      <button type="button" onClick={() => setOpen(true)}>
        Delete
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Delete this card?"
        description="This removes it from this browser for good."
        alert
      >
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={() => setOpen(false)}>
            Cancel
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            Delete card
          </button>
        </div>
      </Dialog>
    </>
  );
}

async function openDialog() {
  const user = userEvent.setup();
  render(<DeleteHarness />);
  const trigger = screen.getByRole('button', { name: 'Delete' });
  await user.click(trigger);
  return { user, trigger, dialog: screen.getByRole('alertdialog', { name: 'Delete this card?' }) };
}

describe('Dialog', () => {
  it('is labelled, described and moves focus inside on open', async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('This removes it from this browser for good.');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
  });

  it('wraps Tab and Shift+Tab inside the dialog', async () => {
    const { user } = await openDialog();
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    const confirm = screen.getByRole('button', { name: 'Delete card' });
    await user.tab();
    expect(confirm).toHaveFocus();
    await user.tab();
    expect(cancel).toHaveFocus();
    await user.tab({ shift: true });
    expect(confirm).toHaveFocus();
  });

  it('closes on Escape and returns focus to the Delete button', async () => {
    const { user, trigger } = await openDialog();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('returns focus to the Delete button when closed with a button, using only the keyboard', async () => {
    const user = userEvent.setup();
    render(<DeleteHarness />);
    const trigger = screen.getByRole('button', { name: 'Delete' });
    await user.tab();
    await user.tab();
    expect(trigger).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await user.keyboard('{Enter}'); // Cancel has focus
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('closes when the backdrop is clicked', async () => {
    const { user, trigger } = await openDialog();
    await user.click(screen.getByTestId('dialog-backdrop'));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });
});
