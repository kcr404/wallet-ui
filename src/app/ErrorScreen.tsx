import { Link } from 'react-router-dom';
import { paths } from '../routes/paths';

/**
 * Route error boundary. Shows a generic message and deliberately logs and
 * reports nothing, so no card data can leak through error output.
 */
export function ErrorScreen() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <h1 className="font-display text-[2.25rem] font-semibold leading-tight">Something went wrong</h1>
      <p className="mt-3 text-muted">Your cards are still saved in this browser. Try going back to your wallet.</p>
      <Link to={paths.wallet()} className="btn-primary mt-6">
        Go to your wallet
      </Link>
    </main>
  );
}
