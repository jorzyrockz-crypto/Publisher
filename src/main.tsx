import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
// Side-effect import: `beforeinstallprompt` fires once, early, and is lost if nothing is
// listening when it does. The status bar offers it later, out of this store.
import './utils/installPrompt';
/*
 * Before the first paint, not in an effect: the profile decides whether the shell's blurred bars blur,
 * and an effect would run one frame late — one frame of the exact cost this exists to remove, on the
 * device least able to pay it. See `utils/deviceProfile.ts`.
 */
import { initPerformanceProfile } from './utils/deviceProfile';

initPerformanceProfile();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // ignore SW registration failure in restricted contexts
    });
  });
}
