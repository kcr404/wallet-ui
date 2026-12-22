import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Card } from '../domain/card';
import { createMemoryRepository } from '../repository/memoryRepository';
import type { CardRepository } from '../repository/types';
import { axeViolations, loyaltyCard, paymentCard, renderApp } from '../test/renderApp';

const field = (name: RegExp | string) => screen.getByLabelText(name);
const preview = () => screen.getByTestId('card-preview');
const save = () => screen.getByRole('button', { name: /save/i });

async function openAdd(repo?: CardRepository) {
  const user = userEvent.setup();
  const result = renderApp('/cards/new', repo ?? {});
  await screen.findByRole('heading', { level: 1, name: 'Add a card' });
  return { user, ...result };
}

async function storedCards(repository: CardRepository): Promise<Card[]> {
  const result = await repository.listCards();
  return result.status === 200 ? result.cards : [];
}

async function fillPayment(user: ReturnType<typeof userEvent.setup>, o: Record<string, string> = {}) {
  await user.type(field('Nickname'), o.nickname ?? 'Everyday debit');
  await user.type(field('Bank or store'), o.issuer ?? 'Northwind Bank');
  await user.click(screen.getByRole('radio', { name: o.kind ?? 'Debit' }));
  await user.click(screen.getByRole('radio', { name: o.network ?? 'Visa' }));
  await user.type(field('Last 4 digits'), o.last4 ?? '4821');
  await user.type(field(/Expiry/), o.expiry ?? '09/28');
}

const errorOf = (input: HTMLElement) => {
  const ids = (input.getAttribute('aria-describedby') ?? '').split(' ');
  const el = ids.map((id) => document.getElementById(id)).find((e) => e?.getAttribute('role') === 'alert');
  return el?.textContent ?? '';
};

