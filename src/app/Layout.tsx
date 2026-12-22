import { Link, Outlet, ScrollRestoration } from 'react-router-dom';
import { WalletIcon } from '../components/Icons';
import { paths } from '../routes/paths';

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-ctl focus:bg-surface focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <header className="bg-accent text-white">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center px-4 sm:px-6">
          <Link
            to={paths.wallet()}
            className="inline-flex items-center gap-2.5 rounded-ctl font-display text-xl font-semibold tracking-tight focus-visible:outline-white"
          >
            <WalletIcon className="text-[#E9C964]" />
            Card Wallet
          </Link>
        </div>
        <div className="stitch h-[2px] opacity-80" aria-hidden="true" />
        <div className="h-2" aria-hidden="true" />
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>
      <footer className="mx-auto w-full max-w-5xl px-4 pb-8 text-[0.8125rem] text-muted sm:px-6">
        Cards are stored only in this browser. Nothing is sent anywhere.
      </footer>
      <ScrollRestoration />
    </div>
  );
}
