import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { createMemoryRepository } from '../repository/memoryRepository';
import { paymentCard } from '../test/renderApp';
import { App } from './App';
import { ErrorScreen } from './ErrorScreen';
import { Layout } from './Layout';

const cardValues = [paymentCard.nickname, paymentCard.issuer, '4821'];

function ThrowsDuringSave(): never {
  throw new Error(`save failed for ${cardValues.join(' ')}`);
}

describe('error boundary', () => {
  it('shows a generic message and sends no card data anywhere', async () => {
    const fetchSpy = vi.fn();
    const beaconSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    Object.defineProperty(navigator, 'sendBeacon', { value: beaconSpy, configurable: true });
    // React reports caught render errors to console.error in development; production strips console.
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const router = createMemoryRouter(
      [{ element: <Layout />, errorElement: <ErrorScreen />, children: [{ path: '/', element: <ThrowsDuringSave /> }] }],
      { initialEntries: ['/'] },
    );
    render(<App repository={createMemoryRepository()} router={router} />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Something went wrong' })).toBeInTheDocument();
    for (const value of cardValues) {
      expect(document.body.textContent).not.toContain(value);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(beaconSpy).not.toHaveBeenCalled();

    consoleSpy.mockRestore();
    vi.unstubAllGlobals();
  });
});
