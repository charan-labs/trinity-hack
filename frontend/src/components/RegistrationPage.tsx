import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Building,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import { INSTITUTION_INFO } from '../data/hackathonData';
import {
  fetchRegistrationOptions,
  fetchSiteContent,
  registerTeam,
  RegistrationSettingsContent,
  RegistrationStatus,
} from '../lib/api';
import { CustomArrowRight } from './CustomArrows';
import { CustomSelect } from './CustomSelect';

type GenderOption = 'Male' | 'Female' | 'Other';
type RegistrationTypeOption = 'Student' | 'Other';
type ParticipationModeOption = 'Offline' | 'Online';

const OFFLINE_VENUE =
  'Trinity College of Engineering and Technology (Autonomous), Bandarikunta, Peddapalli - 505 172, Telangana, India';

interface RegistrationForm {
  teamName: string;
  fullName: string;
  gmail: string;
  gender: GenderOption;
  mobileNumber: string;
  password: string;
  registrationType: RegistrationTypeOption;
  participationMode: ParticipationModeOption;
  collegeName: string;
  courseType: string;
  departmentCode: string;
  roleDesignation: string;
  organizationName: string;
}

const LEADER_STEPS = [
  { num: '01', title: 'Register Team Leader', desc: 'Get your unique TCEK-TH Team ID instantly.' },
  { num: '02', title: 'Confirm 3–6 Members', desc: 'Single-team rule applies; roster locks after closing.' },
  { num: '03', title: 'Select Problem & Pitch', desc: 'Pick a domain challenge and prepare your 7-min pitch.' },
];

