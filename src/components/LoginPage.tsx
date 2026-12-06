import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { INSTITUTION_INFO } from '../data/hackathonData';

type LoginRole = 'Team Leader' | 'Institute SPOC' | 'Jury Panel';

export const LoginPage: React.FC = () => {
  const [role, setRole] = useState<LoginRole>('Team Leader');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signedIn, setSignedIn] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    setSignedIn(true);
  };

  return (
    <section
      id="login"
      className="py-16 lg:py-24 bg-[#F9F6F0] text-[#171412] min-h-[75vh] flex items-center"
    >
      <div className="max-w-md mx-auto w-full px-4 sm:px-6">
        <div className="paper-card rounded-3xl p-6 sm:p-8 shadow-md space-y-6">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 font-mono-code text-[11px] font-semibold uppercase tracking-widest text-[#B83B20]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Trinity Hack 2.0 Portal
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171412]">
              Sign in to Portal
            </h1>
            <p className="text-xs text-[#635B52]">
              {INSTITUTION_INFO.name} (Autonomous), Peddapalli
            </p>
          </div>

          {/* Role Selector */}
          <div className="grid grid-cols-3 gap-1.5 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl">
            {(['Team Leader', 'Institute SPOC', 'Jury Panel'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRole(r);
                  setSignedIn(false);
                }}
                className={`py-2 px-2 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                  role === r
                    ? 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                    : 'text-[#635B52] hover:text-[#171412]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          {signedIn ? (
            <div className="rounded-2xl bg-[#E9F3EF] border border-[#CBE2D8] p-6 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-[#2A6F5B] mx-auto" />
              <h2 className="font-display font-bold text-lg text-[#171412]">
                Signed in as {role}
              </h2>
              <p className="text-xs text-[#215747]">
                Authenticated for <strong className="font-semibold">{email}</strong>. Portal
                submissions open on 15 December 2026.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-2">
                <a
                  href="#problems"
                  className="px-4 py-2 rounded-xl bg-[#171412] text-[#FFFDF9] text-xs font-semibold hover:bg-[#2C2622]"
                >
                  Browse Problems
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSignedIn(false);
                    setPassword('');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#FFFDF9] border border-[#CBE2D8] text-[#215747] text-xs font-semibold cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#171412] mb-1.5"
                >
                  {role === 'Team Leader' ? 'Team Leader Email / ID' : `${role} Email`}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@tcek.ac.in"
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
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] font-semibold text-sm transition-colors cursor-pointer shadow-xs"
              >
                Login as {role}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-[#EFE9DE] text-center text-xs text-[#635B52]">
            Need roster verification?{' '}
            <a href="#spoc" className="font-semibold text-[#B83B20] hover:underline">
              Contact Know Your SPOC &rarr;
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
