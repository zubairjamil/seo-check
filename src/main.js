import AnalyzerWorker from './worker.js?worker&inline';
import './styles.css';

const worker = new AnalyzerWorker();
let nextId = 0;
const pending = new Map();

worker.onmessage = (event) => {
  const { id } = event.data;
  const resolve = pending.get(id);
  if (resolve) {
    pending.delete(id);
    resolve(event.data);
  }
};

/** Send a document to the worker and resolve with its Analysis. */
export function requestAnalysis(doc, inputs) {
  const id = ++nextId;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    worker.postMessage({ id, doc, inputs });
  });
}

async function boot() {
  const status = document.getElementById('engine-status');
  const sample = { type: 'doc', content: [{ type: 'paragraph' }] };
  const result = await requestAnalysis(sample, {});
  status.textContent = result.ok ? 'Analysis engine ready' : `Engine error: ${result.error}`;
  status.dataset.state = result.ok ? 'ready' : 'error';
}

boot();
