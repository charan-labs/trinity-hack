import React, { useEffect, useState } from 'react';
import { ArrowRight, Loader2, Lock, Mail, ShieldCheck, Users } from 'lucide-react';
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
        window.location.hash = u.dashboardToken ? `#dashboard/${u.dashboardToken}` : '#dashboard';
      }
    });
  }, []);

  const handleTeamLeaderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!gmail.trim() || !teamPassword) return;

    setLoading(true);
    try {
      const res = await loginTeamLeader(gmail.trim(), teamPassword);
      setTeamPassword('');
      window.location.hash = res.user.dashboardToken
        ? `#dashboard/${res.user.dashboardToken}`
        : '#dashboard';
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
      const res = await loginWithBackend(email.trim(), password);
      setPassword('');
      window.location.hash = res.user.dashboardToken
        ? `#dashboard/${res.user.dashboardToken}`
        : '#dashboard';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="login"
      className="relative overflow-hidden py-10 lg:py-14 bg-[#F9F6F0] text-[#171412] min-h-[78vh] flex items-center"
    >
      <div className="absolute inset-0 bg-paper-dots opacity-50 pointer-events-none" />
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#F9DDD5]/45 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#F0DEC0]/45 blur-3xl pointer-events-none" />

      <div className="relative max-w-4xl mx-auto w-full px-4 sm:px-6">
        <div className="paper-card rounded-3xl overflow-hidden shadow-lg border border-[#E4DDD0] grid lg:grid-cols-12">
          {/* Left Warm Editorial Panel */}
          <div className="lg:col-span-5 bg-[#FAF7F2] border-b lg:border-b-0 lg:border-r border-[#EFE9DE] p-7 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div>
                <span className="inline-flex items-center gap-1.5 font-mono-code text-[11px] font-semibold uppercase tracking-widest text-[#B83B20]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Trinity Hack Portal
                </span>
                <h1 className="font-display text-2xl sm:text-[1.75rem] font-bold text-[#171412] leading-tight mt-2">
                  Access Your Workspace
                </h1>
                <p className="text-xs text-[#635B52] leading-relaxed mt-1.5">
                  {INSTITUTION_INFO.name} (Autonomous), Peddapalli
                </p>
              </div>

              <div className="space-y-3">
                <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] p-3.5 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] text-[#E85D3F] flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#171412]">Team Leaders</div>
                    <p className="text-[11px] text-[#635B52] mt-0.5 leading-relaxed">
                      Manage your 6-member roster and submit Idea PPTX &amp; PDF.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] p-3.5 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#E9F3EF] border border-[#CBE2D8] text-[#2A6F5B] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#171412]">SPOCs &amp; Co-ordinators</div>
                    <p className="text-[11px] text-[#635B52] mt-0.5 leading-relaxed">
                      Review teams, problem statements, inquiries &amp; portal content.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E4DDD0] space-y-3">
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] p-3 flex items-center justify-between gap-2 shadow-2xs">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#171412] whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-[#2A6F5B]" />
                  New Team Leader?
                </span>
                <a
                  href="#register"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-[11px] font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  Register Team &rarr;
                </a>
              </div>
              <div className="text-[11px] text-[#635B52]">
                Need roster verification?{' '}
                <a href="#spoc" className="font-semibold text-[#B83B20] hover:underline">
                  Know Your SPOC &rarr;
                </a>
              </div>
            </div>
          </div>

          {/* Right Clean Form Panel */}
          <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-center space-y-5 bg-[#FFFDF9]">
            <div>
              <h2 className="font-display text-xl font-bold text-[#171412]">
                Welcome back
              </h2>
              <p className="text-xs text-[#635B52] mt-0.5">
                Choose your role below and sign in with your registered credentials.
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
          </div>
        </div>
      </div>
    </section>
  );
};
