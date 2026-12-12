import React, { useState, useEffect, useMemo } from 'react';
import {
  Booking,
  TimeSlot,
  VocalClassification,
  VocalEvaluation,
  MemberVocalEvaluationData,
  MinistryMember,
  MinistryAccessRole,
} from '../types/index.ts';
import { useRealtime } from '../context/RealtimeContext.tsx';
import {
  db,
  collection,
  onSnapshot,
  persistToFirestore,
  removeFromFirestore,
} from '../lib/firebase.ts';
import {
  Mic2,
  Save,
  RotateCcw,
  CheckCircle2,
  Trash2,
  Edit3,
  Star,
  UserCheck,
  Award,
  FileText,
  Users,
  UserPlus,
  Calendar,
  Phone,
  Briefcase,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Mic,
  Drum,
  Piano,
  History,
  Settings,
  Shield,
  Key,
  Lock,
  User,
  Eye,
  EyeOff,
  Clock,
  TrendingUp,
  ArrowUpRight,
} from 'lucide-react';
import {
  ViolaoIcon,
  GuitarraIcon,
  BaixoIcon,
} from './MinistryRoleIcons.tsx';

interface AdminDashboardProps {
  onOpenAgencyRegisterModal?: () => void;
  onOpenPartnerRegisterModal?: () => void;
  onOpenConstrutoraRegisterModal?: () => void;
  onOpenBatchModal?: () => void;
  onOpenSingleSlotModal?: () => void;
  onBookSlot?: (slot: TimeSlot, booking?: Booking) => void;
}

const VOCAL_CLASSIFICATIONS: VocalClassification[] = [
  'Baixo',
  'Barítono',
  'Tenor',
  'Contralto',
  'Mezzo-Soprano',
  'Soprano',
];

const EVALUATION_SCALE = [
  { score: 1, label: 'Precisa de acompanhamento inicial' },
  { score: 2, label: 'Básico / Em desenvolvimento' },
  { score: 3, label: 'Bom / Consistente' },
  { score: 4, label: 'Muito bom / Seguro' },
  { score: 5, label: 'Excelente / Referência' },
];

const SUGGESTED_MINISTRY_ROLES = [
  'Ministro',
  'Vocal',
  'Violão',
  'Guitarra',
  'Baixo',
  'Teclado',
  'Bateria',
];

interface CriterionDefinition {
  id: number;
  title: string;
  description: string;
}

const VOCAL_CRITERIA: CriterionDefinition[] = [
  {
    id: 1,
    title: '1. Afinação e Percepção',
    description:
      'Mantém as notas no centro, entra bem no tom e sustenta a afinação após pausas ou modulações.',
  },
  {
    id: 2,
    title: '2. Ritmo e Pulsação',
    description:
      'Acompanha andamento, metrônomo/playback e realiza entradas e cortes sincronizados sem atrasar ou antecipar.',
  },
  {
    id: 3,
    title: '3. Condução (Lead Vocal)',
    description:
      'Conduz a música com clareza, autoridade e segurança, demonstrando autonomia para cantar solo.',
  },
  {
    id: 4,
    title: '4. Percepção Harmônica',
    description:
      'Identifica intervalos (terças, quintas) e sustenta segunda voz ou divisão vocal sem ser puxado pela melodia principal.',
  },
  {
    id: 5,
    title: '5. Blending (Fusão Vocal)',
    description:
      'Ouve os demais integrantes, equilibra o próprio volume e ajusta a emissão para timbrar em unidade com o grupo.',
  },
  {
    id: 6,
    title: '6. Projeção e Registros Vocais',
    description:
      'Projeta com clareza e ressonância sem forçar a garganta, transitando suavemente entre voz de peito, mista e cabeça/falsete.',
  },
  {
    id: 7,
    title: '7. Dicção e Articulação',
    description:
      'Pronuncia com clareza as letras, moldando bem vogais e consoantes para compreensão da igreja.',
  },
  {
    id: 8,
    title: '8. Timbre e Dinâmica',
    description:
      'Controla volume e intensidade (suave nos versos, firme nos refrões) e adapta o timbre às exigências da música.',
  },
  {
    id: 9,
    title: '9. Preparo Prévio',
    description:
      'Estuda as músicas, letras, tonalidades e divisões vocais solicitadas com antecedência.',
  },
  {
    id: 10,
    title: '10. Uso de Microfone e Conjunto',
    description:
      'Mantém distância adequada do microfone, sabe ouvir o retorno e interage bem com a banda e a voz guia.',
  },
];

const buildEmptyScores = (): Record<number, number | null> => {
  const initial: Record<number, number | null> = {};
  VOCAL_CRITERIA.forEach((c) => {
    initial[c.id] = null;
  });
  return initial;
};

const buildEmptyNotes = (): Record<number, string> => {
  const initial: Record<number, string> = {};
  VOCAL_CRITERIA.forEach((c) => {
    initial[c.id] = '';
  });
  return initial;
};

function formatPhoneBR(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function formatDateDisplay(val: string): string {
  if (!val) return 'Não informado';
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-');
    return `${d}/${m}/${y}`;
  }
  return val;
}

function parseDateValue(val?: string): Date | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  if (/^\d{4}-\d{2}$/.test(trimmed)) {
    const [y, m] = trimmed.split('-').map(Number);
    return new Date(y, m - 1, 1);
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    const [d, m, y] = trimmed.split('/').map(Number);
    return new Date(y, m - 1, d);
  }
  if (/^\d{2}\/\d{4}$/.test(trimmed)) {
    const [m, y] = trimmed.split('/').map(Number);
    return new Date(y, m - 1, 1);
  }
  const parsed = new Date(trimmed);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function getMinistryTenureMonths(
  joinedAt?: string,
  exitDate?: string
): number | null {
  const start = parseDateValue(joinedAt);
  if (!start) return null;
  const end = parseDateValue(exitDate) || new Date();
  const totalMonths =
    (end.getFullYear() - start.getFullYear()) * 12 +
    (end.getMonth() - start.getMonth());
  return totalMonths < 0 ? 0 : totalMonths;
}

function formatMonthsDuration(monthsValue: number): string {
  const roundedMonths = Math.round(monthsValue);
  if (roundedMonths <= 0) {
    return '< 1 mês';
  }
  const years = Math.floor(roundedMonths / 12);
  const months = roundedMonths % 12;
  if (years > 0 && months > 0) {
    return `${years} ${years === 1 ? 'ano' : 'anos'} e ${months} ${months === 1 ? 'mês' : 'meses'}`;
  }
  if (years > 0) {
    return `${years} ${years === 1 ? 'ano' : 'anos'}`;
  }
  return `${months} ${months === 1 ? 'mês' : 'meses'}`;
}

function formatMinistryTenure(joinedAt?: string, exitDate?: string): string | null {
  const totalMonths = getMinistryTenureMonths(joinedAt, exitDate);
  if (totalMonths === null) return null;
  return formatMonthsDuration(totalMonths);
}

