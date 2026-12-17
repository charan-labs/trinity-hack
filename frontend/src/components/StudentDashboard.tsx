import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  FileUp,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { CustomSelect } from './CustomSelect';
import {
  addTeamMember,
  AuthUser,
  deleteTeamMember,
  fetchPublicProblemStatements,
  fetchRegistrationOptions,
  fetchSubmissionPdfBlob,
  fetchTeamProfile,
  fetchTeams,
  ProblemStatementRecord,
  ProjectSubmissionRecord,
  RegisteredTeam,
  saveProjectSubmission,
  TeamMemberInput,
  TeamMemberRecord,
  updateTeamMember,
} from '../lib/api';
import {
  countWords,
  EMPTY_IFT_ANSWERS,
  IFT_QUESTIONS,
  IftAnswersMap,
} from '../data/iftQuestions';

type StudentTab = 'team' | 'submission';

interface StudentDashboardProps {
  currentUser: AuthUser;
  onSignOut: () => void;
}

const EMPTY_MEMBER_FORM: TeamMemberInput = {
  fullName: '',
  rollNumber: '',
  email: '',
  phone: '',
  department: '',
  roleInTeam: 'Member',
};

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  currentUser,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<StudentTab>('team');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [team, setTeam] = useState<RegisteredTeam | null>(null);
  const [members, setMembers] = useState<TeamMemberRecord[]>([]);
  const [submission, setSubmission] = useState<ProjectSubmissionRecord | null>(null);

  // Member modal state
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMemberRecord | null>(null);
  const [memberForm, setMemberForm] = useState<TeamMemberInput>(EMPTY_MEMBER_FORM);
  const [memberModalError, setMemberModalError] = useState<string | null>(null);
  const [savingMember, setSavingMember] = useState(false);
  const [memberToDelete, setMemberToDelete] = useState<TeamMemberRecord | null>(null);
  const [deletingMember, setDeletingMember] = useState(false);

  // Project submission state
  const [publishedProblems, setPublishedProblems] = useState<ProblemStatementRecord[]>([]);
  const [psIdChars, setPsIdChars] = useState<string[]>(() => Array(11).fill(''));
  const psBoxRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [psLookupError, setPsLookupError] = useState<string | null>(null);
  const [selectedPsId, setSelectedPsId] = useState('');
  const [proposedSolution, setProposedSolution] = useState('');
  const [iftAnswers, setIftAnswers] = useState<IftAnswersMap>(EMPTY_IFT_ANSWERS);
  const [pdfFileName, setPdfFileName] = useState('');
  const [pdfBase64Data, setPdfBase64Data] = useState('');
  const [pdfFileSize, setPdfFileSize] = useState(0);
  const [savingSubmission, setSavingSubmission] = useState(false);
  const [submissionStep, setSubmissionStep] = useState<1 | 2 | 3 | 4>(1);
  const [iftGroup, setIftGroup] = useState<0 | 1 | 2 | 3 | 'all'>(0);
  const submissionTopRef = useRef<HTMLDivElement | null>(null);
  const scrollSubmissionToTop = useCallback(() => {
    requestAnimationFrame(() => {
      submissionTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }, []);
  const goToSubmissionStep = useCallback(
    (step: 1 | 2 | 3 | 4) => {
      setSubmissionStep(step);
      scrollSubmissionToTop();
    },
    [scrollSubmissionToTop],
  );
  const [roleOptions, setRoleOptions] = useState<string[]>([]);

  const loadStudentData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profile, psRes, regOpts] = await Promise.all([
        fetchTeamProfile(),
        fetchPublicProblemStatements().catch(() => ({
          items: [],
          total: 0,
          domains: [],
          categories: [],
        })),
        fetchRegistrationOptions().catch(() => ({
          courses: [],
          departments: [],
          teamRoles: [],
        })),
      ]);
      setTeam(profile.team);
      setMembers(Array.isArray(profile.members) ? profile.members : []);
      setSubmission(profile.submission);
      setPublishedProblems(Array.isArray(psRes.items) ? psRes.items : []);
      const roles = Array.isArray(regOpts.teamRoles)
        ? regOpts.teamRoles.map((r) => r.value).filter(Boolean)
        : [];
      setRoleOptions(roles);

      if (profile.submission) {
        setSelectedPsId(profile.submission.psId);
        const clean = profile.submission.psId
          .replace(/[^a-zA-Z0-9]/g, '')
          .toUpperCase()
          .slice(0, 11);
        setPsIdChars(Array.from({ length: 11 }, (_, i) => clean[i] || ''));
        setProposedSolution(profile.submission.proposedSolution);
        if (profile.submission.iftAnswers) {
          setIftAnswers({
            ...EMPTY_IFT_ANSWERS,
            ...profile.submission.iftAnswers,
          });
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load student dashboard.';
      if (msg.toLowerCase().includes('not found')) {
        try {
          const teams = await fetchTeams();
          if (teams[0]) setTeam(teams[0]);
        } catch {
          // Ignore fallback failure
        }
        setError(
          'Student Dashboard API routes are not loaded yet. Please restart the backend server (npm --prefix backend start) and refresh.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStudentData();
  }, [loadStudentData]);

  const selectedProblemObj = useMemo(
    () => publishedProblems.find((ps) => ps.psId === selectedPsId) ?? null,
    [publishedProblems, selectedPsId]
  );

  const setCharsFromPsId = (psId: string) => {
    const clean = psId
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 11);
    setPsIdChars(Array.from({ length: 11 }, (_, i) => clean[i] || ''));
  };

  const handlePsBoxChange = (idx: number, rawVal: string) => {
    const cleaned = rawVal.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (!cleaned) {
      setPsIdChars((prev) => {
        const next = [...prev];
        next[idx] = '';
        return next;
      });
      if (psLookupError) setPsLookupError(null);
      return;
    }

    if (cleaned.length > 1) {
      const startIdx = cleaned.length >= 8 ? 0 : idx;
      setPsIdChars((prev) => {
        const next = [...prev];
        for (let i = 0; i < cleaned.length && startIdx + i < 11; i++) {
          next[startIdx + i] = cleaned[i];
        }
        return next;
      });
      const focusIdx = Math.min(10, startIdx + cleaned.length);
      psBoxRefs.current[focusIdx]?.focus();
    } else {
      setPsIdChars((prev) => {
        const next = [...prev];
        next[idx] = cleaned;
        return next;
      });
      if (idx < 10) {
        psBoxRefs.current[idx + 1]?.focus();
      }
    }
    if (psLookupError) setPsLookupError(null);
  };

  const handlePsBoxKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSelectByPsId();
      return;
    }
    if (e.key === 'Backspace') {
      if (psIdChars[idx]) {
        e.preventDefault();
        setPsIdChars((prev) => {
          const next = [...prev];
          next[idx] = '';
          return next;
        });
      } else if (idx > 0) {
        e.preventDefault();
        setPsIdChars((prev) => {
          const next = [...prev];
          next[idx - 1] = '';
          return next;
        });
        psBoxRefs.current[idx - 1]?.focus();
      }
      if (psLookupError) setPsLookupError(null);
      return;
    }
    if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      psBoxRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 10) {
      e.preventDefault();
      psBoxRefs.current[idx + 1]?.focus();
    }
  };

  const handlePsBoxPaste = (idx: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData('text')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase();
    if (!pasted) return;
    const startIdx = pasted.length >= 8 ? 0 : idx;
    setPsIdChars((prev) => {
      const next = [...prev];
      for (let i = 0; i < pasted.length && startIdx + i < 11; i++) {
        next[startIdx + i] = pasted[i];
      }
      return next;
    });
    if (psLookupError) setPsLookupError(null);
    const focusIdx = Math.min(10, startIdx + pasted.length - 1);
    psBoxRefs.current[focusIdx]?.focus();
  };

  const handleSelectByPsId = () => {
    const joinedClean = psIdChars.join('').trim();
    if (!joinedClean) {
      setPsLookupError('Please enter a Problem Statement ID.');
      return;
    }

    const formattedFull =
      psIdChars.slice(0, 6).every(Boolean) &&
      psIdChars.slice(6, 8).every(Boolean) &&
      psIdChars.slice(8, 11).every(Boolean)
        ? `${psIdChars.slice(0, 6).join('')}-${psIdChars.slice(6, 8).join('')}-${psIdChars
            .slice(8, 11)
            .join('')}`
        : joinedClean;

    const numericOnly = /^\d+$/.test(joinedClean) ? joinedClean.padStart(3, '0') : null;
    const match =
      publishedProblems.find((ps) => ps.psId.toUpperCase() === formattedFull) ??
      publishedProblems.find(
        (ps) => ps.psId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() === joinedClean
      ) ??
      (numericOnly
        ? publishedProblems.find(
            (ps) =>
              ps.psId.toUpperCase().endsWith(`-${numericOnly}`) ||
              ps.psId.toUpperCase().endsWith(`-${joinedClean}`)
          )
        : undefined);

    if (!match) {
      setPsLookupError(`No published Problem Statement found for "${formattedFull}".`);
      return;
    }

    setSelectedPsId(match.psId);
    setCharsFromPsId(match.psId);
    setPsLookupError(null);
  };

  const openAddMember = () => {
    setEditingMember(null);
    setMemberForm(EMPTY_MEMBER_FORM);
    setMemberModalError(null);
    setMemberModalOpen(true);
  };

  const openEditMember = (m: TeamMemberRecord) => {
    setEditingMember(m);
    setMemberForm({
      fullName: m.fullName,
      rollNumber: m.rollNumber,
      email: m.email,
      phone: m.phone,
      department: m.department,
      roleInTeam: m.roleInTeam,
    });
    setMemberModalError(null);
    setMemberModalOpen(true);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setMemberModalError(null);
    setActionMsg(null);
    const cleanPhone = memberForm.phone.replace(/\D/g, '');
    if (cleanPhone && cleanPhone.length !== 10) {
      setMemberModalError('Phone number must be exactly 10 digits.');
      return;
    }
    setSavingMember(true);
    try {
      if (editingMember) {
        await updateTeamMember(editingMember.id, memberForm);
        setActionMsg(`Updated team member "${memberForm.fullName}".`);
      } else {
        await addTeamMember(memberForm);
        setActionMsg(`Added team member "${memberForm.fullName}".`);
      }
      setMemberModalOpen(false);
      setEditingMember(null);
      await loadStudentData();
    } catch (err) {
      setMemberModalError(err instanceof Error ? err.message : 'Unable to save team member.');
    } finally {
      setSavingMember(false);
    }
  };

  const handleDeleteMember = (m: TeamMemberRecord) => {
    setMemberToDelete(m);
  };

  const confirmDeleteMember = async () => {
    if (!memberToDelete) return;
    setDeletingMember(true);
    setActionMsg(null);
    setError(null);
    try {
      await deleteTeamMember(memberToDelete.id);
      setActionMsg(`Removed "${memberToDelete.fullName}" from your team.`);
      setMemberToDelete(null);
      await loadStudentData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove team member.');
      setMemberToDelete(null);
    } finally {
      setDeletingMember(false);
    }
  };

  const handlePdfSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (
      !file.name.toLowerCase().endsWith('.pdf') ||
      (file.type && file.type !== 'application/pdf')
    ) {
      setError('Only PDF (.pdf) files are accepted.');
      e.target.value = '';
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError('Project PDF must be 3 MB or smaller.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setPdfFileName(team ? `${team.teamId}.pdf` : file.name);
      setPdfFileSize(file.size);
      setPdfBase64Data(result);
    };
    reader.readAsDataURL(file);
  };

  const iftCompletedCount = useMemo(
    () =>
      IFT_QUESTIONS.filter((q) => {
        const w = countWords(iftAnswers[q.id] || '');
        return w >= q.minWords && w <= q.maxWords;
      }).length,
    [iftAnswers]
  );

  const handleSubmitProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (proposedSolution.trim().length < 300) {
      setError('Proposed solution must be at least 300 characters.');
      return;
    }
    for (const q of IFT_QUESTIONS) {
      const words = countWords(iftAnswers[q.id] || '');
      if (words < q.minWords || words > q.maxWords) {
        setError(
          `IFT Question ${q.number} (${q.title}) must be between ${q.minWords} and ${q.maxWords} words (currently ${words} words).`
        );
        return;
      }
    }
    setSavingSubmission(true);
    setError(null);
    setActionMsg(null);
    try {
      await saveProjectSubmission({
        psId: selectedPsId,
        proposedSolution,
        iftAnswers,
        pdfFilename: pdfFileName || undefined,
        pdfData: pdfBase64Data || undefined,
      });
      setPdfBase64Data('');
      setPdfFileName('');
      setPdfFileSize(0);
      setActionMsg('Project submission saved successfully.');
      await loadStudentData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save project submission.');
    } finally {
      setSavingSubmission(false);
    }
  };

  const handleViewUploadedPdf = async () => {
    try {
      const blob = await fetchSubmissionPdfBlob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open PDF.');
    }
  };

  const tabMeta: Record<StudentTab, { title: string; subtitle: string }> = {
    team: {
      title: 'Team Details',
      subtitle: 'View your registered team profile and manage team members.',
    },
    submission: {
      title: 'Project Submission',
      subtitle: 'Select a published Problem Statement, describe your solution, and upload your PDF.',
    },
  };

  return (
    <div
      id="dashboard"
      className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#F9F6F0] text-[#171412] flex flex-col lg:flex-row"
    >
      {/* Left Sidebar */}
      <aside className="lg:w-64 bg-[#F4EFE6] text-[#171412] border-b lg:border-b-0 lg:border-r border-[#E4DDD0] flex flex-col shrink-0">
        <div className="px-5 py-4 lg:h-19 border-b border-[#E4DDD0] flex items-center justify-between shrink-0">
          <a href="#home" className="inline-flex items-baseline gap-1.5">
            <span className="font-display font-extrabold text-lg tracking-[-0.03em] text-[#171412]">
              TRINITY
            </span>
            <span className="font-display font-extrabold text-lg italic text-[#E85D3F]">
              HACK
            </span>
          </a>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono-code text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FFFDF9] border border-[#E4DDD0] text-[#635B52]">
              Student
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FCEEE9] border border-[#F3D2C9] text-[11px] font-semibold text-[#B83B20] cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              Logout
            </button>
          </div>
        </div>

        <div className="px-4 py-3 lg:p-4 lg:flex-1 lg:overflow-y-auto space-y-2">
          <div className="hidden lg:block px-2.5 pt-1 font-mono-code text-[10px] font-bold uppercase tracking-widest text-[#8C8275]">
            Team Portal
          </div>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar" aria-label="Student Dashboard Navigation">
            <button
              type="button"
              onClick={() => setActiveTab('team')}
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                activeTab === 'team'
                  ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                  : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Users className={`w-4 h-4 ${activeTab === 'team' ? 'text-[#E85D3F]' : ''}`} />
                Team Details
              </span>
              <span
                className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                  activeTab === 'team'
                    ? 'bg-[#FCEEE9] text-[#B83B20]'
                    : 'bg-[#EFE9DE] text-[#635B52]'
                }`}
              >
                {1 + members.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('submission')}
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                activeTab === 'submission'
                  ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                  : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <FileText className={`w-4 h-4 ${activeTab === 'submission' ? 'text-[#E85D3F]' : ''}`} />
                Project Submission
              </span>
              <span
                className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                  submission
                    ? 'bg-[#E9F3EF] text-[#215747]'
                    : 'bg-[#EFE9DE] text-[#635B52]'
                }`}
              >
                {submission ? 'Done' : 'Open'}
              </span>
            </button>
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-[#E4DDD0] space-y-3 shrink-0">
          <a
            href="#home"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Website
          </a>
          <div className="paper-card rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#171412] truncate">
                  {currentUser.name}
                </div>
                <div className="text-[11px] font-mono-code text-[#8C8275] truncate">
                  {currentUser.teamId || currentUser.email}
                </div>
              </div>
              <span className="font-mono-code text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#E9F3EF] border border-[#CBE2D8] text-[#215747] shrink-0">
                LEADER
              </span>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412] cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 text-[#E85D3F]" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <div className="bg-[#FFFDF9]/90 backdrop-blur-md border-b border-[#E4DDD0] px-5 sm:px-8 py-4 lg:h-19 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#171412] tracking-tight leading-none">
                {tabMeta[activeTab].title}
              </h1>
              {team && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20] font-mono-code text-[10px] font-bold">
                  {team.teamId}
                </span>
              )}
            </div>
            <p className="text-xs text-[#635B52] mt-1">{tabMeta[activeTab].subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="#home"
              className="lg:hidden inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-xs font-semibold text-[#171412]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Home
            </a>
            <button
              type="button"
              onClick={() => void loadStudentData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412] cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {activeTab === 'team' && (
              <button
                type="button"
                disabled={members.length >= 5}
                onClick={openAddMember}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add Member
              </button>
            )}
          </div>
        </div>

        <div className="p-5 sm:p-8 space-y-6 flex-1 min-h-0 overflow-y-auto no-scrollbar">
          {error && (
            <div className="rounded-2xl bg-[#FCEEE9] border border-[#F3D2C9] p-4 text-xs font-semibold text-[#B83B20]">
              {error}
            </div>
          )}
          {actionMsg && (
            <div className="rounded-2xl bg-[#E9F3EF] border border-[#CBE2D8] p-4 text-xs font-semibold text-[#215747]">
              {actionMsg}
            </div>
          )}

          {loading ? (
            <div className="paper-card rounded-2xl p-12 text-center text-sm text-[#635B52] flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#E85D3F]" />
              Loading team workspace...
            </div>
          ) : !team ? (
            <div className="paper-card rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-[#171412]">
                Unable to load your team profile right now.
              </p>
              <button
                type="button"
                onClick={() => void loadStudentData()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry Loading Team
              </button>
            </div>
          ) : (
            <>
              {/* SECTION 1: TEAM DETAILS */}
              {activeTab === 'team' && team && (
                <div className="space-y-6">
                  {/* Existing Team Details Card */}
                  <div className="paper-card rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE9DE]">
                      <div>
                        <span className="font-mono-code text-[10px] font-bold uppercase tracking-widest text-[#B83B20]">
                          Registered Team Profile
                        </span>
                        <h2 className="font-display text-xl font-bold text-[#171412] mt-0.5">
                          {team.teamName}
                        </h2>
                      </div>
                      <span className="font-mono-code text-xs font-bold px-3 py-1 rounded-full bg-[#E9F3EF] border border-[#CBE2D8] text-[#215747]">
                        {1 + members.length} / 6 Members
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                        <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                          Team ID
                        </div>
                        <div className="font-mono-code font-bold text-[#B83B20] mt-1">
                          {team.teamId}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                        <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                          Team Leader
                        </div>
                        <div className="font-semibold text-[#171412] mt-1">{team.fullName}</div>
                      </div>
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                        <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                          Registered Gmail
                        </div>
                        <div className="font-semibold text-[#171412] mt-1 truncate">
                          {team.gmail}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                        <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                          Mobile Number
                        </div>
                        <div className="font-mono-code font-semibold text-[#171412] mt-1">
                          {team.mobileNumber}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Team Members Table */}
                  <div className="paper-card rounded-2xl overflow-hidden shadow-xs">
                    <div className="px-5 py-4 border-b border-[#E4DDD0] bg-[#FAF7F2]/70 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display font-bold text-base text-[#171412]">
                          Team Members ({members.length} / 5 added)
                        </h3>
                        <p className="text-xs text-[#635B52]">
                          Add and manage up to 5 additional members alongside the Team Leader.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={members.length >= 5}
                        onClick={openAddMember}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-40 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Member
                      </button>
                    </div>

                    {members.length === 0 ? (
                      <div className="p-10 text-center space-y-2">
                        <p className="text-sm text-[#635B52]">
                          No additional team members added yet.
                        </p>
                        <button
                          type="button"
                          onClick={openAddMember}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Add First Team Member
                        </button>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-180">
                          <thead>
                            <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                              <th className="py-3 px-4">Member Name</th>
                              <th className="py-3 px-4">Roll No.</th>
                              <th className="py-3 px-4">Department</th>
                              <th className="py-3 px-4">Contact</th>
                              <th className="py-3 px-4">Role</th>
                              <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EFE9DE] text-sm">
                            {members.map((m) => (
                              <tr key={m.id} className="hover:bg-[#FAF7F2]">
                                <td className="py-3.5 px-4 font-semibold text-[#171412]">
                                  {m.fullName}
                                </td>
                                <td className="py-3.5 px-4 font-mono-code text-xs text-[#635B52]">
                                  {m.rollNumber || '—'}
                                </td>
                                <td className="py-3.5 px-4 text-xs text-[#635B52]">
                                  {m.department || '—'}
                                </td>
                                <td className="py-3.5 px-4 text-xs text-[#635B52]">
                                  <div>{m.email || '—'}</div>
                                  {m.phone && (
                                    <div className="font-mono-code text-[11px] text-[#8C8275]">
                                      {m.phone}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3.5 px-4">
                                  <span className="font-mono-code text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#171412]">
                                    {m.roleInTeam}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 text-right">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => openEditMember(m)}
                                      className="p-1.5 rounded-lg text-[#171412] hover:bg-[#EFE9DE] cursor-pointer"
                                      title="Edit member"
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteMember(m)}
                                      className="p-1.5 rounded-lg text-[#B83B20] hover:bg-[#FCEEE9] cursor-pointer"
                                      title="Remove member"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SECTION 2: PROJECT SUBMISSION */}
              {activeTab === 'submission' && (
                <form onSubmit={handleSubmitProject} className="space-y-6">
                  {submission && (
                    <div className="paper-card rounded-2xl p-4 bg-[#E9F3EF]/60 border-[#CBE2D8] flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-[#2A6F5B] shrink-0" />
                        <div className="text-xs">
                          <div className="font-bold text-[#215747]">
                            Project Submitted ({submission.psId})
                          </div>
                          <div className="text-[#1F5444]">
                            Last updated: {new Date(submission.updatedAt).toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>
                      {submission.hasPdf && (
                        <button
                          type="button"
                          onClick={() => void handleViewUploadedPdf()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FFFDF9] border border-[#CBE2D8] text-xs font-semibold text-[#215747] hover:bg-[#E9F3EF] cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          View Uploaded PDF ({submission.pdfFilename})
                        </button>
                      )}
                    </div>
                  )}

                  <div ref={submissionTopRef} className="grid lg:grid-cols-12 gap-6 items-start scroll-mt-6">
                    {/* Left Column: Stepper + Active Step Workspace */}
                    <div className="lg:col-span-8 space-y-4">
                      {/* Clean Segmented Stepper */}
                      <div className="paper-card rounded-2xl p-1.5 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {(
                          [
                            {
                              step: 1 as const,
                              label: 'Problem',
                              done: Boolean(selectedPsId),
                            },
                            {
                              step: 2 as const,
                              label: 'Solution',
                              done: proposedSolution.trim().length >= 300,
                            },
                            {
                              step: 3 as const,
                              label: `IFT (${iftCompletedCount}/12)`,
                              done: iftCompletedCount === IFT_QUESTIONS.length,
                            },
                            {
                              step: 4 as const,
                              label: 'PDF & Submit',
                              done: Boolean(pdfBase64Data || submission?.hasPdf),
                            },
                          ]
                        ).map((item) => {
                          const active = submissionStep === item.step;
                          return (
                            <button
                              key={item.step}
                              type="button"
                              onClick={() => goToSubmissionStep(item.step)}
                              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#171412] text-[#FFFDF9] shadow-xs'
                                  : item.done
                                  ? 'bg-[#E9F3EF]/70 text-[#215747] hover:bg-[#E9F3EF]'
                                  : 'text-[#635B52] hover:bg-[#FAF7F2] hover:text-[#171412]'
                              }`}
                            >
                              <span
                                className={`w-5 h-5 rounded-full font-mono-code text-[10px] font-bold flex items-center justify-center shrink-0 ${
                                  active
                                    ? 'bg-[#E85D3F] text-[#FFFDF9]'
                                    : item.done
                                    ? 'bg-[#2A6F5B] text-[#FFFDF9]'
                                    : 'bg-[#EFE9DE] text-[#635B52]'
                                }`}
                              >
                                {item.done && !active ? '✓' : item.step}
                              </span>
                              <span className="truncate">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* STEP 1: Select Problem Statement */}
                      {submissionStep === 1 && (
                        <div className="paper-card rounded-2xl p-6 sm:p-7 space-y-5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <span className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#B83B20]">
                                Step 01 of 04
                              </span>
                              <h2 className="font-display font-bold text-lg text-[#171412] mt-0.5">
                                Select Problem Statement *
                              </h2>
                              <p className="text-xs text-[#635B52] mt-0.5">
                                Enter your published Problem Statement ID to link your team&apos;s challenge.
                              </p>
                            </div>
                            {selectedProblemObj && (
                              <span className="font-mono-code text-xs font-bold px-3 py-1 rounded-full bg-[#E9F3EF] border border-[#CBE2D8] text-[#215747]">
                                {selectedProblemObj.psId}
                              </span>
                            )}
                          </div>

                          <div className="space-y-2.5 pt-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                                Enter PS ID
                              </span>
                              <span className="font-mono-code text-[10px] text-[#8C8275]">
                                Format: TH2K26 - PS - 265
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                              <div className="flex items-center gap-1">
                                {[0, 1, 2, 3, 4, 5].map((idx) => (
                                  <input
                                    key={idx}
                                    ref={(el) => {
                                      psBoxRefs.current[idx] = el;
                                    }}
                                    type="text"
                                    inputMode="text"
                                    maxLength={1}
                                    aria-label={`PS ID character ${idx + 1}`}
                                    value={psIdChars[idx]}
                                    onChange={(e) => handlePsBoxChange(idx, e.target.value)}
                                    onKeyDown={(e) => handlePsBoxKeyDown(idx, e)}
                                    onPaste={(e) => handlePsBoxPaste(idx, e)}
                                    onFocus={(e) => e.target.select()}
                                    className="w-7 h-9 sm:w-9 sm:h-10 text-center font-mono-code text-xs sm:text-sm font-bold uppercase rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F] focus:bg-[#FFFDF9] focus:ring-2 focus:ring-[#E85D3F]/15 transition-all"
                                  />
                                ))}
                              </div>

                              <span className="font-mono-code font-bold text-sm text-[#8C8275] px-0.5">
                                -
                              </span>

                              <div className="flex items-center gap-1">
                                {[6, 7].map((idx) => (
                                  <input
                                    key={idx}
                                    ref={(el) => {
                                      psBoxRefs.current[idx] = el;
                                    }}
                                    type="text"
                                    inputMode="text"
                                    maxLength={1}
                                    aria-label={`PS ID character ${idx + 1}`}
                                    value={psIdChars[idx]}
                                    onChange={(e) => handlePsBoxChange(idx, e.target.value)}
                                    onKeyDown={(e) => handlePsBoxKeyDown(idx, e)}
                                    onPaste={(e) => handlePsBoxPaste(idx, e)}
                                    onFocus={(e) => e.target.select()}
                                    className="w-7 h-9 sm:w-9 sm:h-10 text-center font-mono-code text-xs sm:text-sm font-bold uppercase rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F] focus:bg-[#FFFDF9] focus:ring-2 focus:ring-[#E85D3F]/15 transition-all"
                                  />
                                ))}
                              </div>

                              <span className="font-mono-code font-bold text-sm text-[#8C8275] px-0.5">
                                -
                              </span>

                              <div className="flex items-center gap-1">
                                {[8, 9, 10].map((idx) => (
                                  <input
                                    key={idx}
                                    ref={(el) => {
                                      psBoxRefs.current[idx] = el;
                                    }}
                                    type="text"
                                    inputMode="text"
                                    maxLength={1}
                                    aria-label={`PS ID character ${idx + 1}`}
                                    value={psIdChars[idx]}
                                    onChange={(e) => handlePsBoxChange(idx, e.target.value)}
                                    onKeyDown={(e) => handlePsBoxKeyDown(idx, e)}
                                    onPaste={(e) => handlePsBoxPaste(idx, e)}
                                    onFocus={(e) => e.target.select()}
                                    className="w-7 h-9 sm:w-9 sm:h-10 text-center font-mono-code text-xs sm:text-sm font-bold uppercase rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F] focus:bg-[#FFFDF9] focus:ring-2 focus:ring-[#E85D3F]/15 transition-all"
                                  />
                                ))}
                              </div>

                              <button
                                type="button"
                                onClick={handleSelectByPsId}
                                className="w-full sm:w-auto sm:ml-auto px-4 py-2.5 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                              >
                                Select Statement
                              </button>
                            </div>

                            {psLookupError && (
                              <p className="text-xs font-medium text-[#B83B20]">{psLookupError}</p>
                            )}
                          </div>

                          {selectedProblemObj && (
                            <div className="rounded-xl bg-[#E9F3EF]/55 border border-[#CBE2D8] p-4 flex items-start justify-between gap-3">
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono-code text-[11px] font-bold text-[#215747]">
                                    {selectedProblemObj.psId}
                                  </span>
                                  <span className="text-[11px] font-semibold text-[#2A6F5B]">
                                    {selectedProblemObj.domain}
                                  </span>
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FFFDF9] border border-[#CBE2D8] text-[#635B52]">
                                    {selectedProblemObj.category}
                                  </span>
                                </div>
                                <div className="font-semibold text-sm text-[#171412] leading-snug">
                                  {selectedProblemObj.title}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPsId('');
                                  setPsIdChars(Array(11).fill(''));
                                  setPsLookupError(null);
                                  psBoxRefs.current[0]?.focus();
                                }}
                                className="text-[11px] font-semibold text-[#635B52] hover:text-[#B83B20] px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] shrink-0 cursor-pointer"
                              >
                                Change
                              </button>
                            </div>
                          )}

                          {publishedProblems.length === 0 && (
                            <p className="text-xs text-[#8C8275] pt-1">
                              No Problem Statements have been published yet. Please check back once the organizing committee publishes them.
                            </p>
                          )}

                          <div className="flex justify-end pt-3 border-t border-[#EFE9DE]">
                            <button
                              type="button"
                              onClick={() => goToSubmissionStep(2)}
                              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer"
                            >
                              Next: Proposed Solution
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* STEP 2: Proposed Solution */}
                      {submissionStep === 2 && (
                        <div className="paper-card rounded-2xl p-6 sm:p-7 space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <span className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#B83B20]">
                                Step 02 of 04
                              </span>
                              <h2 className="font-display font-bold text-lg text-[#171412] mt-0.5">
                                Proposed Solution *
                              </h2>
                              <p className="text-xs text-[#635B52] mt-0.5">
                                Describe your technical architecture, workflow, tech stack, and expected impact. Direct typing only.
                              </p>
                            </div>
                            <span
                              className={`font-mono-code text-[11px] font-semibold px-3 py-1 rounded-full border shrink-0 ${
                                proposedSolution.trim().length >= 300
                                  ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                  : proposedSolution.trim().length > 0
                                  ? 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                                  : 'bg-[#FAF7F2] border-[#E4DDD0] text-[#635B52]'
                              }`}
                            >
                              {proposedSolution.trim().length} / 10000 (min 300)
                            </span>
                          </div>

                          <textarea
                            required
                            minLength={300}
                            maxLength={10000}
                            rows={9}
                            value={proposedSolution}
                            onChange={(e) => setProposedSolution(e.target.value)}
                            onCopy={(e) => e.preventDefault()}
                            onPaste={(e) => e.preventDefault()}
                            onCut={(e) => e.preventDefault()}
                            onContextMenu={(e) => e.preventDefault()}
                            onKeyDown={(e) => {
                              if (
                                (e.ctrlKey || e.metaKey) &&
                                ['c', 'v', 'x'].includes(e.key.toLowerCase())
                              ) {
                                e.preventDefault();
                              }
                            }}
                            placeholder="Describe your proposed technical solution, workflow, tech stack, and expected outcomes (minimum 300 characters)..."
                            className="w-full px-4 py-3 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F] focus:bg-[#FFFDF9] leading-relaxed transition-colors"
                          />

                          <div className="h-1.5 w-full rounded-full bg-[#EFE9DE] overflow-hidden">
                            <div
                              className={`h-full transition-all duration-200 ${
                                proposedSolution.trim().length >= 300
                                  ? 'bg-[#2A6F5B]'
                                  : 'bg-[#E85D3F]'
                              }`}
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round((proposedSolution.trim().length / 300) * 100)
                                )}%`,
                              }}
                            />
                          </div>

                          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#EFE9DE]">
                            <button
                              type="button"
                              onClick={() => goToSubmissionStep(1)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DE] border border-[#E4DDD0] text-[#171412] text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                              Back
                            </button>
                            <button
                              type="button"
                              onClick={() => goToSubmissionStep(3)}
                              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer"
                            >
                              Next: IFT 12 Questions
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* STEP 3: IFT Submission – 12 Questions */}
                      {submissionStep === 3 && (
                        <div className="paper-card rounded-2xl p-6 sm:p-7 space-y-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <span className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#B83B20]">
                                Step 03 of 04
                              </span>
                              <h2 className="font-display font-bold text-lg text-[#171412] mt-0.5">
                                IFT Submission &ndash; 12 Questions *
                              </h2>
                              <p className="text-xs text-[#635B52] mt-0.5">
                                Answer all 12 official IFT questions within the recommended word limits. Direct typing only (copy/paste disabled).
                              </p>
                            </div>
                            <span
                              className={`font-mono-code text-[11px] font-bold px-3 py-1 rounded-full border ${
                                iftCompletedCount === IFT_QUESTIONS.length
                                  ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                  : 'bg-[#FAF7F2] border-[#E4DDD0] text-[#635B52]'
                              }`}
                            >
                              {iftCompletedCount} / {IFT_QUESTIONS.length} Completed
                            </span>
                          </div>

                          {/* Question Group Filter */}
                          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0]">
                            {(
                              [
                                { id: 0 as const, label: 'Q1–Q3 · Problem & Idea' },
                                { id: 1 as const, label: 'Q4–Q6 · Execution' },
                                { id: 2 as const, label: 'Q7–Q9 · Impact & Team' },
                                { id: 3 as const, label: 'Q10–Q12 · Pitch' },
                                { id: 'all' as const, label: 'View All 12' },
                              ]
                            ).map((tab) => {
                              const active = iftGroup === tab.id;
                              return (
                                <button
                                  key={String(tab.id)}
                                  type="button"
                                  onClick={() => setIftGroup(tab.id)}
                                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                                    active
                                      ? 'bg-[#FFFDF9] text-[#171412] shadow-xs border border-[#E4DDD0]'
                                      : 'text-[#635B52] hover:text-[#171412]'
                                  }`}
                                >
                                  {tab.label}
                                </button>
                              );
                            })}
                          </div>

                          {/* Questions List */}
                          <div className="divide-y divide-[#EFE9DE]">
                            {(iftGroup === 'all'
                              ? IFT_QUESTIONS
                              : IFT_QUESTIONS.slice(iftGroup * 3, iftGroup * 3 + 3)
                            ).map((q) => {
                              const ans = iftAnswers[q.id] || '';
                              const words = countWords(ans);
                              const inRange = words >= q.minWords && words <= q.maxWords;
                              const overMax = words > q.maxWords;
                              const pct = Math.min(100, Math.round((words / q.maxWords) * 100));
                              return (
                                <div key={q.id} className="py-5 first:pt-1 last:pb-1 space-y-2.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                          inRange
                                            ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                            : overMax
                                            ? 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                                            : 'bg-[#FAF7F2] border-[#E4DDD0] text-[#635B52]'
                                        }`}
                                      >
                                        Q{String(q.number).padStart(2, '0')}
                                      </span>
                                      <span className="font-display font-bold text-sm text-[#171412]">
                                        {q.title}
                                      </span>
                                    </div>
                                    <span
                                      className={`font-mono-code text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                        inRange
                                          ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                          : overMax
                                          ? 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                                          : 'bg-[#FAF7F2] border-[#E4DDD0] text-[#635B52]'
                                      }`}
                                    >
                                      {words} / {q.minWords}&ndash;{q.maxWords} words
                                    </span>
                                  </div>

                                  <p className="text-xs text-[#4A433B] leading-relaxed">
                                    {q.question}
                                  </p>

                                  <textarea
                                    required
                                    rows={4}
                                    value={ans}
                                    onChange={(e) =>
                                      setIftAnswers((prev) => ({
                                        ...prev,
                                        [q.id]: e.target.value,
                                      }))
                                    }
                                    onCopy={(e) => e.preventDefault()}
                                    onPaste={(e) => e.preventDefault()}
                                    onCut={(e) => e.preventDefault()}
                                    onDrop={(e) => e.preventDefault()}
                                    onContextMenu={(e) => e.preventDefault()}
                                    onKeyDown={(e) => {
                                      if (
                                        (e.ctrlKey || e.metaKey) &&
                                        ['c', 'v', 'x'].includes(e.key.toLowerCase())
                                      ) {
                                        e.preventDefault();
                                      }
                                    }}
                                    placeholder={`Write your answer (${q.minWords}–${q.maxWords} words)...`}
                                    className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F] focus:bg-[#FFFDF9] leading-relaxed transition-colors"
                                  />

                                  <div className="h-1 w-full rounded-full bg-[#EFE9DE] overflow-hidden">
                                    <div
                                      className={`h-full transition-all duration-200 ${
                                        inRange
                                          ? 'bg-[#2A6F5B]'
                                          : overMax
                                          ? 'bg-[#B83B20]'
                                          : 'bg-[#E85D3F]'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFE9DE]">
                            <button
                              type="button"
                              onClick={() => {
                                if (typeof iftGroup === 'number' && iftGroup > 0) {
                                  setIftGroup((iftGroup - 1) as 0 | 1 | 2);
                                  scrollSubmissionToTop();
                                } else {
                                  goToSubmissionStep(2);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DE] border border-[#E4DDD0] text-[#171412] text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                              {typeof iftGroup === 'number' && iftGroup > 0 ? 'Previous 3' : 'Back'}
                            </button>

                            {typeof iftGroup === 'number' && iftGroup < 3 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setIftGroup((iftGroup + 1) as 1 | 2 | 3);
                                  scrollSubmissionToTop();
                                }}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer"
                              >
                                Next 3 Questions
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => goToSubmissionStep(4)}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer"
                              >
                                Next: Upload Project PDF
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* STEP 4: Upload Project PDF */}
                      {submissionStep === 4 && (
                        <div className="paper-card rounded-2xl p-6 sm:p-7 space-y-5">
                          <div>
                            <span className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#B83B20]">
                              Step 04 of 04
                            </span>
                            <h2 className="font-display font-bold text-lg text-[#171412] mt-0.5">
                              Upload Project PDF *
                            </h2>
                            <p className="text-xs text-[#635B52] mt-0.5">
                              PDF only (max 3 MB) &bull; Saved as{' '}
                              <span className="font-mono-code font-semibold text-[#171412]">
                                {team ? `${team.teamId}.pdf` : 'TEAM-ID.pdf'}
                              </span>
                            </p>
                          </div>

                          <label className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#DFD7C8] hover:border-[#E85D3F] bg-[#FAF7F2] p-10 text-center cursor-pointer transition-colors">
                            <div className="w-11 h-11 rounded-full bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center">
                              <FileUp className="w-5 h-5 text-[#E85D3F]" />
                            </div>
                            <div className="text-xs font-semibold text-[#171412]">
                              {pdfFileName
                                ? `${pdfFileName} (${(pdfFileSize / 1024).toFixed(1)} KB)`
                                : submission?.hasPdf
                                ? `Current: ${submission.pdfFilename} — Click to replace`
                                : 'Click to upload Project PDF'}
                            </div>
                            <span className="font-mono-code text-[10px] text-[#8C8275]">
                              .pdf only &bull; max 3 MB
                            </span>
                            <input
                              type="file"
                              accept=".pdf,application/pdf"
                              onChange={handlePdfSelect}
                              className="hidden"
                            />
                          </label>

                          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#EFE9DE]">
                            <button
                              type="button"
                              onClick={() => goToSubmissionStep(3)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DE] border border-[#E4DDD0] text-[#171412] text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                              Back to IFT Questions
                            </button>
                            <button
                              type="submit"
                              disabled={
                                savingSubmission ||
                                !selectedPsId ||
                                proposedSolution.trim().length < 300 ||
                                iftCompletedCount < IFT_QUESTIONS.length ||
                                (!pdfBase64Data && !submission?.hasPdf)
                              }
                              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 transition-colors"
                            >
                              {savingSubmission ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Send className="w-4 h-4" />
                              )}
                              {submission ? 'Update Project Submission' : 'Submit Project'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right Column: Sticky Submission Checklist */}
                    <div className="lg:col-span-4 lg:sticky lg:top-6 paper-card rounded-2xl p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display font-bold text-sm text-[#171412]">
                          Submission Checklist
                        </h3>
                        <span className="font-mono-code text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#FAF7F2] border border-[#E4DDD0] text-[#635B52]">
                          {[
                            Boolean(selectedPsId),
                            proposedSolution.trim().length >= 300,
                            iftCompletedCount === IFT_QUESTIONS.length,
                            Boolean(pdfBase64Data || submission?.hasPdf),
                          ].filter(Boolean).length}{' '}
                          / 4 Ready
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs">
                        {(
                          [
                            {
                              step: 1 as const,
                              done: Boolean(selectedPsId),
                              title: 'Problem Statement',
                              detail: selectedPsId || 'Not selected',
                            },
                            {
                              step: 2 as const,
                              done: proposedSolution.trim().length >= 300,
                              title: 'Proposed Solution',
                              detail: `${proposedSolution.trim().length} / 300+ chars`,
                            },
                            {
                              step: 3 as const,
                              done: iftCompletedCount === IFT_QUESTIONS.length,
                              title: 'IFT 12 Questions',
                              detail: `${iftCompletedCount} / ${IFT_QUESTIONS.length} in range`,
                            },
                            {
                              step: 4 as const,
                              done: Boolean(pdfBase64Data || submission?.hasPdf),
                              title: 'Project PDF',
                              detail:
                                pdfFileName ||
                                (submission?.hasPdf ? submission.pdfFilename : 'Max 3 MB'),
                            },
                          ]
                        ).map((item) => (
                          <button
                            key={item.step}
                            type="button"
                            onClick={() => setSubmissionStep(item.step)}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              submissionStep === item.step
                                ? 'bg-[#FAF7F2] border-[#171412]/25'
                                : 'bg-transparent border-transparent hover:bg-[#FAF7F2]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <CheckCircle2
                                className={`w-4 h-4 shrink-0 ${
                                  item.done ? 'text-[#2A6F5B]' : 'text-[#CFC5B4]'
                                }`}
                              />
                              <div className="min-w-0">
                                <div
                                  className={`font-medium truncate ${
                                    item.done ? 'text-[#171412]' : 'text-[#635B52]'
                                  }`}
                                >
                                  {item.title}
                                </div>
                                <div className="font-mono-code text-[10px] text-[#8C8275] truncate">
                                  {item.detail}
                                </div>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>

                      <button
                        type="submit"
                        disabled={
                          savingSubmission ||
                          !selectedPsId ||
                          proposedSolution.trim().length < 300 ||
                          iftCompletedCount < IFT_QUESTIONS.length ||
                          (!pdfBase64Data && !submission?.hasPdf)
                        }
                        className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        {savingSubmission ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        {submission ? 'Update Project Submission' : 'Submit Project'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add / Edit Team Member Modal */}
      {memberModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setMemberModalOpen(false)}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto no-scrollbar border border-[#DFD7C8] shadow-2xl p-6 sm:p-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EFE9DE]">
              <div>
                <h2 className="font-display text-xl font-bold text-[#171412]">
                  {editingMember ? 'Edit Team Member' : 'Add Team Member'}
                </h2>
                <p className="text-xs text-[#635B52] mt-0.5">
                  Enter the student&apos;s details for your team roster.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMemberModalOpen(false)}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#F4EFE6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="space-y-4">
              {memberModalError && (
                <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-3.5 py-2.5 text-xs font-semibold text-[#B83B20]">
                  {memberModalError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={memberForm.fullName}
                  onChange={(e) => setMemberForm((s) => ({ ...s, fullName: e.target.value }))}
                  placeholder="Student full name"
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] focus:outline-none focus:border-[#E85D3F]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                    Roll Number
                  </label>
                  <input
                    type="text"
                    value={memberForm.rollNumber}
                    onChange={(e) => setMemberForm((s) => ({ ...s, rollNumber: e.target.value }))}
                    placeholder="e.g. 23X51A0501"
                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] focus:outline-none focus:border-[#E85D3F]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                    Department
                  </label>
                  <input
                    type="text"
                    value={memberForm.department}
                    onChange={(e) => setMemberForm((s) => ({ ...s, department: e.target.value }))}
                    placeholder="e.g. CSE / ECE / AI&ML"
                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] focus:outline-none focus:border-[#E85D3F]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                    Email
                  </label>
                  <input
                    type="email"
                    value={memberForm.email}
                    onChange={(e) => setMemberForm((s) => ({ ...s, email: e.target.value }))}
                    placeholder="student@gmail.com"
                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] focus:outline-none focus:border-[#E85D3F]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="\d{10}"
                    value={memberForm.phone}
                    onChange={(e) =>
                      setMemberForm((s) => ({
                        ...s,
                        phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                      }))
                    }
                    placeholder="10-digit mobile number"
                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] focus:outline-none focus:border-[#E85D3F]"
                  />
                </div>
              </div>

              {roleOptions.length > 0 ? (
                <CustomSelect
                  label="Role in Team"
                  value={roleOptions.includes(memberForm.roleInTeam) ? memberForm.roleInTeam : roleOptions[0]}
                  onChange={(val) => setMemberForm((s) => ({ ...s, roleInTeam: val }))}
                  options={roleOptions.map((r) => ({ value: r, label: r }))}
                />
              ) : (
                <div className="space-y-1.5">
                  <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                    Role in Team
                  </label>
                  <div className="px-3.5 py-2 text-xs rounded-xl bg-[#F4EFE6] border border-[#E4DDD0] text-[#8C8275]">
                    No roles configured in Admin Dashboard yet.
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[#EFE9DE] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setMemberModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#635B52] hover:bg-[#F4EFE6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingMember ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  {editingMember ? 'Save Changes' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDeleteModal
        open={Boolean(memberToDelete)}
        title={`Remove "${memberToDelete?.fullName || ''}"?`}
        description="This member will be removed from your team roster."
        confirmLabel="Remove Member"
        loading={deletingMember}
        onCancel={() => setMemberToDelete(null)}
        onConfirm={() => void confirmDeleteMember()}
      />
    </div>
  );
};
