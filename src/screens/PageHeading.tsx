import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftIcon } from '../components/Icons';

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

export function UnreadableState() {
  return (
    <p role="alert" className="text-danger">
      Couldn&rsquo;t load your cards.
    </p>
  );
}
