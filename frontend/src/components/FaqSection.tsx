import React, { useState } from 'react';
import { ArrowRight, ChevronDown, HelpCircle } from 'lucide-react';
import { FAQS } from '../data/hackathonData';
import { FaqItem } from '../types/hackathon';

const FAQ_CATEGORIES: Array<'All' | FaqItem['category']> = [
  'All',
  'Participation',
  'Registration',
  'Submission',
  'SIH Alignment',
];

export const FaqSection: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<'All' | FaqItem['category']>('All');
  const [openId, setOpenId] = useState<string | null>(FAQS[0].id);

  const visibleFaqs =
    activeCategory === 'All' ? FAQS : FAQS.filter((f) => f.category === activeCategory);

  return (
    <section
      id="faqs"
      className="pt-10 pb-14 lg:pt-12 lg:pb-16 bg-[#F4EFE6] text-[#171412] border-b border-[#E4DDD0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Sticky Editorial Intro + Category Filter */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
                <HelpCircle className="w-3.5 h-3.5" />
                07 / FAQs
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
                Frequently Asked Questions
              </h2>
              <p className="text-[#635B52] mt-3 text-base leading-relaxed">
                Everything you need to know about team eligibility, SPOC verification, idea
                submissions, and SIH 2026 nomination rules.
              </p>
            </div>

            {/* Category Pills */}
            <div className="flex flex-wrap gap-2">
              {FAQ_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                      : 'bg-[#FFFDF9] text-[#635B52] border border-[#E4DDD0] hover:text-[#171412]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="paper-card rounded-2xl p-5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-[#171412]">Still have questions?</div>
                <p className="text-xs text-[#635B52] mt-0.5">
                  Reach out directly to our student operations desk.
                </p>
              </div>
              <a
                href="#contact"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold shrink-0 transition-colors"
              >
                Contact
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Right Accordion List */}
          <div className="lg:col-span-7 space-y-3">
            {visibleFaqs.map((faq) => {
              const isOpen = openId === faq.id;
              return (
                <div
                  key={faq.id}
                  className={`rounded-2xl border transition-all ${
                    isOpen
                      ? 'border-[#E85D3F]/50 bg-[#FFFDF9] shadow-xs'
                      : 'border-[#E4DDD0] bg-[#FAF7F2] hover:border-[#CFC5B4]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : faq.id)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <div>
                      <span className="font-mono-code text-[10px] font-bold text-[#B83B20] uppercase tracking-wider block mb-0.5">
                        {faq.category}
                      </span>
                      <span className="font-display font-bold text-[#171412] text-sm sm:text-base">
                        {faq.question}
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-[#8C8275] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#E85D3F]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-[#635B52] leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