export const RegistrationPage: React.FC = () => {
  const [form, setForm] = useState<RegistrationForm>({
    teamName: '',
    fullName: '',
    gmail: '',
    gender: 'Male',
    mobileNumber: '',
    password: '',
    registrationType: 'Student',
    participationMode: 'Offline',
    collegeName: '',
    courseType: 'B.Tech',
    departmentCode: 'CSE',
    roleDesignation: '',
    organizationName: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedTeamId, setSubmittedTeamId] = useState<string | null>(null);
  const [submittedData, setSubmittedData] = useState<RegistrationForm | null>(null);
  const [courseOptions, setCourseOptions] = useState<string[]>([]);
  const [departmentOptions, setDepartmentOptions] = useState<string[]>([]);
  const [regStatus, setRegStatus] = useState<RegistrationStatus>('OPEN');
  const [regNote, setRegNote] = useState('');
  const [regStatusLoading, setRegStatusLoading] = useState(true);

  useEffect(() => {
    void fetchSiteContent<RegistrationSettingsContent>('REGISTRATION_SETTINGS')
      .then((res) => {
        if (res.found && res.content) {
          setRegStatus(res.content.status || 'OPEN');
          setRegNote(res.content.note || '');
        }
      })
      .catch(() => {
        // Default to OPEN if unavailable
      })
      .finally(() => setRegStatusLoading(false));
  }, []);

  useEffect(() => {
    void fetchRegistrationOptions()
      .then((res) => {
        const courses = res.courses.map((c) => c.value);
        const depts = res.departments.map((d) => d.value);
        setCourseOptions(courses);
        setForm((s) => ({
          ...s,
          courseType: courses.includes(s.courseType) ? s.courseType : (courses[0] || ''),
        }));
        setDepartmentOptions(depts);
        setForm((s) => ({
          ...s,
          departmentCode: depts.includes(s.departmentCode) ? s.departmentCode : (depts[0] || ''),
        }));
      })
      .catch(() => {
        setCourseOptions([]);
        setDepartmentOptions([]);
      });
  }, []);

  const [agreedPrivacy, setAgreedPrivacy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const teamName = form.teamName.trim();
    const fullName = form.fullName.trim();
    const gmail = form.gmail.trim();
    const mobile = form.mobileNumber.replace(/\D/g, '');

    if (!teamName || !fullName) {
      setError('Please enter both Team Name and Team Leader Full Name.');
      return;
    }
    if (!/^[^\s@]+@gmail\.com$/i.test(gmail)) {
      setError('Please enter a valid Gmail address (e.g., leader@gmail.com).');
      return;
    }
    if (!/^\d{10}$/.test(mobile)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (form.password !== confirmPassword) {
      setError('Portal Password and Confirm Portal Password do not match.');
      return;
    }
    if (!agreedPrivacy) {
      setError('Please agree to the Privacy Policy and Terms & Conditions to continue.');
      return;
    }

    if (form.registrationType === 'Student') {
      if (!form.collegeName.trim()) {
        setError('Please enter your College Name.');
        return;
      }
      if (!form.courseType || !form.departmentCode) {
        setError('Please select both Course Type and Department Code.');
        return;
      }
    } else {
      if (!form.roleDesignation.trim() || !form.organizationName.trim()) {
        setError('Please enter both Role / Designation and Organization / Institution Name.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const { teamId } = await registerTeam({
        teamName,
        fullName,
        gmail,
        gender: form.gender,
        mobileNumber: mobile,
        password: form.password,
        registrationType: form.registrationType,
        participationMode: form.participationMode,
        collegeName: form.registrationType === 'Student' ? form.collegeName.trim() : undefined,
        courseType: form.registrationType === 'Student' ? form.courseType : undefined,
        departmentCode: form.registrationType === 'Student' ? form.departmentCode : undefined,
        roleDesignation: form.registrationType === 'Other' ? form.roleDesignation.trim() : undefined,
        organizationName: form.registrationType === 'Other' ? form.organizationName.trim() : undefined,
      });

      setSubmittedTeamId(teamId);
      setSubmittedData({
        ...form,
        teamName,
        fullName,
        gmail,
        mobileNumber: mobile,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save registration.';
      setError(`Registration failed: ${msg}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmittedTeamId(null);
    setSubmittedData(null);
    setConfirmPassword('');
    setError(null);
    setForm({
      teamName: '',
      fullName: '',
      gmail: '',
      gender: 'Male',
      mobileNumber: '',
      password: '',
      registrationType: 'Student',
      participationMode: 'Offline',
      collegeName: '',
      courseType: 'B.Tech',
      departmentCode: 'CSE',
      roleDesignation: '',
      organizationName: '',
    });
  };

  return (
    <section
      id="register"
      className="pt-8 pb-14 lg:pt-10 lg:pb-16 bg-[#F9F6F0] text-[#171412] min-h-[75vh]"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Team Leader Registration
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
              Register Your TRINITY HACK Team
            </h1>
            <p className="text-sm sm:text-base text-[#635B52] mt-2.5">
              {INSTITUTION_INFO.name} (Autonomous), Peddapalli &bull; Multidisciplinary squads of
              3&ndash;6 members.
            </p>
          </div>
          <a
            href="#dashboard"
            className="font-mono-code text-xs font-semibold text-[#215747] bg-[#E9F3EF] hover:bg-[#D7ECE4] border border-[#CBE2D8] px-4 py-2 rounded-full self-start lg:self-auto transition-colors"
          >
            View Teams Dashboard &rarr;
          </a>
        </div>

        {/* 12-Column Split Layout */}
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left: Obsidian Leader Guide Card */}
          <div className="lg:col-span-5 rounded-3xl bg-[#171412] text-[#F9F6F0] p-6 sm:p-7 space-y-6 shadow-md">
            <div>
              <span className="font-mono-code text-[10px] font-semibold uppercase tracking-widest text-[#F5BD6E]">
                Registration Workflow
              </span>
              <h2 className="font-display font-bold text-xl text-[#FFFDF9] mt-1">
                What Happens Next
              </h2>
              <p className="text-xs text-[#A39A8E] mt-1 leading-relaxed">
                The Team Leader acts as the single point of contact for all submissions and jury
                communications.
              </p>
            </div>

            <div className="space-y-4 pt-2 border-t border-[#2C2622]">
              {LEADER_STEPS.map((st) => (
                <div key={st.num} className="flex items-start gap-3">
                  <span className="font-mono-code text-[11px] font-bold text-[#E85D3F] bg-[#2C2622] px-2.5 py-1 rounded-lg shrink-0">
                    {st.num}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[#FFFDF9]">{st.title}</div>
                    <p className="text-xs text-[#A39A8E] mt-0.5 leading-relaxed">{st.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[#2C2622] flex items-center justify-between text-xs">
              <span className="text-[#A39A8E]">Need SPOC assistance?</span>
              <a href="#spoc" className="font-semibold text-[#F5BD6E] hover:underline">
                Know Your SPOC &rarr;
              </a>
            </div>
          </div>

          {/* Right: Registration Form / Confirmation */}
          <div className="lg:col-span-7 paper-card rounded-3xl p-6 sm:p-8 shadow-sm">
            {regStatusLoading ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs text-[#635B52]">
                <Loader2 className="w-6 h-6 animate-spin text-[#E85D3F]" />
                <span>Checking registration status...</span>
              </div>
            ) : regStatus === 'UPCOMING' ? (
              <div className="text-center space-y-5 py-10 px-2">
                <div className="w-16 h-16 rounded-2xl bg-[#FFF5E6] border border-[#F3DEC0] flex items-center justify-center mx-auto">
                  <Clock className="w-8 h-8 text-[#9A5B13]" />
                </div>
                <div className="space-y-2 max-w-md mx-auto">
                  <span className="inline-block font-mono-code text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-[#FFF5E6] border border-[#F3DEC0] text-[#9A5B13]">
                    Upcoming Soon
                  </span>
                  <h3 className="font-display font-bold text-2xl text-[#171412]">
                    Team Registration Opening Soon
                  </h3>
                  <p className="text-sm text-[#635B52] leading-relaxed">
                    {regNote ||
                      'Team registration for TRINITY HACK 2026 will open shortly. Explore the problem statements and official guidelines in the meantime.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <a
                    href="#problem-statements"
                    className="group inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold transition-colors"
                  >
                    Explore Problem Statements
                    <CustomArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="#guidelines"
                    className="px-5 py-3 rounded-xl bg-[#FFFDF9] border border-[#DFD7C8] hover:bg-[#F2EDE4] text-[#171412] text-xs font-semibold transition-colors"
                  >
                    Read Guidelines
                  </a>
                </div>
              </div>
            ) : regStatus === 'CLOSED' ? (
              <div className="text-center space-y-5 py-10 px-2">
                <div className="w-16 h-16 rounded-2xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center mx-auto">
                  <Lock className="w-8 h-8 text-[#B83B20]" />
                </div>
                <div className="space-y-2 max-w-md mx-auto">
                  <span className="inline-block font-mono-code text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20]">
                    Registration Closed
                  </span>
                  <h3 className="font-display font-bold text-2xl text-[#171412]">
                    Team Registration Is Now Closed
                  </h3>
                  <p className="text-sm text-[#635B52] leading-relaxed">
                    {regNote ||
                      'New team registrations are closed for TRINITY HACK 2026. Already registered Team Leaders can sign in to manage their roster and submit solutions.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <a
                    href="#login"
                    className="group inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors"
                  >
                    Team Leader Login
                    <CustomArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="#home"
                    className="px-5 py-3 rounded-xl bg-[#FFFDF9] border border-[#DFD7C8] hover:bg-[#F2EDE4] text-[#171412] text-xs font-semibold transition-colors"
                  >
                    Back to Home
                  </a>
                </div>
              </div>
            ) : submittedTeamId && submittedData ? (
              <div className="space-y-6 text-center py-3">
                <CheckCircle2 className="w-12 h-12 text-[#2A6F5B] mx-auto" />
                <div className="space-y-1.5">
                  <span className="inline-block font-mono-code text-xs font-bold text-[#215747] bg-[#E9F3EF] border border-[#CBE2D8] px-3.5 py-1 rounded-full">
                    Team ID: {submittedTeamId}
                  </span>
                  <h2 className="font-display text-2xl font-bold text-[#171412] pt-1">
                    Team Leader Registered
                  </h2>
                  <p className="text-sm text-[#635B52]">
                    Saved to the TRINITY HACK database. Your team is now visible on the Dashboard.
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-5 text-left grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-[#8C8275] block">Team Name</span>
                    <span className="font-bold text-[#171412] text-sm">
                      {submittedData.teamName}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#8C8275] block">Team Leader Full Name</span>
                    <span className="font-bold text-[#171412] text-sm">
                      {submittedData.fullName}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#8C8275] block">Gmail</span>
                    <span className="font-semibold text-[#2B59C3]">{submittedData.gmail}</span>
                  </div>
                  <div>
                    <span className="text-[#8C8275] block">Gender</span>
                    <span className="font-semibold text-[#171412]">{submittedData.gender}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[#8C8275] block">Mobile Number</span>
                    <span className="font-mono-code font-semibold text-[#171412]">
                      +91 {submittedData.mobileNumber}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <a
                    href="#dashboard"
                    className="group inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold transition-colors"
                  >
                    View Teams Dashboard
                    <CustomArrowRight className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-5 py-3 rounded-xl bg-[#FFFDF9] border border-[#DFD7C8] hover:bg-[#F2EDE4] text-[#171412] text-xs font-semibold cursor-pointer"
                  >
                    Register Another Team
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {error && (
                  <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-4 py-3 text-xs font-semibold text-[#B83B20]">
                    {error}
                  </div>
                )}

                {/* Section 01: Team & Leader */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-1.5 border-b border-[#EFE9DE]">
                    <span className="font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FCEEE9] text-[#B83B20]">
                      01
                    </span>
                    <span className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                      Team &amp; Leader Identity
                    </span>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 items-end">
                    {/* Team Name */}
                    <div>
                      <label
                        htmlFor="reg-team-name"
                        className="block text-xs font-semibold text-[#171412] mb-1.5"
                      >
                        Team Name
                      </label>
                      <div className="relative">
                        <Users className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="reg-team-name"
                          type="text"
                          required
                          value={form.teamName}
                          onChange={(e) => setForm((s) => ({ ...s, teamName: e.target.value }))}
                          placeholder="e.g., Quantum Builders"
                          className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                        />
                      </div>
                    </div>

                    {/* Team Leader Full Name */}
                    <div>
                      <label
                        htmlFor="reg-full-name"
                        className="block text-xs font-semibold text-[#171412] mb-1.5"
                      >
                        Team Leader Full Name{' '}
                        <span className="text-[10px] font-normal text-[#635B52]">
                          (As per Aadhaar or ID proof)
                        </span>
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="reg-full-name"
                          type="text"
                          required
                          value={form.fullName}
                          onChange={(e) => setForm((s) => ({ ...s, fullName: e.target.value }))}
                          placeholder="e.g., Aarav Sharma"
                          className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Registration Type */}
                  <div>
                    <span className="block text-xs font-semibold text-[#171412] mb-1.5">
                      Registration Type
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F2EDE4] border border-[#E4DDD0]">
                      {(['Student', 'Other'] as const).map((rt) => {
                        const selected = form.registrationType === rt;
                        return (
                          <button
                            key={rt}
                            type="button"
                            onClick={() => setForm((s) => ({ ...s, registrationType: rt }))}
                            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                              selected
                                ? 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                                : 'text-[#635B52] hover:text-[#171412]'
                            }`}
                          >
                            {rt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Academic Institution / Organization Details */}
                  <div className="space-y-2.5">
                    <span className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                      {form.registrationType === 'Student'
                        ? 'Academic Institution'
                        : 'Organization Details'}
                    </span>

                    {form.registrationType === 'Student' ? (
                      <div className="space-y-4 rounded-2xl bg-[#FAF7F2]/60 border border-[#E4DDD0] p-4">
                        <div>
                          <label
                            htmlFor="reg-college"
                            className="block text-xs font-semibold text-[#171412] mb-1.5"
                          >
                            College Name
                          </label>
                          <div className="relative">
                            <GraduationCap className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              id="reg-college"
                              type="text"
                              required
                              value={form.collegeName}
                              onChange={(e) =>
                                setForm((s) => ({ ...s, collegeName: e.target.value }))
                              }
                              placeholder="e.g., Trinity College of Engineering and Technology"
                              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                            />
                          </div>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-4">
                          <CustomSelect
                            label="Course Type"
                            required
                            value={form.courseType}
                            onChange={(val) => setForm((s) => ({ ...s, courseType: val }))}
                            options={courseOptions.map((c) => ({ value: c, label: c }))}
                          />
                          <CustomSelect
                            label="Department Code"
                            required
                            value={form.departmentCode}
                            onChange={(val) => setForm((s) => ({ ...s, departmentCode: val }))}
                            options={departmentOptions.map((d) => ({ value: d, label: d }))}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid sm:grid-cols-2 gap-4 rounded-2xl bg-[#FAF7F2]/60 border border-[#E4DDD0] p-4">
                        <div>
                          <label
                            htmlFor="reg-role"
                            className="block text-xs font-semibold text-[#171412] mb-1.5"
                          >
                            Role / Designation
                          </label>
                          <div className="relative">
                            <Briefcase className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              id="reg-role"
                              type="text"
                              required
                              value={form.roleDesignation}
                              onChange={(e) =>
                                setForm((s) => ({ ...s, roleDesignation: e.target.value }))
                              }
                              placeholder="e.g., Faculty Mentor / Industry Lead"
                              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="reg-org"
                            className="block text-xs font-semibold text-[#171412] mb-1.5"
                          >
                            Organization / Institution Name
                          </label>
                          <div className="relative">
                            <Building className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              id="reg-org"
                              type="text"
                              required
                              value={form.organizationName}
                              onChange={(e) =>
                                setForm((s) => ({ ...s, organizationName: e.target.value }))
                              }
                              placeholder="e.g., Tech Corp / Research Lab"
                              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Gender + Participation Mode */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <span className="block text-xs font-semibold text-[#171412] mb-1.5">
                        Gender
                      </span>
                      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F2EDE4] border border-[#E4DDD0]">
                        {(['Male', 'Female', 'Other'] as const).map((g) => {
                          const selected = form.gender === g;
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setForm((s) => ({ ...s, gender: g }))}
                              className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                selected
                                  ? 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                                  : 'text-[#635B52] hover:text-[#171412]'
                              }`}
                            >
                              {g}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-[#171412] mb-1.5">
                        Participation Mode
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F2EDE4] border border-[#E4DDD0]">
                        {(['Offline', 'Online'] as const).map((mode) => {
                          const selected = form.participationMode === mode;
                          return (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setForm((s) => ({ ...s, participationMode: mode }))}
                              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                selected
                                  ? 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                                  : 'text-[#635B52] hover:text-[#171412]'
                              }`}
                            >
                              {mode}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {form.participationMode === 'Offline' && (
                    <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] px-3.5 py-2.5 flex items-start gap-2.5 text-xs">
                      <MapPin className="w-4 h-4 text-[#E85D3F] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#B83B20] block">
                          Offline Venue
                        </span>
                        <span className="text-[#171412] font-medium leading-snug">
                          {OFFLINE_VENUE}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Section 02: Contact & Portal Credentials */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-1.5 border-b border-[#EFE9DE]">
                    <span className="font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#E9F3EF] text-[#215747]">
                      02
                    </span>
                    <span className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                      Contact &amp; Portal Credentials
                    </span>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    {/* Gmail */}
                    <div>
                      <label
                        htmlFor="reg-gmail"
                        className="block text-xs font-semibold text-[#171412] mb-1.5"
                      >
                        Gmail Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="reg-gmail"
                          type="email"
                          required
                          value={form.gmail}
                          onChange={(e) => setForm((s) => ({ ...s, gmail: e.target.value }))}
                          placeholder="teamleader@gmail.com"
                          className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                        />
                      </div>
                    </div>

                    {/* Mobile Number with +91 prefix */}
                    <div>
                      <label
                        htmlFor="reg-mobile"
                        className="block text-xs font-semibold text-[#171412] mb-1.5"
                      >
                        Mobile Number
                      </label>
                      <div className="flex items-center rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] focus-within:ring-2 focus-within:ring-[#E85D3F]/25 focus-within:border-[#E85D3F] overflow-hidden">
                        <span className="pl-3 pr-2.5 py-2.5 text-xs font-mono-code font-semibold text-[#635B52] border-r border-[#E4DDD0] bg-[#F4EFE6] flex items-center gap-1 shrink-0">
                          <Phone className="w-3.5 h-3.5 text-[#8C8275]" />
                          +91
                        </span>
                        <input
                          id="reg-mobile"
                          type="tel"
                          required
                          maxLength={10}
                          value={form.mobileNumber}
                          onChange={(e) =>
                            setForm((s) => ({
                              ...s,
                              mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                            }))
                          }
                          placeholder="9876543210"
                          className="w-full px-3 py-2.5 text-sm bg-transparent text-[#171412] placeholder:text-[#8C8275] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Portal Password & Confirm Portal Password */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reg-password"
                        className="block text-xs font-semibold text-[#171412] mb-1.5"
                      >
                        Portal Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="reg-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={form.password}
                          onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))}
                          placeholder="Min 6 characters"
                          className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C8275] hover:text-[#171412] cursor-pointer"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-confirm-password"
                        className="block text-xs font-semibold text-[#171412] mb-1.5"
                      >
                        Confirm Portal Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="reg-confirm-password"
                          type={showConfirmPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className={`w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 ${
                            confirmPassword && confirmPassword !== form.password
                              ? 'border-[#E85D3F]'
                              : 'border-[#E4DDD0] focus:border-[#E85D3F]'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C8275] hover:text-[#171412] cursor-pointer"
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      {confirmPassword && confirmPassword !== form.password && (
                        <p className="mt-1.5 text-[11px] font-semibold text-[#B83B20]">
                          Portal Password and Confirm Portal Password must match.
                        </p>
                      )}
                      {confirmPassword &&
                        confirmPassword === form.password &&
                        form.password.length >= 6 && (
                          <p className="mt-1.5 text-[11px] font-semibold text-[#215747] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Passwords match
                          </p>
                        )}
                    </div>
                  </div>
                </div>

                {/* Privacy Policy Agreement Checkbox */}
                <label className="flex items-start gap-3 rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] px-4 py-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    required
                    checked={agreedPrivacy}
                    onChange={(e) => setAgreedPrivacy(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-[#E85D3F] cursor-pointer shrink-0"
                  />
                  <span className="text-xs text-[#4A433B] leading-relaxed">
                    I have read and agree to the{' '}
                    <a
                      href="#privacy"
                      className="font-semibold text-[#B83B20] hover:underline"
                    >
                      Privacy Policy
                    </a>{' '}
                    and{' '}
                    <a
                      href="#terms"
                      className="font-semibold text-[#B83B20] hover:underline"
                    >
                      Terms &amp; Conditions
                    </a>
                  </span>
                </label>

                <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#EFE9DE]">
                  <p className="text-xs text-[#635B52]">
                    Already registered?{' '}
                    <a href="#login" className="font-semibold text-[#B83B20] hover:underline">
                      Login to Portal &rarr;
                    </a>
                  </p>

                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      !agreedPrivacy ||
                      (confirmPassword.length > 0 && confirmPassword !== form.password)
                    }
                    className="group inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] disabled:opacity-60 text-[#FFFDF9] font-semibold text-sm transition-colors cursor-pointer shadow-xs"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving Registration...
                      </>
                    ) : (
                      <>
                        Complete Team Registration
                        <CustomArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
