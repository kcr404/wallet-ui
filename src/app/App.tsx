import { RouterProvider, type createBrowserRouter } from 'react-router-dom';

type Router = ReturnType<typeof createBrowserRouter>;
import { ToastProvider } from '../components/Toast';
import { RepositoryProvider } from '../repository/RepositoryContext';
import type { CardRepository } from '../repository/types';

/** App shell. The repository and router are injected so tests can swap both. */
export function App({ repository, router }: { repository: CardRepository; router: Router }) {
  return (
    <RepositoryProvider repository={repository}>
      <ToastProvider>
        <RouterProvider router={router} future={{ v7_startTransition: true }} />
      </ToastProvider>
    </RepositoryProvider>
  );
}
