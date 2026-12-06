import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Archive,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Send,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { INSTITUTE_GUIDELINES, PPT_SLIDE_SPECS } from '../data/hackathonData';
import { AutocompleteInput } from './AutocompleteInput';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { CustomSelect } from './CustomSelect';
import { StudentDashboard } from './StudentDashboard';
import {
  AcademicOption,
  AuditLogEntry,
  AuthUser,
  bulkPublishProblemStatements,
  clearAuthToken,
  createAdminUser,
  createProblemStatement,
  createRegistrationOption,
  deleteAdminUser,
  deleteOfficialGuidelines,
  deleteOfficialIdeaPpt,
  deleteProblemStatement,
  deleteRegistrationOption,
  fetchAdminProblemStatements,
  fetchAdminUsers,
  fetchAuditLogs,
  fetchCurrentUser,
  fetchNextProblemStatementId,
  fetchOfficialGuidelinesInfo,
  fetchOfficialIdeaPptInfo,
  fetchRegistrationOptions,
  fetchSiteContent,
  fetchTeams,
  GuidelinesPageContent,
  IdeaPptPageContent,
  OfficialIdeaPptInfo,
  ProblemStatementCategory,
  ProblemStatementInput,
  ProblemStatementRecord,
  ProblemStatementStatus,
  RegisteredTeam,
  saveSiteContent,
  toggleProblemStatementStatus,
  updateAdminUserRole,
  updateProblemStatement,
  updateRegistrationOption,
  uploadOfficialGuidelines,
  uploadOfficialIdeaPpt,
} from '../lib/api';

type DashboardTab = 'teams' | 'problems' | 'options' | 'pptx' | 'admins' | 'audit';

const EMPTY_PS_FORM: ProblemStatementInput = {
  psId: '',
  title: '',
  description: '',
  domain: '',
  organization: '',
  category: 'Software',
  eligibility: '',
  attachmentUrl: '',
  attachmentName: '',
  status: 'DRAFT',
};

