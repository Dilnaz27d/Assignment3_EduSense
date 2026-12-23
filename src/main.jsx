import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router-dom';
import { makeStore } from './app/store';
import { createAppRouter } from './app/router';
import './app/styles/global.css';

// Точка входа: Redux store -> роутер (loader'ы получают доступ к store) -> UI.
const store = makeStore();
const router = createAppRouter(store);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  </StrictMode>,
);
