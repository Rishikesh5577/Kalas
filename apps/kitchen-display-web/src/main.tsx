import React from 'react';
import ReactDOM from 'react-dom/client';
import './core/styles.css';
import { AuthProvider, getPanelEnv, ToastProvider } from './core/ui';
import App from './App';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

const panelEnv = getPanelEnv({
  panelId: 'kds',
  panelName: 'Kalas Kitchen Display',
  allowedRoles: 'KITCHEN_STAFF,HOTEL_MANAGER,HOTEL_ADMIN'.split(','),
  tokenStorage: 'localStorage',
  idleTimeoutMinutes: 480,
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ToastProvider>
      <AuthProvider
        appId={panelEnv.panelId}
        allowedRoles={panelEnv.allowedRoles}
        cloudUrl={panelEnv.apiBaseUrl}
        tokenStorageKind={panelEnv.tokenStorage}
        idleTimeoutMinutes={panelEnv.idleTimeoutMinutes}
        panelSalt={panelEnv.panelSalt}
      >
        <App />
      </AuthProvider>
    </ToastProvider>
  </React.StrictMode>
);
