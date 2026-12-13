import { useEffect, useState, type FormEvent } from 'react';
import { managedModules, type SiteConfig, type AdminOverview } from '../siteConfig';

const moduleLabels = {
  codingStudio: 'كود يېزىش قورالى',
  imageStudio: 'رەسىم ياساش قورالى',
  languageTutor: 'تىل ئۆگىنىش',
  contractBuilder: 'توختام ۋە ھۆججەت',
};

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
        setConfig(await adminRequest<SiteConfig>('config', 'PUT', config));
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
    <main dir="rtl" lang="ug" className="mx-auto max-w-2xl space-y-5 p-5 text-slate-950 sm:p-8">
      <a href="/">باش بەت</a>
      <h1 className="text-2xl font-bold">تور بېكەت باشقۇرۇش</h1>
      <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        {config ? (
          <fieldset className="grid gap-4" disabled={busy}>
            <label className="grid gap-2">
              باش بەت ئېلانى
              <textarea className="min-h-24 rounded-lg border border-slate-300 p-3" value={config.announcement}
                maxLength={500} aria-describedby="announcement-hint"
                onChange={(event) => setConfig({ ...config, announcement: event.target.value })} />
            </label>
            <p id="announcement-hint" className="text-sm text-slate-600">
              ساقلانغاندىن كېيىن باش بەتتە كۆرۈنىدۇ. ئېلاننى چىقىرىۋېتىش ئۈچۈن خانىنى بوش قالدۇرۇڭ.
            </p>
            <fieldset className="grid gap-2 rounded-lg border border-slate-200 p-3">
              <legend className="px-2 font-semibold">ئەپ بۆلەكلىرى</legend>
              {managedModules.map((module) => (
                <label key={module} className="flex items-center gap-3 rounded-md p-2 hover:bg-slate-50">
                  <input type="checkbox" className="h-5 w-5 accent-indigo-700" checked={config.modules[module]}
                    onChange={(event) => setConfig({
                      ...config, modules: { ...config.modules, [module]: event.target.checked },
                    })} />
                  {moduleLabels[module]}
                </label>
              ))}
            </fieldset>
          </fieldset>
        ) : (
          <label className="grid gap-2">
            پارول
            <input className="rounded border p-2" type="password" autoComplete="current-password" required
              value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
        )}
        <button type="submit" disabled={busy} className="rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{config ? 'ساقلاش' : 'كىرىش'}</button>
      </form>
      {config && <button type="button" disabled={busy} onClick={() => void logout()}>چىقىش</button>}
      <p role="status">{status}</p>
    </main>
  );
}