function buildUsernameBase(fullName: string): string {
  const normalized = (fullName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  const stopWords = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
  const parts = normalized
    .split(/\s+/)
    .filter((p) => p.length > 0 && !stopWords.has(p));
  if (parts.length === 0) return 'usuario';
  if (parts.length === 1) return parts[0];
  return `${parts[0]}.${parts[parts.length - 1]}`;
}

function generateUniqueUsername(
  fullName: string,
  usedUsernames: Set<string>
): string {
  const base = buildUsernameBase(fullName);
  let candidate = base;
  let counter = 2;
  while (usedUsernames.has(candidate.toLowerCase())) {
    candidate = `${base}${counter}`;
    counter++;
  }
  usedUsernames.add(candidate.toLowerCase());
  return candidate;
}

function generateMemberPassword(seedName?: string): string {
  const clean = (seedName || 'qh')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  const prefix = (clean.slice(0, 3) || 'qhl').padEnd(3, 'x');
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}@${randomDigits}`;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = () => {
  const {
    currentUser,
    ministryActiveView: activeTab,
    setMinistryActiveView: setActiveTab,
    ministryMemberSearch: memberSearch,
    ministryNewMemberTrigger,
  } = useRealtime();

  const isMinistryAdmin =
    !currentUser?.ministryRole || currentUser?.ministryRole === 'admin';
  const isMinistryEvaluator = currentUser?.ministryRole === 'evaluator';
  const canEvaluateVocal = isMinistryAdmin || isMinistryEvaluator;

  // --- ABA PESSOAS / INCLUIR CADASTRO STATE ---
  const [members, setMembers] = useState<MinistryMember[]>([]);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState('');
  const [memberBirthDate, setMemberBirthDate] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberJoinedAt, setMemberJoinedAt] = useState('');
  const [memberExitDate, setMemberExitDate] = useState('');
  const [memberRoles, setMemberRoles] = useState('');
  const [memberVocalClassification, setMemberVocalClassification] =
    useState<VocalClassification>('Não definida');
  const [isSavingMember, setIsSavingMember] = useState(false);
  const [memberFeedback, setMemberFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [expandedMemberIds, setExpandedMemberIds] = useState<Record<string, boolean>>({});
  const [memberCardActiveTab, setMemberCardActiveTab] = useState<
    Record<string, 'dados' | 'avaliacoes'>
  >({});
  const [confirmDeleteMemberId, setConfirmDeleteMemberId] = useState<string | null>(
    null
  );

  // --- ABA AVALIAÇÃO VOCAL STATE ---
  const [evaluatingMemberId, setEvaluatingMemberId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [classification, setClassification] = useState<VocalClassification>('Não definida');
  const [scores, setScores] = useState<Record<number, number | null>>(buildEmptyScores);
  const [notes, setNotes] = useState<Record<number, string>>(buildEmptyNotes);

  const [savedEvaluations, setSavedEvaluations] = useState<VocalEvaluation[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showCriteriaValidationError, setShowCriteriaValidationError] =
    useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteMemberEvalId, setConfirmDeleteMemberEvalId] = useState<
    string | null
  >(null);

  // --- ABA CONFIGURAÇÕES (PERFIS DE ACESSO, USUÁRIOS E SENHAS) STATE ---
  const [selectedConfigMemberId, setSelectedConfigMemberId] = useState<string>('');
  const [configAccessRole, setConfigAccessRole] =
    useState<MinistryAccessRole>('evaluator');
  const [configUsername, setConfigUsername] = useState<string>('');
  const [configPassword, setConfigPassword] = useState<string>('');
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [isGeneratingAllCredentials, setIsGeneratingAllCredentials] =
    useState<boolean>(false);
  const [configFeedback, setConfigFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Sync Firestore collections
  useEffect(() => {
    if (!db) return;
    const unsubEvals = onSnapshot(
      collection(db, 'vocal_evaluations'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as VocalEvaluation)
          .sort((a, b) =>
            (b.updatedAt || b.createdAt || '').localeCompare(
              a.updatedAt || a.createdAt || ''
            )
          );
        setSavedEvaluations(list);
      },
      () => {}
    );

    const unsubMembers = onSnapshot(
      collection(db, 'ministry_members'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as MinistryMember)
          .sort((a, b) =>
            (a.name || '').localeCompare(b.name || '', 'pt-BR', {
              sensitivity: 'base',
            })
          );
        setMembers(list);
      },
      () => {}
    );

    return () => {
      unsubEvals();
      unsubMembers();
    };
  }, []);

  // --- HANDLERS: ABA PESSOAS & INCLUIR CADASTRO ---
  const normalizeMinistryRoleName = (role: string): string => {
    const trimmed = role.trim();
    const r = trimmed.toLowerCase();
    if (r.includes('ministro') || r.includes('lead')) {
      return 'Ministro';
    }
    if (
      r.includes('back') ||
      r.includes('segunda') ||
      r.includes('vocal') ||
      r.includes('voz') ||
      r.includes('cant')
    ) {
      return 'Vocal';
    }
    if (r.includes('violão') || r.includes('violao')) {
      return 'Violão';
    }
    if (r.includes('guitarra')) {
      return 'Guitarra';
    }
    if (r.includes('baixo')) {
      return 'Baixo';
    }
    if (r.includes('teclado') || r.includes('piano')) {
      return 'Teclado';
    }
    if (r.includes('bateria') || r.includes('percuss')) {
      return 'Bateria';
    }
    return trimmed;
  };

  const getRoleOrderWeight = (role: string): number => {
    const r = role.toLowerCase();
    // 0: Ministro
    if (r.includes('ministro') || r.includes('lead')) {
      return 0;
    }
    // 1: Vocal
    if (
      r.includes('vocal') ||
      r.includes('back') ||
      r.includes('segunda') ||
      r.includes('voz') ||
      r.includes('cant')
    ) {
      return 1;
    }
    // 2: Violão
    if (r.includes('violão') || r.includes('violao')) {
      return 2;
    }
    // 3: Guitarra
    if (r.includes('guitarra')) {
      return 3;
    }
    // 4: Baixo
    if (r.includes('baixo')) {
      return 4;
    }
    // 5: Teclado
    if (r.includes('teclado') || r.includes('piano')) {
      return 5;
    }
    // 6: Bateria
    if (r.includes('bateria') || r.includes('percuss')) {
      return 6;
    }
    return 99;
  };

  const isExcludedMinistryRole = (role: string): boolean => {
    const r = role.toLowerCase();
    return (
      r.includes('mesa de som') ||
      r.includes('áudio') ||
      r.includes('audio') ||
      r.includes('mídia') ||
      r.includes('midia') ||
      r.includes('projeção') ||
      r.includes('projecao')
    );
  };

  const getSortedRoleBadges = (rolesStr?: string): string[] => {
    const seen = new Set<string>();
    return (rolesStr || '')
      .split(',')
      .map((r) => r.trim())
      .filter((r) => Boolean(r) && !isExcludedMinistryRole(r))
      .map((r) => normalizeMinistryRoleName(r))
      .filter((r) => {
        const key = r.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => {
        const wa = getRoleOrderWeight(a);
        const wb = getRoleOrderWeight(b);
        if (wa !== wb) return wa - wb;
        return a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
      });
  };

  const selectedRoleList = useMemo(() => {
    return getSortedRoleBadges(memberRoles);
  }, [memberRoles]);

  const handleToggleSuggestedRole = (roleItem: string) => {
    const exists = selectedRoleList.some(
      (r) => r.toLowerCase() === roleItem.toLowerCase()
    );
    let next: string[];
    if (exists) {
      next = selectedRoleList.filter(
        (r) => r.toLowerCase() !== roleItem.toLowerCase()
      );
    } else {
      next = [...selectedRoleList, roleItem];
    }
    const sortedNext = getSortedRoleBadges(next.join(', '));
    setMemberRoles(sortedNext.join(', '));
  };

  const handleResetMemberForm = () => {
    setEditingMemberId(null);
    setMemberName('');
    setMemberBirthDate('');
    setMemberPhone('');
    setMemberJoinedAt('');
    setMemberExitDate('');
    setMemberRoles('');
    setMemberVocalClassification('Não definida');
    setMemberFeedback(null);
  };

  useEffect(() => {
    if (ministryNewMemberTrigger > 0) {
      handleResetMemberForm();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [ministryNewMemberTrigger]);

  const handleOpenNewMemberTab = () => {
    handleResetMemberForm();
    setActiveTab('incluir_cadastro');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim()) {
      setMemberFeedback({
        type: 'error',
        text: 'Por favor, informe o Nome da pessoa.',
      });
      return;
    }

    setIsSavingMember(true);
    setMemberFeedback(null);

    try {
      const nowIso = new Date().toISOString();
      const id =
        editingMemberId ||
        `member_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const existing = members.find((m) => m.id === id);

      const trimmedExitDate = memberExitDate.trim();
      const existingVocalEval = existing ? getMemberVocalEvaluation(existing) : null;
      const updatedVocalEvaluation: MemberVocalEvaluationData | undefined =
        existingVocalEval
          ? {
              ...existingVocalEval,
              classification: memberVocalClassification,
              evaluatedAt: existingVocalEval.evaluatedAt || nowIso,
            }
          : memberVocalClassification !== 'Não definida'
            ? {
                classification: memberVocalClassification,
                scores: buildEmptyScores(),
                notes: buildEmptyNotes(),
                averageScore: null,
                evaluatedAt: nowIso,
              }
            : undefined;

      const usedUsernames = new Set<string>(
        members
          .filter((m) => m.id !== id && m.username)
          .map((m) => (m.username || '').toLowerCase())
      );
      const resolvedUsername =
        existing?.username?.trim() ||
        generateUniqueUsername(memberName.trim(), usedUsernames);
      const resolvedPassword =
        existing?.password?.trim() || generateMemberPassword(memberName.trim());
      const resolvedAccessRole: MinistryAccessRole =
        existing?.accessRole || 'member';

      const record: MinistryMember = {
        id,
        name: memberName.trim(),
        birthDate: memberBirthDate.trim(),
        phone: memberPhone.trim(),
        joinedAt: memberJoinedAt.trim(),
        ...(trimmedExitDate ? { exitDate: trimmedExitDate } : {}),
        ...(updatedVocalEvaluation ? { vocalEvaluation: updatedVocalEvaluation } : {}),
        accessRole: resolvedAccessRole,
        username: resolvedUsername,
        password: resolvedPassword,
        roles: getSortedRoleBadges(memberRoles).join(', '),
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await persistToFirestore('ministry_members', id, record);
      const linkedEval = savedEvaluations.find(
        (ev) =>
          (ev.memberId && ev.memberId === id) ||
          ev.name.trim().toLowerCase() === record.name.trim().toLowerCase()
      );
      if (linkedEval && linkedEval.classification !== memberVocalClassification) {
        const updatedLinkedEval: VocalEvaluation = {
          ...linkedEval,
          memberId: id,
          name: record.name,
          classification: memberVocalClassification,
          updatedAt: nowIso,
        };
        await persistToFirestore(
          'vocal_evaluations',
          linkedEval.id,
          updatedLinkedEval
        );
        setSavedEvaluations((prev) =>
          prev.map((ev) =>
            ev.id === linkedEval.id ? updatedLinkedEval : ev
          )
        );
      }
      setMembers((prev) =>
        [record, ...prev.filter((item) => item.id !== id)].sort((a, b) =>
          (a.name || '').localeCompare(b.name || '', 'pt-BR', {
            sensitivity: 'base',
          })
        )
      );
      handleResetMemberForm();
      setActiveTab(trimmedExitDate ? 'historico' : 'pessoas');
      setMemberFeedback({
        type: 'success',
        text: `Cadastro de "${record.name}" salvo com sucesso!`,
      });
    } catch {
      setMemberFeedback({
        type: 'error',
        text: 'Não foi possível salvar o cadastro. Tente novamente.',
      });
    } finally {
      setIsSavingMember(false);
    }
  };

  const handleEditMember = (member: MinistryMember) => {
    const currentEval = getMemberVocalEvaluation(member);
    setEditingMemberId(member.id);
    setMemberName(member.name || '');
    setMemberBirthDate(member.birthDate || '');
    setMemberPhone(member.phone || '');
    setMemberJoinedAt(member.joinedAt || '');
    setMemberExitDate(member.exitDate || '');
    setMemberRoles(getSortedRoleBadges(member.roles).join(', '));
    setMemberVocalClassification(currentEval?.classification || 'Não definida');
    setMemberFeedback(null);
    setActiveTab('incluir_cadastro');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleExpandMember = (id: string) => {
    setExpandedMemberIds((prev) => (prev[id] ? {} : { [id]: true }));
  };

  const handleDeleteMember = async (member: MinistryMember) => {
    if (confirmDeleteMemberId !== member.id) {
      setConfirmDeleteMemberId(member.id);
      return;
    }

    try {
      await removeFromFirestore('ministry_members', member.id);
      const linkedEvals = savedEvaluations.filter(
        (ev) =>
          (ev.memberId && ev.memberId === member.id) ||
          ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
      );
      for (const ev of linkedEvals) {
        await removeFromFirestore('vocal_evaluations', ev.id);
      }

      setMembers((prev) => prev.filter((item) => item.id !== member.id));
      if (linkedEvals.length > 0) {
        const linkedIds = new Set(linkedEvals.map((e) => e.id));
        setSavedEvaluations((prev) => prev.filter((ev) => !linkedIds.has(ev.id)));
      }
      setConfirmDeleteMemberId(null);
      handleResetMemberForm();
      setActiveTab(member.exitDate ? 'historico' : 'pessoas');
      setMemberFeedback({
        type: 'success',
        text: `Cadastro de "${member.name}" excluído com sucesso.`,
      });
    } catch {
      setMemberFeedback({
        type: 'error',
        text: 'Não foi possível excluir o cadastro. Tente novamente.',
      });
    }
  };

  const renderRoleIcon = (role: string, className = 'w-4 h-4') => {
    const r = role.toLowerCase();
    if (r.includes('ministro') || r.includes('lead')) {
      return <Mic2 className={className} />;
    }
    if (
      r.includes('vocal') ||
      r.includes('voz') ||
      r.includes('cant') ||
      r.includes('back') ||
      r.includes('segunda')
    ) {
      return <Mic className={className} />;
    }
    if (r.includes('violão') || r.includes('violao')) {
      return <ViolaoIcon className={className} />;
    }
    if (r.includes('guitarra')) {
      return <GuitarraIcon className={className} />;
    }
    if (r.includes('baixo')) {
      return <BaixoIcon className={className} />;
    }
    if (r.includes('teclado') || r.includes('piano')) {
      return <Piano className={className} />;
    }
    if (r.includes('bateria') || r.includes('percuss')) {
      return <Drum className={className} />;
    }
    return <Briefcase className={className} />;
  };

  const filteredActiveMembers = useMemo(() => {
    const activeList = members.filter((m) => !m.exitDate);
    const q = memberSearch.trim().toLowerCase();
    if (!q) return activeList;
    return activeList.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.roles && m.roles.toLowerCase().includes(q)) ||
        (m.phone && m.phone.toLowerCase().includes(q))
    );
  }, [members, memberSearch]);

  const filteredHistoryMembers = useMemo(() => {
    const historyList = members.filter((m) => Boolean(m.exitDate));
    const q = memberSearch.trim().toLowerCase();
    if (!q) return historyList;
    return historyList.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.roles && m.roles.toLowerCase().includes(q)) ||
        (m.phone && m.phone.toLowerCase().includes(q))
    );
  }, [members, memberSearch]);

  // --- HANDLERS: ABA AVALIAÇÃO VOCAL ---
  const evaluatedScoresList = useMemo(() => {
    return Object.values(scores).filter(
      (v): v is number => typeof v === 'number' && v >= 1 && v <= 5
    );
  }, [scores]);

  const averageScore = useMemo(() => {
    if (evaluatedScoresList.length === 0) return null;
    const sum = evaluatedScoresList.reduce((acc, n) => acc + n, 0);
    return Number((sum / evaluatedScoresList.length).toFixed(1));
  }, [evaluatedScoresList]);

  const averageLabel = useMemo(() => {
    if (averageScore === null) return null;
    const rounded = Math.round(averageScore);
    return EVALUATION_SCALE.find((s) => s.score === rounded)?.label || '';
  }, [averageScore]);

  const handleScoreSelect = (criterionId: number, value: number) => {
    setScores((prev) => ({
      ...prev,
      [criterionId]: prev[criterionId] === value ? null : value,
    }));
  };

  const handleNoteChange = (criterionId: number, text: string) => {
    setNotes((prev) => ({
      ...prev,
      [criterionId]: text,
    }));
  };

  const getMemberVocalEvaluation = (
    member: MinistryMember
  ): MemberVocalEvaluationData | null => {
    const matched = savedEvaluations.find(
      (ev) =>
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    if (member.vocalEvaluation) {
      if (
        (!member.vocalEvaluation.classification ||
          member.vocalEvaluation.classification === 'Não definida') &&
        matched?.classification &&
        matched.classification !== 'Não definida'
      ) {
        return {
          ...member.vocalEvaluation,
          classification: matched.classification,
        };
      }
      return member.vocalEvaluation;
    }
    if (!matched) return null;
    return {
      classification: matched.classification,
      scores: matched.scores || {},
      notes: matched.notes || {},
      averageScore: matched.averageScore,
      evaluatedAt: matched.updatedAt || matched.createdAt,
    };
  };

  const hasCompletedVocalEvaluation = (
    member: MinistryMember,
    memberEval: MemberVocalEvaluationData | null
  ): boolean => {
    const hasFilledCriteria = (
      scoresMap?: Record<number, number | null>
    ): boolean => {
      if (!scoresMap) return false;
      return VOCAL_CRITERIA.every((c) => {
        const v = scoresMap[c.id];
        return typeof v === 'number' && v >= 1 && v <= 5;
      });
    };

    if (hasFilledCriteria(memberEval?.scores)) {
      return true;
    }

    if (!member.vocalEvaluation) {
      const matched = savedEvaluations.find(
        (ev) =>
          (ev.memberId && ev.memberId === member.id) ||
          ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
      );
      if (matched && hasFilledCriteria(matched.scores)) {
        return true;
      }
    }

    return false;
  };

  const dashboardStats = useMemo(() => {
    const activeMembers = members.filter((m) => !m.exitDate);
    const historyCount = members.length - activeMembers.length;

    const tenureMonthsList = activeMembers
      .map((m) => getMinistryTenureMonths(m.joinedAt))
      .filter((val): val is number => val !== null)
      .sort((a, b) => a - b);

    const averageTenureMonths =
      tenureMonthsList.length > 0
        ? tenureMonthsList.reduce((acc, n) => acc + n, 0) /
          tenureMonthsList.length
        : null;

    let medianTenureMonths: number | null = null;
    if (tenureMonthsList.length > 0) {
      const mid = Math.floor(tenureMonthsList.length / 2);
      medianTenureMonths =
        tenureMonthsList.length % 2 === 1
          ? tenureMonthsList[mid]
          : (tenureMonthsList[mid - 1] + tenureMonthsList[mid]) / 2;
    }

    const minTenureMonths =
      tenureMonthsList.length > 0 ? tenureMonthsList[0] : null;
    const maxTenureMonths =
      tenureMonthsList.length > 0
        ? tenureMonthsList[tenureMonthsList.length - 1]
        : null;

    const calcPositionPercent = (val: number | null): number => {
      if (
        val === null ||
        minTenureMonths === null ||
        maxTenureMonths === null
      ) {
        return 0;
      }
      if (maxTenureMonths === minTenureMonths) {
        return val > 0 ? 100 : 50;
      }
      const ratio =
        ((val - minTenureMonths) / (maxTenureMonths - minTenureMonths)) * 100;
      return Math.min(100, Math.max(8, Math.round(ratio)));
    };

    const evaluatedVocalCount = activeMembers.filter((member) => {
      const memberEval = getMemberVocalEvaluation(member);
      return hasCompletedVocalEvaluation(member, memberEval);
    }).length;

    const evaluatedVocalPercent =
      activeMembers.length > 0
        ? Math.round((evaluatedVocalCount / activeMembers.length) * 100)
        : 0;

    const pendingVocalCount = Math.max(
      0,
      activeMembers.length - evaluatedVocalCount
    );

    const activeSharePercent =
      members.length > 0
        ? Math.round((activeMembers.length / members.length) * 100)
        : 0;

    return {
      activeCount: activeMembers.length,
      historyCount,
      activeSharePercent,
      tenureSampleCount: tenureMonthsList.length,
      averageTenureLabel:
        averageTenureMonths !== null
          ? formatMonthsDuration(averageTenureMonths)
          : null,
      medianTenureLabel:
        medianTenureMonths !== null
          ? formatMonthsDuration(medianTenureMonths)
          : null,
      minTenureLabel:
        minTenureMonths !== null
          ? formatMonthsDuration(minTenureMonths)
          : null,
      maxTenureLabel:
        maxTenureMonths !== null
          ? formatMonthsDuration(maxTenureMonths)
          : null,
      averagePositionPercent: calcPositionPercent(averageTenureMonths),
      medianPositionPercent: calcPositionPercent(medianTenureMonths),
      evaluatedVocalCount,
      pendingVocalCount,
      evaluatedVocalPercent,
    };
  }, [members, savedEvaluations]);

  const handleOpenMemberVocalEvaluation = (member: MinistryMember) => {
    setEvaluatingMemberId(member.id);
    setName(member.name || '');

    const matchedEval = savedEvaluations.find(
      (ev) =>
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    const embeddedEval = member.vocalEvaluation;

    if (matchedEval) {
      setEditingId(matchedEval.id);
      setClassification(
        embeddedEval?.classification || matchedEval.classification || 'Não definida'
      );
      setScores({
        ...buildEmptyScores(),
        ...(matchedEval.scores || {}),
        ...(embeddedEval?.scores || {}),
      });
      setNotes({
        ...buildEmptyNotes(),
        ...(matchedEval.notes || {}),
        ...(embeddedEval?.notes || {}),
      });
    } else if (embeddedEval) {
      setEditingId(`vocal_${member.id}`);
      setClassification(embeddedEval.classification || 'Não definida');
      setScores({ ...buildEmptyScores(), ...(embeddedEval.scores || {}) });
      setNotes({ ...buildEmptyNotes(), ...(embeddedEval.notes || {}) });
    } else {
      setEditingId(`vocal_${member.id}`);
      setClassification('Não definida');
      setScores(buildEmptyScores());
      setNotes(buildEmptyNotes());
    }

    setFeedbackMsg(null);
    setShowCriteriaValidationError(false);
    setActiveTab('avaliacao');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteMemberVocalEvaluation = async (member: MinistryMember) => {
    if (confirmDeleteMemberEvalId !== member.id) {
      setConfirmDeleteMemberEvalId(member.id);
      return;
    }

    const nowIso = new Date().toISOString();
    const { vocalEvaluation: _removedEval, ...restMember } = member;
    const updatedMember: MinistryMember = {
      ...restMember,
      updatedAt: nowIso,
    };

    await persistToFirestore('ministry_members', member.id, updatedMember);
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? updatedMember : m))
    );

    const matchingEvals = savedEvaluations.filter(
      (ev) =>
        ev.id === `vocal_${member.id}` ||
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    for (const ev of matchingEvals) {
      await removeFromFirestore('vocal_evaluations', ev.id);
    }
    if (matchingEvals.length > 0) {
      const removedIds = new Set(matchingEvals.map((e) => e.id));
      setSavedEvaluations((prev) =>
        prev.filter((item) => !removedIds.has(item.id))
      );
    }

    if (editingMemberId === member.id) {
      setMemberVocalClassification('Não definida');
    }
    if (
      evaluatingMemberId === member.id ||
      editingId === `vocal_${member.id}`
    ) {
      handleResetForm();
    }

    setConfirmDeleteMemberEvalId(null);
    setMemberFeedback({
      type: 'success',
      text: `Avaliação vocal de "${member.name}" excluída com sucesso.`,
    });
  };

  const renderMemberSavedVocalEvaluation = (
    member: MinistryMember,
    showClassificationBar = true
  ) => {
    const memberEval = getMemberVocalEvaluation(member);
    const hasCompletedEval = hasCompletedVocalEvaluation(member, memberEval);
    const vocalClassification =
      memberEval?.classification &&
      memberEval.classification !== 'Não definida'
        ? memberEval.classification
        : null;

    const evalRounded =
      memberEval && memberEval.averageScore !== null
        ? Math.round(memberEval.averageScore)
        : null;
    const evalScaleLabel =
      evalRounded !== null
        ? EVALUATION_SCALE.find((s) => s.score === evalRounded)?.label || ''
        : '';
    const scoredCriteria = memberEval
      ? VOCAL_CRITERIA.filter(
          (c) =>
            (typeof memberEval.scores?.[c.id] === 'number' &&
              (memberEval.scores?.[c.id] as number) >= 1) ||
            Boolean(memberEval.notes?.[c.id]?.trim())
        )
      : [];
    const isConfirmingMemberEvalDelete =
      confirmDeleteMemberEvalId === member.id;

    return (
      <div className="space-y-3 pt-1">
        {/* 1. Linha da Classificação vocal no topo */}
        {showClassificationBar && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
              <UserCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Classificação vocal:</span>
            </div>
            <div className="min-w-0 w-full flex flex-nowrap items-center gap-[2.5px] sm:gap-[3px]">
              {VOCAL_CLASSIFICATIONS.map((item) => {
                const isEnabled =
                  Boolean(vocalClassification) &&
                  (vocalClassification as string).toLowerCase() ===
                    item.toLowerCase();
                return (
                  <span
                    key={item}
                    title={isEnabled ? `${item} (selecionada)` : item}
                    className={`flex-auto min-w-0 inline-flex items-center justify-center h-[18px] px-[2px] sm:px-[3px] rounded-[4px] border text-[8px] sm:text-[9px] font-semibold tracking-tight leading-none whitespace-nowrap transition-colors ${
                      isEnabled
                        ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                        : 'bg-slate-800/40 border-slate-800 text-slate-400 opacity-45'
                    }`}
                  >
                    <span className="truncate">{item}</span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. Embaixo: Avaliação Vocal à esquerda e botão Avaliar à direita */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
              <Mic2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Avaliação Vocal:</span>
            </div>
            {canEvaluateVocal && (
              <button
                type="button"
                onClick={() => handleOpenMemberVocalEvaluation(member)}
                title="Avaliar"
                aria-label="Avaliar"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                <Mic2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>Avaliar</span>
              </button>
            )}
          </div>

          {!hasCompletedEval || !memberEval ? (
            <p className="text-xs text-slate-500">
              Nenhuma avaliação vocal registrada no cadastro
            </p>
          ) : (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-semibold">
                    <Star className="w-3.5 h-3.5 text-cyan-400" />
                    <span>
                      Média:{' '}
                      {memberEval.averageScore !== null
                        ? memberEval.averageScore.toFixed(1)
                        : '—'}
                      {evalScaleLabel ? ` (${evalScaleLabel})` : ''}
                    </span>
                  </span>

                  {memberEval.evaluatedAt && (
                    <span className="text-[11px] text-slate-500">
                      Atualizada em{' '}
                      {new Date(memberEval.evaluatedAt).toLocaleDateString('pt-BR')}
                    </span>
                  )}
                </div>

                {isMinistryAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMemberVocalEvaluation(member)}
                    onBlur={() => setConfirmDeleteMemberEvalId(null)}
                    title="Excluir Avaliação Vocal"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isConfirmingMemberEvalDelete
                        ? 'bg-rose-600 text-white'
                        : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {isConfirmingMemberEvalDelete
                        ? 'Confirmar Exclusão'
                        : 'Excluir Avaliação'}
                    </span>
                  </button>
                )}
              </div>

              {scoredCriteria.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-slate-800/80">
                  {scoredCriteria.map((c) => {
                    const sc = memberEval.scores?.[c.id];
                    const nt = memberEval.notes?.[c.id]?.trim();
                    return (
                      <div
                        key={c.id}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800/90 text-xs flex flex-col gap-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-300 font-medium truncate">
                            {c.title}
                          </span>
                          {typeof sc === 'number' && (
                            <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-bold shrink-0">
                              Nota {sc}
                            </span>
                          )}
                        </div>
                        {nt && (
                          <p className="text-[11px] text-slate-400 leading-snug">
                            {nt}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const handleResetForm = () => {
    setEvaluatingMemberId(null);
    setEditingId(null);
    setName('');
    setClassification('Não definida');
    setScores(buildEmptyScores());
    setNotes(buildEmptyNotes());
    setFeedbackMsg(null);
    setShowCriteriaValidationError(false);
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedbackMsg({
        type: 'error',
        text: 'Por favor, selecione uma pessoa cadastrada na seção 1. Identificação.',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const missingCriteria = VOCAL_CRITERIA.filter((c) => {
      const score = scores[c.id];
      return typeof score !== 'number' || score < 1 || score > 5;
    });

    if (missingCriteria.length > 0) {
      setShowCriteriaValidationError(true);
      setFeedbackMsg({
        type: 'error',
        text:
          missingCriteria.length === 1
            ? `Preencha todos os critérios antes de salvar. Falta atribuir nota em: ${missingCriteria[0].title}.`
            : `Preencha todos os ${VOCAL_CRITERIA.length} critérios antes de salvar (${missingCriteria.length} pendentes). A classificação vocal é opcional.`,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setShowCriteriaValidationError(false);
    setIsSaving(true);
    setFeedbackMsg(null);

    try {
      const nowIso = new Date().toISOString();
      const targetMember =
        (evaluatingMemberId
          ? members.find((m) => m.id === evaluatingMemberId)
          : undefined) ||
        members.find(
          (m) => m.name.trim().toLowerCase() === name.trim().toLowerCase()
        );

      const id =
        editingId ||
        (targetMember
          ? `vocal_${targetMember.id}`
          : `vocal_${Date.now()}_${Math.floor(Math.random() * 1000)}`);
      const existing = savedEvaluations.find((ev) => ev.id === id);

      const record: VocalEvaluation = {
        id,
        ...(targetMember ? { memberId: targetMember.id } : {}),
        name: name.trim(),
        classification,
        scores,
        notes,
        averageScore,
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await persistToFirestore('vocal_evaluations', id, record);
      setSavedEvaluations((prev) => [
        record,
        ...prev.filter((item) => item.id !== id),
      ]);
      setEditingId(id);

      // Salva a avaliação vocal diretamente dentro do cadastro da pessoa (ministry_members)
      if (targetMember) {
        const embeddedVocalEvaluation: MemberVocalEvaluationData = {
          classification,
          scores,
          notes,
          averageScore,
          evaluatedAt: nowIso,
        };
        const updatedMember: MinistryMember = {
          ...targetMember,
          vocalEvaluation: embeddedVocalEvaluation,
          updatedAt: nowIso,
        };
        await persistToFirestore('ministry_members', targetMember.id, updatedMember);
        setMembers((prev) =>
          prev.map((m) => (m.id === targetMember.id ? updatedMember : m))
        );
      }

      if (targetMember) {
        setExpandedMemberIds({ [targetMember.id]: true });
        setMemberCardActiveTab((prev) => ({
          ...prev,
          [targetMember.id]: 'avaliacoes',
        }));
        setEvaluatingMemberId(null);
        setActiveTab(targetMember.exitDate ? 'historico' : 'pessoas');
        setMemberFeedback({
          type: 'success',
          text: `Avaliação vocal de "${targetMember.name}" salva com sucesso!`,
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setFeedbackMsg({
          type: 'success',
          text: `Ficha de Avaliação de "${record.name}" salva com sucesso!`,
        });
      }
    } catch {
      setFeedbackMsg({
        type: 'error',
        text: 'Não foi possível salvar a ficha. Tente novamente.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadEvaluation = (ev: VocalEvaluation) => {
    const matchedMember =
      (ev.memberId ? members.find((m) => m.id === ev.memberId) : undefined) ||
      members.find(
        (m) => m.name.trim().toLowerCase() === (ev.name || '').trim().toLowerCase()
      );
    setEvaluatingMemberId(matchedMember?.id || ev.memberId || null);
    setEditingId(ev.id);
    setName(matchedMember?.name || ev.name || '');
    setClassification(ev.classification || 'Não definida');
    setScores({ ...buildEmptyScores(), ...(ev.scores || {}) });
    setNotes({ ...buildEmptyNotes(), ...(ev.notes || {}) });
    setFeedbackMsg(null);
    setShowCriteriaValidationError(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteEvaluation = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    const targetEval = savedEvaluations.find((ev) => ev.id === id);
    await removeFromFirestore('vocal_evaluations', id);
    setSavedEvaluations((prev) => prev.filter((item) => item.id !== id));

    const targetMember = members.find(
      (m) =>
        (targetEval?.memberId && m.id === targetEval.memberId) ||
        `vocal_${m.id}` === id ||
        (targetEval?.name &&
          m.name.trim().toLowerCase() === targetEval.name.trim().toLowerCase())
    );
    if (targetMember && targetMember.vocalEvaluation) {
      const nowIso = new Date().toISOString();
      const { vocalEvaluation: _removed, ...rest } = targetMember;
      const updatedMember: MinistryMember = {
        ...rest,
        updatedAt: nowIso,
      };
      await persistToFirestore('ministry_members', targetMember.id, updatedMember);
      setMembers((prev) =>
        prev.map((m) => (m.id === targetMember.id ? updatedMember : m))
      );
    }

    if (editingId === id) {
      handleResetForm();
    }
    setConfirmDeleteId(null);
    if (targetMember) {
      setExpandedMemberIds({ [targetMember.id]: true });
      setMemberCardActiveTab((prev) => ({
        ...prev,
        [targetMember.id]: 'avaliacoes',
      }));
      setActiveTab(targetMember.exitDate ? 'historico' : 'pessoas');
      setMemberFeedback({
        type: 'success',
        text: `Avaliação vocal de "${targetMember.name}" excluída com sucesso.`,
      });
    } else {
      setFeedbackMsg({
        type: 'success',
        text: 'Avaliação vocal excluída com sucesso.',
      });
    }
  };

  // --- HANDLERS: ABA CONFIGURAÇÕES (PERFIS DE ACESSO, USUÁRIOS E SENHAS) ---
  const getAccessRoleLabel = (role?: MinistryAccessRole): string => {
    if (role === 'admin') return 'Administrador';
    if (role === 'evaluator') return 'Avaliador';
    return 'Integrante';
  };

  const handleSelectMemberForEvaluation = (memberId: string) => {
    if (!memberId) {
      handleResetForm();
      return;
    }
    const found = members.find((m) => m.id === memberId);
    if (!found) return;
    handleOpenMemberVocalEvaluation(found);
  };

  const handleSelectConfigMember = (memberId: string) => {
    setSelectedConfigMemberId(memberId);
    setConfigFeedback(null);
    if (!memberId) {
      setConfigAccessRole('evaluator');
      setConfigUsername('');
      setConfigPassword('');
      return;
    }
    const target = members.find((m) => m.id === memberId);
    if (!target) return;
    const usedUsernames = new Set<string>(
      members
        .filter((m) => m.id !== target.id && m.username)
        .map((m) => (m.username || '').toLowerCase())
    );
    setConfigAccessRole(target.accessRole || 'evaluator');
    setConfigUsername(
      target.username || generateUniqueUsername(target.name, usedUsernames)
    );
    setConfigPassword(
      target.password || generateMemberPassword(target.name)
    );
  };

  const handleGenerateFormCredentials = () => {
    const target = members.find((m) => m.id === selectedConfigMemberId);
    const baseName = target?.name || 'usuario';
    const usedUsernames = new Set<string>(
      members
        .filter((m) => m.id !== selectedConfigMemberId && m.username)
        .map((m) => (m.username || '').toLowerCase())
    );
    setConfigUsername(generateUniqueUsername(baseName, usedUsernames));
    setConfigPassword(generateMemberPassword(baseName));
  };

  const handleSaveConfigMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConfigMemberId) {
      setConfigFeedback({
        type: 'error',
        text: 'Selecione uma pessoa cadastrada na lista.',
      });
      return;
    }
    const target = members.find((m) => m.id === selectedConfigMemberId);
    if (!target) return;

    const cleanUser = configUsername.trim();
    const cleanPass = configPassword.trim();
    if (!cleanUser || !cleanPass) {
      setConfigFeedback({
        type: 'error',
        text: 'Informe ou gere o usuário e a senha para a pessoa selecionada.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const updated: MinistryMember = {
      ...target,
      accessRole: configAccessRole,
      username: cleanUser,
      password: cleanPass,
      updatedAt: nowIso,
    };

    await persistToFirestore('ministry_members', target.id, updated);
    setMembers((prev) =>
      prev.map((m) => (m.id === target.id ? updated : m))
    );
    setVisiblePasswords((prev) => ({ ...prev, [target.id]: true }));
    setConfigFeedback({
      type: 'success',
      text: `Perfil "${getAccessRoleLabel(configAccessRole)}" e credenciais de "${target.name}" salvos com sucesso!`,
    });
  };

  const handleQuickUpdateMemberRole = async (
    member: MinistryMember,
    nextRole: MinistryAccessRole
  ) => {
    const nowIso = new Date().toISOString();
    const usedUsernames = new Set<string>(
      members
        .filter((m) => m.id !== member.id && m.username)
        .map((m) => (m.username || '').toLowerCase())
    );
    const updated: MinistryMember = {
      ...member,
      accessRole: nextRole,
      username:
        member.username || generateUniqueUsername(member.name, usedUsernames),
      password: member.password || generateMemberPassword(member.name),
      updatedAt: nowIso,
    };
    await persistToFirestore('ministry_members', member.id, updated);
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? updated : m))
    );
    if (selectedConfigMemberId === member.id) {
      setConfigAccessRole(nextRole);
      setConfigUsername(updated.username || '');
      setConfigPassword(updated.password || '');
    }
    setConfigFeedback({
      type: 'success',
      text: `Perfil de "${member.name}" atualizado para ${getAccessRoleLabel(nextRole)}.`,
    });
  };

  const handleQuickGenerateMemberCredentials = async (
    member: MinistryMember
  ) => {
    const nowIso = new Date().toISOString();
    const usedUsernames = new Set<string>(
      members
        .filter((m) => m.id !== member.id && m.username)
        .map((m) => (m.username || '').toLowerCase())
    );
    const nextUsername =
      member.username || generateUniqueUsername(member.name, usedUsernames);
    const nextPassword = generateMemberPassword(member.name);
    const updated: MinistryMember = {
      ...member,
      accessRole: member.accessRole || 'member',
      username: nextUsername,
      password: nextPassword,
      updatedAt: nowIso,
    };
    await persistToFirestore('ministry_members', member.id, updated);
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? updated : m))
    );
    setVisiblePasswords((prev) => ({ ...prev, [member.id]: true }));
    if (selectedConfigMemberId === member.id) {
      setConfigUsername(nextUsername);
      setConfigPassword(nextPassword);
    }
    setConfigFeedback({
      type: 'success',
      text: `Usuário (${nextUsername}) e nova senha gerados para "${member.name}".`,
    });
  };

  const handleGenerateAllUsersCredentials = async (
    regeneratePasswords = false
  ) => {
    if (members.length === 0) {
      setConfigFeedback({
        type: 'error',
        text: 'Nenhuma pessoa cadastrada ainda para gerar usuários e senhas.',
      });
      return;
    }

    setIsGeneratingAllCredentials(true);
    setConfigFeedback(null);
    try {
      const nowIso = new Date().toISOString();
      const usedUsernames = new Set<string>();
      members.forEach((m) => {
        if (m.username && !regeneratePasswords) {
          usedUsernames.add(m.username.toLowerCase());
        }
      });

      const updatedList: MinistryMember[] = [];
      const nextVisible: Record<string, boolean> = {};

      for (const m of members) {
        const nextUsername =
          m.username && m.username.trim()
            ? m.username.trim()
            : generateUniqueUsername(m.name, usedUsernames);
        usedUsernames.add(nextUsername.toLowerCase());
        const nextPassword =
          !regeneratePasswords && m.password && m.password.trim()
            ? m.password.trim()
            : generateMemberPassword(m.name);
        const nextRole: MinistryAccessRole = m.accessRole || 'member';

        const updatedMember: MinistryMember = {
          ...m,
          accessRole: nextRole,
          username: nextUsername,
          password: nextPassword,
          updatedAt: nowIso,
        };
        await persistToFirestore('ministry_members', m.id, updatedMember);
        updatedList.push(updatedMember);
        nextVisible[m.id] = true;
      }

      setMembers(updatedList);
      setVisiblePasswords((prev) => ({ ...prev, ...nextVisible }));
      if (selectedConfigMemberId) {
        const sel = updatedList.find((m) => m.id === selectedConfigMemberId);
        if (sel) {
          setConfigUsername(sel.username || '');
          setConfigPassword(sel.password || '');
        }
      }

      setConfigFeedback({
        type: 'success',
        text: `Usuários e senhas gerados e salvos para todos os ${updatedList.length} integrantes cadastrados!`,
      });
    } catch {
      setConfigFeedback({
        type: 'error',
        text: 'Não foi possível gerar as credenciais. Tente novamente.',
      });
    } finally {
      setIsGeneratingAllCredentials(false);
    }
  };

  // Auto-preenche usuário e senha caso algum integrante cadastrado ainda não possua credenciais
  useEffect(() => {
    if (members.length === 0) return;
    const missing = members.filter((m) => !m.username || !m.password);
    if (missing.length === 0) return;

    const usedUsernames = new Set<string>(
      members
        .filter((m) => m.username)
        .map((m) => (m.username || '').toLowerCase())
    );
    const nowIso = new Date().toISOString();
    missing.forEach((m) => {
      const nextUser =
        m.username || generateUniqueUsername(m.name, usedUsernames);
      const nextPass = m.password || generateMemberPassword(m.name);
      const updated: MinistryMember = {
        ...m,
        accessRole: m.accessRole || 'member',
        username: nextUser,
        password: nextPass,
        updatedAt: m.updatedAt || nowIso,
      };
      persistToFirestore('ministry_members', m.id, updated);
    });
  }, [members]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho específico por Aba (fonte mais suave, sem negrito e tamanho reduzido) */}
      {(activeTab === 'home' || activeTab === 'configuracoes') && (
        <div className="pt-1">
          {activeTab === 'home' && (
            <p className="text-sm sm:text-base font-normal text-slate-300 leading-relaxed">
              Liderança e gestão de Ministério de Louvor: cuidando de pessoas, estruturando processos e impulsionando o crescimento espiritual e técnico da equipe.
            </p>
          )}

          {activeTab === 'configuracoes' && (
            <p className="text-sm sm:text-base font-normal text-slate-300 leading-relaxed">
              Gestão de perfis de acesso (Administrador, Avaliador e Integrante) e geração de usuário e senha para todas as pessoas cadastradas no Ministério de Louvor.
            </p>
          )}
        </div>
      )}

      {/* ==========================================================================
          DASHBOARD: CARDS DE INDICADORES LADO A LADO E ATALHO DE PESSOAS
          ========================================================================== */}
      {activeTab === 'home' && (
        <div className="space-y-5 pt-1">
          {/* Grid de 4 cards independentes lado a lado */}
          <section
            aria-label="Indicadores do Ministério"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
          >
            {/* Card 1: Quantidade de membros */}
            <button
              type="button"
              onClick={() => setActiveTab('pessoas')}
              className="qhall-kpi-card group relative overflow-hidden text-left rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70"
            >
              <div
                aria-hidden="true"
                className="qhall-kpi-top-line pointer-events-none absolute inset-x-6 top-0 h-px opacity-75 group-hover:opacity-100 transition-opacity duration-200"
              />
              <div
                aria-hidden="true"
                className="qhall-kpi-glow pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full blur-xl opacity-75 group-hover:opacity-100 transition-opacity duration-300"
              />

              <div className="relative flex items-center justify-between gap-2">
                <span className="qhall-kpi-label text-xs font-semibold">
                  Membros ativos
                </span>
                <ArrowUpRight className="qhall-kpi-icon w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0" />
              </div>

              <div className="relative">
                <div className="qhall-kpi-value text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight leading-none">
                  {dashboardStats.activeCount}
                </div>
              </div>

              <div className="relative space-y-2">
                <div className="qhall-kpi-track w-full h-1.5 rounded-full overflow-hidden">
                  <div
                    className="qhall-kpi-fill h-full rounded-full transition-all duration-500"
                    style={{ width: `${dashboardStats.activeSharePercent}%` }}
                  />
                </div>
                <p className="qhall-kpi-sub text-[11px] sm:text-xs leading-snug truncate">
                  {dashboardStats.historyCount > 0 ? (
                    <>
                      <span>Ativos</span>
                      <span className="mx-1 opacity-60" aria-hidden="true">
                        ·
                      </span>
                      <span className="tabular-nums">
                        {dashboardStats.historyCount} no histórico
                      </span>
                    </>
                  ) : (
                    <span>Equipe ativa cadastrada</span>
                  )}
                </p>
              </div>
            </button>

            {/* Card 2: Média de tempo de ministério */}
            <article className="qhall-kpi-card group relative overflow-hidden rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5">
              <div
                aria-hidden="true"
                className="qhall-kpi-top-line pointer-events-none absolute inset-x-6 top-0 h-px opacity-75 group-hover:opacity-100 transition-opacity duration-200"
              />
              <div
                aria-hidden="true"
                className="qhall-kpi-glow pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full blur-xl opacity-70 group-hover:opacity-100 transition-opacity duration-300"
              />

              <div className="relative flex items-center justify-between gap-2">
                <span className="qhall-kpi-label text-xs font-semibold">
                  Média de ministério
                </span>
                <Clock className="qhall-kpi-icon w-4 h-4 shrink-0" />
              </div>

              <div className="relative">
                <div className="qhall-kpi-value text-lg sm:text-2xl font-extrabold tabular-nums tracking-tight leading-tight">
                  {dashboardStats.averageTenureLabel ?? '—'}
                </div>
              </div>

              <div className="relative space-y-2">
                <div className="qhall-kpi-track relative w-full h-1.5 rounded-full overflow-hidden">
                  <div
                    className="qhall-kpi-fill h-full rounded-full transition-all duration-500"
                    style={{ width: `${dashboardStats.averagePositionPercent}%` }}
                  />
                </div>
                <p className="qhall-kpi-sub text-[11px] sm:text-xs leading-snug tabular-nums truncate">
                  {dashboardStats.tenureSampleCount > 0
                    ? `Base: ${dashboardStats.tenureSampleCount} de ${dashboardStats.activeCount} com ingresso`
                    : 'Sem data de ingresso'}
                </p>
              </div>
            </article>

            {/* Card 3: Mediana de tempo de ministério */}
            <article className="qhall-kpi-card group relative overflow-hidden rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5">
              <div
                aria-hidden="true"
                className="qhall-kpi-top-line pointer-events-none absolute inset-x-6 top-0 h-px opacity-75 group-hover:opacity-100 transition-opacity duration-200"
              />
              <div
                aria-hidden="true"
                className="qhall-kpi-glow pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full blur-xl opacity-70 group-hover:opacity-100 transition-opacity duration-300"
              />

              <div className="relative flex items-center justify-between gap-2">
                <span className="qhall-kpi-label text-xs font-semibold">
                  Mediana de ministério
                </span>
                <TrendingUp className="qhall-kpi-icon w-4 h-4 shrink-0" />
              </div>

              <div className="relative">
                <div className="qhall-kpi-value text-lg sm:text-2xl font-extrabold tabular-nums tracking-tight leading-tight">
                  {dashboardStats.medianTenureLabel ?? '—'}
                </div>
              </div>

              <div className="relative space-y-2">
                <div className="qhall-kpi-track relative w-full h-1.5 rounded-full overflow-hidden">
                  <div
                    className="qhall-kpi-fill h-full rounded-full transition-all duration-500"
                    style={{ width: `${dashboardStats.medianPositionPercent}%` }}
                  />
                </div>
                <p className="qhall-kpi-sub text-[11px] sm:text-xs leading-snug tabular-nums truncate">
                  {dashboardStats.minTenureLabel && dashboardStats.maxTenureLabel ? (
                    <>
                      <span>Mín: {dashboardStats.minTenureLabel}</span>
                      <span className="mx-1 opacity-60" aria-hidden="true">
                        ·
                      </span>
                      <span>Máx: {dashboardStats.maxTenureLabel}</span>
                    </>
                  ) : (
                    <span>Sem data de ingresso</span>
                  )}
                </p>
              </div>
            </article>

            {/* Card 4: Avaliação vocal feita */}
            <button
              type="button"
              onClick={() =>
                setActiveTab(canEvaluateVocal ? 'avaliacao' : 'pessoas')
              }
              className="qhall-kpi-card group relative overflow-hidden text-left rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70"
            >
              <div
                aria-hidden="true"
                className="qhall-kpi-top-line pointer-events-none absolute inset-x-6 top-0 h-px opacity-75 group-hover:opacity-100 transition-opacity duration-200"
              />
              <div
                aria-hidden="true"
                className="qhall-kpi-glow pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full blur-xl opacity-75 group-hover:opacity-100 transition-opacity duration-300"
              />

              <div className="relative flex items-center justify-between gap-2">
                <span className="qhall-kpi-label text-xs font-semibold">
                  Avaliação vocal
                </span>
                <ArrowUpRight className="qhall-kpi-icon w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0" />
              </div>

              <div className="relative flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="qhall-kpi-value-accent text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight leading-none">
                    {dashboardStats.evaluatedVocalCount}
                  </span>
                  <span className="qhall-kpi-sub text-xs sm:text-sm font-semibold tabular-nums">
                    /{dashboardStats.activeCount}
                  </span>
                </div>

                {/* Anel circular dinâmico de progresso */}
                <div className="relative w-11 h-11 sm:w-12 sm:h-12 shrink-0 flex items-center justify-center">
                  <svg
                    viewBox="0 0 44 44"
                    className="w-full h-full -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                      className="qhall-kpi-ring-track"
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={113.1}
                      strokeDashoffset={
                        113.1 - (dashboardStats.evaluatedVocalPercent / 100) * 113.1
                      }
                      className="qhall-kpi-ring-progress transition-all duration-500"
                    />
                  </svg>
                  <span className="qhall-kpi-ring-text absolute text-[10px] font-bold tabular-nums">
                    {dashboardStats.evaluatedVocalPercent}%
                  </span>
                </div>
              </div>

              <p className="qhall-kpi-sub relative text-[11px] sm:text-xs leading-snug tabular-nums truncate">
                {dashboardStats.activeCount === 0
                  ? 'Nenhum membro ativo'
                  : dashboardStats.pendingVocalCount === 0
                  ? 'Toda a equipe avaliada'
                  : `${dashboardStats.pendingVocalCount} ${dashboardStats.pendingVocalCount === 1 ? 'pendente' : 'pendentes'} de avaliação`}
              </p>
            </button>
          </section>

          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 shadow-lg transition-all flex flex-col sm:flex-row sm:items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('pessoas')}
              className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-sm sm:text-base font-extrabold shadow-md transition-all cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Users className="w-5 h-5" />
              <span>Pessoas</span>
            </button>

            <p className="text-xs sm:text-sm font-normal text-slate-300 leading-relaxed">
              Gestão e cadastro dos integrantes do Ministério de Louvor: acompanhamento da equipe, contatos, histórico de ingresso e funções desempenhadas.
            </p>
          </div>
        </div>
      )}

      {/* ==========================================================================
          ABA 1 (VIA MENU): PESSOAS (LISTA COM AS PESSOAS CADASTRADAS)
          ========================================================================== */}
      {activeTab === 'pessoas' && (
        <div className="space-y-6">
          {/* Alerta de Feedback após salvar */}
          {memberFeedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center gap-2.5 ${
                memberFeedback.type === 'success'
                  ? 'bg-cyan-500/10 border-cyan-500/35 text-cyan-300'
                  : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{memberFeedback.text}</span>
            </div>
          )}

          {/* Cabeçalho Pessoas Cadastradas direto no fundo da página */}
          <div className="flex items-center gap-3 pt-1">
            <Users className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-white">
                Pessoas Cadastradas
              </h3>
              <p className="text-xs text-slate-400">
                Integrantes registrados no Ministério de Louvor
              </p>
            </div>
          </div>

          {/* Cards dos membros ativos direto no fundo da página */}
          {filteredActiveMembers.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4 shadow-lg">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto">
                <Users className="w-6 h-6 text-cyan-400" />
              </div>
              <div className="space-y-1">
                <p className="text-sm sm:text-base font-bold text-white">
                  {members.filter((m) => !m.exitDate).length === 0
                    ? 'Nenhuma pessoa cadastrada ainda'
                    : 'Nenhum integrante encontrado para a busca'}
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {members.filter((m) => !m.exitDate).length === 0
                    ? 'Clique no botão abaixo para abrir a aba de cadastro e incluir o primeiro integrante do Ministério de Louvor.'
                    : 'Tente outro termo de pesquisa.'}
                </p>
              </div>
              {members.filter((m) => !m.exitDate).length === 0 && (
                <button
                  type="button"
                  onClick={handleOpenNewMemberTab}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 hover:from-cyan-400 hover:via-blue-400 hover:to-indigo-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-cyan-500/20 transition-all cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Incluir Cadastro</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 items-start">
              {filteredActiveMembers.map((member) => {
                const isExpanded = Boolean(expandedMemberIds[member.id]);
                const roleBadges = getSortedRoleBadges(member.roles);
                const memberEval = getMemberVocalEvaluation(member);
                const vocalClassification =
                  memberEval?.classification &&
                  memberEval.classification !== 'Não definida'
                    ? memberEval.classification
                    : null;
                const ministryTenure = formatMinistryTenure(
                  member.joinedAt,
                  member.exitDate
                );
                const hasVocalEvalDone = hasCompletedVocalEvaluation(
                  member,
                  memberEval
                );

                return (
                  <div
                    key={member.id}
                    className="min-w-0 px-3 sm:px-4 pt-2.5 pb-2.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 shadow-lg transition-all flex flex-col gap-1"
                  >
                    {/* Linha do Nome com ícone de edição (ao estender) e flechinha direto no fundo */}
                    <div
                      onClick={() => toggleExpandMember(member.id)}
                      className="flex items-center justify-between gap-2 cursor-pointer select-none min-w-0"
                    >
                      <h4 className="font-extrabold text-white text-[16.5px] sm:text-[18px] leading-tight truncate">
                        {member.name}
                      </h4>
                      <div className="flex items-center gap-2 shrink-0">
                        {isExpanded && isMinistryAdmin && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditMember(member);
                            }}
                            title="Editar cadastro"
                            aria-label="Editar cadastro"
                            className="p-1 text-cyan-400 hover:opacity-80 transition-opacity cursor-pointer flex items-center justify-center"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleExpandMember(member.id);
                          }}
                          title={isExpanded ? 'Recolher card' : 'Expandir card'}
                          aria-label={isExpanded ? 'Recolher card' : 'Expandir card'}
                          className="p-1 text-cyan-400 hover:opacity-80 transition-opacity cursor-pointer flex items-center justify-center"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Linha abaixo do nome (apenas quando recolhido): todas as funções em cinza clarinho, destacando em cor apenas as habilitadas */}
                    {!isExpanded && (
                      <div className="pt-0.5 min-w-0 w-full flex flex-nowrap items-center gap-[2.5px] sm:gap-[3px]">
                        {SUGGESTED_MINISTRY_ROLES.map((role) => {
                          const isEnabled = roleBadges.some(
                            (r) => r.toLowerCase() === role.toLowerCase()
                          );
                          return (
                            <span
                              key={role}
                              title={
                                isEnabled
                                  ? `${role} (habilitada)`
                                  : `${role} (não habilitada)`
                              }
                              className={`flex-auto min-w-0 inline-flex items-center justify-center gap-[2px] h-[18px] px-[2px] sm:px-[3px] rounded-[4px] border text-[8px] sm:text-[9px] font-semibold tracking-tight leading-none whitespace-nowrap transition-colors ${
                                isEnabled
                                  ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                                  : 'bg-slate-800/40 border-slate-800 text-slate-400 opacity-45'
                              }`}
                            >
                              {renderRoleIcon(
                                role,
                                `w-[8.5px] h-[8.5px] sm:w-[9.5px] sm:h-[9.5px] shrink-0 ${
                                  isEnabled ? 'text-cyan-400' : 'text-slate-400'
                                }`
                              )}
                              <span>{role}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Tags compactas: Tipo vocal, Tempo de Ministério e Avaliação aparecem apenas no card reduzido */}
                    {!isExpanded &&
                      (vocalClassification || ministryTenure || hasVocalEvalDone) && (
                        <div className="flex flex-wrap items-center gap-[3px] pt-0.5 min-w-0">
                          {vocalClassification && (
                            <span
                              title={`Classificação Vocal: ${vocalClassification}`}
                              className="h-[17px] px-[5px] rounded-[4px] bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[9px] font-semibold inline-flex items-center justify-center leading-none whitespace-nowrap"
                            >
                              {vocalClassification}
                            </span>
                          )}
                          {ministryTenure && (
                            <span
                              title={`Tempo de Ministério: ${ministryTenure}`}
                              className="h-[17px] px-[5px] rounded-[4px] bg-slate-950 border border-slate-800 text-slate-300 text-[9px] font-semibold inline-flex items-center gap-[3px] leading-none whitespace-nowrap"
                            >
                              <Calendar className="w-[9px] h-[9px] text-cyan-400 shrink-0" />
                              <span>{ministryTenure}</span>
                            </span>
                          )}
                          {hasVocalEvalDone && (
                            <span
                              title="Avaliação Vocal Realizada (critérios preenchidos)"
                              className="h-[17px] px-[5px] rounded-[4px] bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[9px] font-semibold inline-flex items-center gap-[3px] leading-none whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-[9px] h-[9px] text-cyan-400 shrink-0" />
                              <span>Avaliação Vocal</span>
                            </span>
                          )}
                        </div>
                      )}

                    {/* Card estendido: abas "Dados" e "Avaliações" abaixo do nome */}
                    {isExpanded &&
                      (() => {
                        const cardTab =
                          memberCardActiveTab[member.id] || 'dados';
                        return (
                          <div className="space-y-2.5 pt-1.5 animate-in fade-in">
                            {/* Seletor de Abas do Card: Dados | Avaliações (linha deslizante laranja) */}
                            <div className="relative grid grid-cols-2 border-b border-slate-800">
                              <button
                                type="button"
                                onClick={() =>
                                  setMemberCardActiveTab((prev) => ({
                                    ...prev,
                                    [member.id]: 'dados',
                                  }))
                                }
                                className={`py-2 px-3 text-xs font-bold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 ${
                                  cardTab === 'dados'
                                    ? 'text-cyan-400'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                <Users className="w-3.5 h-3.5 shrink-0" />
                                <span>Dados</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setMemberCardActiveTab((prev) => ({
                                    ...prev,
                                    [member.id]: 'avaliacoes',
                                  }))
                                }
                                className={`py-2 px-3 text-xs font-bold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 ${
                                  cardTab === 'avaliacoes'
                                    ? 'text-cyan-400'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                <Mic2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Vocal</span>
                              </button>

                              <span
                                aria-hidden="true"
                                className={`pointer-events-none absolute bottom-0 left-0 h-[2px] w-1/2 bg-orange-500 rounded-full transition-transform duration-300 ease-out ${
                                  cardTab === 'avaliacoes'
                                    ? 'translate-x-full'
                                    : 'translate-x-0'
                                }`}
                              />
                            </div>

                            {cardTab === 'dados' ? (
                              <div className="space-y-2.5 animate-in fade-in">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-300">
                                  <div className="flex items-center gap-2">
                                    <Calendar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                    <span>
                                      <strong className="text-slate-400">Nascimento:</strong>{' '}
                                      {formatDateDisplay(member.birthDate)}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <Phone className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                    <span>
                                      <strong className="text-slate-400">Telefone:</strong>{' '}
                                      {member.phone || 'Não informado'}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 sm:col-span-2">
                                    <Calendar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                    <span>
                                      <strong className="text-slate-400">
                                        Ingresso no ministério:
                                      </strong>{' '}
                                      {formatDateDisplay(member.joinedAt)}
                                    </span>
                                  </div>
                                </div>

                                {/* Funções que desempenha detalhadas */}
                                <div className="space-y-1.5">
                                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                                    <Briefcase className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                    <span>Funções que desempenha:</span>
                                  </div>
                                  <div className="min-w-0 w-full flex flex-nowrap items-center gap-[2.5px] sm:gap-[3px]">
                                    {SUGGESTED_MINISTRY_ROLES.map((role) => {
                                      const isEnabled = roleBadges.some(
                                        (r) => r.toLowerCase() === role.toLowerCase()
                                      );
                                      return (
                                        <span
                                          key={role}
                                          title={
                                            isEnabled
                                              ? `${role} (habilitada)`
                                              : `${role} (não habilitada)`
                                          }
                                          className={`flex-auto min-w-0 inline-flex items-center justify-center gap-[2px] h-[18px] px-[2px] sm:px-[3px] rounded-[4px] border text-[8px] sm:text-[9px] font-semibold tracking-tight leading-none whitespace-nowrap transition-colors ${
                                            isEnabled
                                              ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                                              : 'bg-slate-800/40 border-slate-800 text-slate-400 opacity-45'
                                          }`}
                                        >
                                          {renderRoleIcon(
                                            role,
                                            `w-[8.5px] h-[8.5px] sm:w-[9.5px] sm:h-[9.5px] shrink-0 ${
                                              isEnabled ? 'text-cyan-400' : 'text-slate-400'
                                            }`
                                          )}
                                          <span>{role}</span>
                                        </span>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="animate-in fade-in">
                                {/* Avaliação Vocal salva dentro do cadastro */}
                                {renderMemberSavedVocalEvaluation(member)}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==========================================================================
          ABA 1B (VIA ÍCONE HISTÓRICO EM PESSOAS): HISTÓRICO DE INTEGRANTES
          ========================================================================== */}
      {activeTab === 'historico' && (
        <div className="space-y-6">
          {/* Alerta de Feedback após salvar ou excluir */}
          {memberFeedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center gap-2.5 ${
                memberFeedback.type === 'success'
                  ? 'bg-cyan-500/10 border-cyan-500/35 text-cyan-300'
                  : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{memberFeedback.text}</span>
            </div>
          )}

          {/* Cabeçalho Histórico direto no fundo da página */}
          <div className="flex items-center gap-3 pt-1">
            <History className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-white">
                Histórico de Integrantes
              </h3>
              <p className="text-xs text-slate-400">
                Integrantes que não fazem mais parte do Ministério de Louvor
              </p>
            </div>
          </div>

          {filteredHistoryMembers.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4 shadow-lg">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto">
                <History className="w-6 h-6 text-cyan-400" />
              </div>
              <div className="space-y-1">
                <p className="text-sm sm:text-base font-bold text-white">
                  {members.filter((m) => Boolean(m.exitDate)).length === 0
                    ? 'Nenhum integrante no histórico ainda'
                    : 'Nenhum integrante encontrado no histórico'}
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {members.filter((m) => Boolean(m.exitDate)).length === 0
                    ? 'Quando a data de saída for informada no cadastro de um integrante, o card dele passará a aparecer aqui.'
                    : 'Tente outro termo de pesquisa.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('pessoas')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-cyan-400" />
                <span>Voltar para Pessoas</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 items-start">
              {filteredHistoryMembers.map((member) => {
                  const isExpanded = Boolean(expandedMemberIds[member.id]);
                  const roleBadges = getSortedRoleBadges(member.roles);
                  const memberEval = getMemberVocalEvaluation(member);
                  const vocalClassification =
                    memberEval?.classification &&
                    memberEval.classification !== 'Não definida'
                      ? memberEval.classification
                      : null;
                  const ministryTenure = formatMinistryTenure(
                    member.joinedAt,
                    member.exitDate
                  );
                  const hasVocalEvalDone = hasCompletedVocalEvaluation(
                    member,
                    memberEval
                  );

                  return (
                    <div
                      key={member.id}
                      className="min-w-0 px-3 sm:px-4 pt-2.5 pb-2.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 shadow-lg transition-all flex flex-col gap-1"
                    >
                      {/* Linha do Nome com ícone de edição (ao estender) e flechinha direto no fundo */}
                      <div
                        onClick={() => toggleExpandMember(member.id)}
                        className="flex items-center justify-between gap-2 cursor-pointer select-none min-w-0"
                      >
                        <h4 className="font-extrabold text-white text-[16.5px] sm:text-[18px] leading-tight truncate">
                          {member.name}
                        </h4>
                        <div className="flex items-center gap-2 shrink-0">
                          {isExpanded && isMinistryAdmin && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEditMember(member);
                              }}
                              title="Editar cadastro"
                              aria-label="Editar cadastro"
                              className="p-1 text-cyan-400 hover:opacity-80 transition-opacity cursor-pointer flex items-center justify-center"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleExpandMember(member.id);
                            }}
                            title={isExpanded ? 'Recolher card' : 'Expandir card'}
                            aria-label={isExpanded ? 'Recolher card' : 'Expandir card'}
                            className="p-1 text-cyan-400 hover:opacity-80 transition-opacity cursor-pointer flex items-center justify-center"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Linha abaixo do nome (apenas quando recolhido): todas as funções em cinza clarinho, destacando em cor apenas as habilitadas */}
                      {!isExpanded && (
                        <div className="pt-0.5 min-w-0 w-full flex flex-nowrap items-center gap-[2.5px] sm:gap-[3px]">
                          {SUGGESTED_MINISTRY_ROLES.map((role) => {
                            const isEnabled = roleBadges.some(
                              (r) => r.toLowerCase() === role.toLowerCase()
                            );
                            return (
                              <span
                                key={role}
                                title={
                                  isEnabled
                                    ? `${role} (habilitada)`
                                    : `${role} (não habilitada)`
                                }
                                className={`flex-auto min-w-0 inline-flex items-center justify-center gap-[2px] h-[18px] px-[2px] sm:px-[3px] rounded-[4px] border text-[8px] sm:text-[9px] font-semibold tracking-tight leading-none whitespace-nowrap transition-colors ${
                                  isEnabled
                                    ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                                    : 'bg-slate-800/40 border-slate-800 text-slate-400 opacity-45'
                                }`}
                              >
                                {renderRoleIcon(
                                  role,
                                  `w-[8.5px] h-[8.5px] sm:w-[9.5px] sm:h-[9.5px] shrink-0 ${
                                    isEnabled ? 'text-cyan-400' : 'text-slate-400'
                                  }`
                                )}
                                <span>{role}</span>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {/* Tags compactas: Tipo vocal, Tempo de Ministério e Avaliação aparecem apenas no card reduzido */}
                      {!isExpanded &&
                        (vocalClassification || ministryTenure || hasVocalEvalDone) && (
                          <div className="flex flex-wrap items-center gap-[3px] pt-0.5 min-w-0">
                            {vocalClassification && (
                              <span
                                title={`Classificação Vocal: ${vocalClassification}`}
                                className="h-[17px] px-[5px] rounded-[4px] bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[9px] font-semibold inline-flex items-center justify-center leading-none whitespace-nowrap"
                              >
                                {vocalClassification}
                              </span>
                            )}
                            {ministryTenure && (
                              <span
                                title={`Tempo de Ministério: ${ministryTenure}`}
                                className="h-[17px] px-[5px] rounded-[4px] bg-slate-950 border border-slate-800 text-slate-300 text-[9px] font-semibold inline-flex items-center gap-[3px] leading-none whitespace-nowrap"
                              >
                                <Calendar className="w-[9px] h-[9px] text-cyan-400 shrink-0" />
                                <span>{ministryTenure}</span>
                              </span>
                            )}
                            {hasVocalEvalDone && (
                              <span
                                title="Avaliação Vocal Realizada (critérios preenchidos)"
                                className="h-[17px] px-[5px] rounded-[4px] bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[9px] font-semibold inline-flex items-center gap-[3px] leading-none whitespace-nowrap"
                              >
                                <CheckCircle2 className="w-[9px] h-[9px] text-cyan-400 shrink-0" />
                                <span>Avaliação Vocal</span>
                              </span>
                            )}
                          </div>
                        )}

                      {/* Card estendido no Histórico: abas "Dados" e "Avaliações" */}
                      {isExpanded &&
                        (() => {
                          const cardTab =
                            memberCardActiveTab[member.id] || 'dados';
                          return (
                            <div className="space-y-2.5 pt-1.5 animate-in fade-in">
                              {/* Seletor de Abas do Card: Dados | Avaliações (linha deslizante laranja) */}
                              <div className="relative grid grid-cols-2 border-b border-slate-800">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setMemberCardActiveTab((prev) => ({
                                      ...prev,
                                      [member.id]: 'dados',
                                    }))
                                  }
                                  className={`py-2 px-3 text-xs font-bold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 ${
                                    cardTab === 'dados'
                                      ? 'text-cyan-400'
                                      : 'text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  <Users className="w-3.5 h-3.5 shrink-0" />
                                  <span>Dados</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setMemberCardActiveTab((prev) => ({
                                      ...prev,
                                      [member.id]: 'avaliacoes',
                                    }))
                                  }
                                  className={`py-2 px-3 text-xs font-bold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 ${
                                    cardTab === 'avaliacoes'
                                      ? 'text-cyan-400'
                                      : 'text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  <Mic2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>Vocal</span>
                                </button>

                                <span
                                  aria-hidden="true"
                                  className={`pointer-events-none absolute bottom-0 left-0 h-[2px] w-1/2 bg-orange-500 rounded-full transition-transform duration-300 ease-out ${
                                    cardTab === 'avaliacoes'
                                      ? 'translate-x-full'
                                      : 'translate-x-0'
                                  }`}
                                />
                              </div>

                              {cardTab === 'dados' ? (
                                <div className="space-y-2.5 animate-in fade-in">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-300">
                                    <div className="flex items-center gap-2">
                                      <Calendar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                      <span>
                                        <strong className="text-slate-400">Nascimento:</strong>{' '}
                                        {formatDateDisplay(member.birthDate)}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <Phone className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                      <span>
                                        <strong className="text-slate-400">Telefone:</strong>{' '}
                                        {member.phone || 'Não informado'}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <Calendar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                      <span>
                                        <strong className="text-slate-400">
                                          Ingresso no ministério:
                                        </strong>{' '}
                                        {formatDateDisplay(member.joinedAt)}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <Calendar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                      <span>
                                        <strong className="text-slate-400">
                                          Saída do ministério:
                                        </strong>{' '}
                                        {formatDateDisplay(member.exitDate || '')}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Funções que desempenha detalhadas */}
                                  <div className="space-y-1.5">
                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                                      <Briefcase className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                      <span>Funções que desempenha:</span>
                                    </div>
                                    <div className="min-w-0 w-full flex flex-nowrap items-center gap-[2.5px] sm:gap-[3px]">
                                      {SUGGESTED_MINISTRY_ROLES.map((role) => {
                                        const isEnabled = roleBadges.some(
                                          (r) => r.toLowerCase() === role.toLowerCase()
                                        );
                                        return (
                                          <span
                                            key={role}
                                            title={
                                              isEnabled
                                                ? `${role} (habilitada)`
                                                : `${role} (não habilitada)`
                                            }
                                            className={`flex-auto min-w-0 inline-flex items-center justify-center gap-[2px] h-[18px] px-[2px] sm:px-[3px] rounded-[4px] border text-[8px] sm:text-[9px] font-semibold tracking-tight leading-none whitespace-nowrap transition-colors ${
                                              isEnabled
                                                ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                                                : 'bg-slate-800/40 border-slate-800 text-slate-400 opacity-45'
                                            }`}
                                          >
                                            {renderRoleIcon(
                                              role,
                                              `w-[8.5px] h-[8.5px] sm:w-[9.5px] sm:h-[9.5px] shrink-0 ${
                                                isEnabled ? 'text-cyan-400' : 'text-slate-400'
                                              }`
                                            )}
                                            <span>{role}</span>
                                          </span>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="animate-in fade-in">
                                  {/* Avaliação Vocal salva dentro do cadastro */}
                                  {renderMemberSavedVocalEvaluation(member)}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* ==========================================================================
          ABA 2: INCLUIR CADASTRO (FORMULÁRIO DE CADASTRO DE PESSOAS DO MINISTÉRIO)
          ========================================================================== */}
      {activeTab === 'incluir_cadastro' && (
        <form onSubmit={handleSaveMember} className="space-y-6">
          {/* Cabeçalho direto no fundo da página (mesmo formato da aba Pessoas) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-3">
              <UserPlus className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg sm:text-xl font-extrabold text-white">
                    {editingMemberId
                      ? 'Editar Cadastro de Pessoa'
                      : 'Cadastro de Pessoas do Ministério'}
                  </h3>
                  {editingMemberId && (
                    <span className="px-2.5 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold">
                      Editando cadastro
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  Preencha os dados do integrante e suas funções
                </p>
              </div>
            </div>
          </div>

          {/* Alerta de Feedback */}
          {memberFeedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center gap-2.5 ${
                memberFeedback.type === 'success'
                  ? 'bg-cyan-500/10 border-cyan-500/35 text-cyan-300'
                  : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{memberFeedback.text}</span>
            </div>
          )}

          {/* Card do Formulário direto no fundo da página */}
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* 1. Nome */}
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-400">
                  Nome:
                </label>
                <input
                  type="text"
                  required
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Digite o nome completo..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                />
              </div>

              {/* 2. Data de nascimento */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-400">
                  Data de nascimento:
                </label>
                <input
                  type="date"
                  value={memberBirthDate}
                  onChange={(e) => setMemberBirthDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                />
              </div>

              {/* 3. Telefone */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-400">
                  Telefone:
                </label>
                <input
                  type="tel"
                  value={memberPhone}
                  onChange={(e) => setMemberPhone(formatPhoneBR(e.target.value))}
                  placeholder="(00) 00000-0000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                />
              </div>

              {/* 4. Data de entrada (Ingresso no ministério) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-400">
                  Data de entrada (Ingresso no ministério):
                </label>
                <input
                  type="date"
                  value={memberJoinedAt}
                  onChange={(e) => setMemberJoinedAt(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                />
              </div>

              {/* 5. Data de saída do ministério (editável pelo Administrador) */}
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-400">
                    Data de saída do ministério (opcional — preencha apenas se o integrante saiu):
                  </label>
                  {memberExitDate && (
                    <button
                      type="button"
                      onClick={() => setMemberExitDate('')}
                      className="text-xs font-semibold text-cyan-400 hover:underline cursor-pointer"
                    >
                      Limpar data de saída
                    </button>
                  )}
                </div>
                <input
                  type="date"
                  value={memberExitDate}
                  onChange={(e) => setMemberExitDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                />
              </div>

              {/* 5. Funções que desempenha */}
              <div className="sm:col-span-2 space-y-2">
                <label className="block text-xs font-semibold text-slate-400">
                  Funções que desempenha:
                </label>

                <div className="min-w-0 w-full flex flex-nowrap items-center gap-[3px] sm:gap-[4px]">
                  {SUGGESTED_MINISTRY_ROLES.map((roleItem) => {
                    const isSelected = selectedRoleList.some(
                      (r) => r.toLowerCase() === roleItem.toLowerCase()
                    );
                    return (
                      <button
                        key={roleItem}
                        type="button"
                        onClick={() => handleToggleSuggestedRole(roleItem)}
                        title={
                          isSelected
                            ? `${roleItem} (habilitada — clique para remover)`
                            : `${roleItem} (clique para habilitar)`
                        }
                        className={`flex-auto min-w-0 inline-flex items-center justify-center gap-[2.5px] sm:gap-[4px] h-[28px] sm:h-[32px] px-[2px] sm:px-[5px] rounded-[6px] border text-[8.5px] sm:text-[11px] font-semibold tracking-tight leading-none whitespace-nowrap transition-all cursor-pointer select-none ${
                          isSelected
                            ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                            : 'bg-slate-800/40 border-slate-800 text-slate-400 opacity-45 hover:opacity-80'
                        }`}
                      >
                        {renderRoleIcon(
                          roleItem,
                          `w-[9px] h-[9px] sm:w-[12px] sm:h-[12px] shrink-0 ${
                            isSelected ? 'text-cyan-400' : 'text-slate-400'
                          }`
                        )}
                        <span>{roleItem}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 6. Classificação Vocal (exibida em uma Tag ao lado dos ícones no card da pessoa) */}
              <div className="sm:col-span-2 space-y-2">
                <label className="block text-xs font-semibold text-slate-400">
                  Classificação vocal:
                </label>
                <div className="min-w-0 w-full flex flex-nowrap items-center gap-[3px] sm:gap-[4px]">
                  {VOCAL_CLASSIFICATIONS.map((item) => {
                    const isSelected =
                      memberVocalClassification.toLowerCase() ===
                      item.toLowerCase();
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() =>
                          setMemberVocalClassification((prev) =>
                            prev.toLowerCase() === item.toLowerCase()
                              ? 'Não definida'
                              : item
                          )
                        }
                        aria-pressed={isSelected}
                        className={`flex-auto min-w-0 inline-flex items-center justify-center h-[28px] sm:h-[32px] px-[2px] sm:px-[5px] rounded-[6px] border text-[8.5px] sm:text-[11px] font-semibold tracking-tight leading-none whitespace-nowrap transition-all cursor-pointer select-none ${
                          isSelected
                            ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                            : 'bg-slate-800/40 border-slate-800 text-slate-400 opacity-45 hover:opacity-80'
                        }`}
                      >
                        <span className="truncate">{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 7. Avaliação Vocal salva dentro do cadastro (quando estiver editando o cadastro) */}
              {editingMemberId &&
                (() => {
                  const currentMember = members.find(
                    (m) => m.id === editingMemberId
                  );
                  return currentMember ? (
                    <div className="sm:col-span-2 pt-2 border-t border-slate-800/80">
                      {renderMemberSavedVocalEvaluation(currentMember, false)}
                    </div>
                  ) : null;
                })()}
            </div>

            {/* Ações do Card (com ícone de exclusão apenas ao abrir a edição) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
              <div>
                {editingMemberId &&
                  isMinistryAdmin &&
                  (() => {
                    const editingMember = members.find(
                      (m) => m.id === editingMemberId
                    );
                    if (!editingMember) return null;
                    const isConfirmingDelete =
                      confirmDeleteMemberId === editingMember.id;
                    return (
                      <button
                        type="button"
                        onClick={() => handleDeleteMember(editingMember)}
                        onBlur={() => setConfirmDeleteMemberId(null)}
                        title="Excluir cadastro"
                        aria-label="Excluir cadastro"
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          isConfirmingDelete
                            ? 'bg-rose-600 text-white'
                            : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {isConfirmingDelete
                            ? 'Confirmar Exclusão'
                            : 'Excluir Cadastro'}
                        </span>
                      </button>
                    );
                  })()}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const editingMember = editingMemberId
                      ? members.find((m) => m.id === editingMemberId)
                      : undefined;
                    setActiveTab(editingMember?.exitDate ? 'historico' : 'pessoas');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-cyan-400" />
                  Voltar
                </button>

                <button
                  type="button"
                  onClick={handleResetMemberForm}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                  Limpar
                </button>

                <button
                  type="submit"
                  disabled={isSavingMember}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSavingMember
                    ? 'Salvando...'
                    : editingMemberId
                      ? 'Salvar Alterações'
                      : 'Cadastrar Pessoa'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ==========================================================================
          ABA 3 (VIA MENU): FICHA DE AVALIAÇÃO TÉCNICA VOCAL — MINISTÉRIO DE LOUVOR
          ========================================================================== */}
      {activeTab === 'avaliacao' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveEvaluation} className="space-y-6">
            {/* Cabeçalho direto no fundo da página com ícones Salvar, Excluir e Voltar no canto direito */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-3 min-w-0">
                <Mic2 className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
                <h3 className="text-lg sm:text-xl font-extrabold text-white truncate">
                  Ficha de Avaliação Técnica Vocal
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={isSaving}
                  title="Salvar avaliação"
                  aria-label="Salvar avaliação"
                  className="p-1.5 text-cyan-400 hover:opacity-80 transition-opacity cursor-pointer disabled:opacity-40 flex items-center justify-center"
                >
                  <Save className="w-5 h-5" />
                </button>

                {editingId && isMinistryAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDeleteEvaluation(editingId)}
                    onBlur={() => setConfirmDeleteId(null)}
                    title={
                      confirmDeleteId === editingId
                        ? 'Clique novamente para confirmar exclusão'
                        : 'Excluir avaliação'
                    }
                    aria-label="Excluir avaliação"
                    className={`p-1.5 transition-all cursor-pointer flex items-center justify-center ${
                      confirmDeleteId === editingId
                        ? 'text-rose-500 scale-110'
                        : 'text-rose-400 hover:text-rose-300'
                    }`}
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const selectedMember =
                      (evaluatingMemberId
                        ? members.find((m) => m.id === evaluatingMemberId)
                        : undefined) ||
                      members.find(
                        (m) =>
                          m.name.trim().toLowerCase() ===
                          name.trim().toLowerCase()
                      );
                    if (selectedMember) {
                      setExpandedMemberIds({ [selectedMember.id]: true });
                      setMemberCardActiveTab((prev) => ({
                        ...prev,
                        [selectedMember.id]: 'avaliacoes',
                      }));
                    }
                    setActiveTab(selectedMember?.exitDate ? 'historico' : 'pessoas');
                  }}
                  title="Voltar"
                  aria-label="Voltar"
                  className="p-1.5 text-cyan-400 hover:opacity-80 transition-opacity cursor-pointer flex items-center justify-center"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Feedback Alert */}
            {feedbackMsg && (
              <div
                className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center gap-2.5 ${
                  feedbackMsg.type === 'success'
                    ? 'bg-cyan-500/10 border-cyan-500/35 text-cyan-300'
                    : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{feedbackMsg.text}</span>
              </div>
            )}

            {/* 1. IDENTIFICAÇÃO (Card direto no fundo da página) */}
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-4">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                <h4 className="font-extrabold text-white text-base sm:text-lg leading-snug">
                  1. Identificação
                </h4>
              </div>

              <div className="space-y-4">
                {/* Pessoa selecionada */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-400">
                    Pessoa selecionada:
                  </label>
                  <select
                    value={
                      evaluatingMemberId ||
                      members.find(
                        (m) =>
                          m.name.trim().toLowerCase() ===
                          name.trim().toLowerCase()
                      )?.id ||
                      (name.trim() ? `__custom__:${name.trim()}` : '')
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.startsWith('__custom__:')) return;
                      handleSelectMemberForEvaluation(val);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all cursor-pointer"
                  >
                    <option value="">
                      Selecione uma pessoa cadastrada...
                    </option>
                    {name.trim() &&
                      !evaluatingMemberId &&
                      !members.some(
                        (m) =>
                          m.name.trim().toLowerCase() ===
                          name.trim().toLowerCase()
                      ) && (
                        <option value={`__custom__:${name.trim()}`}>
                          {name.trim()}
                        </option>
                      )}
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Classificação vocal (opcional) */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-400">
                    Classificação vocal <span className="font-normal text-slate-500">(opcional)</span>:
                  </label>
                  <div className="min-w-0 w-full flex flex-nowrap items-center gap-[3px] sm:gap-[4px]">
                    {VOCAL_CLASSIFICATIONS.map((item) => {
                      const isSelected =
                        classification.toLowerCase() === item.toLowerCase();
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() =>
                            setClassification((prev) =>
                              prev.toLowerCase() === item.toLowerCase()
                                ? 'Não definida'
                                : item
                            )
                          }
                          aria-pressed={isSelected}
                          className={`flex-auto min-w-0 inline-flex items-center justify-center h-[28px] sm:h-[32px] px-[2px] sm:px-[5px] rounded-[6px] border text-[8.5px] sm:text-[11px] font-semibold tracking-tight leading-none whitespace-nowrap transition-all cursor-pointer select-none ${
                            isSelected
                              ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                              : 'bg-slate-800/40 border-slate-800 text-slate-400 opacity-45 hover:opacity-80'
                          }`}
                        >
                          <span className="truncate">{item}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* 2. CRITÉRIOS TÉCNICOS E MUSICAIS (Cabeçalho direto no fundo da página) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-3">
                <Star className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
                <div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-white">
                    2. Critérios Técnicos e Musicais (Notas de 1 a 5)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Critérios avaliados: <strong className="text-white">{evaluatedScoresList.length}/10</strong> • Média:{' '}
                    <strong className="text-cyan-400">
                      {averageScore !== null ? averageScore.toFixed(1) : '—'}
                    </strong>
                    {averageLabel ? ` (${averageLabel})` : ''}
                  </p>
                </div>
              </div>
            </div>

            {/* Escala de Avaliação (Card direto no fundo da página) */}
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-3">
              <div className="text-xs font-semibold text-slate-400">
                Escala de Avaliação:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {EVALUATION_SCALE.map((item) => (
                  <div
                    key={item.score}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    <span className="w-5 h-5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-extrabold flex items-center justify-center shrink-0">
                      {item.score}
                    </span>
                    <span className="text-slate-300 font-medium leading-snug">
                      = {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Cards dos Critérios direto no fundo da página */}
            <div className="space-y-4">
              {VOCAL_CRITERIA.map((criterion) => {
                const selectedScore = scores[criterion.id];
                const noteValue = notes[criterion.id] || '';
                const selectedScaleLabel = selectedScore
                  ? EVALUATION_SCALE.find((s) => s.score === selectedScore)?.label
                  : null;

                  const isMissingRequired =
                    showCriteriaValidationError && !selectedScore;

                  return (
                    <div
                      key={criterion.id}
                      className={`p-5 rounded-2xl bg-slate-900 border shadow-lg space-y-3 transition-all ${
                        selectedScore
                          ? 'border-cyan-500/40'
                          : isMissingRequired
                            ? 'border-rose-500/60'
                            : 'border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {/* 1. Critério como título & 2. Embaixo o descritivo */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <h4 className="font-extrabold text-white text-base sm:text-lg leading-snug">
                            {criterion.title}
                          </h4>
                          {selectedScore ? (
                            <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold">
                              Nota {selectedScore} • {selectedScaleLabel}
                            </span>
                          ) : isMissingRequired ? (
                            <span className="text-xs font-semibold text-rose-400">
                              Nota obrigatória
                            </span>
                          ) : null}
                        </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {criterion.description}
                      </p>
                    </div>

                    {/* 3. Embaixo o quadro de notas (1 a 5) */}
                    <div className="space-y-1.5 pt-1">
                      <div className="text-xs font-semibold text-slate-400">
                        Nota (1–5):
                      </div>
                      <div className="grid grid-cols-5 gap-2">
                        {[1, 2, 3, 4, 5].map((num) => {
                          const active = selectedScore === num;
                          return (
                            <button
                              key={num}
                              type="button"
                              onClick={() => handleScoreSelect(criterion.id, num)}
                              title={`Nota ${num}`}
                              className={`h-10 rounded-xl font-extrabold text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center border ${
                                active
                                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 border-cyan-400 text-white shadow-md'
                                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-cyan-500/50 hover:text-white'
                              }`}
                            >
                              {num}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4. Embaixo observação */}
                    <div className="space-y-1.5 pt-1">
                      <label className="block text-xs font-semibold text-slate-400">
                        Observações rápidas:
                      </label>
                      <input
                        type="text"
                        value={noteValue}
                        onChange={(e) =>
                          handleNoteChange(criterion.id, e.target.value)
                        }
                        placeholder="Digite uma observação rápida sobre este critério..."
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs transition-all"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Botão de salvar no fim do formulário */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-slate-400 tabular-nums">
                {evaluatedScoresList.length < VOCAL_CRITERIA.length
                  ? `Preencha todos os critérios para salvar (${evaluatedScoresList.length}/${VOCAL_CRITERIA.length})`
                  : `Todos os ${VOCAL_CRITERIA.length} critérios preenchidos`}
              </span>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Salvando...' : 'Salvar'}</span>
              </button>
            </div>
          </form>

          {/* Lista de Fichas de Avaliação Salvas direto no fundo da página */}
          {savedEvaluations.length > 0 && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center gap-3">
                <FileText className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
                <div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-white">
                    Fichas de Avaliação Salvas
                  </h3>
                  <p className="text-xs text-slate-400">
                    Avaliações técnicas registradas no Ministério de Louvor
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {savedEvaluations.map((ev) => {
                  const isCurrent = editingId === ev.id;
                  const isConfirmingDelete = confirmDeleteId === ev.id;
                  const dateStr = ev.updatedAt
                    ? new Date(ev.updatedAt).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })
                    : '';

                  return (
                    <div
                      key={ev.id}
                      className={`p-5 rounded-2xl bg-slate-900 border shadow-lg transition-all flex flex-col justify-between gap-4 ${
                        isCurrent
                          ? 'border-cyan-500/60'
                          : 'border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-extrabold text-white text-base sm:text-lg leading-snug">
                            {ev.name}
                          </h4>
                          <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold shrink-0">
                            {ev.classification}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-xs text-slate-300">
                          <span>
                            <strong className="text-slate-400">Média:</strong>{' '}
                            <strong className="text-cyan-400">
                              {ev.averageScore !== null &&
                              ev.averageScore !== undefined
                                ? Number(ev.averageScore).toFixed(1)
                                : '—'}
                            </strong>
                          </span>
                          {dateStr && (
                            <>
                              <span className="text-slate-600">•</span>
                              <span>
                                <strong className="text-slate-400">Data:</strong> {dateStr}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800/80">
                        <button
                          type="button"
                          onClick={() => handleLoadEvaluation(ev)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                          Abrir / Editar
                        </button>

                        {isMinistryAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteEvaluation(ev.id)}
                            onBlur={() => setConfirmDeleteId(null)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                              isConfirmingDelete
                                ? 'bg-rose-600 text-white'
                                : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {isConfirmingDelete ? 'Confirmar' : 'Excluir'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==========================================================================
          ABA 4 (VIA MENU): CONFIGURAÇÕES — PERFIS DE ACESSO, USUÁRIOS E SENHAS
          ========================================================================== */}
      {activeTab === 'configuracoes' && isMinistryAdmin && (
        <div className="space-y-6">
          {/* Cabeçalho Configurações */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-3">
              <Settings className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
              <div>
                <h3 className="text-lg sm:text-xl font-extrabold text-white">
                  Configurações e Perfis de Acesso
                </h3>
                <p className="text-xs text-slate-400">
                  Defina perfis (Administrador, Avaliador e Integrante) e gere usuários e senhas para todas as pessoas cadastradas
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleGenerateAllUsersCredentials(false)}
                disabled={isGeneratingAllCredentials}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                <Key className="w-3.5 h-3.5" />
                <span>
                  {isGeneratingAllCredentials
                    ? 'Gerando...'
                    : 'Gerar Usuário e Senha para Todos'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleGenerateAllUsersCredentials(true)}
                disabled={isGeneratingAllCredentials}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                <span>Regerar Senhas de Todos</span>
              </button>
            </div>
          </div>

          {/* Alerta de Feedback das Configurações */}
          {configFeedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center gap-2.5 ${
                configFeedback.type === 'success'
                  ? 'bg-cyan-500/10 border-cyan-500/35 text-cyan-300'
                  : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{configFeedback.text}</span>
            </div>
          )}

          {/* Cards Explicativos dos Perfis de Acesso */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-1.5">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-cyan-400 shrink-0" />
                <h4 className="font-extrabold text-white text-sm sm:text-base">
                  Perfil Administrador
                </h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Acesso total ao sistema: cadastra e edita pessoas, altera datas de entrada e saída, efetua e exclui avaliações vocais e gerencia perfis, usuários e senhas.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-1.5">
              <div className="flex items-center gap-2">
                <Mic2 className="w-4 h-4 text-cyan-400 shrink-0" />
                <h4 className="font-extrabold text-white text-sm sm:text-base">
                  Perfil Avaliador
                </h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Permissão para efetuar e atualizar avaliações técnicas vocais selecionando dentre as pessoas cadastradas, além de consultar a lista de integrantes.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-1.5">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-cyan-400 shrink-0" />
                <h4 className="font-extrabold text-white text-sm sm:text-base">
                  Perfil Integrante
                </h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Acesso de consulta aos integrantes e às avaliações vocais salvas utilizando o usuário e senha gerados individualmente.
              </p>
            </div>
          </div>

          {/* Formulário: Selecionar dentre as pessoas cadastradas para atribuir Perfil (Avaliador / Administrador / Integrante) e Usuário/Senha */}
          <form
            onSubmit={handleSaveConfigMember}
            className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-cyan-400 shrink-0" />
              <h4 className="font-extrabold text-white text-base sm:text-lg leading-snug">
                Atribuir Perfil de Acesso e Credenciais
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
              {/* Selecionar dentre as pessoas cadastradas */}
              <div className="sm:col-span-2 lg:col-span-5 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-400">
                  Selecionar dentre as pessoas cadastradas:
                </label>
                <select
                  value={selectedConfigMemberId}
                  onChange={(e) => handleSelectConfigMember(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all cursor-pointer"
                >
                  <option value="">Selecione uma pessoa cadastrada...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({getAccessRoleLabel(m.accessRole)})
                    </option>
                  ))}
                </select>
              </div>

              {/* Selecionar Perfil de Acesso */}
              <div className="sm:col-span-2 lg:col-span-7 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-400">
                  Perfil de acesso:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'admin', label: 'Administrador' },
                      { id: 'evaluator', label: 'Avaliador' },
                      { id: 'member', label: 'Integrante' },
                    ] as { id: MinistryAccessRole; label: string }[]
                  ).map((roleOption) => {
                    const isSelected = configAccessRole === roleOption.id;
                    return (
                      <button
                        key={roleOption.id}
                        type="button"
                        onClick={() => setConfigAccessRole(roleOption.id)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          isSelected
                            ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                        }`}
                      >
                        <span>{roleOption.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Usuário */}
              <div className="lg:col-span-5 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-400">
                  Usuário de acesso:
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={configUsername}
                    onChange={(e) => setConfigUsername(e.target.value)}
                    placeholder="Ex: nome.sobrenome"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                  />
                </div>
              </div>

              {/* Senha */}
              <div className="lg:col-span-4 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-400">
                  Senha de acesso:
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={configPassword}
                    onChange={(e) => setConfigPassword(e.target.value)}
                    placeholder="Ex: qhl@1234"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                  />
                </div>
              </div>

              {/* Botão Gerar Usuário e Senha para o selecionado */}
              <div className="lg:col-span-3 flex items-end">
                <button
                  type="button"
                  onClick={handleGenerateFormCredentials}
                  className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <Key className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Gerar Usuário e Senha</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800/80">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Salvar Perfil e Credenciais</span>
              </button>
            </div>
          </form>

          {/* Lista de Todos os Usuários Cadastrados (Perfis, Usuários e Senhas) */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Users className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
              <div>
                <h3 className="text-lg sm:text-xl font-extrabold text-white">
                  Usuários, Senhas e Perfis das Pessoas Cadastradas
                </h3>
                <p className="text-xs text-slate-400">
                  Altere o perfil rapidamente ou consulte o usuário e a senha gerados para cada pessoa
                </p>
              </div>
            </div>

            {/* Card fixo do Administrador Master */}
            <div className="p-4 rounded-2xl bg-slate-900 border border-cyan-500/40 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-extrabold text-white text-sm sm:text-base">
                    Administrador QHall (Acesso Master)
                  </h4>
                  <span className="px-2.5 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold">
                    Administrador
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <span>
                    <strong className="text-slate-400">Usuário:</strong>{' '}
                    <code className="text-cyan-300 font-bold">Qhall</code>
                  </span>
                  <span>
                    <strong className="text-slate-400">Senha:</strong>{' '}
                    <code className="text-cyan-300 font-bold">@dmin</code>
                  </span>
                </div>
              </div>
            </div>

            {members.length === 0 ? (
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
                Nenhuma pessoa cadastrada ainda. Cadastre integrantes na aba Pessoas para gerar seus usuários e senhas.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {members.map((member) => {
                  const roleValue: MinistryAccessRole =
                    member.accessRole || 'member';
                  const isPassVisible = Boolean(visiblePasswords[member.id]);

                  return (
                    <div
                      key={member.id}
                      className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 shadow-lg space-y-3 transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-extrabold text-white text-sm sm:text-base leading-snug">
                            {member.name}
                          </h4>
                          <p className="text-[11px] text-slate-400">
                            {member.roles || 'Sem função informada'}
                          </p>
                        </div>

                        <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold shrink-0">
                          {getAccessRoleLabel(roleValue)}
                        </span>
                      </div>

                      {/* Seletor rápido de perfil do usuário */}
                      <div className="space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-400">
                          Perfil de acesso:
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(
                            [
                              { id: 'admin', label: 'Administrador' },
                              { id: 'evaluator', label: 'Avaliador' },
                              { id: 'member', label: 'Integrante' },
                            ] as { id: MinistryAccessRole; label: string }[]
                          ).map((opt) => {
                            const active = roleValue === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  handleQuickUpdateMemberRole(member, opt.id)
                                }
                                className={`py-1.5 px-2 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                                  active
                                    ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Usuário e Senha gerados */}
                      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-3">
                          <span>
                            <strong className="text-slate-400">Usuário:</strong>{' '}
                            <code className="text-cyan-300 font-bold">
                              {member.username || '—'}
                            </code>
                          </span>

                          <span className="inline-flex items-center gap-1.5">
                            <strong className="text-slate-400">Senha:</strong>{' '}
                            <code className="text-cyan-300 font-bold">
                              {member.password
                                ? isPassVisible
                                  ? member.password
                                  : '•••••••'
                                : '—'}
                            </code>
                            {member.password && (
                              <button
                                type="button"
                                onClick={() =>
                                  setVisiblePasswords((prev) => ({
                                    ...prev,
                                    [member.id]: !prev[member.id],
                                  }))
                                }
                                title={
                                  isPassVisible ? 'Ocultar senha' : 'Ver senha'
                                }
                                className="text-slate-400 hover:text-white cursor-pointer"
                              >
                                {isPassVisible ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSelectConfigMember(member.id)}
                            title="Editar usuário e senha"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Editar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleQuickGenerateMemberCredentials(member)
                            }
                            title="Gerar nova senha"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Key className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Gerar Senha</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
