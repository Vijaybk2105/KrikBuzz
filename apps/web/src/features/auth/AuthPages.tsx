import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { AuthResponse } from '@krikbuzz/shared';
import { apiFetch, setToken } from '../../lib/api';

export function LoginPage({ onAuth }: { onAuth: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(res.token);
      onAuth();
      navigate('/match/demo');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-sm mx-auto mt-10 border border-[var(--border)] bg-[var(--surface)] p-6 rounded-[4px]">
      <h1 className="font-score text-2xl font-bold mb-4">SIGN IN</h1>
      {error && <div className="text-sm text-[var(--red)] mb-3">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="email"
          required
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-[var(--border)] bg-[var(--bg)] rounded-[4px]"
        />
        <input
          type="password"
          required
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-[var(--border)] bg-[var(--bg)] rounded-[4px]"
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 text-sm font-semibold bg-[var(--emerald)] text-black rounded-[4px] disabled:opacity-50"
        >
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
      <p className="text-xs text-[var(--muted)] mt-4">
        New fan?{' '}
        <Link to="/signup" className="underline">
          Create an account
        </Link>
        {' · '}
        <Link to="/" className="underline">
          Continue as Guest
        </Link>
      </p>
    </div>
  );
}

export function SignupPage({ onAuth }: { onAuth: () => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<AuthResponse>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
      setToken(res.token);
      onAuth();
      navigate('/match/demo');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-sm mx-auto mt-10 border border-[var(--border)] bg-[var(--surface)] p-6 rounded-[4px]">
      <h1 className="font-score text-2xl font-bold mb-4">CREATE ACCOUNT</h1>
      {error && <div className="text-sm text-[var(--red)] mb-3">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="text"
          required
          placeholder="Display Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-[var(--border)] bg-[var(--bg)] rounded-[4px]"
        />
        <input
          type="email"
          required
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-[var(--border)] bg-[var(--bg)] rounded-[4px]"
        />
        <input
          type="password"
          required
          minLength={8}
          placeholder="Password (min 8 chars)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-[var(--border)] bg-[var(--bg)] rounded-[4px]"
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 text-sm font-semibold bg-[var(--emerald)] text-black rounded-[4px] disabled:opacity-50"
        >
          {loading ? 'Creating...' : 'Sign Up'}
        </button>
      </form>
      <p className="text-xs text-[var(--muted)] mt-4">
        Already have an account?{' '}
        <Link to="/login" className="underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
