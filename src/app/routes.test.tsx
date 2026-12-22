import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axeViolations, loyaltyCard, paymentCard, renderApp } from '../test/renderApp';
import { createMemoryRepository } from '../repository/memoryRepository';
import { CARD_ROUTE_RE, paths } from '../routes/paths';

const cards = [paymentCard, loyaltyCard];

describe('routing', () => {
  it('renders the Wallet at /', async () => {
    renderApp('/', { cards });
    expect(await screen.findByRole('heading', { level: 1, name: 'Your cards' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Everyday debit/ })).toHaveAttribute(
      'href',
      paths.card(paymentCard.id),
    );
  });

  it('renders Add card at /cards/new', async () => {
    renderApp('/cards/new');
    expect(await screen.findByRole('heading', { level: 1, name: 'Add a card' })).toBeInTheDocument();
  });

  it('renders Card details at /cards/:id', async () => {
    renderApp(paths.card(paymentCard.id), { cards });
    expect(await screen.findByRole('heading', { level: 1, name: 'Everyday debit' })).toBeInTheDocument();
  });

  it('renders Edit card at /cards/:id/edit', async () => {
    renderApp(paths.editCard(loyaltyCard.id), { cards });
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit Grocer points' })).toBeInTheDocument();
  });

  it.each(['/foo', '/cards/does-not-exist', '/cards/does-not-exist/edit', '/cards/new/extra'])(
    'shows Not found for %s',
    async (path) => {
      renderApp(path, { cards });
      expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument();
    },
  );

  it('shows Not found for the URL of a deleted card', async () => {
    const repository = createMemoryRepository({ cards });
    expect((await repository.deleteCard(paymentCard.id)).status).toBe(204);
    renderApp(paths.card(paymentCard.id), repository);
    expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument();
  });

  it('the Not found home link opens the Wallet', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/foo', { cards });
    await user.click(await screen.findByRole('link', { name: 'Back to your wallet' }));
    expect(router.state.location.pathname).toBe('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Your cards' })).toBeInTheDocument();
  });

  it('card links and the edit link contain only the UUID', async () => {
    renderApp(paths.card(paymentCard.id), { cards });
    const edit = await screen.findByRole('link', { name: 'Edit' });
    expect(edit.getAttribute('href')).toMatch(CARD_ROUTE_RE);
    for (const card of cards) {
      for (const url of [paths.card(card.id), paths.editCard(card.id)]) {
        expect(url).toMatch(CARD_ROUTE_RE);
        expect(url).not.toContain(card.nickname);
        expect(url).not.toContain(card.issuer);
      }
    }
  });
});

describe('plain-text rendering', () => {
  it('shows an HTML-looking nickname literally and creates no element', async () => {
    const nickname = '<img src=x onerror=alert(1)>';
    const card = { ...loyaltyCard, nickname };
    renderApp(paths.card(card.id), { cards: [card] });
    expect(await screen.findByRole('heading', { level: 1, name: nickname })).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });
});

describe('accessibility', () => {
  it.each([
    ['Wallet', '/', 'Your cards'],
    ['Wallet (empty)', '/', 'Your cards'],
    ['Add card', '/cards/new', 'Add a card'],
    ['Card details', paths.card(paymentCard.id), 'Everyday debit'],
    ['Edit card', paths.editCard(paymentCard.id), 'Edit Everyday debit'],
    ['Not found', '/foo', 'Not found'],
  ])('%s has no axe violations', async (label, path, heading) => {
    renderApp(path, { cards: label === 'Wallet (empty)' ? [] : cards });
    await screen.findByRole('heading', { level: 1, name: heading });
    await waitFor(() => expect(screen.queryByText('Loading…')).toBeNull());
    expect(await axeViolations()).toEqual([]);
  });
});
