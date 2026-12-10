import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { testSupabaseConnection } from './services/productsApi';

// Developer diagnostic helper: expose diagnostic test in browser console during development
if (import.meta.env.DEV) {
  window.__testSupabaseConnection = testSupabaseConnection;

  // Run non-blocking connection diagnostic
  testSupabaseConnection()
    .then((result) => {
      if (result.success) {
        console.info(
          `%c[FORME DENIM]%c Supabase Connected (${result.latencyMs}ms)\n${result.message}`,
          'background: #10b981; color: white; padding: 2px 6px; border-radius: 2px; font-weight: bold;',
          'color: inherit;'
        );
      } else if (result.configured) {
        console.warn(
          `%c[FORME DENIM]%c Supabase Connection Notice\n${result.message}`,
          'background: #f59e0b; color: black; padding: 2px 6px; border-radius: 2px; font-weight: bold;',
          'color: inherit;'
        );
      } else {
        console.info(
          `%c[FORME DENIM]%c Supabase Unconfigured\nOperating in unconfigured mode. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local to load live database inventory.\n(Set VITE_ENABLE_MOCK_DATA=true to enable prototype mock data)`,
          'background: #6366f1; color: white; padding: 2px 6px; border-radius: 2px; font-weight: bold;',
          'color: inherit;'
        );
      }
    })
    .catch((err) => {
      console.warn('[FORME DENIM] Supabase diagnostic warning:', err);
    });
}

function mountStorefront() {
  const container = document.getElementById('root');
  const storefront = (
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );

  if (container.hasChildNodes()) {
    ReactDOM.hydrateRoot(container, storefront);
  } else {
    ReactDOM.createRoot(container).render(storefront);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountStorefront, { once: true });
} else {
  mountStorefront();
}
