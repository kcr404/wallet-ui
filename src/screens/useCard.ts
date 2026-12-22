import { useEffect, useState } from 'react';
import type { GetCardResult } from '../repository/types';
import { useRepository } from '../repository/RepositoryContext';

export type CardState = { status: 'loading' } | GetCardResult;

/** Loads one card by id through the repository (never storage directly). */
export function useCard(id: string | undefined): CardState {
  const repository = useRepository();
  const [state, setState] = useState<CardState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    if (!id) {
      setState({ status: 404 });
      return;
    }
    repository.getCard(id).then((result) => {
      if (active) setState(result);
    });
    return () => {
      active = false;
    };
  }, [repository, id]);

  return state;
}
