import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Clean up any legacy Service Worker registrations from earlier PWA builds
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((registration) => {
        registration.unregister();
      });
    })
    .catch(() => {
      // Ignore cleanup errors
    });
}

createRoot(document.getElementById('root')!).render(<App />);
