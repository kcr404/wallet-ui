import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftIcon } from '../components/Icons';
import { paths } from '../routes/paths';

/** Shown for any unknown route and for any card id that matches no stored card. */
export function NotFoundPage() {
  useEffect(() => {
    document.title = 'Not found · Card Wallet';
  }, []);

  return (
    <section aria-labelledby="not-found-title" className="max-w-xl py-6">
      <p className="font-mono text-[0.8125rem] uppercase tracking-[0.2em] text-muted">Error 404</p>
      <h1 id="not-found-title" className="mt-2 font-display text-[2.25rem] font-semibold leading-tight">
        Not found
      </h1>
      <p className="mt-3 text-muted">
        We couldn&rsquo;t find that page or card. It may have been deleted, or the link may be wrong.
      </p>
      <Link to={paths.wallet()} className="btn-primary mt-8">
        <ArrowLeftIcon />
        Back to your wallet
      </Link>
    </section>
  );
}
