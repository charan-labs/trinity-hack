import React, { useEffect, useState } from 'react';
import { Mail, Phone, Users } from 'lucide-react';
import { IMPLEMENTATION_TEAM } from '../data/hackathonData';
import { fetchSiteContent } from '../lib/api';
import { TeamMember } from '../types/hackathon';

const CATEGORIES: Array<'All' | TeamMember['category']> = [
  'All',
  'Leadership',
  'Technical',
  'Evaluation',
  'Operations',
];

const avatarColors = [
  'bg-[#FCEEE9] text-[#B83B20] border-[#F3D2C9]',
  'bg-[#E9F3EF] text-[#215747] border-[#CBE2D8]',
  'bg-[#EBF0FA] text-[#1E4193] border-[#D4DFEE]',
  'bg-[#FDF4E7] text-[#9A5212] border-[#F0D3B4]',
  'bg-[#F3E8FF] text-[#6D28D9] border-[#E4D0FA]',
  'bg-[#F2EDE4] text-[#171412] border-[#D8D0C5]',
];

export const TeamSection: React.FC = () => {
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(IMPLEMENTATION_TEAM);
  const [selectedCategory, setSelectedCategory] = useState<'All' | TeamMember['category']>('All');

  useEffect(() => {
    let active = true;
    void fetchSiteContent<TeamMember[]>('IMPLEMENTATION_TEAM')
      .then((res) => {
        if (active && res.found && Array.isArray(res.content)) {
          setTeamMembers(res.content);
        }
      })
      .catch(() => {
        // Fallback to static IMPLEMENTATION_TEAM
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered =
    selectedCategory === 'All'
      ? teamMembers
      : teamMembers.filter((m) => m.category === selectedCategory);

  return (
    <section
      id="team"
      className="pt-10 pb-14 lg:pt-12 lg:pb-16 bg-[#F9F6F0] text-[#171412] border-b border-[#E4DDD0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
              02 / Implementation Team
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
              Core Organizers &amp; Technical Committee
            </h2>
            <p className="text-[#635B52] mt-3 text-base leading-relaxed">
              Faculty leaders, systems architects, and student coordinators driving TRINITY HACK
              2026 from registration to SIH national nomination.
            </p>
          </div>

          {/* Category Filter */}
          <div className="flex flex-wrap gap-1.5 bg-[#FFFDF9] border border-[#E4DDD0] p-1.5 rounded-full self-start lg:self-auto">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                    : 'text-[#635B52] hover:text-[#171412]'
                }`}
              >
                {cat}
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="md:col-span-2 lg:col-span-3 p-8 text-center text-sm text-[#635B52]">
                No Implementation Team members found in this category.
              </div>
            )}
          </div>
        </div>

        {/* Unified Editorial Directory Grid */}
        <div className="paper-card rounded-3xl overflow-hidden divide-y divide-[#EFE9DE]">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#EFE9DE]">
            {filtered.map((member, index) => (
              <div
                key={member.id}
                className="p-6 flex flex-col justify-between hover:bg-[#FAF7F2]/80 transition-colors border-b border-[#EFE9DE] lg:border-b-0"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`w-11 h-11 rounded-xl border font-display font-bold text-sm flex items-center justify-center shrink-0 ${
                          avatarColors[index % avatarColors.length]
                        }`}
                      >
                        {member.initials}
                      </div>
                      <div>
                        <h3 className="font-display font-bold text-[#171412] text-base">
                          {member.name}
                        </h3>
                        <p className="text-xs font-semibold text-[#B83B20]">{member.role}</p>
                      </div>
                    </div>
                    <span className="font-mono-code text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#635B52] shrink-0">
                      {member.category}
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs text-[#635B52]">
                    <div className="flex items-center gap-1.5 font-medium text-[#171412]">
                      <Users className="w-3.5 h-3.5 text-[#8C8275] shrink-0" />
                      <span>
                        {member.designation} &bull; {member.department}
                      </span>
                    </div>
                    <p className="leading-relaxed">{member.responsibilities}</p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#EFE9DE] flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={`mailto:${member.email}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2B59C3] hover:text-[#1E4193] transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    {member.email}
                  </a>
                  {member.phone && (
                    <a
                      href={`tel:${member.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2A6F5B] hover:text-[#1F5344] transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      {member.phone}
                    </a>
                  )}
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="md:col-span-2 lg:col-span-3 p-8 text-center text-sm text-[#635B52]">
                No Implementation Team members found in this category.
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
