import { render } from '@testing-library/react';
import { createMemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import { App } from '../app/App';
import { routes } from '../app/routes';
import type { Card } from '../domain/card';
import { createMemoryRepository, type MemoryRepositoryOptions } from '../repository/memoryRepository';
import type { CardRepository } from '../repository/types';

/**
 * Renders the whole app at `path` against an in-memory repository, so every
 * screen runs unchanged without browser storage.
 */
export function renderApp(path = '/', repo: CardRepository | MemoryRepositoryOptions = {}) {
  const repository = 'listCards' in repo ? (repo as CardRepository) : createMemoryRepository(repo);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const utils = render(<App repository={repository} router={router} />);
  return { ...utils, router, repository };
}

export const paymentCard: Card = {
  id: '6f1c2a5e-8d0b-4c3e-9a7f-2b4d6e8f0a1c',
  type: 'payment',
  nickname: 'Everyday debit',
  issuer: 'Northwind Bank',
  colour: 'forest',
  note: null,
  kind: 'debit',
  network: 'visa',
  last4: '4821',
  expiryMonth: 9,
  expiryYear: 2028,
  nameOnCard: 'A Shopper',
  createdAt: '2026-11-02T09:15:00.000Z',
  updatedAt: '2026-11-02T09:15:00.000Z',
};

export const loyaltyCard: Card = {
  id: 'b095777d-e171-4b3a-8cfa-e4f57f1683ba',
  type: 'loyalty',
  nickname: 'Grocer points',
  issuer: 'Fresh Fields Market',
  colour: 'brass',
  note: 'Scan at self-checkout',
  loyaltyNumber: 'FFM-2231-8890',
  createdAt: '2026-12-01T18:40:00.000Z',
  updatedAt: '2026-12-01T18:40:00.000Z',
};

/** Runs axe for WCAG 2.0/2.1/2.2 A and AA. jsdom cannot compute colour contrast. */
export async function axeViolations(root: Element = document.body) {
  const results = await axe.run(root, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  return results.violations.map((v) => `${v.id}: ${v.help}`);
}
