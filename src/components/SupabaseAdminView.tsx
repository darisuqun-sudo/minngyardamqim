import { useEffect, useState, type FormEvent } from 'react';
import type { SiteConfig, AdminOverview } from '../siteConfig';

async function adminRequest<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const response = await fetch('/api/admin/' + path, {
    method, cache: 'no-store',
    ...(data === undefined ? {} : {
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    }),
  });
  if (!response.ok) throw new Error('Admin request failed');
  return response.status === 204 ? undefined as T : response.json();
}

export function SupabaseAdminView() {
  const [password, setPassword] = useState('');
  const [config, setConfig] = useState<SiteConfig>();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const session = await adminRequest<{ authenticated: boolean }>('session');
    if (session.authenticated) {
      setConfig((await adminRequest<AdminOverview>('overview')).config);
    }
  }

  useEffect(() => {
    void refresh().catch(() => setStatus('باشقۇرۇش مۇلازىمىتىگە ئۇلانغىلى بولمىدى.'));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus('');
    try {
      if (config) {
        await adminRequest('config', 'PUT', config);
        setStatus('تەڭشەك ساقلاندى.');
      } else {
        await adminRequest('login', 'POST', { password });
        setPassword('');
        await refresh();
      }
    } catch {
      setStatus('مەشغۇلات تاماملانمىدى. قايتا سىناڭ.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    setStatus('');
    try {
      await adminRequest('logout', 'POST');
      setConfig(undefined);
    } catch {
      setStatus('چىقىش تاماملانمىدى. قايتا سىناڭ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir="rtl" lang="ug" className="mx-auto max-w-xl space-y-4 p-6">
      <a href="/">باش بەت</a>
      <h1 className="text-2xl font-bold">تور بېكەت باشقۇرۇش</h1>
      <form onSubmit={submit} className="grid gap-4">
        {config ? (
          <label className="grid gap-2">
            ئېلان
            <textarea className="rounded border p-2" value={config.announcement}
              onChange={(event) => setConfig({ ...config, announcement: event.target.value })} />
          </label>
        ) : (
          <label className="grid gap-2">
            پارول
            <input className="rounded border p-2" type="password" autoComplete="current-password" required
              value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
        )}
        <button type="submit" disabled={busy} className="rounded border p-2">{config ? 'ساقلاش' : 'كىرىش'}</button>
      </form>
      {config && <button type="button" disabled={busy} onClick={() => void logout()}>چىقىش</button>}
      <p role="status">{status}</p>
    </main>
  );
}