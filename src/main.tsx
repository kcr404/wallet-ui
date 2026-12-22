import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createAppRouter } from './app/routes';
import { createLocalStorageRepository } from './repository/localStorageRepository';
import './index.css';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App repository={createLocalStorageRepository()} router={createAppRouter()} />
    </StrictMode>,
  );
}
