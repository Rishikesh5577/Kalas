import React from 'react';
import ReactDOM from 'react-dom/client';
import './core/styles.css';
import { AuthProvider, getPanelEnv, ToastProvider } from './core/ui';
import App from './App';

const panelEnv = getPanelEnv({
  panelId: 'hotel-admin',
  panelName: 'Kalas Hotel Admin',
  allowedRoles: 'HOTEL_ADMIN'.split(','),
  tokenStorage: 'sessionStorage',
  idleTimeoutMinutes: 30,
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
