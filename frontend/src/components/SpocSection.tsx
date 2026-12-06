import React, { useEffect, useMemo, useState } from 'react';
import { Check, Clock, Copy, Mail, MapPin, Phone, Search, UserCheck } from 'lucide-react';
import { SPOC_DIRECTORY } from '../data/hackathonData';
import { fetchSiteContent } from '../lib/api';
import { SpocInfo } from '../types/hackathon';

export const SpocSection: React.FC = () => {
  const [spocs, setSpocs] = useState<SpocInfo[]>(SPOC_DIRECTORY);
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchSiteContent<SpocInfo[]>('SPOC_DIRECTORY')
      .then((res) => {
        if (active && res.found && Array.isArray(res.content)) {
          setSpocs(res.content);
        }
      })
      .catch(() => {
        // Fallback to static SPOC_DIRECTORY
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredSpocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return spocs;
    return spocs.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.institute.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.sihCode.toLowerCase().includes(q)
    );
  }, [query, spocs]);

  const handleCopyEmail = async (id: string, email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard API fallback ignored if unavailable
    }
  };

  return (
    <section
      id="spoc"
      className="pt-10 pb-14 lg:pt-12 lg:pb-16 bg-[#F4EFE6] text-[#171412] border-b border-[#E4DDD0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
              05 / Know Your SPOC
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
              Institute SPOCs &amp; Nodal Coordinators
            </h2>
            <p className="text-[#635B52] mt-3 text-base leading-relaxed">
              Your Single Point of Contact (SPOC) verifies team eligibility, approves problem
              selections, and submits official nominations to the SIH 2026 portal.
            </p>
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search institute, city, or SPOC..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-full bg-[#FFFDF9] border border-[#DFD7C8] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
            />
          </div>
        </div>

        {/* Compact 3-Step SPOC Verification Strip */}
        <div className="paper-card rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4 divide-y md:divide-y-0 md:divide-x divide-[#EFE9DE]">
          {[
            {
              step: '01',
              title: 'Locate Your Campus SPOC',
              desc: 'Find your institute coordinator below using your campus or SIH code.',
            },
            {
              step: '02',
              title: 'Submit Bonafide Roster',
              desc: 'Share your 6-member team details and institutional IDs for verification.',
            },
            {
              step: '03',
              title: 'Receive Team Endorsement',
              desc: 'SPOC unlocks your Team ID for Idea PPT upload and SIH nomination.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="pt-3 md:pt-0 md:pl-4 first:pt-0 first:md:pl-0 flex items-start gap-3"
            >
              <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2 py-1 rounded-md shrink-0">
                {item.step}
              </span>
              <div>
                <div className="text-xs font-bold text-[#171412]">{item.title}</div>
                <p className="text-xs text-[#635B52] mt-0.5 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
          {filteredSpocs.length === 0 && (
            <div className="md:col-span-2 paper-card rounded-2xl p-8 text-center text-sm text-[#635B52]">
              No matching Institute SPOCs or Nodal Coordinators found.
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredSpocs.map((spoc) => (
            <div key={spoc.id} className="paper-card paper-card-hover rounded-2xl p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] text-[#E85D3F] flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-lg text-[#171412]">{spoc.name}</h3>
                    <p className="text-xs font-semibold text-[#B83B20]">{spoc.designation}</p>
                    <p className="text-xs text-[#635B52] mt-0.5">
                      {spoc.institute} &bull; {spoc.department}
                    </p>
                  </div>
                </div>
                <span className="font-mono-code text-[11px] font-bold text-[#215747] bg-[#E9F3EF] border border-[#CBE2D8] px-2.5 py-1 rounded-md shrink-0">
                  {spoc.sihCode}
                </span>
              </div>

              <div className="mt-5 pt-4 border-t border-[#EFE9DE] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#635B52]">
                <div className="flex items-center justify-between gap-2 bg-[#FAF7F2] border border-[#E4DDD0] rounded-xl px-3 py-2">
                  <a
                    href={`mailto:${spoc.email}`}
                    className="flex items-center gap-2 hover:text-[#E85D3F] font-medium truncate text-[#171412]"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#E85D3F] shrink-0" />
                    <span className="truncate">{spoc.email}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyEmail(spoc.id, spoc.email)}
                    className="text-[#8C8275] hover:text-[#171412] shrink-0 cursor-pointer"
                    title="Copy email"
                    aria-label={`Copy ${spoc.name} email`}
                  >
                    {copiedId === spoc.id ? (
                      <Check className="w-3.5 h-3.5 text-[#2A6F5B]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <a
                  href={`tel:${spoc.phone.replace(/\s+/g, '')}`}
                  className="flex items-center gap-2 bg-[#FAF7F2] border border-[#E4DDD0] rounded-xl px-3 py-2 hover:text-[#E85D3F] font-medium text-[#171412]"
                >
                  <Phone className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0" />
                  <span>{spoc.phone}</span>
                </a>

                <div className="flex items-center gap-2 px-1">
                  <MapPin className="w-3.5 h-3.5 text-[#8C8275] shrink-0" />
                  <span>{spoc.city} Campus</span>
                </div>
                <div className="flex items-center gap-2 px-1">
                  <Clock className="w-3.5 h-3.5 text-[#8C8275] shrink-0" />
                  <span>{spoc.officeHours}</span>
                </div>
              </div>
            </div>
          ))}
          {filteredSpocs.length === 0 && (
            <div className="md:col-span-2 paper-card rounded-2xl p-8 text-center text-sm text-[#635B52]">
              No matching Institute SPOCs or Nodal Coordinators found.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