export const DashboardPage: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>('teams');

  const [teams, setTeams] = useState<RegisteredTeam[]>([]);
  const [loadingTeams, setLoadingTeams] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'All' | 'Male' | 'Female' | 'Other'>('All');

  const [adminUsers, setAdminUsers] = useState<AuthUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [newAdmin, setNewAdmin] = useState({
    name: '',
    email: '',
    password: '',
    role: 'ADMIN' as 'ADMIN' | 'SPOC' | 'USER',
  });
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminSearch, setAdminSearch] = useState('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Problem Statements Management state
  const [psItems, setPsItems] = useState<ProblemStatementRecord[]>([]);
  const [psStats, setPsStats] = useState({ total: 0, published: 0, draft: 0, archived: 0 });
  const [psDomains, setPsDomains] = useState<string[]>([]);
  const [psOrganizations, setPsOrganizations] = useState<string[]>([]);
  const [psTotal, setPsTotal] = useState(0);
  const [psPage, setPsPage] = useState(1);
  const [psTotalPages, setPsTotalPages] = useState(1);
  const [psPageSize, setPsPageSize] = useState(10);
  const [psSearch, setPsSearch] = useState('');
  const [psStatusFilter, setPsStatusFilter] = useState<'ALL' | ProblemStatementStatus>('ALL');
  const [psCategoryFilter, setPsCategoryFilter] = useState<'All' | ProblemStatementCategory>('All');
  const [psDomainFilter, setPsDomainFilter] = useState('All');
  const [psSort, setPsSort] = useState('updatedAt:desc');
  const [loadingProblems, setLoadingProblems] = useState(false);
  const [psModalOpen, setPsModalOpen] = useState(false);
  const [editingPs, setEditingPs] = useState<ProblemStatementRecord | null>(null);
  const [viewingPs, setViewingPs] = useState<ProblemStatementRecord | null>(null);
  const [psForm, setPsForm] = useState<ProblemStatementInput>(EMPTY_PS_FORM);
  const [psModalError, setPsModalError] = useState<string | null>(null);
  const [savingPs, setSavingPs] = useState(false);
  const [selectedPsIds, setSelectedPsIds] = useState<number[]>([]);
  const [confirmBulkPublishOpen, setConfirmBulkPublishOpen] = useState(false);
  const [bulkPublishing, setBulkPublishing] = useState(false);

  // Courses & Departments Management state
  const [courseOptions, setCourseOptions] = useState<AcademicOption[]>([]);
  const [departmentOptions, setDepartmentOptions] = useState<AcademicOption[]>([]);
  const [teamRoleOptions, setTeamRoleOptions] = useState<AcademicOption[]>([]);
  const [newCourseValue, setNewCourseValue] = useState('');
  const [newDeptValue, setNewDeptValue] = useState('');
  const [newRoleValue, setNewRoleValue] = useState('');
  const [editingOptionId, setEditingOptionId] = useState<number | null>(null);
  const [editingOptionValue, setEditingOptionValue] = useState('');
  const [ideaPptInfo, setIdeaPptInfo] = useState<OfficialIdeaPptInfo>({ available: false });
  const [uploadingIdeaPpt, setUploadingIdeaPpt] = useState(false);
  const [guidelinesInfo, setGuidelinesInfo] = useState<OfficialIdeaPptInfo>({ available: false });
  const [uploadingGuidelines, setUploadingGuidelines] = useState(false);

  const [ideaPptContent, setIdeaPptContent] = useState<IdeaPptPageContent>({
    title: 'Official Idea Presentation (PPT) Studio',
    subtitle:
      'Preview the mandatory 6-slide presentation format and download the official PowerPoint template for Round 1 screening.',
    templateBadge: 'TRINITY HACK 2026 • Official Template',
    slides: PPT_SLIDE_SPECS,
    rules: [
      { title: 'Max 6 Slides', desc: 'Keep your deck concise within the 6-slide presentation structure.' },
      {
        title: 'PDF Format ≤ 3 MB',
        desc: 'Export as PDF (max 3 MB) before uploading to the TRINITY HACK Student Dashboard.',
      },
      {
        title: 'PS ID on Slide 01',
        desc: 'Clearly display your Problem Statement ID (e.g., TH2K26-PS-001).',
      },
    ],
  });
  const [savingIdeaPptText, setSavingIdeaPptText] = useState(false);

  const [guidelinesContent, setGuidelinesContent] = useState<GuidelinesPageContent>({
    title: 'Guidelines for Institutes & Universities',
    subtitle:
      'Official institutional eligibility, team composition, SPOC verification, and intellectual property compliance norms for TRINITY HACK 2026.',
    normsBadge: 'TRINITY HACK 2.0',
    quickStats: [
      { value: '3–6 Members', label: 'Multidisciplinary Squad' },
      { value: '100–150', label: 'Planning Team Base' },
      { value: 'Top 20', label: '24h Offline Finalists' },
      { value: '100 Marks', label: 'Calibrated Jury Rubric' },
    ],
    sections: INSTITUTE_GUIDELINES,
  });
  const [savingGuidelinesText, setSavingGuidelinesText] = useState(false);

  const loadIdeaPptInfo = useCallback(async () => {
    try {
      const [ppt, guide, pptText, guideText] = await Promise.all([
        fetchOfficialIdeaPptInfo(),
        fetchOfficialGuidelinesInfo(),
        fetchSiteContent<IdeaPptPageContent>('IDEA_PPT_PAGE').catch(() => ({ found: false })),
        fetchSiteContent<GuidelinesPageContent>('GUIDELINES_PAGE').catch(() => ({ found: false })),
      ]);
      setIdeaPptInfo(ppt);
      setGuidelinesInfo(guide);
      if ('content' in pptText && pptText.found && pptText.content) {
        setIdeaPptContent(pptText.content);
      }
      if ('content' in guideText && guideText.found && guideText.content) {
        setGuidelinesContent(guideText.content);
      }
    } catch {
      // Ignore if backend not restarted yet
    }
  }, []);
  const [deleteTarget, setDeleteTarget] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);

  const loadRegistrationOptions = useCallback(async () => {
    try {
      const data = await fetchRegistrationOptions();
      setCourseOptions(Array.isArray(data.courses) ? data.courses : []);
      setDepartmentOptions(Array.isArray(data.departments) ? data.departments : []);
      setTeamRoleOptions(Array.isArray(data.teamRoles) ? data.teamRoles : []);
    } catch {
      // Ignore if backend not restarted yet
    }
  }, []);

  const loadProblemStatements = useCallback(async () => {
    setLoadingProblems(true);
    try {
      const [sortBy, sortOrder] = psSort.split(':') as [string, 'asc' | 'desc'];
      const data = await fetchAdminProblemStatements({
        search: psSearch,
        domain: psDomainFilter,
        category: psCategoryFilter,
        status: psStatusFilter,
        sortBy,
        sortOrder,
        page: psPage,
        pageSize: psPageSize,
      });
      const safeItems = Array.isArray(data.items) ? data.items : [];
      setPsItems(safeItems);
      setPsTotal(data.total ?? 0);
      setPsTotalPages(data.totalPages ?? 1);
      setPsStats({
        total: data.stats?.total ?? 0,
        published: data.stats?.published ?? 0,
        draft: data.stats?.draft ?? 0,
        archived: data.stats?.archived ?? 0,
      });
      setPsDomains(Array.isArray(data.domains) ? data.domains : []);
      setPsOrganizations(Array.isArray(data.organizations) ? data.organizations : []);
      setSelectedPsIds((prev) => prev.filter((id) => safeItems.some((item) => item.id === id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load problem statements.');
    } finally {
      setLoadingProblems(false);
    }
  }, [psSearch, psDomainFilter, psCategoryFilter, psStatusFilter, psSort, psPage, psPageSize]);

  const loadAll = useCallback(async () => {
    setLoadingTeams(true);
    setError(null);
    try {
      const me = await fetchCurrentUser();
      setCurrentUser(me);
      if (!me) {
        setTeams([]);
        setAdminUsers([]);
        setAuditLogs([]);
        return;
      }

      const teamList = await fetchTeams();
      setTeams(teamList);

      if (me.role === 'DEVELOPER' || me.role === 'ADMIN') {
        const [users] = await Promise.all([
          fetchAdminUsers(),
          loadProblemStatements(),
          loadRegistrationOptions(),
          loadIdeaPptInfo(),
        ]);
        setAdminUsers(users);
      }
      if (me.role === 'DEVELOPER') {
        const logs = await fetchAuditLogs();
        setAuditLogs(logs);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoadingTeams(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (currentUser && (currentUser.role === 'DEVELOPER' || currentUser.role === 'ADMIN')) {
      void loadProblemStatements();
    }
  }, [currentUser, loadProblemStatements]);

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teams.filter((t) => {
      const matchesGender = genderFilter === 'All' || t.gender === genderFilter;
      const matchesQuery =
        !q ||
        t.teamId.toLowerCase().includes(q) ||
        t.teamName.toLowerCase().includes(q) ||
        t.fullName.toLowerCase().includes(q) ||
        t.gmail.toLowerCase().includes(q) ||
        t.mobileNumber.includes(q);
      return matchesGender && matchesQuery;
    });
  }, [teams, searchQuery, genderFilter]);

  const stats = useMemo(() => {
    const male = teams.filter((t) => t.gender === 'Male').length;
    const female = teams.filter((t) => t.gender === 'Female').length;
    const other = teams.filter((t) => t.gender === 'Other').length;
    return { total: teams.length, male, female, other };
  }, [teams]);

  const isDeveloper = currentUser?.role === 'DEVELOPER';
  const canManageTeams = currentUser?.role === 'DEVELOPER' || currentUser?.role === 'ADMIN';

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    setError(null);
    try {
      await createAdminUser(newAdmin);
      setNewAdmin({ name: '', email: '', password: '', role: 'ADMIN' });
      setActionMsg('Administrator account created.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user.');
    }
  };

  const handleRoleChange = async (userId: number, role: 'ADMIN' | 'SPOC' | 'USER') => {
    setActionMsg(null);
    setError(null);
    try {
      await updateAdminUserRole(userId, role);
      setActionMsg('User role updated.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role.');
    }
  };

  const handleDeleteUser = async (userId: number) => {
    setActionMsg(null);
    setError(null);
    try {
      await deleteAdminUser(userId);
      setActionMsg('User deleted.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user.');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'S.No',
      'Team ID',
      'Team Name',
      'Team Leader',
      'Gmail',
      'Gender',
      'Mobile Number',
      'Registered At',
    ];
    const rows = filteredTeams.map((t, i) => [
      String(i + 1),
      t.teamId,
      `"${t.teamName.replace(/"/g, '""')}"`,
      `"${t.fullName.replace(/"/g, '""')}"`,
      t.gmail,
      t.gender,
      t.mobileNumber,
      t.createdAt,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'trinity-hack-registered-teams.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabTitles: Record<DashboardTab, { title: string; subtitle: string }> = {
    teams: {
      title: 'Registered Teams',
      subtitle: 'Live directory of TRINITY HACK team leaders synced with Turso.',
    },
    problems: {
      title: 'Problem Statements',
      subtitle: 'Create, edit, publish, and manage hackathon challenges synced live to the landing page.',
    },
    options: {
      title: 'Courses & Departments',
      subtitle: 'Add, update, or remove Course Types and Department Codes shown on the registration form.',
    },
    pptx: {
      title: 'Idea PPT & Guidelines',
      subtitle: 'Upload the official .pptx template and Guidelines .pdf for participants on the landing page.',
    },
    admins: {
      title: 'Admins & RBAC',
      subtitle: 'Manage administrator and SPOC accounts. Permanent DEVELOPER account is locked.',
    },
    audit: {
      title: 'Security Audit Log',
      subtitle: 'Immutable log of logins, role changes, and protected account safeguards.',
    },
  };

  const openCreatePsModal = () => {
    setEditingPs(null);
    setPsForm({ ...EMPTY_PS_FORM, psId: 'Generating...' });
    setPsModalError(null);
    setPsModalOpen(true);
    void fetchNextProblemStatementId()
      .then((nextId) => {
        setPsForm((s) => ({ ...s, psId: nextId }));
      })
      .catch((err) => {
        setPsForm((s) => ({ ...s, psId: '' }));
        setPsModalError(err instanceof Error ? err.message : 'Unable to fetch next ID.');
      });
  };

  const openEditPsModal = (item: ProblemStatementRecord) => {
    setEditingPs(item);
    setPsForm({
      psId: item.psId,
      title: item.title,
      description: item.description,
      domain: item.domain,
      organization: item.organization,
      category: item.category,
      eligibility: item.eligibility,
      attachmentUrl: item.attachmentUrl,
      attachmentName: item.attachmentName,
      status: item.status,
    });
    setPsModalError(null);
    setPsModalOpen(true);
  };

  const handleSaveProblemStatement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPs(true);
    setActionMsg(null);
    setPsModalError(null);
    setError(null);
    try {
      if (editingPs) {
        await updateProblemStatement(editingPs.id, psForm);
        setActionMsg(`Updated problem statement ${editingPs.psId}.`);
      } else {
        const created = await createProblemStatement(psForm);
        setActionMsg(`Created problem statement ${created.psId}.`);
      }
      setPsModalOpen(false);
      setEditingPs(null);
      await loadProblemStatements();
      if (isDeveloper) {
        const logs = await fetchAuditLogs();
        setAuditLogs(logs);
      }
    } catch (err) {
      setPsModalError(err instanceof Error ? err.message : 'Unable to save problem statement.');
    } finally {
      setSavingPs(false);
    }
  };

  const handleTogglePsStatus = async (
    item: ProblemStatementRecord,
    targetStatus?: ProblemStatementStatus
  ) => {
    const nextStatus: ProblemStatementStatus =
      targetStatus ?? (item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED');
    setActionMsg(null);
    setError(null);
    try {
      await toggleProblemStatementStatus(item.id, nextStatus);
      setActionMsg(
        `${
          nextStatus === 'PUBLISHED'
            ? 'Published'
            : nextStatus === 'ARCHIVED'
            ? 'Archived'
            : 'Unpublished'
        } ${item.psId}.`
      );
      await loadProblemStatements();
      if (isDeveloper) {
        const logs = await fetchAuditLogs();
        setAuditLogs(logs);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const selectedPsRecords = useMemo(
    () => psItems.filter((item) => selectedPsIds.includes(item.id)),
    [psItems, selectedPsIds]
  );

  const allVisibleSelected =
    psItems.length > 0 && psItems.every((item) => selectedPsIds.includes(item.id));

  const handleToggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedPsIds([]);
    } else {
      setSelectedPsIds(psItems.map((item) => item.id));
    }
  };

  const handleToggleSelectOne = (id: number) => {
    setSelectedPsIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirmBulkPublish = async () => {
    if (selectedPsIds.length === 0) return;
    setBulkPublishing(true);
    setActionMsg(null);
    setError(null);
    try {
      const res = await bulkPublishProblemStatements(selectedPsIds);
      setConfirmBulkPublishOpen(false);
      setSelectedPsIds([]);
      setActionMsg(
        `Published ${res.publishedCount} problem statement${res.publishedCount === 1 ? '' : 's'}: ${res.psIds.join(', ')}.`
      );
      await loadProblemStatements();
      if (isDeveloper) {
        const logs = await fetchAuditLogs();
        setAuditLogs(logs);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish selected statements.');
    } finally {
      setBulkPublishing(false);
    }
  };

  const handleDeletePs = (item: ProblemStatementRecord) => {
    setDeleteTarget({
      title: `Delete ${item.psId}?`,
      description: `This will permanently remove "${item.title}" from the portal.`,
      onConfirm: async () => {
        setActionMsg(null);
        setError(null);
        await deleteProblemStatement(item.id);
        setActionMsg(`Deleted problem statement ${item.psId}.`);
        await loadProblemStatements();
        if (isDeveloper) {
          const logs = await fetchAuditLogs();
          setAuditLogs(logs);
        }
      },
    });
  };

  const handleSignOut = () => {
    clearAuthToken();
    setCurrentUser(null);
    setTeams([]);
    setAdminUsers([]);
    setAuditLogs([]);
    window.location.hash = '#login';
  };

  if (!loadingTeams && !currentUser) {
  return (
      <div className="min-h-screen bg-[#F9F6F0] text-[#171412] flex items-center justify-center p-4">
        <div className="paper-card rounded-3xl max-w-md w-full p-8 text-center space-y-5 shadow-md">
          <div className="w-12 h-12 rounded-2xl bg-[#FCEEE9] border border-[#F3D2C9] text-[#E85D3F] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-[#171412]">
              Dashboard Access Restricted
            </h1>
            <p className="text-sm text-[#635B52]">
              Please sign in with an authorized Developer, Admin, or SPOC account to view
              registered teams.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <a
              href="#login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold"
            >
              <LogIn className="w-4 h-4" />
              Sign In to Portal
            </a>
            <a
              href="#home"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-[#171412] text-xs font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Home
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!loadingTeams && currentUser?.role === 'TEAM_LEADER') {
    return <StudentDashboard currentUser={currentUser} onSignOut={handleSignOut} />;
  }

  return (
    <div
      id="dashboard"
      className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#F9F6F0] text-[#171412] flex flex-col lg:flex-row"
    >
      {/* Left Calm Paper-and-Ink Sidebar (Cadence Style) */}
      <aside className="lg:w-64 bg-[#F4EFE6] text-[#171412] border-b lg:border-b-0 lg:border-r border-[#E4DDD0] flex flex-col shrink-0">
        {/* Brand Header (aligned with top workspace bar) */}
        <div className="px-5 py-4 lg:h-19 border-b border-[#E4DDD0] flex items-center justify-between shrink-0">
          <a href="#home" className="inline-flex items-baseline gap-1.5">
            <span className="font-display font-extrabold text-lg tracking-[-0.03em] text-[#171412]">
              TRINITY
            </span>
            <span className="font-display font-extrabold text-lg italic text-[#E85D3F]">
              HACK
            </span>
          </a>
          <span className="font-mono-code text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FFFDF9] border border-[#E4DDD0] text-[#635B52]">
            Console
          </span>
        </div>

        {/* Workspace Nav */}
        <div className="px-4 py-3 lg:p-4 lg:flex-1 lg:overflow-y-auto space-y-2">
          <div className="hidden lg:block px-2.5 pt-1 font-mono-code text-[10px] font-bold uppercase tracking-widest text-[#8C8275]">
            Workspace
          </div>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar" aria-label="Dashboard Navigation">
            <button
              type="button"
              onClick={() => setActiveTab('teams')}
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                activeTab === 'teams'
                  ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                  : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Users className={`w-4 h-4 ${activeTab === 'teams' ? 'text-[#E85D3F]' : ''}`} />
                Registered Teams
              </span>
              <span
                className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                  activeTab === 'teams'
                    ? 'bg-[#FCEEE9] text-[#B83B20]'
                    : 'bg-[#EFE9DE] text-[#635B52]'
                }`}
              >
                {teams.length}
              </span>
            </button>

            {canManageTeams && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('problems')}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'problems'
                      ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                      : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <FileText className={`w-4 h-4 ${activeTab === 'problems' ? 'text-[#E85D3F]' : ''}`} />
                    Problem Statements
                  </span>
                  <span
                    className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                      activeTab === 'problems'
                        ? 'bg-[#FCEEE9] text-[#B83B20]'
                        : 'bg-[#EFE9DE] text-[#635B52]'
                    }`}
                  >
                    {psStats.total}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('options')}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'options'
                      ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                      : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <GraduationCap className={`w-4 h-4 ${activeTab === 'options' ? 'text-[#E85D3F]' : ''}`} />
                    Courses &amp; Depts
                  </span>
                  <span
                    className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                      activeTab === 'options'
                        ? 'bg-[#FCEEE9] text-[#B83B20]'
                        : 'bg-[#EFE9DE] text-[#635B52]'
                    }`}
                  >
                    {courseOptions.length + departmentOptions.length + teamRoleOptions.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('pptx')}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'pptx'
                      ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                      : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Download className={`w-4 h-4 ${activeTab === 'pptx' ? 'text-[#E85D3F]' : ''}`} />
                    PPT &amp; Guidelines
                  </span>
                  <span
                    className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                      ideaPptInfo.available || guidelinesInfo.available
                        ? 'bg-[#E9F3EF] text-[#215747]'
                        : 'bg-[#EFE9DE] text-[#635B52]'
                    }`}
                  >
                    {(ideaPptInfo.available ? 1 : 0) + (guidelinesInfo.available ? 1 : 0)}/2
                  </span>
                </button>
              </>
            )}

            {isDeveloper && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('admins')}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'admins'
                      ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                      : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Shield className={`w-4 h-4 ${activeTab === 'admins' ? 'text-[#E85D3F]' : ''}`} />
                    Admins &amp; RBAC
                  </span>
                  <span
                    className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                      activeTab === 'admins'
                        ? 'bg-[#FCEEE9] text-[#B83B20]'
                        : 'bg-[#EFE9DE] text-[#635B52]'
                    }`}
                  >
                    {adminUsers.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('audit')}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'audit'
                      ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                      : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Activity className={`w-4 h-4 ${activeTab === 'audit' ? 'text-[#E85D3F]' : ''}`} />
                    Audit Log
                  </span>
                  <span
                    className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                      activeTab === 'audit'
                        ? 'bg-[#FCEEE9] text-[#B83B20]'
                        : 'bg-[#EFE9DE] text-[#635B52]'
                    }`}
                  >
                    {auditLogs.length}
                  </span>
                </button>
              </>
            )}
          </nav>
        </div>

        {/* Bottom Portal Shortcut & User Card */}
        <div className="hidden lg:block p-4 border-t border-[#E4DDD0] space-y-3 shrink-0">
          <a
            href="#home"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Website
          </a>
          {currentUser ? (
            <div className="paper-card rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#171412] truncate">
                    {currentUser.name}
                  </div>
                  <div className="text-[11px] text-[#8C8275] truncate">{currentUser.email}</div>
                </div>
                <span className="font-mono-code text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20] shrink-0">
                  {currentUser.role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412] cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 text-[#E85D3F]" />
                Sign Out
              </button>
            </div>
          ) : (
            <a
              href="#login"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#171412] hover:bg-[#2C2622] text-[#FFFDF9] text-xs font-semibold transition-colors"
            >
              <LogIn className="w-3.5 h-3.5 text-[#E85D3F]" />
              Admin / Developer Login
            </a>
          )}
        </div>
      </aside>

      {/* Main Workspace Canvas */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top Workspace Action Bar (aligned with sidebar brand header) */}
        <div className="bg-[#FFFDF9]/90 backdrop-blur-md border-b border-[#E4DDD0] px-5 sm:px-8 py-4 lg:h-19 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#171412] tracking-tight leading-none">
                {tabTitles[activeTab].title}
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E9F3EF] border border-[#CBE2D8] text-[#215747] font-mono-code text-[10px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2A6F5B]" />
                Turso Live
              </span>
            </div>
            <p className="text-xs text-[#635B52] mt-1">{tabTitles[activeTab].subtitle}</p>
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
              onClick={() => void loadAll()}
              disabled={loadingTeams}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412] cursor-pointer disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingTeams ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {activeTab === 'teams' && (
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredTeams.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412] cursor-pointer disabled:opacity-50 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#2A6F5B]" />
                Export CSV
              </button>
            )}
            {activeTab === 'problems' && canManageTeams && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={selectedPsIds.length === 0}
                  onClick={() => setConfirmBulkPublishOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2A6F5B] hover:bg-[#215747] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  Publish Selected{selectedPsIds.length > 0 ? ` (${selectedPsIds.length})` : ''}
                </button>
                <button
                  type="button"
                  onClick={openCreatePsModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Problem Statement
                </button>
              </div>
            )}
            {!currentUser && (
              <a
                href="#login"
                className="lg:hidden inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#171412] text-[#FFFDF9] text-xs font-semibold"
              >
                Login
              </a>
            )}
          </div>
        </div>

        {/* Workspace Content */}
        <div
          className={`p-5 sm:p-8 space-y-6 flex-1 min-h-0 ${
            activeTab === 'audit' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto'
          }`}
        >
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

          {/* TAB 1: REGISTERED TEAMS */}
          {activeTab === 'teams' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Teams', value: stats.total, accent: 'bg-[#171412]', text: 'text-[#171412]' },
                  { label: 'Male Leaders', value: stats.male, accent: 'bg-[#2B59C3]', text: 'text-[#2B59C3]' },
                  { label: 'Female Leaders', value: stats.female, accent: 'bg-[#E85D3F]', text: 'text-[#E85D3F]' },
                  { label: 'Other', value: stats.other, accent: 'bg-[#2A6F5B]', text: 'text-[#2A6F5B]' },
                ].map((k) => (
                  <div key={k.label} className="paper-card rounded-2xl p-5 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-[#635B52]">{k.label}</div>
                      <div className={`font-display text-3xl font-bold mt-1 ${k.text}`}>
                        {k.value}
                      </div>
                    </div>
                    <span className={`w-2.5 h-2.5 rounded-full ${k.accent}`} />
                  </div>
                ))}
              </div>

              <div className="paper-card rounded-2xl p-3.5 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by Team ID, Team Name, Leader, Gmail, or Mobile..."
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                  />
                </div>

                <div className="flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl shrink-0">
                  {(['All', 'Male', 'Female', 'Other'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGenderFilter(g)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        genderFilter === g
                          ? 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                          : 'text-[#635B52] hover:text-[#171412]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {loadingTeams ? (
                <div className="paper-card rounded-2xl p-14 text-center space-y-3">
                  <Loader2 className="w-7 h-7 animate-spin text-[#E85D3F] mx-auto" />
                  <p className="text-sm font-medium text-[#635B52]">
                    Loading registered teams...
                  </p>
                </div>
              ) : filteredTeams.length === 0 ? (
                <div className="paper-card rounded-2xl p-12 text-center space-y-3">
                  <p className="text-sm font-medium text-[#635B52]">
                    {teams.length === 0
                      ? 'No teams registered yet. Be the first to register!'
                      : 'No teams match your current search or filter.'}
                  </p>
                </div>
              ) : (
                <div className="paper-card rounded-2xl overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-205">
                      <thead>
                        <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                          <th className="py-3.5 px-4 w-14">S.No</th>
                          <th className="py-3.5 px-4 w-36">Team ID</th>
                          <th className="py-3.5 px-4">Team Name</th>
                          <th className="py-3.5 px-4">Team Leader</th>
                          <th className="py-3.5 px-4">Gmail</th>
                          <th className="py-3.5 px-4 w-28">Gender</th>
                          <th className="py-3.5 px-4 w-36">Mobile</th>
                          <th className="py-3.5 px-4 w-28">Date</th>
                          <th className="py-3.5 px-4 w-32 text-right">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE9DE] text-sm">
                        {filteredTeams.map((team, idx) => (
                          <tr key={team.teamId} className="hover:bg-[#FAF7F2] transition-colors">
                            <td className="py-3.5 px-4 font-mono-code text-xs font-semibold text-[#8C8275]">
                              {String(idx + 1).padStart(2, '0')}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] px-2.5 py-1 rounded-md border border-[#F3D2C9]">
                                {team.teamId}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-display font-bold text-[#171412]">
                              {team.teamName}
                            </td>
                            <td className="py-3.5 px-4 font-medium text-[#171412]">
                              {team.fullName}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-medium text-[#2B59C3]">
                              <a href={`mailto:${team.gmail}`} className="hover:underline">
                                {team.gmail}
                              </a>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="font-mono-code text-[11px] font-semibold text-[#635B52] bg-[#F4EFE6] border border-[#E4DDD0] px-2.5 py-0.5 rounded-full">
                                {team.gender}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono-code text-xs text-[#171412]">
                              +91 {team.mobileNumber}
                            </td>
                            <td className="py-3.5 px-4 font-mono-code text-[11px] text-[#8C8275]">
                              {team.createdAt
                                ? new Date(team.createdAt).toLocaleDateString('en-IN', {
                                    day: '2-digit',
                                    month: 'short',
                                  })
                                : '—'}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <a
                                href={`#team-details/${encodeURIComponent(team.teamId)}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-[11px] font-semibold transition-colors whitespace-nowrap"
                              >
                                View Details &rarr;
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {/* TAB 2: PROBLEM STATEMENTS MANAGEMENT */}
          {activeTab === 'problems' && canManageTeams && (
            <div className="space-y-6">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                      Total Statements
                    </div>
                    <div className="font-display text-2xl font-bold text-[#171412] mt-0.5">
                      {psStats.total}
                    </div>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#171412]" />
                </div>
                <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                      Drafts (Private)
                    </div>
                    <div className="font-display text-2xl font-bold text-[#E85D3F] mt-0.5">
                      {psStats.draft}
                    </div>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E85D3F]" />
                </div>
                <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                      Published (Live)
                    </div>
                    <div className="font-display text-2xl font-bold text-[#2A6F5B] mt-0.5">
                      {psStats.published}
                    </div>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#2A6F5B]" />
                </div>
                <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                      Archived
                    </div>
                    <div className="font-display text-2xl font-bold text-[#635B52] mt-0.5">
                      {psStats.archived}
                    </div>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#8C8275]" />
                </div>
              </div>

              {/* Search, Filter & Sort Toolbar */}
              <div className="paper-card rounded-2xl p-3.5 flex flex-col xl:flex-row gap-3 items-stretch xl:items-center">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={psSearch}
                    onChange={(e) => {
                      setPsSearch(e.target.value);
                      setPsPage(1);
                    }}
                    placeholder="Search PS ID, title, or domain..."
                    className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl">
                    {(['ALL', 'DRAFT', 'PUBLISHED', 'ARCHIVED'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setPsStatusFilter(st);
                          setPsPage(1);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          psStatusFilter === st
                            ? 'bg-[#171412] text-[#FFFDF9]'
                            : 'text-[#635B52] hover:text-[#171412]'
                        }`}
                      >
                        {st === 'ALL'
                          ? 'All'
                          : st === 'DRAFT'
                          ? 'Draft'
                          : st === 'PUBLISHED'
                          ? 'Published'
                          : 'Archived'}
                      </button>
                    ))}
                  </div>

                  <select
                    value={psCategoryFilter}
                    onChange={(e) => {
                      setPsCategoryFilter(e.target.value as 'All' | ProblemStatementCategory);
                      setPsPage(1);
                    }}
                    aria-label="Filter by category"
                    className="px-3 py-2 text-xs font-semibold rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412]"
                  >
                    <option value="All">All Categories</option>
                    <option value="Software">Software</option>
                    <option value="Hardware">Hardware</option>
                    <option value="Interdisciplinary">Interdisciplinary</option>
                  </select>

                  <select
                    value={psDomainFilter}
                    onChange={(e) => {
                      setPsDomainFilter(e.target.value);
                      setPsPage(1);
                    }}
                    aria-label="Filter by domain"
                    className="px-3 py-2 text-xs font-semibold rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412]"
                  >
                    <option value="All">All Domains</option>
                    {psDomains.map((dom) => (
                      <option key={dom} value={dom}>
                        {dom}
                      </option>
                    ))}
                  </select>

                  <select
                    value={psSort}
                    onChange={(e) => {
                      setPsSort(e.target.value);
                      setPsPage(1);
                    }}
                    aria-label="Sort problem statements"
                    className="px-3 py-2 text-xs font-semibold rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412]"
                  >
                    <option value="updatedAt:desc">Recently Updated</option>
                    <option value="createdAt:desc">Newest Created</option>
                    <option value="psId:asc">PS ID (A-Z)</option>
                    <option value="title:asc">Title (A-Z)</option>
                    <option value="domain:asc">Domain (A-Z)</option>
                    <option value="status:desc">Status (Published first)</option>
                  </select>
                </div>
              </div>

              {/* Problem Statements Table */}
              <div className="paper-card rounded-2xl overflow-hidden shadow-xs">
                {loadingProblems ? (
                  <div className="p-12 text-center text-sm text-[#635B52] flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#E85D3F]" />
                    Loading problem statements...
                  </div>
                ) : psItems.length === 0 ? (
                  <div className="p-12 text-center space-y-3">
                    <p className="text-sm text-[#635B52]">
                      No problem statements found for the current filters.
                    </p>
                    <button
                      type="button"
                      onClick={openCreatePsModal}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add First Problem Statement
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-250">
                        <thead>
                          <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                            <th className="py-3.5 px-4 w-10">
                              <input
                                type="checkbox"
                                checked={allVisibleSelected}
                                onChange={handleToggleSelectAll}
                                aria-label="Select all problem statements"
                                className="w-4 h-4 accent-[#E85D3F] rounded cursor-pointer"
                              />
                            </th>
                            <th className="py-3.5 px-4">PS ID</th>
                            <th className="py-3.5 px-4">Title</th>
                            <th className="py-3.5 px-4">Domain / Theme</th>
                            <th className="py-3.5 px-4">Created Date</th>
                            <th className="py-3.5 px-4">Year</th>
                            <th className="py-3.5 px-4">Status</th>
                            <th className="py-3.5 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE9DE] text-sm">
                          {psItems.map((ps) => (
                            <tr
                              key={ps.id}
                              className={`hover:bg-[#FAF7F2] transition-colors ${
                                selectedPsIds.includes(ps.id) ? 'bg-[#FCEEE9]/35' : ''
                              }`}
                            >
                              <td className="py-3.5 px-4 align-top">
                                <input
                                  type="checkbox"
                                  checked={selectedPsIds.includes(ps.id)}
                                  onChange={() => handleToggleSelectOne(ps.id)}
                                  aria-label={`Select ${ps.psId}`}
                                  className="w-4 h-4 accent-[#E85D3F] rounded cursor-pointer mt-1"
                                />
                              </td>
                              <td className="py-3.5 px-4 align-top">
                                <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-1 rounded-md inline-block whitespace-nowrap">
                                  {ps.psId}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 align-top max-w-xs">
                                <div className="font-semibold text-[#171412] leading-snug">
                                  {ps.title}
                                </div>
                                <div className="text-[11px] text-[#8C8275] mt-0.5">
                                  {ps.category}
                                  {ps.organization ? ` • ${ps.organization}` : ''}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 align-top text-xs font-semibold text-[#2A6F5B]">
                                {ps.domain}
                              </td>
                              <td className="py-3.5 px-4 align-top font-mono-code text-xs text-[#635B52] whitespace-nowrap">
                                {new Date(ps.createdAt).toLocaleDateString('en-IN')}
                              </td>
                              <td className="py-3.5 px-4 align-top font-mono-code text-xs font-semibold text-[#171412]">
                                {ps.releaseYear}
                              </td>
                              <td className="py-3.5 px-4 align-top">
                                <span
                                  className={`inline-flex items-center gap-1 font-mono-code text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                                    ps.status === 'PUBLISHED'
                                      ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                      : ps.status === 'ARCHIVED'
                                      ? 'bg-[#EFE9DE] border-[#DFD7C8] text-[#635B52]'
                                      : 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                                  }`}
                                  title={
                                    ps.status === 'PUBLISHED' && ps.publishedByEmail
                                      ? `Published by ${ps.publishedByEmail}`
                                      : undefined
                                  }
                                >
                                  {ps.status === 'PUBLISHED'
                                    ? 'Published'
                                    : ps.status === 'ARCHIVED'
                                    ? 'Archived'
                                    : 'Draft'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 align-top text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setViewingPs(ps)}
                                    className="p-1.5 rounded-lg text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE] cursor-pointer"
                                    title="View problem statement"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleTogglePsStatus(ps)}
                                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                      ps.status === 'PUBLISHED'
                                        ? 'bg-[#FAF7F2] border-[#E4DDD0] text-[#635B52] hover:text-[#171412]'
                                        : 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747] hover:bg-[#DCECE5]'
                                    }`}
                                    title={ps.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                                  >
                                    {ps.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditPsModal(ps)}
                                    className="p-1.5 rounded-lg text-[#171412] hover:bg-[#EFE9DE] cursor-pointer"
                                    title="Edit problem statement"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  {ps.status !== 'ARCHIVED' && (
                                    <button
                                      type="button"
                                      onClick={() => void handleTogglePsStatus(ps, 'ARCHIVED')}
                                      className="p-1.5 rounded-lg text-[#635B52] hover:bg-[#EFE9DE] cursor-pointer"
                                      title="Archive problem statement"
                                    >
                                      <Archive className="w-4 h-4" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => void handleDeletePs(ps)}
                                    className="p-1.5 rounded-lg text-[#B83B20] hover:bg-[#FCEEE9] cursor-pointer"
                                    title="Delete problem statement"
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

                    {/* Pagination Bar */}
                    <div className="px-4 py-3 border-t border-[#E4DDD0] bg-[#FAF7F2]/70 flex flex-wrap items-center justify-between gap-3 text-xs text-[#635B52]">
                      <div className="flex items-center gap-3">
                        <span>
                          Showing <strong className="text-[#171412]">{psItems.length}</strong> of{' '}
                          <strong className="text-[#171412]">{psTotal}</strong> results
                        </span>
                        <select
                          value={psPageSize}
                          onChange={(e) => {
                            setPsPageSize(Number(e.target.value));
                            setPsPage(1);
                          }}
                          aria-label="Rows per page"
                          className="px-2 py-1 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] text-xs font-semibold text-[#171412]"
                        >
                          <option value={10}>10 / page</option>
                          <option value={20}>20 / page</option>
                          <option value={50}>50 / page</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={psPage <= 1}
                          onClick={() => setPsPage((p) => Math.max(1, p - 1))}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] text-xs font-semibold text-[#171412] disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          Prev
                        </button>
                        <span className="font-mono-code text-[11px] font-semibold px-2">
                          Page {psPage} / {psTotalPages}
                        </span>
                        <button
                          type="button"
                          disabled={psPage >= psTotalPages}
                          onClick={() => setPsPage((p) => Math.min(psTotalPages, p + 1))}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] text-xs font-semibold text-[#171412] disabled:opacity-40 cursor-pointer"
                        >
                          Next
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: COURSES, DEPARTMENTS & TEAM ROLES MANAGEMENT */}
          {activeTab === 'options' && canManageTeams && (
            <div className="grid lg:grid-cols-3 gap-6 items-stretch">
              {(
                [
                  {
                    kind: 'COURSE' as const,
                    title: 'Course Types',
                    subtitle: 'Degrees shown in registration.',
                    placeholder: 'e.g., B.Tech, M.Sc, BCA',
                    icon: GraduationCap,
                    items: courseOptions,
                    newValue: newCourseValue,
                    setNewValue: setNewCourseValue,
                  },
                  {
                    kind: 'DEPARTMENT' as const,
                    title: 'Department Codes',
                    subtitle: 'Branches shown in registration.',
                    placeholder: 'e.g., CSE, AIML, ECE',
                    icon: FileText,
                    items: departmentOptions,
                    newValue: newDeptValue,
                    setNewValue: setNewDeptValue,
                  },
                  {
                    kind: 'TEAM_ROLE' as const,
                    title: 'Role in Team',
                    subtitle: 'Roles shown in Student Dashboard.',
                    placeholder: 'e.g., Developer, Designer',
                    icon: Users,
                    items: teamRoleOptions,
                    newValue: newRoleValue,
                    setNewValue: setNewRoleValue,
                  },
                ] as const
              ).map((group) => {
                const GroupIcon = group.icon;
                return (
                  <div
                    key={group.kind}
                    className="paper-card rounded-2xl overflow-hidden flex flex-col lg:h-[520px]"
                  >
                    <div className="px-5 py-4 border-b border-[#E4DDD0] bg-[#FAF7F2]/80 flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                          <GroupIcon className="w-4 h-4 text-[#E85D3F]" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-display font-bold text-base text-[#171412] truncate">
                            {group.title}
                          </h2>
                          <p className="text-xs text-[#635B52] truncate">{group.subtitle}</p>
                        </div>
                      </div>
                      <span className="font-mono-code text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#171412] shrink-0">
                        {group.items.length}
                      </span>
                    </div>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const val = group.newValue.trim();
                        if (!val) return;
                        setError(null);
                        setActionMsg(null);
                        try {
                          await createRegistrationOption(group.kind, val);
                          group.setNewValue('');
                          setActionMsg(`Added ${group.title.toLowerCase()} option "${val}".`);
                          await loadRegistrationOptions();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Unable to add option.');
                        }
                      }}
                      className="p-4 border-b border-[#EFE9DE] bg-[#FFFDF9] flex gap-2 shrink-0"
                    >
                      <input
                        type="text"
                        required
                        value={group.newValue}
                        onChange={(e) => group.setNewValue(e.target.value)}
                        placeholder={group.placeholder}
                        className="flex-1 min-w-0 px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#9A9084] focus:outline-none focus:border-[#E85D3F]"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer shrink-0 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </form>

                    <div className="flex-1 overflow-y-auto no-scrollbar divide-y divide-[#EFE9DE]">
                      {group.items.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-1.5">
                          <span className="font-mono-code text-[10px] uppercase tracking-wider text-[#8C8275]">
                            Empty
                          </span>
                          <p className="text-xs text-[#635B52]">
                            No {group.title.toLowerCase()} configured yet.
                          </p>
                        </div>
                      ) : (
                        group.items.map((opt, idx) => (
                          <div
                            key={opt.id}
                            className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#FAF7F2] transition-colors"
                          >
                            {editingOptionId === opt.id ? (
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  setError(null);
                                  setActionMsg(null);
                                  try {
                                    await updateRegistrationOption(opt.id, editingOptionValue);
                                    setEditingOptionId(null);
                                    setEditingOptionValue('');
                                    setActionMsg(`Updated option to "${editingOptionValue.trim()}".`);
                                    await loadRegistrationOptions();
                                  } catch (err) {
                                    setError(
                                      err instanceof Error ? err.message : 'Unable to update option.'
                                    );
                                  }
                                }}
                                className="flex-1 flex items-center gap-2"
                              >
                                <input
                                  type="text"
                                  required
                                  autoFocus
                                  value={editingOptionValue}
                                  onChange={(e) => setEditingOptionValue(e.target.value)}
                                  className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg bg-[#FFFDF9] border border-[#E85D3F] text-[#171412] focus:outline-none"
                                />
                                <button
                                  type="submit"
                                  className="px-3 py-1.5 rounded-lg bg-[#2A6F5B] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingOptionId(null);
                                    setEditingOptionValue('');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg text-xs text-[#635B52] hover:bg-[#EFE9DE] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </form>
                            ) : (
                              <>
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className="font-mono-code text-[10px] text-[#8C8275] w-5 shrink-0">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <span className="font-mono-code text-xs font-bold text-[#171412] truncate">
                                    {opt.value}
                                  </span>
                                </div>
                                <div className="inline-flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingOptionId(opt.id);
                                      setEditingOptionValue(opt.value);
                                    }}
                                    className="p-1.5 rounded-lg text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE] cursor-pointer transition-colors"
                                    title="Edit"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({
                                        title: `Delete "${opt.value}"?`,
                                        description: `This will remove "${opt.value}" from the ${group.title.toLowerCase()} list.`,
                                        onConfirm: async () => {
                                          setError(null);
                                          setActionMsg(null);
                                          await deleteRegistrationOption(opt.id);
                                          setActionMsg(`Deleted "${opt.value}".`);
                                          await loadRegistrationOptions();
                                        },
                                      })
                                    }
                                    className="p-1.5 rounded-lg text-[#B83B20] hover:bg-[#FCEEE9] cursor-pointer transition-colors"
                                    title="Delete"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB: OFFICIAL IDEA PPT & GUIDELINES */}
          {activeTab === 'pptx' && canManageTeams && (
            <div className="space-y-6">
              <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 paper-card rounded-2xl p-6 space-y-5">
                <div className="flex items-start gap-3 pb-4 border-b border-[#EFE9DE]">
                  <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                    <Download className="w-4 h-4 text-[#E85D3F]" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-base text-[#171412]">
                      Upload Official Idea PPT (.PPTX)
                    </h2>
                    <p className="text-xs text-[#635B52] mt-0.5">
                      Participants can download this presentation template directly from the
                      landing page.
                    </p>
                  </div>
                </div>

                <label className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#DFD7C8] hover:border-[#E85D3F] bg-[#FAF7F2] p-8 text-center cursor-pointer transition-colors">
                  {uploadingIdeaPpt ? (
                    <Loader2 className="w-7 h-7 text-[#E85D3F] animate-spin" />
                  ) : (
                    <Plus className="w-7 h-7 text-[#E85D3F]" />
                  )}
                  <div className="text-sm font-semibold text-[#171412]">
                    {uploadingIdeaPpt
                      ? 'Uploading .pptx template...'
                      : 'Click to select and upload a .pptx file'}
                  </div>
                  <span className="font-mono-code text-[11px] text-[#8C8275]">
                    PowerPoint .pptx only &bull; max 15 MB
                  </span>
                  <input
                    type="file"
                    accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                    disabled={uploadingIdeaPpt}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setError(null);
                      setActionMsg(null);
                      if (!file.name.toLowerCase().endsWith('.pptx')) {
                        setError('Only PowerPoint (.pptx) files are allowed.');
                        e.target.value = '';
                        return;
                      }
                      if (file.size > 15 * 1024 * 1024) {
                        setError('PPTX file must be 15 MB or smaller.');
                        e.target.value = '';
                        return;
                      }
                      setUploadingIdeaPpt(true);
                      const reader = new FileReader();
                      reader.onload = async () => {
                        try {
                          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
                          const res = await uploadOfficialIdeaPpt(file.name, dataUrl);
                          setActionMsg(`Uploaded official Idea PPT "${res.filename}".`);
                          await loadIdeaPptInfo();
                          if (isDeveloper) {
                            const logs = await fetchAuditLogs();
                            setAuditLogs(logs);
                          }
                        } catch (err) {
                          setError(
                            err instanceof Error ? err.message : 'Unable to upload .pptx file.'
                          );
                        } finally {
                          setUploadingIdeaPpt(false);
                          e.target.value = '';
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="lg:col-span-6 paper-card rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFE9DE]">
                  <div>
                    <h2 className="font-display font-bold text-base text-[#171412]">
                      Currently Published Template
                    </h2>
                    <p className="text-xs text-[#635B52]">
                      Active file served to participants on the Idea PPT page.
                    </p>
                  </div>
                  <span
                    className={`font-mono-code text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                      ideaPptInfo.available
                        ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                        : 'bg-[#F4EFE6] border-[#E4DDD0] text-[#635B52]'
                    }`}
                  >
                    {ideaPptInfo.available ? 'Live on Landing Page' : 'Not Uploaded'}
                  </span>
                </div>

                {!ideaPptInfo.available ? (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-8 text-center text-xs text-[#8C8275]">
                    No .pptx template uploaded yet. Upload one on the left to make it available to
                    participants.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                          Filename
                        </span>
                        <span className="font-mono-code font-bold text-[#171412]">
                          {ideaPptInfo.filename}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                          File Size
                        </span>
                        <span className="font-mono-code font-semibold text-[#171412]">
                          {((ideaPptInfo.fileSize ?? 0) / 1024).toFixed(1)} KB
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                          Updated
                        </span>
                        <span className="text-[#635B52]">
                          {ideaPptInfo.updatedAt
                            ? new Date(ideaPptInfo.updatedAt).toLocaleString('en-IN')
                            : '—'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <a
                        href="/api/public/idea-ppt/download"
                        download={ideaPptInfo.filename || 'Official-Idea-Presentation.pptx'}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Template
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            title: 'Remove Official Idea PPT?',
                            description: `This will remove "${ideaPptInfo.filename}" from the landing page.`,
                            onConfirm: async () => {
                              setError(null);
                              setActionMsg(null);
                              await deleteOfficialIdeaPpt();
                              setActionMsg('Removed official Idea PPT template.');
                              await loadIdeaPptInfo();
                            },
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20] hover:bg-[#F9E0D8] text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

              {/* Official Guidelines (.PDF) */}
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-6 paper-card rounded-2xl p-6 space-y-5">
                  <div className="flex items-start gap-3 pb-4 border-b border-[#EFE9DE]">
                    <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-[#E85D3F]" />
                    </div>
                    <div>
                      <h2 className="font-display font-bold text-base text-[#171412]">
                        Upload Official Guidelines (.PDF)
                      </h2>
                      <p className="text-xs text-[#635B52] mt-0.5">
                        Participants can open and download this PDF from the Institute Guidelines
                        page.
                      </p>
                    </div>
                  </div>

                  <label className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#DFD7C8] hover:border-[#E85D3F] bg-[#FAF7F2] p-8 text-center cursor-pointer transition-colors">
                    {uploadingGuidelines ? (
                      <Loader2 className="w-7 h-7 text-[#E85D3F] animate-spin" />
                    ) : (
                      <Plus className="w-7 h-7 text-[#E85D3F]" />
                    )}
                    <div className="text-sm font-semibold text-[#171412]">
                      {uploadingGuidelines
                        ? 'Uploading Guidelines PDF...'
                        : 'Click to select and upload a .pdf file'}
                    </div>
                    <span className="font-mono-code text-[11px] text-[#8C8275]">
                      PDF (.pdf) only &bull; max 15 MB
                    </span>
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      disabled={uploadingGuidelines}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setError(null);
                        setActionMsg(null);
                        if (!file.name.toLowerCase().endsWith('.pdf')) {
                          setError('Only PDF (.pdf) files are allowed for Guidelines.');
                          e.target.value = '';
                          return;
                        }
                        if (file.size > 15 * 1024 * 1024) {
                          setError('Guidelines PDF must be 15 MB or smaller.');
                          e.target.value = '';
                          return;
                        }
                        setUploadingGuidelines(true);
                        const reader = new FileReader();
                        reader.onload = async () => {
                          try {
                            const dataUrl = typeof reader.result === 'string' ? reader.result : '';
                            const res = await uploadOfficialGuidelines(file.name, dataUrl);
                            setActionMsg(`Uploaded official Guidelines "${res.filename}".`);
                            await loadIdeaPptInfo();
                            if (isDeveloper) {
                              const logs = await fetchAuditLogs();
                              setAuditLogs(logs);
                            }
                          } catch (err) {
                            setError(
                              err instanceof Error
                                ? err.message
                                : 'Unable to upload Guidelines PDF.'
                            );
                          } finally {
                            setUploadingGuidelines(false);
                            e.target.value = '';
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="lg:col-span-6 paper-card rounded-2xl p-6 space-y-5">
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFE9DE]">
                    <div>
                      <h2 className="font-display font-bold text-base text-[#171412]">
                        Currently Published Guidelines
                      </h2>
                      <p className="text-xs text-[#635B52]">
                        Active PDF served to participants on the Guidelines page.
                      </p>
                    </div>
                    <span
                      className={`font-mono-code text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                        guidelinesInfo.available
                          ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                          : 'bg-[#F4EFE6] border-[#E4DDD0] text-[#635B52]'
                      }`}
                    >
                      {guidelinesInfo.available ? 'Live on Landing Page' : 'Not Uploaded'}
                    </span>
                  </div>

                  {!guidelinesInfo.available ? (
                    <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-8 text-center text-xs text-[#8C8275]">
                      No Guidelines PDF uploaded yet. Upload one on the left to publish it.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                            Filename
                          </span>
                          <span className="font-mono-code font-bold text-[#171412]">
                            {guidelinesInfo.filename}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                            File Size
                          </span>
                          <span className="font-mono-code font-semibold text-[#171412]">
                            {((guidelinesInfo.fileSize ?? 0) / 1024).toFixed(1)} KB
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                            Updated
                          </span>
                          <span className="text-[#635B52]">
                            {guidelinesInfo.updatedAt
                              ? new Date(guidelinesInfo.updatedAt).toLocaleString('en-IN')
                              : '—'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href="/api/public/guidelines/download"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Open Guidelines PDF
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              title: 'Remove Official Guidelines?',
                              description: `This will remove "${guidelinesInfo.filename}" from the landing page.`,
                              onConfirm: async () => {
                                setError(null);
                                setActionMsg(null);
                                await deleteOfficialGuidelines();
                                setActionMsg('Removed official Guidelines PDF.');
                                await loadIdeaPptInfo();
                              },
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20] hover:bg-[#F9E0D8] text-xs font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Edit Idea PPT Page Text & Edit Guidelines Page Text */}
              <div className="grid lg:grid-cols-2 gap-6 items-start">
                {/* Idea PPT Page Text Editor */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSavingIdeaPptText(true);
                    setError(null);
                    setActionMsg(null);
                    try {
                      await saveSiteContent('IDEA_PPT_PAGE', ideaPptContent);
                      setActionMsg('Updated Official Idea PPT page text.');
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Unable to save Idea PPT text.');
                    } finally {
                      setSavingIdeaPptText(false);
                    }
                  }}
                  className="paper-card rounded-2xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EFE9DE]">
                    <div>
                      <h2 className="font-display font-bold text-base text-[#171412]">
                        Edit Idea PPT Page Text
                      </h2>
                      <p className="text-xs text-[#635B52]">
                        Updates headings, formatting rules, and slide outlines live.
                      </p>
                    </div>
                    <button
                      type="submit"
                      disabled={savingIdeaPptText}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {savingIdeaPptText ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      Save Text
                    </button>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block font-mono-code text-[10px] font-bold uppercase text-[#635B52] mb-1">
                        Page Title
                      </label>
                      <input
                        type="text"
                        required
                        value={ideaPptContent.title}
                        onChange={(e) =>
                          setIdeaPptContent((s) => ({ ...s, title: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-sm focus:outline-none focus:border-[#E85D3F]"
                      />
                    </div>
                    <div>
                      <label className="block font-mono-code text-[10px] font-bold uppercase text-[#635B52] mb-1">
                        Page Subtitle
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={ideaPptContent.subtitle}
                        onChange={(e) =>
                          setIdeaPptContent((s) => ({ ...s, subtitle: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-xs focus:outline-none focus:border-[#E85D3F]"
                      />
                    </div>
                    <div>
                      <label className="block font-mono-code text-[10px] font-bold uppercase text-[#635B52] mb-1">
                        Template Badge
                      </label>
                      <input
                        type="text"
                        required
                        value={ideaPptContent.templateBadge}
                        onChange={(e) =>
                          setIdeaPptContent((s) => ({ ...s, templateBadge: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-xs focus:outline-none focus:border-[#E85D3F]"
                      />
                    </div>

                    <div className="pt-2 space-y-2">
                      <div className="font-mono-code text-[10px] font-bold uppercase text-[#635B52]">
                        Formatting Rules (3 Cards)
                      </div>
                      {ideaPptContent.rules.map((rule, idx) => (
                        <div key={idx} className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            required
                            value={rule.title}
                            onChange={(e) =>
                              setIdeaPptContent((s) => ({
                                ...s,
                                rules: s.rules.map((r, i) =>
                                  i === idx ? { ...r, title: e.target.value } : r
                                ),
                              }))
                            }
                            placeholder="Rule title"
                            className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] text-xs font-semibold focus:outline-none focus:border-[#E85D3F]"
                          />
                          <input
                            type="text"
                            required
                            value={rule.desc}
                            onChange={(e) =>
                              setIdeaPptContent((s) => ({
                                ...s,
                                rules: s.rules.map((r, i) =>
                                  i === idx ? { ...r, desc: e.target.value } : r
                                ),
                              }))
                            }
                            placeholder="Rule description"
                            className="col-span-2 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] text-xs focus:outline-none focus:border-[#E85D3F]"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 space-y-2 max-h-64 overflow-y-auto no-scrollbar pr-1">
                      <div className="font-mono-code text-[10px] font-bold uppercase text-[#635B52]">
                        Slide Outline (01 – 06)
                      </div>
                      {ideaPptContent.slides.map((slide, idx) => (
                        <div
                          key={slide.slideNumber}
                          className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-2.5 space-y-1.5"
                        >
                          <input
                            type="text"
                            required
                            value={slide.title}
                            onChange={(e) =>
                              setIdeaPptContent((s) => ({
                                ...s,
                                slides: s.slides.map((sl, i) =>
                                  i === idx ? { ...sl, title: e.target.value } : sl
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] text-xs font-semibold focus:outline-none focus:border-[#E85D3F]"
                          />
                          <input
                            type="text"
                            required
                            value={slide.purpose}
                            onChange={(e) =>
                              setIdeaPptContent((s) => ({
                                ...s,
                                slides: s.slides.map((sl, i) =>
                                  i === idx ? { ...sl, purpose: e.target.value } : sl
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] text-[11px] text-[#635B52] focus:outline-none focus:border-[#E85D3F]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </form>

                {/* Institute Guidelines Page Text Editor */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSavingGuidelinesText(true);
                    setError(null);
                    setActionMsg(null);
                    try {
                      await saveSiteContent('GUIDELINES_PAGE', guidelinesContent);
                      setActionMsg('Updated Institute Guidelines page text.');
                    } catch (err) {
                      setError(
                        err instanceof Error ? err.message : 'Unable to save Guidelines text.'
                      );
                    } finally {
                      setSavingGuidelinesText(false);
                    }
                  }}
                  className="paper-card rounded-2xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EFE9DE]">
                    <div>
                      <h2 className="font-display font-bold text-base text-[#171412]">
                        Edit Institute Guidelines Text
                      </h2>
                      <p className="text-xs text-[#635B52]">
                        Updates headings, compliance badge, stats, and rulebook sections live.
                      </p>
                    </div>
                    <button
                      type="submit"
                      disabled={savingGuidelinesText}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2A6F5B] hover:bg-[#215747] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {savingGuidelinesText ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      Save Text
                    </button>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block font-mono-code text-[10px] font-bold uppercase text-[#635B52] mb-1">
                        Page Title
                      </label>
                      <input
                        type="text"
                        required
                        value={guidelinesContent.title}
                        onChange={(e) =>
                          setGuidelinesContent((s) => ({ ...s, title: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-sm focus:outline-none focus:border-[#E85D3F]"
                      />
                    </div>
                    <div>
                      <label className="block font-mono-code text-[10px] font-bold uppercase text-[#635B52] mb-1">
                        Page Subtitle
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={guidelinesContent.subtitle}
                        onChange={(e) =>
                          setGuidelinesContent((s) => ({ ...s, subtitle: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-xs focus:outline-none focus:border-[#E85D3F]"
                      />
                    </div>
                    <div>
                      <label className="block font-mono-code text-[10px] font-bold uppercase text-[#635B52] mb-1">
                        Norms Badge
                      </label>
                      <input
                        type="text"
                        required
                        value={guidelinesContent.normsBadge}
                        onChange={(e) =>
                          setGuidelinesContent((s) => ({ ...s, normsBadge: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-xs focus:outline-none focus:border-[#E85D3F]"
                      />
                    </div>

                    <div className="pt-2 space-y-2 max-h-80 overflow-y-auto no-scrollbar pr-1">
                      <div className="font-mono-code text-[10px] font-bold uppercase text-[#635B52]">
                        Guideline Sections (Checkpoints: one per line)
                      </div>
                      {guidelinesContent.sections.map((sec, idx) => (
                        <div
                          key={sec.id}
                          className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3 space-y-2"
                        >
                          <input
                            type="text"
                            required
                            value={sec.title}
                            onChange={(e) =>
                              setGuidelinesContent((s) => ({
                                ...s,
                                sections: s.sections.map((item, i) =>
                                  i === idx ? { ...item, title: e.target.value } : item
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] text-xs font-semibold focus:outline-none focus:border-[#E85D3F]"
                          />
                          <input
                            type="text"
                            required
                            value={sec.description}
                            onChange={(e) =>
                              setGuidelinesContent((s) => ({
                                ...s,
                                sections: s.sections.map((item, i) =>
                                  i === idx ? { ...item, description: e.target.value } : item
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] text-[11px] text-[#635B52] focus:outline-none focus:border-[#E85D3F]"
                          />
                          <textarea
                            rows={3}
                            value={sec.checkpoints.join('\n')}
                            onChange={(e) =>
                              setGuidelinesContent((s) => ({
                                ...s,
                                sections: s.sections.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        checkpoints: e.target.value
                                          .split('\n')
                                          .map((line) => line.trim())
                                          .filter(Boolean),
                                      }
                                    : item
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] text-[11px] text-[#171412] focus:outline-none focus:border-[#E85D3F]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* TAB 2: DEVELOPER RBAC & ADMIN MANAGEMENT */}
          {activeTab === 'admins' && isDeveloper && (() => {
            const q = adminSearch.trim().toLowerCase();
            const filteredAdmins = adminUsers.filter(
              (u) =>
                !q ||
                u.name.toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                u.role.toLowerCase().includes(q)
            );
            const roleHelp: Record<'ADMIN' | 'SPOC' | 'USER', string> = {
              ADMIN: 'Full team management, deletion & CSV export access.',
              SPOC: 'Department coordinator access to view registered teams.',
              USER: 'Standard read-only portal account.',
            };

  return (
              <div className="space-y-6">
                {/* Summary Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                        Total Accounts
                      </div>
                      <div className="font-display text-2xl font-bold text-[#171412] mt-0.5">
                        {adminUsers.length}
                      </div>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#171412]" />
                  </div>
                  <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                        Admins &amp; Devs
                      </div>
                      <div className="font-display text-2xl font-bold text-[#E85D3F] mt-0.5">
                        {adminUsers.filter((u) => u.role === 'ADMIN' || u.role === 'DEVELOPER').length}
                      </div>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E85D3F]" />
                  </div>
                  <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                        SPOC Coordinators
                      </div>
                      <div className="font-display text-2xl font-bold text-[#2A6F5B] mt-0.5">
                        {adminUsers.filter((u) => u.role === 'SPOC').length}
                      </div>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2A6F5B]" />
                  </div>
                </div>

                <div className="grid lg:grid-cols-12 gap-6 items-start">
                  {/* Provision New Account Card */}
                  <div className="lg:col-span-4 paper-card rounded-2xl p-6 space-y-5">
                    <div className="flex items-start gap-3 pb-4 border-b border-[#EFE9DE]">
                      <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                        <UserPlus className="w-4 h-4 text-[#E85D3F]" />
                      </div>
                      <div>
                        <h2 className="font-display font-bold text-base text-[#171412] leading-tight">
                          Add Administrator / SPOC
                        </h2>
                        <p className="text-xs text-[#635B52] mt-0.5">
                          Provision portal credentials &amp; role permissions.
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleCreateAdmin} className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                          Full Name
                        </label>
                        <input
                          type="text"
                          required
                          value={newAdmin.name}
                          onChange={(e) => setNewAdmin((s) => ({ ...s, name: e.target.value }))}
                          placeholder="e.g. Dr. Anitha Rao"
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#9A9084] focus:outline-none focus:border-[#E85D3F] focus:ring-2 focus:ring-[#E85D3F]/15 transition-colors"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                          Email Address
                        </label>
                        <input
                          type="email"
                          required
                          value={newAdmin.email}
                          onChange={(e) => setNewAdmin((s) => ({ ...s, email: e.target.value }))}
                          placeholder="coordinator@trinity.edu.in"
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#9A9084] focus:outline-none focus:border-[#E85D3F] focus:ring-2 focus:ring-[#E85D3F]/15 transition-colors"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                          Password
                        </label>
                        <div className="relative">
                          <input
                            type={showAdminPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            value={newAdmin.password}
                            onChange={(e) => setNewAdmin((s) => ({ ...s, password: e.target.value }))}
                            placeholder="Minimum 8 characters"
                            className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#9A9084] focus:outline-none focus:border-[#E85D3F] focus:ring-2 focus:ring-[#E85D3F]/15 transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminPassword((v) => !v)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C8275] hover:text-[#171412] cursor-pointer"
                            aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                          >
                            {showAdminPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                          Role Assignment
                        </label>
                        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F4EFE6] border border-[#E4DDD0]">
                          {(['ADMIN', 'SPOC', 'USER'] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setNewAdmin((s) => ({ ...s, role: r }))}
                              className={`py-2 rounded-lg font-mono-code text-[11px] font-bold transition-colors cursor-pointer ${
                                newAdmin.role === r
                                  ? 'bg-[#171412] text-[#FFFDF9] shadow-xs'
                                  : 'text-[#635B52] hover:text-[#171412]'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                        <p className="text-[11px] text-[#635B52] pt-0.5">
                          {roleHelp[newAdmin.role]}
                        </p>
                      </div>

                      <button
                        type="submit"
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Create Account
                      </button>
                    </form>
                  </div>

                  {/* Authorized Accounts Directory */}
                  <div className="lg:col-span-8 paper-card rounded-2xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-[#E4DDD0] bg-[#FAF7F2]/70 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <h2 className="font-display font-bold text-base text-[#171412]">
                          Authorized Accounts
                        </h2>
                        <span className="font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#635B52]">
                          {filteredAdmins.length} of {adminUsers.length}
                        </span>
                      </div>
                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 text-[#8C8275] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={adminSearch}
                          onChange={(e) => setAdminSearch(e.target.value)}
                          placeholder="Filter by name, email, role..."
                          className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#FFFDF9] border border-[#E4DDD0] text-xs text-[#171412] placeholder:text-[#9A9084] focus:outline-none focus:border-[#E85D3F]"
                        />
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                            <th className="py-3 px-5">User</th>
                            <th className="py-3 px-4">Role</th>
                            <th className="py-3 px-4">Protection</th>
                            <th className="py-3 px-5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE9DE] text-sm">
                          {filteredAdmins.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="py-10 px-5 text-center text-xs text-[#8C8275]">
                                No accounts match "{adminSearch}".
                              </td>
                            </tr>
                          ) : (
                            filteredAdmins.map((u) => {
                              const initials = u.name
                                .split(/\s+/)
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((part) => part[0]?.toUpperCase() ?? '')
                                .join('') || 'U';

  return (
                                <tr key={u.id} className="hover:bg-[#FAF7F2] transition-colors">
                                  <td className="py-3.5 px-5">
                                    <div className="flex items-center gap-3">
                                      <div
                                        className={`w-9 h-9 rounded-full flex items-center justify-center font-mono-code text-xs font-bold shrink-0 ${
                                          u.isProtected
                                            ? 'bg-[#171412] text-[#FFFDF9]'
                                            : 'bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20]'
                                        }`}
                                      >
                                        {initials}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="font-bold text-[#171412] truncate">
                                          {u.name}
                                        </div>
                                        <div className="text-xs text-[#635B52] truncate">
                                          {u.email}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    {u.isProtected ? (
                                      <span className="inline-flex items-center gap-1.5 font-mono-code text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#171412] text-[#FFFDF9]">
                                        <Shield className="w-3 h-3 text-[#E85D3F]" />
                                        {u.role}
                                      </span>
                                    ) : (
                                      <select
                                        value={u.role}
                                        onChange={(e) =>
                                          void handleRoleChange(
                                            u.id,
                                            e.target.value as 'ADMIN' | 'SPOC' | 'USER'
                                          )
                                        }
                                        className="font-mono-code text-xs font-bold bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] focus:outline-none focus:border-[#E85D3F] rounded-lg px-2.5 py-1.5 text-[#171412] cursor-pointer"
                                      >
                                        <option value="ADMIN">ADMIN</option>
                                        <option value="SPOC">SPOC</option>
                                        <option value="USER">USER</option>
                                      </select>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4">
                                    {u.isProtected ? (
                                      <span className="inline-flex items-center gap-1 font-mono-code text-[11px] font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-1 rounded-full">
                                        <Lock className="w-3 h-3" />
                                        Permanent
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center font-mono-code text-[11px] font-semibold text-[#215747] bg-[#E9F3EF] border border-[#CBE2D8] px-2.5 py-1 rounded-full">
                                        Editable
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-5 text-right">
                                    {u.isProtected ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-mono-code text-[#8C8275]">
                                        <Lock className="w-3 h-3" />
                                        Locked
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteUser(u.id)}
                                        className="p-2 rounded-lg text-[#B83B20] hover:bg-[#FCEEE9] transition-colors cursor-pointer"
                                        title="Delete user"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB 3: AUDIT LOGS */}
          {activeTab === 'audit' && isDeveloper && (
            <div className="paper-card rounded-2xl overflow-hidden flex flex-col min-h-0 flex-1 max-h-[72vh] lg:max-h-none">
              <div className="overflow-auto flex-1 no-scrollbar">
                <table className="w-full text-left border-collapse min-w-205">
                  <thead className="sticky top-0 z-10 bg-[#F4EFE6]">
                    <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                      <th className="py-3 px-4">Time</th>
                      <th className="py-3 px-4">Actor</th>
                      <th className="py-3 px-4">Action</th>
                      <th className="py-3 px-4">Target</th>
                      <th className="py-3 px-4">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9DE] text-xs">
                    {auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#FAF7F2]">
                        <td className="py-3 px-4 font-mono-code text-[#8C8275] whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-[#171412]">{log.actorEmail}</span>{' '}
                          <span className="font-mono-code text-[10px] text-[#8C8275]">
                            ({log.actorRole})
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono-code font-bold text-[#B83B20]">
                          {log.action}
                        </td>
                        <td className="py-3 px-4 font-mono-code text-[#171412]">
                          {log.target || '—'}
                        </td>
                        <td className="py-3 px-4 text-[#635B52]">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Problem Statement Modal */}
      {psModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPsModalOpen(false)}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto no-scrollbar border border-[#DFD7C8] shadow-2xl p-6 sm:p-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EFE9DE]">
              <div>
                <h2 className="font-display text-xl font-bold text-[#171412]">
                  {editingPs ? `Edit ${editingPs.psId}` : 'Add Problem Statement'}
                </h2>
                <p className="text-xs text-[#635B52] mt-0.5">
                  New statements are saved as Draft until explicitly published.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPsModalOpen(false)}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#F4EFE6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProblemStatement} className="space-y-4">
              {psModalError && (
                <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-3.5 py-2.5 text-xs font-semibold text-[#B83B20]">
                  {psModalError}
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                      Problem Statement ID
                    </label>
                    <span className="font-mono-code text-[10px] text-[#8C8275]">
                      {editingPs ? 'Locked' : 'Auto-generated'}
                    </span>
                  </div>
                  <input
                    type="text"
                    readOnly
                    value={psForm.psId}
                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#F2EDE4] border border-[#E4DDD0] text-[#635B52] font-mono-code font-bold cursor-not-allowed focus:outline-none"
                  />
                </div>
                <CustomSelect
                  label="Category"
                  required
                  value={psForm.category}
                  onChange={(val) =>
                    setPsForm((s) => ({
                      ...s,
                      category: val as ProblemStatementCategory,
                    }))
                  }
                  options={[
                    { value: 'Software', label: 'Software' },
                    { value: 'Hardware', label: 'Hardware' },
                    { value: 'Interdisciplinary', label: 'Interdisciplinary' },
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                  Problem Statement Title *
                </label>
                <input
                  type="text"
                  required
                  value={psForm.title}
                  onChange={(e) => setPsForm((s) => ({ ...s, title: e.target.value }))}
                  placeholder="Enter clear, concise problem statement title"
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] focus:outline-none focus:border-[#E85D3F]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <AutocompleteInput
                  label="Domain / Theme"
                  required
                  value={psForm.domain}
                  onChange={(next) => setPsForm((s) => ({ ...s, domain: next }))}
                  suggestions={psDomains}
                  placeholder="Type or select a domain / theme..."
                  emptyHint="No saved domains yet. Type to add one."
                />
                <AutocompleteInput
                  label="Organized By"
                  required
                  value={psForm.organization}
                  onChange={(next) => setPsForm((s) => ({ ...s, organization: next }))}
                  suggestions={psOrganizations}
                  placeholder="Type or select an organization..."
                  emptyHint="No saved organizations yet. Type to add one."
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                    Description *
                  </label>
                  <span className="font-mono-code text-[10px] text-[#8C8275]">
                    {psForm.description.trim().length} / 5000 (min 10)
                  </span>
                </div>
                <textarea
                  required
                  minLength={10}
                  maxLength={5000}
                  rows={4}
                  value={psForm.description}
                  onChange={(e) => setPsForm((s) => ({ ...s, description: e.target.value }))}
                  placeholder="Detailed problem background, technical scope, and expected deliverables..."
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] focus:outline-none focus:border-[#E85D3F]"
                />
              </div>

              <div className="pt-3 border-t border-[#EFE9DE] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#635B52] hover:bg-[#F4EFE6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPs}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingPs ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  {editingPs ? 'Save Changes' : 'Create Problem Statement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* View Problem Statement Modal */}
      {viewingPs && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setViewingPs(null)}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto no-scrollbar border border-[#DFD7C8] shadow-2xl p-6 sm:p-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EFE9DE]">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-1 rounded-md">
                    {viewingPs.psId}
                  </span>
                  <span className="text-xs font-semibold text-[#635B52] bg-[#F4EFE6] border border-[#E4DDD0] px-2.5 py-1 rounded-md">
                    {viewingPs.category} &bull; {viewingPs.domain}
                  </span>
                  <span className="font-mono-code text-[11px] font-semibold text-[#635B52] bg-[#F4EFE6] border border-[#E4DDD0] px-2.5 py-1 rounded-md">
                    {viewingPs.releaseYear}
                  </span>
                </div>
                <h2 className="font-display text-xl font-bold text-[#171412] leading-snug">
                  {viewingPs.title}
                </h2>
                {viewingPs.organization && (
                  <p className="text-xs font-medium text-[#635B52] mt-1">
                    Organised by: {viewingPs.organization}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setViewingPs(null)}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#F4EFE6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-4 text-sm text-[#635B52]">
              <div className="font-display font-bold text-[#171412] mb-1">Description</div>
              <p className="leading-relaxed whitespace-pre-line">{viewingPs.description}</p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs text-[#635B52]">
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] px-3.5 py-2.5">
                <span className="font-mono-code uppercase text-[10px] text-[#8C8275] block">
                  Created
                </span>
                <span className="font-semibold text-[#171412]">
                  {new Date(viewingPs.createdAt).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] px-3.5 py-2.5">
                <span className="font-mono-code uppercase text-[10px] text-[#8C8275] block">
                  Status
                </span>
                <span className="font-semibold text-[#171412]">
                  {viewingPs.status}
                  {viewingPs.publishedByEmail ? ` (${viewingPs.publishedByEmail})` : ''}
                </span>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setViewingPs(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#171412] text-[#FFFDF9] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Publish Confirmation Modal */}
      {confirmBulkPublishOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !bulkPublishing && setConfirmBulkPublishOpen(false)}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col border border-[#DFD7C8] shadow-2xl p-6 sm:p-7 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EFE9DE]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#171412]">
                  Confirm Public Release
                </h2>
                <p className="text-xs text-[#635B52] mt-0.5">
                  Only the <strong>{selectedPsRecords.length}</strong> selected problem statement
                  {selectedPsRecords.length === 1 ? '' : 's'} below will be published to the public
                  landing page. Unselected statements remain unchanged.
                </p>
              </div>
              <button
                type="button"
                disabled={bulkPublishing}
                onClick={() => setConfirmBulkPublishOpen(false)}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#F4EFE6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto max-h-64 divide-y divide-[#EFE9DE] rounded-2xl border border-[#E4DDD0] bg-[#FAF7F2]">
              {selectedPsRecords.map((ps) => (
                <div key={ps.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code text-[11px] font-bold text-[#B83B20]">
                        {ps.psId}
                      </span>
                      <span className="text-[11px] text-[#2A6F5B] font-semibold">
                        {ps.domain}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#171412] truncate mt-0.5">
                      {ps.title}
                    </div>
                  </div>
                  <span className="font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[#635B52] shrink-0">
                    {ps.status}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#EFE9DE] flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={bulkPublishing}
                onClick={() => setConfirmBulkPublishOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#635B52] hover:bg-[#F4EFE6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkPublishing || selectedPsRecords.length === 0}
                onClick={() => void handleConfirmBulkPublish()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2A6F5B] hover:bg-[#215747] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {bulkPublishing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Confirm Publish ({selectedPsRecords.length})
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title={deleteTarget?.title || 'Confirm Delete'}
        description={deleteTarget?.description || ''}
        loading={deletingItem}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeletingItem(true);
          try {
            await deleteTarget.onConfirm();
            setDeleteTarget(null);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Delete failed.');
            setDeleteTarget(null);
          } finally {
            setDeletingItem(false);
          }
        }}
      />
    </div>
  );
};
