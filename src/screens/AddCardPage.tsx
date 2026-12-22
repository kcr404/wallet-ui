import { useEffect } from 'react';
import { paths } from '../routes/paths';
import { PageHeading } from './PageHeading';

/** Add card screen skeleton. The shared card form is added by the form work. */
export function AddCardPage() {
  useEffect(() => {
    document.title = 'Add a card · Card Wallet';
  }, []);
  return <PageHeading title="Add a card" backTo={paths.wallet()} backLabel="Your cards" />;
}
