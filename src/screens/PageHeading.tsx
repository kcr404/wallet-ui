import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertIcon, ArrowLeftIcon } from '../components/Icons';

/** Back link + focal page heading shared by the screens. */
export function PageHeading({
  title,
  backTo,
  backLabel,
  actions,
}: {
  title: ReactNode;
  backTo?: string;
  backLabel?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8">
      {backTo ? (
        <Link
          to={backTo}
          className="mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-ctl text-[0.9375rem] font-medium text-accent hover:underline"
        >
          <ArrowLeftIcon />
          {backLabel}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="min-w-0 break-words font-display text-[1.75rem] font-semibold leading-tight sm:text-[2.25rem]">
          {title}
        </h1>
        {actions}
      </div>
    </div>
  );
}

export function LoadingState() {
  return (
    <p role="status" className="text-muted">
      Loading…
    </p>
  );
}

/** Shown on the form when the repository could not store the card (nothing was saved). */
export function SaveFailedNotice() {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-ctl border border-danger/40 bg-surface px-4 py-3 text-[0.9375rem] text-danger">
      <AlertIcon className="mt-0.5 shrink-0" />
      Couldn&rsquo;t save this card. Your details are still here; try again.
    </p>
  );
}

export function UnreadableState() {
  return (
    <p role="alert" className="text-danger">
      Couldn&rsquo;t load your cards.
    </p>
  );
}
