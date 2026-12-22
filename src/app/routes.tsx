import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { AddCardPage } from '../screens/AddCardPage';
import { CardDetailsPage } from '../screens/CardDetailsPage';
import { EditCardPage } from '../screens/EditCardPage';
import { NotFoundPage } from '../screens/NotFoundPage';
import { WalletPage } from '../screens/WalletPage';
import { ErrorScreen } from './ErrorScreen';
import { Layout } from './Layout';

/**
 * All routes ship in the one bundle (no lazy routes). The data router is used
 * so screens can use useBlocker for the unsaved-changes guard.
 */
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    errorElement: <ErrorScreen />,
    children: [
      { path: '/', element: <WalletPage /> },
      { path: '/cards/new', element: <AddCardPage /> },
      { path: '/cards/:id', element: <CardDetailsPage /> },
      { path: '/cards/:id/edit', element: <EditCardPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
