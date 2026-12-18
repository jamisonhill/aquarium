import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { parseCapture, bootCapture } from './capture/captureMode';
import './styles.css';
import { isIOS } from './platform/input';

// On iPhone/iPad, size all UI text from the user's Dynamic Type setting:
// the root takes the system body font, and every UI size is in rem.
if (isIOS()) document.documentElement.classList.add('ios-type');

// Video-capture mode (#capture=<preset>) mounts the bare engine, no React UI.
const capture = parseCapture();
if (capture) {
  bootCapture(capture);
} else {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
