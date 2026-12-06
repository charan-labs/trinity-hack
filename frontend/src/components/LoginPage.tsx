import React, { useEffect, useState } from 'react';
import { ArrowRight, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { INSTITUTION_INFO } from '../data/hackathonData';
import {
  fetchCurrentUser,
  loginTeamLeader,
  loginWithBackend,
} from '../lib/api';

type LoginTab = 'team-leader' | 'spoc-admin';

export const LoginPage: React.FC = () => {
  const [tab, setTab] = useState<LoginTab>('team-leader');
  const [gmail, setGmail] = useState('');
  const [teamPassword, setTeamPassword] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchCurrentUser().then((u) => {
      if (u) {
        window.location.hash = '#dashboard';
      }
    });
  }, []);

  const handleTeamLeaderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!gmail.trim() || !teamPassword) return;

    setLoading(true);
    try {
      await loginTeamLeader(gmail.trim(), teamPassword);
      setTeamPassword('');
      window.location.hash = '#dashboard';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Team Leader login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) return;

    setLoading(true);
    try {
      await loginWithBackend(email.trim(), password);
      setPassword('');
      window.location.hash = '#dashboard';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="login"
      className="py-8 lg:py-10 bg-[#F9F6F0] text-[#171412] min-h-[75vh] flex items-center"
    >
      <div className="max-w-md mx-auto w-full px-4 sm:px-6">
        <div className="paper-card rounded-3xl p-6 sm:p-8 shadow-md space-y-6">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 font-mono-code text-[11px] font-semibold uppercase tracking-widest text-[#B83B20]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Trinity Hack Portal
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171412]">
              Sign in to Portal
            </h1>
            <p className="text-xs text-[#635B52]">
              {INSTITUTION_INFO.name} (Autonomous), Peddapalli
            </p>
          </div>

          {/* Login Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setTab('team-leader');
                setError(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                tab === 'team-leader'
                  ? 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                  : 'text-[#635B52] hover:text-[#171412]'
              }`}
            >
              Team Leader
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('spoc-admin');
                setError(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                tab === 'spoc-admin'
                  ? 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                  : 'text-[#635B52] hover:text-[#171412]'
              }`}
            >
              SPOC / Co-ordinator
            </button>
          </div>

          {error && (
            <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-4 py-2.5 text-xs font-semibold text-[#B83B20]">
              {error}
            </div>
          )}

          {tab === 'team-leader' ? (
            <form onSubmit={handleTeamLeaderSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-team-gmail"
                  className="block text-xs font-semibold text-[#171412] mb-1.5"
                >
                  Registered Gmail
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-team-gmail"
                    type="email"
                    required
                    value={gmail}
                    onChange={(e) => setGmail(e.target.value)}
                    placeholder="teamleader@gmail.com"
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-team-password"
                  className="block text-xs font-semibold text-[#171412] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-team-password"
                    type="password"
                    required
                    value={teamPassword}
                    onChange={(e) => setTeamPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] disabled:opacity-60 text-[#FFFDF9] font-semibold text-sm transition-colors cursor-pointer shadow-xs"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Signing In...
                  </>
                ) : (
                  <>
                    Sign In as Team Leader
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleStaffSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#171412] mb-1.5"
                >
                  SPOC / Co-ordinator Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="spoc@tcek.ac.in"
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[#171412] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] disabled:opacity-60 text-[#FFFDF9] font-semibold text-sm transition-colors cursor-pointer shadow-xs"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Authenticating...
                  </>
                ) : (
                  <>
                    Sign In as SPOC / Co-ordinator
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-[#EFE9DE] space-y-3 text-xs text-[#635B52]">
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#171412]">New Team Leader?</span>
              <a
                href="#register"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-bold shadow-xs transition-colors"
              >
                Register Your Team &rarr;
              </a>
            </div>
            <div className="text-center">
              Need roster verification?{' '}
              <a href="#spoc" className="font-semibold text-[#B83B20] hover:underline">
                Contact Know Your SPOC &rarr;
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
