import { createContext, useContext, type ReactNode } from 'react';
import type { CardRepository } from './types';

const RepositoryContext = createContext<CardRepository | null>(null);

/** Supplies the card repository to every screen. Tests pass an in-memory one. */
export function RepositoryProvider({
  repository,
  children,
}: {
  repository: CardRepository;
  children: ReactNode;
}) {
  return <RepositoryContext.Provider value={repository}>{children}</RepositoryContext.Provider>;
}

export function useRepository(): CardRepository {
  const repo = useContext(RepositoryContext);
  if (!repo) throw new Error('useRepository must be used inside RepositoryProvider');
  return repo;
}
