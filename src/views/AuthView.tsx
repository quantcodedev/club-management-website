import React, { useState } from 'react';
import { ArrowRight, KeyRound, UserPlus } from 'lucide-react';
import { api } from '../services/api';
import type { AppView, AuthUser, NetworkMember } from '../types';

interface AuthViewProps {
  mode: 'login' | 'register';
  onSwitchMode: (view: AppView) => void;
  onSuccess: (payload: { user: AuthUser; profile: NetworkMember; unreadNotifications: number }) => void;
}

const BRANCHES = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Data Science & Engineering',
  'Electrical Engineering',
  'Mechanical & Robotics',
];

export function AuthView({ mode, onSwitchMode, onSuccess }: AuthViewProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [branch, setBranch] = useState(BRANCHES[0]);
  const [semester, setSemester] = useState(5);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await api.login(email, password);
        onSuccess(res);
      } else {
        const res = await api.register({ fullName, email, password, branch, semester });
        onSuccess(res);
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoRole: 'student' | 'admin') => {
    setError('');
    if (demoRole === 'admin') {
      setEmail('harsh.admin@l33tl3g10n.edu');
      setPassword('Admin@L33t2026');
    } else {
      setEmail('aanya.verma@l33tl3g10n.edu');
      setPassword('Student@L33t2026');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
      <div className="lg:col-span-5 space-y-5">
        <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">
          {mode === 'login' ? 'Member Access' : 'New Membership'}
        </p>
        <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#171916]">
          {mode === 'login' ? 'Sign in to L33TL3G10N' : 'Register as a Club Member'}
        </h1>
        <p className="text-sm text-[#5E5C54] leading-relaxed">
          Access the academic archive, register for technical workshops, manage your network privacy settings,
          and apply to active student engineering teams.
        </p>

        {mode === 'login' && (
          <div className="bg-[#EFEAE0] border border-[#DDD6C8] p-5 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5E5C54]">
              Seeded Verification Accounts
            </p>
            <p className="text-xs text-[#5E5C54] leading-relaxed">
              Use these seeded accounts to test Student and Administrator role enforcement:
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fillDemo('student')}
                className="px-3 py-1.5 text-xs font-medium bg-[#FAF8F4] border border-[#DDD6C8] text-[#171916] hover:border-[#D94E28] cursor-pointer"
              >
                Fill Student Demo
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin')}
                className="px-3 py-1.5 text-xs font-medium bg-[#171916] text-[#F6F3EC] hover:bg-[#D94E28] cursor-pointer"
              >
                Fill Admin Demo
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="lg:col-span-7 bg-[#FAF8F4] border border-[#DDD6C8] p-7 md:p-9">
        <div className="flex items-center gap-4 border-b border-[#DDD6C8] pb-4 mb-6">
          <button
            type="button"
            onClick={() => {
              setError('');
              onSwitchMode('login');
            }}
            className={`text-sm font-semibold pb-1 cursor-pointer ${
              mode === 'login'
                ? 'text-[#171916] border-b-2 border-[#D94E28]'
                : 'text-[#5E5C54] hover:text-[#171916]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setError('');
              onSwitchMode('register');
            }}
            className={`text-sm font-semibold pb-1 cursor-pointer ${
              mode === 'register'
                ? 'text-[#171916] border-b-2 border-[#D94E28]'
                : 'text-[#5E5C54] hover:text-[#171916]'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mb-5 p-3.5 bg-[#D94E28]/10 border border-[#D94E28] text-sm text-[#B83A18]" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-fullname" className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1.5">
                Full Name
              </label>
              <input
                id="auth-fullname"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Ananya Deshmukh"
                className="w-full px-3.5 py-2.5 bg-[#F6F3EC] border border-[#DDD6C8] text-sm text-[#171916]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1.5">
              University Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@l33tl3g10n.edu"
              className="w-full px-3.5 py-2.5 bg-[#F6F3EC] border border-[#DDD6C8] text-sm text-[#171916]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1.5">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full px-3.5 py-2.5 bg-[#F6F3EC] border border-[#DDD6C8] text-sm text-[#171916]"
            />
          </div>

          {mode === 'register' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="auth-branch" className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1.5">
                  Academic Branch
                </label>
                <select
                  id="auth-branch"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F6F3EC] border border-[#DDD6C8] text-sm text-[#171916]"
                >
                  {BRANCHES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="auth-semester" className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1.5">
                  Current Semester
                </label>
                <select
                  id="auth-semester"
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-[#F6F3EC] border border-[#DDD6C8] text-sm text-[#171916]"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#171916] text-[#F6F3EC] text-sm font-semibold hover:bg-[#D94E28] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {mode === 'login' ? <KeyRound className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            <span>{submitting ? 'Processing...' : mode === 'login' ? 'Sign In to Workspace' : 'Create Student Account'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
