// Send Feedback — the Obed Works feedback form (feedback.obedworks.com).
// Reports become tasks in this repo's REPORTS.md.
//
// The form's script is loaded only when someone taps Send Feedback, never at
// startup: the app's promise is that it makes no network requests on its own
// (see public/privacy.html), and a launch-time script tag would break that.
//
// The app key is in source on purpose. It isn't a secret: it ships in every
// copy of the page and can only file reports into this one repo.

const APP_KEY = 'ofk_5be3cf7e600afa8e5448de4eac09a8e24793055d197dca8d';
const WIDGET_URL = 'https://feedback.obedworks.com/api/v1/widget.js';

declare global {
  interface Window {
    ObedFeedback?: { open: (options?: { area?: string }) => void };
  }
}

let loading: Promise<void> | null = null;

// Inject the widget script once; later calls reuse the same promise.
function loadWidget(): Promise<void> {
  if (window.ObedFeedback) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = WIDGET_URL;
    s.dataset.key = APP_KEY;
    s.dataset.version = __APP_VERSION__;
    s.dataset.button = 'none'; // the Settings tab has its own Send Feedback button
    s.onload = () => (window.ObedFeedback ? resolve() : reject(new Error('feedback widget did not initialize')));
    // Offline, or the service is down: let the caller tell the person.
    s.onerror = () => { loading = null; s.remove(); reject(new Error('feedback widget failed to load')); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Open the feedback form. Resolves false if it couldn't be loaded. `area`
 *  becomes the [Area] tag on the report. */
export async function openFeedback(area: string): Promise<boolean> {
  try {
    await loadWidget();
    window.ObedFeedback?.open({ area });
    return true;
  } catch (err) {
    console.warn('Send Feedback unavailable:', err);
    return false;
  }
}
