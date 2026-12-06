import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Globe,
  Mail,
  MapPin,
  Phone,
  Send,
} from 'lucide-react';
import { INSTITUTION_INFO } from '../data/hackathonData';
import { submitPublicInquiry } from '../lib/api';
import { CustomSelect } from './CustomSelect';

const INQUIRY_TOPICS = [
  'Team Registration',
  'Problem Statement',
  'SPOC Verification',
  '24h Finale Logistics',
];

export const ContactSection: React.FC = () => {
  const [formState, setFormState] = useState({
    name: '',
    email: '',
    role: 'Student Participant / Team Leader',
    topic: INQUIRY_TOPICS[0],
    message: '',
  });
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard fallback ignored if unavailable
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim() || !formState.email.trim() || !formState.message.trim()) {
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await submitPublicInquiry(formState);
      setTicketId(res.ticketId);
      setFormState({
        name: '',
        email: '',
        role: 'Student Participant / Team Leader',
        topic: INQUIRY_TOPICS[0],
        message: '',
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="contact"
      className="pt-8 pb-14 lg:pt-10 lg:pb-16 bg-[#F9F6F0] text-[#171412] min-h-[75vh]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
              08 / Contact Us
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
              Support &amp; Assistance Desk
            </h1>
            <p className="text-[#635B52] mt-3 text-base leading-relaxed">
              Need help with team registration, domain selection, or 24-hour Grand Finale
              logistics? Reach out directly to the Trinity Hack 2.0 Secretariat at Peddapalli.
            </p>
          </div>
          <span className="font-mono-code text-[11px] font-semibold text-[#635B52] bg-[#FFFDF9] border border-[#E4DDD0] px-4 py-2 rounded-full self-start lg:self-auto">
            {INSTITUTION_INFO.codes}
          </span>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left: Obsidian Institutional Contact Card + Campus Desk */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-3xl bg-[#171412] text-[#F9F6F0] p-6 sm:p-7 space-y-6 shadow-md">
              <div>
                <span className="font-mono-code text-[10px] font-semibold uppercase tracking-widest text-[#F5BD6E]">
                  Institutional Secretariat
                </span>
                <h2 className="font-display font-bold text-xl text-[#FFFDF9] mt-1">
                  {INSTITUTION_INFO.name}
                </h2>
                <p className="text-xs text-[#A39A8E] mt-1">{INSTITUTION_INFO.subtitle}</p>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#2C2622]">
                {/* Email with Copy */}
                <div className="rounded-xl bg-[#1F1C19] border border-[#2C2622] px-4 py-3 flex items-center justify-between gap-3">
                  <a
                    href={`mailto:${INSTITUTION_INFO.email}`}
                    className="flex items-center gap-2.5 text-sm font-medium text-[#FFFDF9] hover:text-[#F5BD6E] truncate"
                  >
                    <Mail className="w-4 h-4 text-[#E85D3F] shrink-0" />
                    <span className="truncate">{INSTITUTION_INFO.email}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy('email', INSTITUTION_INFO.email)}
                    className="text-[#A39A8E] hover:text-[#FFFDF9] shrink-0 cursor-pointer"
                    aria-label="Copy official email"
                  >
                    {copiedKey === 'email' ? (
                      <Check className="w-4 h-4 text-[#7AD3B5]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Phones with Copy */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {INSTITUTION_INFO.phones.map((ph) => (
                    <div
                      key={ph}
                      className="rounded-xl bg-[#1F1C19] border border-[#2C2622] px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <a
                        href={`tel:+91${ph}`}
                        className="flex items-center gap-2 text-xs font-semibold text-[#FFFDF9] hover:text-[#F5BD6E]"
                      >
                        <Phone className="w-3.5 h-3.5 text-[#7AD3B5] shrink-0" />
                        <span>+91 {ph}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopy(ph, ph)}
                        className="text-[#A39A8E] hover:text-[#FFFDF9] shrink-0 cursor-pointer"
                        aria-label={`Copy phone ${ph}`}
                      >
                        {copiedKey === ph ? (
                          <Check className="w-3.5 h-3.5 text-[#7AD3B5]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>

                {/* Address */}
                <div className="rounded-xl bg-[#1F1C19] border border-[#2C2622] px-4 py-3 flex items-start gap-2.5 text-xs text-[#D8D0C5]">
                  <MapPin className="w-4 h-4 text-[#E85D3F] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{INSTITUTION_INFO.address}</span>
                </div>

                {/* Website */}
                <a
                  href={INSTITUTION_INFO.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl bg-[#1F1C19] border border-[#2C2622] px-4 py-3 flex items-center justify-between text-xs font-semibold text-[#9AB8FF] hover:text-[#FFFDF9] transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    www.tcek.ac.in
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Campus Office Hours + Self-Service Links */}
            <div className="paper-card rounded-2xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#E9F3EF] border border-[#CBE2D8] flex items-center justify-center text-[#2A6F5B] shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#171412]">Campus Helpdesk Hours</div>
                  <p className="text-xs text-[#635B52] mt-0.5">
                    Mon&ndash;Sat, 9:30 AM &ndash; 4:30 PM &bull; R&amp;D Cell &amp; Admin Block
                  </p>
                </div>
              </div>
              <div className="pt-3 border-t border-[#EFE9DE] flex flex-wrap gap-2">
                <a
                  href="#spoc"
                  className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412]"
                >
                  Know Your SPOC &rarr;
                </a>
                <a
                  href="#faqs"
                  className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412]"
                >
                  Browse FAQs &rarr;
                </a>
              </div>
            </div>
          </div>

          {/* Right: Interactive Inquiry Form with Topic Chips */}
          <div className="lg:col-span-7">
            <div className="paper-card rounded-3xl p-6 sm:p-8 shadow-sm">
              <h2 className="font-display font-bold text-xl text-[#171412] mb-1">
                Send an Inquiry
              </h2>
              <p className="text-xs text-[#635B52] mb-6">
                Select a topic and submit your message. Our R&amp;D &amp; Registration desk responds
                within 24 hours.
              </p>

              {ticketId ? (
                <div className="rounded-2xl bg-[#E9F3EF] border border-[#CBE2D8] p-7 text-center space-y-3">
                  <CheckCircle2 className="w-11 h-11 text-[#2A6F5B] mx-auto" />
                  <div className="font-mono-code text-xs font-bold text-[#215747] bg-[#FFFDF9] border border-[#CBE2D8] px-3 py-1 rounded-full inline-block">
                    Ref: {ticketId}
                  </div>
                  <h3 className="font-display font-bold text-[#171412] text-lg">
                    Support Ticket Recorded
                  </h3>
                  <p className="text-sm text-[#215747] max-w-md mx-auto">
                    Thank you for reaching out. The Trinity Hack 2.0 Secretariat at Peddapalli will
                    respond to your institutional email shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTicketId(null)}
                    className="mt-2 inline-flex px-5 py-2.5 rounded-full bg-[#2A6F5B] text-[#FFFDF9] text-xs font-semibold hover:bg-[#215747] cursor-pointer"
                  >
                    Submit Another Query
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Topic Quick Chips */}
                  <div>
                    <span className="block text-xs font-semibold text-[#171412] mb-2">
                      Inquiry Topic
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {INQUIRY_TOPICS.map((topic) => {
                        const selected = formState.topic === topic;
                        return (
                          <button
                            key={topic}
                            type="button"
                            onClick={() => setFormState((s) => ({ ...s, topic }))}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                              selected
                                ? 'bg-[#171412] border-[#171412] text-[#FFFDF9]'
                                : 'bg-[#FAF7F2] border-[#E4DDD0] text-[#635B52] hover:border-[#CFC5B4]'
                            }`}
                          >
                            {topic}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="contact-name"
                        className="block text-xs font-semibold text-[#171412] mb-1.5"
                      >
                        Full Name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={formState.name}
                        onChange={(e) =>
                          setFormState((s) => ({ ...s, name: e.target.value }))
                        }
                        placeholder="Aarav Sharma"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="contact-email"
                        className="block text-xs font-semibold text-[#171412] mb-1.5"
                      >
                        Institutional Email
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={formState.email}
                        onChange={(e) =>
                          setFormState((s) => ({ ...s, email: e.target.value }))
                        }
                        placeholder="student@institute.edu.in"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#171412] mb-1.5">
                      I am a
                    </span>
                    <CustomSelect
                      ariaLabel="I am a"
                      value={formState.role}
                      onChange={(val) => setFormState((s) => ({ ...s, role: val }))}
                      options={[
                        {
                          value: 'Student Participant / Team Leader',
                          label: 'Student Participant / Team Leader',
                        },
                        {
                          value: 'Faculty Coordinator / SPOC',
                          label: 'Faculty Coordinator / SPOC',
                        },
                        {
                          value: 'Jury Member / Industry Mentor',
                          label: 'Jury Member / Industry Mentor',
                        },
                        {
                          value: 'Other Inquiry',
                          label: 'Other Inquiry',
                        },
                      ]}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contact-message"
                      className="block text-xs font-semibold text-[#171412] mb-1.5"
                    >
                      Message or Query
                    </label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      required
                      value={formState.message}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, message: e.target.value }))
                      }
                      placeholder="Describe your question regarding registration, problem statements, or the 24-hour finale..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                    />
                  </div>

                  {submitError && (
                    <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-3.5 py-2.5 text-xs font-semibold text-[#B83B20]">
                      {submitError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] disabled:opacity-60 text-[#FFFDF9] font-semibold text-sm transition-colors cursor-pointer shadow-xs"
                  >
                    <Send className="w-4 h-4" />
                    {submitting ? 'Submitting...' : 'Submit Inquiry'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
