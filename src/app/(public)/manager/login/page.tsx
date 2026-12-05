'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, Eye, EyeOff, ShieldCheck } from 'lucide-react';

export default function ManagerLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/manager/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error || 'Sign-in failed.');
      } else {
        router.push('/manager');
        router.refresh();
      }
    } catch {
      setError('Unable to reach authentication server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 broadcast-grid">
      <div className="clip-corner w-full max-w-md bg-arena-900 border border-red-500/30 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-volt-400 text-xs font-mono font-bold uppercase tracking-widest">
            <ShieldCheck className="w-4 h-4" />
            RESTRICTED ORGANIZER ACCESS
          </div>
          <h1 className="font-display text-3xl uppercase font-bold text-white">Control Room Login</h1>
          <p className="text-xs text-zinc-400">
            Sign in with an active manager account provisioned in the private tournament spreadsheet.
          </p>
        </div>

        {error && (
          <div role="alert" className="flex items-center gap-2 bg-rose-950/70 border border-rose-500/40 text-rose-200 px-3.5 py-2.5 rounded text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="mgr-email" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Manager Email
            </label>
            <input
              id="mgr-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-arena-950 border border-slate-700 focus:border-volt-400 rounded px-3.5 py-2.5 text-sm text-white outline-none"
            />
          </div>

          <div>
            <label htmlFor="mgr-pass" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="mgr-pass"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-arena-950 border border-slate-700 focus:border-volt-400 rounded px-3.5 py-2.5 pr-11 text-sm text-white outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center text-slate-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-400 rounded-r"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="clip-cta w-full bg-volt-500 hover:bg-volt-400 disabled:opacity-50 text-white font-display font-bold uppercase tracking-wider py-3 text-base shadow-[0_0_20px_rgba(225,29,56,0.35)] transition-colors"
          >
            {loading ? 'Authenticating...' : 'Enter Control Room'}
          </button>
        </form>

        <div className="text-center">
          <Link href="/" className="text-xs text-slate-400 hover:text-white">
            Return to Public Event Page
          </Link>
        </div>
      </div>
    </div>
  );
}