describe('Card form: type-specific fields', () => {
  it('shows payment fields by default and only loyalty fields for Loyalty', async () => {
    const { user } = await openAdd();
    expect(field('Last 4 digits')).toBeInTheDocument();
    expect(screen.queryByLabelText('Loyalty number')).toBeNull();

    await user.click(screen.getByRole('radio', { name: 'Loyalty' }));
    expect(screen.getByLabelText('Loyalty number')).toBeInTheDocument();
    for (const name of [/Last 4 digits/, /Expiry/, /Name on card/]) expect(screen.queryByLabelText(name)).toBeNull();
    expect(screen.queryByRole('group', { name: 'Network' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Credit or debit' })).toBeNull();

    await user.click(screen.getByRole('radio', { name: 'Payment' }));
    expect(screen.queryByLabelText('Loyalty number')).toBeNull();
    expect(await axeViolations()).toEqual([]);
  });

  it('does not validate or save hidden fields', async () => {
    const { user, repository } = await openAdd();
    await user.type(field('Last 4 digits'), '12');
    await user.click(screen.getByRole('radio', { name: 'Loyalty' }));
    await user.type(field('Nickname'), 'Grocer points');
    await user.type(field('Bank or store'), 'Fresh Fields');
    await user.type(field('Loyalty number'), 'AB-12 34');
    await user.click(save());
    await screen.findByRole('heading', { level: 1, name: 'Your cards' });
    const [card] = await storedCards(repository);
    expect(card).toMatchObject({ type: 'loyalty', loyaltyNumber: 'AB-12 34' });
    expect(card).not.toHaveProperty('last4');
    expect(card).not.toHaveProperty('kind');
    expect(screen.getByText('Card saved')).toBeInTheDocument();
  });

  it('has no CVV, PIN or full card number field and every input has a label', async () => {
    await openAdd();
    const controls = Array.from(document.querySelectorAll('input, textarea, select')) as HTMLInputElement[];
    for (const control of controls) {
      expect(control.labels?.length ?? 0).toBeGreaterThan(0);
      const label = control.labels![0]!.textContent ?? '';
      expect(`${label} ${control.name}`).not.toMatch(/cvv|cvc|\bpin\b|card number/i);
    }
  });
});

describe('Card form: live preview', () => {
  it('updates nickname on each keystroke, colour on choice, and renders HTML literally', async () => {
    const { user } = await openAdd();
    await user.type(field('Nickname'), 'E');
    expect(within(preview()).getByTestId('preview-nickname')).toHaveTextContent(/^E$/);
    await user.type(field('Nickname'), 'v');
    expect(within(preview()).getByTestId('preview-nickname')).toHaveTextContent(/^Ev$/);

    expect(preview()).toHaveAttribute('data-colour', 'forest');
    await user.click(screen.getByRole('radio', { name: 'Claret' }));
    expect(preview()).toHaveAttribute('data-colour', 'claret');
    expect(preview().className).toContain('bg-card-claret');

    const evil = '<img src=x onerror=alert(1)>';
    await user.clear(field('Nickname'));
    fireEvent.change(field('Nickname'), { target: { value: evil } });
    expect(within(preview()).getByTestId('preview-nickname').textContent).toBe(evil);
    expect(preview().querySelector('img')).toBeNull();
  });

  it('starts with the first of 6 presets selected', async () => {
    await openAdd();
    const radios = within(screen.getByRole('group', { name: 'Colour' })).getAllByRole('radio');
    expect(radios).toHaveLength(6);
    expect(radios[0]).toBeChecked();
  });
});

describe('Card form: blur and save validation', () => {
  it('shows an error on leaving an empty required field and removes it once corrected', async () => {
    const { user } = await openAdd();
    await user.click(field('Nickname'));
    await user.tab();
    const nickname = field('Nickname');
    expect(nickname).toHaveAttribute('aria-invalid', 'true');
    expect(errorOf(nickname)).toBe('Enter a nickname of up to 30 characters');

    await user.type(nickname, 'Daily');
    await user.tab();
    expect(nickname).not.toHaveAttribute('aria-invalid');
    expect(errorOf(nickname)).toBe('');
  });

  it('shows every error on Save, focuses the first invalid field and keeps typed values', async () => {
    const { user, repository } = await openAdd();
    await user.type(field('Bank or store'), 'Northwind Bank');
    await user.type(field('Last 4 digits'), '12345');
    await user.click(save());

    expect(field('Nickname')).toHaveFocus();
    expect(errorOf(field('Nickname'))).toBe('Enter a nickname of up to 30 characters');
    expect(errorOf(field('Last 4 digits'))).toBe('Enter only the last 4 digits');
    expect(errorOf(field(/Expiry/))).toBe('Enter expiry as MM/YY');
    expect(screen.getByText('Choose credit or debit')).toBeInTheDocument();
    expect(screen.getByText('Choose a card network')).toBeInTheDocument();
    expect(field('Bank or store')).toHaveValue('Northwind Bank');
    expect(field('Last 4 digits')).toHaveValue('12345');
    expect(await storedCards(repository)).toEqual([]);
    expect(await axeViolations()).toEqual([]);
  });

  it('focuses the first invalid field in form order', async () => {
    const { user } = await openAdd();
    await fillPayment(user, { last4: '12' });
    await user.clear(field('Nickname'));
    await user.click(save());
    expect(field('Nickname')).toHaveFocus();

    await user.type(field('Nickname'), 'Fixed');
    await user.click(save());
    expect(field('Last 4 digits')).toHaveFocus();
  });

  it.each([
    ['Nickname', '   ', 'Enter a nickname of up to 30 characters'],
    ['Nickname', 'a'.repeat(31), 'Enter a nickname of up to 30 characters'],
    ['Bank or store', 'b'.repeat(41), 'Enter the bank or store name'],
    ['Last 4 digits', '123', 'Enter only the last 4 digits'],
    ['Last 4 digits', '12a4', 'Enter only the last 4 digits'],
    ['Last 4 digits', '4111111111111111', 'Enter only the last 4 digits'],
    ['Expiry (MM/YY)', '13/27', 'Enter expiry as MM/YY'],
    ['Expiry (MM/YY)', '00/27', 'Enter expiry as MM/YY'],
    ['Name on card (optional)', 'n'.repeat(41), 'Use up to 40 characters'],
    ['Note (optional)', 'n'.repeat(201), 'Use up to 200 characters'],
  ])('rejects %s = %j', async (label, value, message) => {
    const { user, repository } = await openAdd();
    await fillPayment(user);
    const input = field(label);
    fireEvent.change(input, { target: { value } }); // paste
    await user.click(save());
    expect(errorOf(input)).toBe(message);
    expect(input).toHaveValue(value);
    expect(await storedCards(repository)).toEqual([]);
  });

  it.each([
    ['abc', false],
    ['a'.repeat(31), false],
    ['AB#1234', false],
    ['AB-12 34', true],
  ])('loyalty number %j accepted=%s', async (value, accepted) => {
    const { user, repository } = await openAdd();
    await user.click(screen.getByRole('radio', { name: 'Loyalty' }));
    await user.type(field('Nickname'), 'Grocer');
    await user.type(field('Bank or store'), 'Fresh Fields');
    fireEvent.change(field('Loyalty number'), { target: { value } });
    await user.click(save());
    if (accepted) {
      await screen.findByRole('heading', { level: 1, name: 'Your cards' });
      expect(await storedCards(repository)).toHaveLength(1);
    } else {
      expect(errorOf(field('Loyalty number'))).toBe('Enter a valid loyalty number');
      expect(await storedCards(repository)).toEqual([]);
    }
  });
});

describe('Card form: saving', () => {
  it('stores the trimmed values in their stored shapes', async () => {
    const { user, repository } = await openAdd();
    await fillPayment(user, { nickname: `  ${'n'.repeat(30)}  `, kind: 'Debit', network: 'RuPay', last4: '0042', expiry: '12/26' });
    await user.click(save());
    await screen.findByRole('heading', { level: 1, name: 'Your cards' });
    const [card] = await storedCards(repository);
    expect(card).toMatchObject({
      type: 'payment',
      nickname: 'n'.repeat(30),
      kind: 'debit',
      network: 'rupay',
      last4: '0042',
      expiryMonth: 12,
      expiryYear: 2026,
      nameOnCard: null,
      note: null,
      colour: 'forest',
    });
    expect(screen.getByTestId('card-tile')).toHaveTextContent('0042');
  });

  it('accepts a past expiry and labels the card Expired', async () => {
    const { user } = await openAdd();
    await fillPayment(user, { expiry: '01/20' });
    expect(within(preview()).getByText('Expired')).toBeInTheDocument();
    await user.click(save());
    const tile = await screen.findByTestId('card-tile');
    expect(within(tile).getByText('Expired')).toBeInTheDocument();
  });

  it('shows the PIN helper text linked to the note field', async () => {
    await openAdd();
    const note = field('Note (optional)');
    expect(screen.getByText("Don't store PINs or passwords here")).toBeInTheDocument();
    expect(note.getAttribute('aria-describedby')).toContain('card-note-hint');
  });

  it('saves only once when Save is pressed twice quickly', async () => {
    const repository = createMemoryRepository();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const createCard = vi.fn(async (input: Parameters<CardRepository['createCard']>[0]) => {
      await gate;
      return repository.createCard(input);
    });
    const { user } = await openAdd({ ...repository, createCard });
    await fillPayment(user);
    const form = save().closest('form')!;
    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    release();
    await screen.findByRole('heading', { level: 1, name: 'Your cards' });
    expect(createCard).toHaveBeenCalledTimes(1);
  });

  it('keeps values and re-enables Save when storing fails', async () => {
    const repository = createMemoryRepository();
    const { user } = await openAdd({ ...repository, createCard: async () => ({ status: 507 }) });
    await fillPayment(user);
    await user.click(save());
    expect(await screen.findByText(/Couldn.t save this card/)).toBeInTheDocument();
    expect(field('Nickname')).toHaveValue('Everyday debit');
    expect(save()).toBeEnabled();
    expect(screen.queryByText('Card saved')).toBeNull();
  });

  it('can be completed with the keyboard only', async () => {
    const { user, repository } = await openAdd();
    const tabTo = async (el: HTMLElement) => {
      for (let i = 0; i < 60 && document.activeElement !== el; i++) await user.tab();
      expect(el).toHaveFocus();
    };
    await tabTo(field('Nickname'));
    await user.keyboard('Keyboard card');
    await tabTo(field('Bank or store'));
    await user.keyboard('Northwind');
    await tabTo(screen.getByRole('radio', { name: 'Credit' }));
    await user.keyboard(' ');
    await tabTo(screen.getByRole('radio', { name: 'Visa' }));
    await user.keyboard(' ');
    await tabTo(field('Last 4 digits'));
    await user.keyboard('1234');
    await tabTo(field(/Expiry/));
    await user.keyboard('10/29');
    await tabTo(save());
    await user.keyboard('{Enter}');
    await screen.findByRole('heading', { level: 1, name: 'Your cards' });
    expect(await storedCards(repository)).toHaveLength(1);
  });
});

describe('Edit card form', () => {
  it('is pre-filled, keeps the type locked and saves with the keyboard', async () => {
    const user = userEvent.setup();
    const { repository } = renderApp(`/cards/${paymentCard.id}/edit`, { cards: [paymentCard] });
    const nickname = (await screen.findByLabelText('Nickname')) as HTMLInputElement;
    expect(nickname).toHaveValue('Everyday debit');
    expect(field(/Expiry/)).toHaveValue('09/28');
    expect(screen.queryByRole('group', { name: 'Card type' })).toBeNull();
    expect(await axeViolations()).toEqual([]);

    nickname.focus();
    await user.keyboard('{Control>}a{/Control}Travel card');
    for (let i = 0; i < 60 && document.activeElement !== save(); i++) await user.tab();
    await user.keyboard('{Enter}');
    await waitFor(async () => {
      const result = await repository.getCard(paymentCard.id);
      expect(result.status === 200 && result.card.nickname).toBe('Travel card');
    });
  });

  it('shows an unknown stored colour as the first preset without rewriting it', async () => {
    const odd = { ...loyaltyCard, colour: '#10B981' };
    const user = userEvent.setup();
    const { repository } = renderApp(`/cards/${odd.id}/edit`, { cards: [odd] });
    await screen.findByLabelText('Nickname');
    expect(screen.getByRole('radio', { name: 'Forest' })).toBeChecked();
    expect(preview()).toHaveAttribute('data-colour', 'forest');
    await user.click(save());
    await waitFor(async () => {
      const result = await repository.getCard(odd.id);
      expect(result.status === 200 && result.card.colour).toBe('#10B981');
    });
  });
});
