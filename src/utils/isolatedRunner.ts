export type RunnerResult = { logs: string[]; output: string; error: string };

export function runIsolatedJavaScript(code: string): Promise<RunnerResult> {
  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.hidden = true;
    iframe.setAttribute('sandbox', 'allow-scripts');
    const input = JSON.stringify(code).replace(/</g, '\\u003c');
    const received = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow || event.origin !== 'null'
        || event.data?.kind !== 'minng-runner-result') return;
      const { logs, output, error } = event.data;
      if (!Array.isArray(logs) || !logs.every((log) => typeof log === 'string')
        || typeof output !== 'string' || typeof error !== 'string') return;
      finish({ logs: logs.slice(0, 100).map((log) => log.slice(0, 2000)), output: output.slice(0, 8000), error: error.slice(0, 2000) });
    };
    const finish = (result: RunnerResult) => {
      window.removeEventListener('message', received);
      clearTimeout(timer);
      iframe.remove();
      resolve(result);
    };
    const timer = window.setTimeout(() => finish({ logs: [], output: '', error: 'The preview did not respond.' }), 4000);
    window.addEventListener('message', received);
    iframe.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; form-action 'none'; base-uri 'none'">
<script>
const logs = [];
const string = (value) => {
  try { return (typeof value === 'object' ? JSON.stringify(value) : String(value)).slice(0, 2000); }
  catch { return '[unprintable]'; }
};
const capture = (...args) => { if (logs.length < 100) logs.push(args.map(string).join(' ').slice(0, 2000)); };
const log = Object.freeze({ log: capture, warn: capture, error: capture, info: capture });
let output = '', error = '';
try { const value = new Function('console', ${input})(log); if (value !== undefined) output = string(value); }
catch (exception) { error = string(exception?.message ?? exception); }
parent.postMessage({ kind: 'minng-runner-result', logs, output, error }, '*');
</script>`;
    document.body.appendChild(iframe);
  });
}
