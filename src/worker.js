import { analyze } from './analyze.js';

// Runs analyze() off the main thread so typing never lags.
self.onmessage = (event) => {
  const { id, doc, inputs } = event.data || {};
  try {
    self.postMessage({ id, ok: true, analysis: analyze(doc, inputs) });
  } catch (error) {
    self.postMessage({ id, ok: false, error: String(error?.message || error) });
  }
};
