import { useEffect, useState } from 'react';
import { Loader2, ShieldCheck, X } from 'lucide-react';
import { api } from './client';

/**
 * Multi-factor authentication settings: enrol with an authenticator app (TOTP),
 * see the one-time recovery codes, or turn MFA off with a current code.
 */
export function SecurityModal({ onClose }: { onClose: () => void }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [secret, setSecret] = useState('');
  const [otpauth, setOtpauth] = useState('');
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  const refresh = async () => {
    try {
      const res = await api<{ enabled: boolean }>('/auth/mfa');
      setEnabled(res.enabled);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load security settings');
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setError('');
    setNote('');
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy('');
    }
  };

  const startSetup = () =>
    run('setup', async () => {
      const res = await api<{ secret: string; otpauth_url: string }>('/auth/mfa/setup', 'POST');
      setSecret(res.secret);
      setOtpauth(res.otpauth_url);
      setCode('');
      setCodes([]);
    });

  const enable = (event: React.FormEvent) => {
    event.preventDefault();
    void run('enable', async () => {
      const res = await api<{ recovery_codes: string[] }>('/auth/mfa/enable', 'POST', { code: code.trim() });
      setCodes(res.recovery_codes);
      setEnabled(true);
      setSecret('');
      setOtpauth('');
      setCode('');
      setNote('Two-factor authentication is on. Store the recovery codes — they are shown once.');
    });
  };

  const disable = (event: React.FormEvent) => {
    event.preventDefault();
    void run('disable', async () => {
      await api('/auth/mfa/disable', 'POST', { code: code.trim() });
      setEnabled(false);
      setCode('');
      setCodes([]);
      setNote('Two-factor authentication is off.');
    });
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNote('Copied to clipboard');
    } catch {
      setNote('Clipboard unavailable — select the text and copy it.');
    }
  };

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Security settings">
      <div className="w-full max-w-md rounded-2xl border p-5 shadow-2xl" style={{ background: 'var(--surface3)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><ShieldCheck size={18} className="text-emerald-400" /> Security · two-factor</h2>
          <button aria-label="Close security settings" onClick={onClose} className="rounded-full p-1.5 hover:bg-white/10"><X size={18} /></button>
        </div>

        {enabled === null && <p className="mt-4 text-sm" style={{ color: 'var(--muted)' }}>Loading…</p>}

        {enabled === false && !secret && (
          <div className="mt-4 space-y-3">
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              Two-factor authentication is off. Add an authenticator app (Google Authenticator, Aegis, 1Password…) for a second step at sign-in.
            </p>
            <button onClick={startSetup} disabled={!!busy} className="grad-bg w-full rounded-full p-3 font-bold text-white inline-flex items-center justify-center gap-2">
              {busy === 'setup' && <Loader2 size={15} className="animate-spin" />} Set up two-factor authentication
            </button>
          </div>
        )}

        {secret && (
          <form className="mt-4 space-y-3" onSubmit={enable}>
            <ol className="text-sm space-y-2" style={{ color: 'var(--muted)' }}>
              <li>1. In your authenticator app, add an account and enter this key:</li>
            </ol>
            <div className="flex items-center gap-2 rounded-xl border p-2" style={{ borderColor: 'var(--border)' }}>
              <code className="flex-1 break-all text-xs">{secret}</code>
              <button type="button" onClick={() => void copy(secret)} className="rounded-lg border px-2 py-1 text-xs font-bold" style={{ borderColor: 'var(--border)' }}>Copy</button>
            </div>
            <a href={otpauth} className="block text-xs text-pink-300 underline break-all">Or open this otpauth:// link on the device with the app</a>
            <label className="block text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              2. Enter the 6-digit code the app shows
              <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={12} required
                className="mt-1 block w-full rounded-xl border p-3 text-base tracking-[0.3em]" style={{ background: 'var(--surface2)', borderColor: 'var(--border)' }} />
            </label>
            <button disabled={!!busy} className="grad-bg w-full rounded-full p-3 font-bold text-white inline-flex items-center justify-center gap-2">
              {busy === 'enable' && <Loader2 size={15} className="animate-spin" />} Turn on two-factor
            </button>
          </form>
        )}

        {enabled === true && (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-emerald-400 font-semibold">Two-factor authentication is on.</p>
            {codes.length > 0 && (
              <div className="rounded-xl border p-3" style={{ borderColor: 'var(--border)' }}>
                <p className="text-xs font-bold mb-2">Recovery codes — save these now, they are shown once</p>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-xs">
                  {codes.map((c) => <span key={c}>{c}</span>)}
                </div>
                <button type="button" onClick={() => void copy(codes.join('\n'))} className="mt-2 rounded-lg border px-2 py-1 text-xs font-bold" style={{ borderColor: 'var(--border)' }}>Copy all</button>
              </div>
            )}
            {codes.length === 0 && (
              <form className="space-y-2" onSubmit={disable}>
                <label className="block text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  To turn it off, enter a current code or a recovery code
                  <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={12} required
                    className="mt-1 block w-full rounded-xl border p-3 text-base tracking-[0.3em]" style={{ background: 'var(--surface2)', borderColor: 'var(--border)' }} />
                </label>
                <button disabled={!!busy} className="w-full rounded-full border p-3 text-sm font-bold" style={{ borderColor: 'var(--border)' }}>
                  {busy === 'disable' ? 'Turning off…' : 'Turn off two-factor'}
                </button>
              </form>
            )}
          </div>
        )}

        {note && <p className="mt-3 text-xs text-emerald-300" role="status">{note}</p>}
        {error && <p className="mt-3 text-xs text-red-300" role="alert">{error}</p>}
      </div>
    </div>
  );
}
