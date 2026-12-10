import React, { useState, useEffect, useMemo } from 'react';
import {
  Booking,
  TimeSlot,
  VocalClassification,
  VocalEvaluation,
  MemberVocalEvaluationData,
  MinistryMember,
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
  Printer,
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
  Sliders,
  Monitor,
  History,
  X,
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
  'Soprano',
  'Contralto',
  'Tenor',
  'Barítono',
  'Baixo',
  'Não definida',
];

const EVALUATION_SCALE = [
  { score: 1, label: 'Precisa de acompanhamento inicial' },
  { score: 2, label: 'Básico / Em desenvolvimento' },
  { score: 3, label: 'Bom / Consistente' },
  { score: 4, label: 'Muito bom / Seguro' },
  { score: 5, label: 'Excelente / Referência' },
];

const SUGGESTED_MINISTRY_ROLES = [
  'Ministro / Lead Vocal',
  'Backing Vocal',
  'Violão',
  'Guitarra',
  'Baixo',
  'Bateria',
  'Teclado / Piano',
  'Mesa de Som / Áudio',
  'Mídia / Projeção',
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

export const AdminDashboard: React.FC<AdminDashboardProps> = () => {
  const {
    ministryActiveView: activeTab,
    setMinistryActiveView: setActiveTab,
    ministryMemberSearch: memberSearch,
    ministryNewMemberTrigger,
  } = useRealtime();

  // --- ABA PESSOAS / INCLUIR CADASTRO STATE ---
  const [members, setMembers] = useState<MinistryMember[]>([]);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState('');
  const [memberBirthDate, setMemberBirthDate] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberJoinedAt, setMemberJoinedAt] = useState('');
  const [memberRoles, setMemberRoles] = useState('');
  const [isSavingMember, setIsSavingMember] = useState(false);
  const [memberFeedback, setMemberFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [expandedMemberIds, setExpandedMemberIds] = useState<Record<string, boolean>>({});
  const [memberCardActiveTab, setMemberCardActiveTab] = useState<
    Record<string, 'dados' | 'avaliacoes'>
  >({});
  const [exitDateMemberId, setExitDateMemberId] = useState<string | null>(null);
  const [exitDateInput, setExitDateInput] = useState<string>('');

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
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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
  const getRoleOrderWeight = (role: string): number => {
    const r = role.toLowerCase();
    // 0: Ministro / Lead Vocal
    if (
      (r.includes('ministro') ||
        r.includes('lead') ||
        r.includes('vocal') ||
        r.includes('voz') ||
        r.includes('cant')) &&
      !r.includes('back') &&
      !r.includes('segunda')
    ) {
      return 0;
    }
    // 1: Backing Vocal / Back
    if (r.includes('back') || r.includes('segunda')) {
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
    // 5: Bateria / Percussão
    if (r.includes('bateria') || r.includes('percuss')) {
      return 5;
    }
    // 6: Teclado / Piano
    if (r.includes('teclado') || r.includes('piano')) {
      return 6;
    }
    // 7: Mesa de Som / Áudio
    if (r.includes('som') || r.includes('áudio') || r.includes('audio') || r.includes('mesa')) {
      return 7;
    }
    // 8: Mídia / Projeção
    if (r.includes('mídia') || r.includes('midia') || r.includes('proje')) {
      return 8;
    }
    return 99;
  };

  const getSortedRoleBadges = (rolesStr?: string): string[] => {
    return (rolesStr || '')
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean)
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
    setMemberRoles('');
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

      const record: MinistryMember = {
        id,
        name: memberName.trim(),
        birthDate: memberBirthDate.trim(),
        phone: memberPhone.trim(),
        joinedAt: memberJoinedAt.trim(),
        ...(existing?.exitDate ? { exitDate: existing.exitDate } : {}),
        ...(existing?.vocalEvaluation ? { vocalEvaluation: existing.vocalEvaluation } : {}),
        roles: getSortedRoleBadges(memberRoles).join(', '),
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await persistToFirestore('ministry_members', id, record);
      setMembers((prev) =>
        [record, ...prev.filter((item) => item.id !== id)].sort((a, b) =>
          (a.name || '').localeCompare(b.name || '', 'pt-BR', {
            sensitivity: 'base',
          })
        )
      );
      handleResetMemberForm();
      setActiveTab('pessoas');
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
    setEditingMemberId(member.id);
    setMemberName(member.name || '');
    setMemberBirthDate(member.birthDate || '');
    setMemberPhone(member.phone || '');
    setMemberJoinedAt(member.joinedAt || '');
    setMemberRoles(member.roles || '');
    setMemberFeedback(null);
    setActiveTab('incluir_cadastro');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleExpandMember = (id: string) => {
    setExpandedMemberIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleOpenExitDatePrompt = (member: MinistryMember) => {
    if (exitDateMemberId === member.id) {
      setExitDateMemberId(null);
      return;
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    setExitDateMemberId(member.id);
    setExitDateInput(member.exitDate || todayIso);
  };

  const handleConfirmMemberExit = async (member: MinistryMember) => {
    if (!exitDateInput.trim()) {
      setMemberFeedback({
        type: 'error',
        text: 'Por favor, informe a data de saída do ministério.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const updatedRecord: MinistryMember = {
      ...member,
      exitDate: exitDateInput.trim(),
      updatedAt: nowIso,
    };

    await persistToFirestore('ministry_members', member.id, updatedRecord);
    setMembers((prev) =>
      prev.map((item) => (item.id === member.id ? updatedRecord : item))
    );
    setExitDateMemberId(null);
    setExitDateInput('');
    setMemberFeedback({
      type: 'success',
      text: `Saída de "${member.name}" registrada e enviada para o Histórico de Membros.`,
    });
  };

  const renderRoleIcon = (role: string, className = 'w-4 h-4') => {
    const r = role.toLowerCase();
    if (
      r.includes('ministro') ||
      r.includes('lead') ||
      r.includes('vocal') ||
      r.includes('voz') ||
      r.includes('cant') ||
      r.includes('back') ||
      r.includes('segunda')
    ) {
      if (r.includes('back') || r.includes('segunda')) {
        return <Mic className={className} />;
      }
      return <Mic2 className={className} />;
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
    if (r.includes('bateria') || r.includes('percuss')) {
      return <Drum className={className} />;
    }
    if (r.includes('teclado') || r.includes('piano')) {
      return <Piano className={className} />;
    }
    if (r.includes('som') || r.includes('áudio') || r.includes('audio') || r.includes('mesa')) {
      return <Sliders className={className} />;
    }
    if (r.includes('mídia') || r.includes('midia') || r.includes('proje')) {
      return <Monitor className={className} />;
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
    if (member.vocalEvaluation) {
      return member.vocalEvaluation;
    }
    const matched = savedEvaluations.find(
      (ev) =>
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    if (!matched) return null;
    return {
      classification: matched.classification,
      scores: matched.scores || {},
      notes: matched.notes || {},
      averageScore: matched.averageScore,
      evaluatedAt: matched.updatedAt || matched.createdAt,
    };
  };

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
    setActiveTab('avaliacao');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderMemberSavedVocalEvaluation = (member: MinistryMember) => {
    const memberEval = getMemberVocalEvaluation(member);
    if (!memberEval) {
      return (
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <Mic2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>Avaliação Vocal:</span>
          </div>
          <p className="text-xs text-slate-500">
            Nenhuma avaliação vocal registrada no cadastro
          </p>
        </div>
      );
    }

    const evalRounded =
      memberEval.averageScore !== null ? Math.round(memberEval.averageScore) : null;
    const evalScaleLabel =
      evalRounded !== null
        ? EVALUATION_SCALE.find((s) => s.score === evalRounded)?.label || ''
        : '';
    const scoredCriteria = VOCAL_CRITERIA.filter(
      (c) =>
        (typeof memberEval.scores?.[c.id] === 'number' &&
          (memberEval.scores?.[c.id] as number) >= 1) ||
        Boolean(memberEval.notes?.[c.id]?.trim())
    );

    return (
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <Mic2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>Avaliação Vocal Salva no Cadastro:</span>
          </div>
          {memberEval.evaluatedAt && (
            <span className="text-[11px] text-slate-500">
              Atualizada em{' '}
              {new Date(memberEval.evaluatedAt).toLocaleDateString('pt-BR')}
            </span>
          )}
        </div>

        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-semibold">
              <UserCheck className="w-3.5 h-3.5 text-cyan-400" />
              <span>Classificação: {memberEval.classification}</span>
            </span>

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
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedbackMsg({
        type: 'error',
        text: 'Por favor, preencha o Nome na seção 1. Identificação.',
      });
      return;
    }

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

      if (evaluatingMemberId && targetMember) {
        setExpandedMemberIds((prev) => ({
          ...prev,
          [targetMember.id]: true,
        }));
        setMemberCardActiveTab((prev) => ({
          ...prev,
          [targetMember.id]: 'avaliacoes',
        }));
        setEvaluatingMemberId(null);
        setActiveTab('pessoas');
        setMemberFeedback({
          type: 'success',
          text: `Avaliação vocal de "${targetMember.name}" salva dentro do cadastro com sucesso!`,
        });
      } else {
        setFeedbackMsg({
          type: 'success',
          text: targetMember
            ? `Avaliação vocal de "${record.name}" salva na ficha e dentro do cadastro da pessoa!`
            : `Ficha de Avaliação de "${record.name}" salva com sucesso!`,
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
    setEvaluatingMemberId(ev.memberId || null);
    setEditingId(ev.id);
    setName(ev.name || '');
    setClassification(ev.classification || 'Não definida');
    setScores({ ...buildEmptyScores(), ...(ev.scores || {}) });
    setNotes({ ...buildEmptyNotes(), ...(ev.notes || {}) });
    setFeedbackMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteEvaluation = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    await removeFromFirestore('vocal_evaluations', id);
    setSavedEvaluations((prev) => prev.filter((item) => item.id !== id));
    if (editingId === id) {
      handleResetForm();
    }
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho específico por Aba (fonte mais suave, sem negrito e tamanho reduzido) */}
      {(activeTab === 'home' || activeTab === 'avaliacao') && (
        <div className="pt-1">
          {activeTab === 'home' && (
            <p className="text-sm sm:text-base font-normal text-slate-300 leading-relaxed">
              Liderança e gestão de Ministério de Louvor: cuidando de pessoas, estruturando processos e impulsionando o crescimento espiritual e técnico da equipe.
            </p>
          )}

          {activeTab === 'avaliacao' && (
            <p className="text-sm sm:text-base font-normal text-slate-300 leading-relaxed">
              Avaliação técnica e musical dos vocalistas: acompanhamento individual de afinação, ritmo, harmonia, projeção e evolução vocal no ministério.
            </p>
          )}
        </div>
      )}

      {/* ==========================================================================
          PÁGINA INICIAL: TÍTULO E BOTÃO PESSOAS COM TEXTO AO LADO
          ========================================================================== */}
      {activeTab === 'home' && (
        <div className="pt-1">
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 shadow-lg transition-all flex flex-col sm:flex-row sm:items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('pessoas')}
              className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-sm sm:text-base font-extrabold shadow-md transition-all cursor-pointer shrink-0"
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {filteredActiveMembers.map((member) => {
                const isExpanded = Boolean(expandedMemberIds[member.id]);
                const isSettingExitDate = exitDateMemberId === member.id;
                const roleBadges = getSortedRoleBadges(member.roles);

                return (
                  <div
                    key={member.id}
                    className="px-4 pt-2.5 pb-2.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 shadow-lg transition-all flex flex-col gap-1"
                  >
                    {/* Linha do Nome com flechinha no lado direito para expandir o card */}
                    <div
                      onClick={() => toggleExpandMember(member.id)}
                      className="flex items-center justify-between gap-2 cursor-pointer select-none"
                    >
                      <h4 className="font-extrabold text-white text-base sm:text-lg leading-tight">
                        {member.name}
                      </h4>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpandMember(member.id);
                        }}
                        title={isExpanded ? 'Recolher card' : 'Expandir card'}
                        aria-label={isExpanded ? 'Recolher card' : 'Expandir card'}
                        className="w-7 h-7 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 flex items-center justify-center text-cyan-400 transition-all cursor-pointer shrink-0"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    {/* Abaixo do nome: no card em lista mostra apenas as funções em ícones */}
                    {roleBadges.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1">
                        {roleBadges.map((role, idx) => (
                          <span
                            key={idx}
                            title={role}
                            className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 inline-flex items-center justify-center"
                          >
                            {renderRoleIcon(role, 'w-3.5 h-3.5')}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 leading-tight">Nenhuma função informada</p>
                    )}

                    {/* Card estendido: abas "Dados" e "Avaliações" abaixo do nome */}
                    {isExpanded &&
                      (() => {
                        const cardTab =
                          memberCardActiveTab[member.id] || 'dados';
                        return (
                          <div className="space-y-3 pt-2.5 mt-1.5 border-t border-slate-800/80 animate-in fade-in">
                            {/* Seletor de Abas do Card: Dados | Avaliações */}
                            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
                              <button
                                type="button"
                                onClick={() =>
                                  setMemberCardActiveTab((prev) => ({
                                    ...prev,
                                    [member.id]: 'dados',
                                  }))
                                }
                                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                                  cardTab === 'dados'
                                    ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-300'
                                    : 'text-slate-400 hover:text-white border border-transparent'
                                }`}
                              >
                                <Users className="w-3.5 h-3.5 text-cyan-400" />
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
                                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                                  cardTab === 'avaliacoes'
                                    ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-300'
                                    : 'text-slate-400 hover:text-white border border-transparent'
                                }`}
                              >
                                <Mic2 className="w-3.5 h-3.5 text-cyan-400" />
                                <span>Avaliações</span>
                              </button>
                            </div>

                            {cardTab === 'dados' ? (
                              <div className="space-y-3 animate-in fade-in">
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
                                <div className="space-y-1.5 pt-1">
                                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                                    <Briefcase className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                    <span>Funções que desempenha:</span>
                                  </div>
                                  {roleBadges.length > 0 ? (
                                    <div className="flex flex-wrap gap-1.5">
                                      {roleBadges.map((role, idx) => (
                                        <span
                                          key={idx}
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold"
                                        >
                                          {renderRoleIcon(role, 'w-3.5 h-3.5')}
                                          <span>{role}</span>
                                        </span>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-slate-500">
                                      Nenhuma função informada
                                    </p>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="animate-in fade-in">
                                {/* Avaliação Vocal salva dentro do cadastro */}
                                {renderMemberSavedVocalEvaluation(member)}
                              </div>
                            )}

                        {/* Campo de Data de Saída do Ministério (aberto ao clicar no ícone de exclusão) */}
                        {isSettingExitDate && (
                          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 animate-in fade-in">
                            <label className="block text-xs font-semibold text-slate-300">
                              Data de saída do ministério:
                            </label>
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                              <input
                                type="date"
                                value={exitDateInput}
                                onChange={(e) => setExitDateInput(e.target.value)}
                                className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-cyan-500"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleConfirmMemberExit(member)}
                                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Confirmar Saída</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExitDateMemberId(null)}
                                  title="Cancelar"
                                  className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Ícone de avaliação vocal ao lado do ícone de edição + ícone de exclusão */}
                        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800/80">
                          <button
                            type="button"
                            onClick={() => handleOpenMemberVocalEvaluation(member)}
                            title="Avaliação Vocal"
                            aria-label="Avaliação Vocal"
                            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Mic2 className="w-4 h-4 text-cyan-400" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleEditMember(member)}
                            title="Editar cadastro"
                            aria-label="Editar cadastro"
                            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4 text-cyan-400" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenExitDatePrompt(member)}
                            title="Registrar saída do ministério"
                            aria-label="Registrar saída do ministério"
                            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                              isSettingExitDate
                                ? 'bg-rose-600 text-white'
                                : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                          </div>
                        );
                      })()}
                  </div>
                );
              })}
            </div>
          )}

          {/* Lista de Histórico de Membros (membros com data de saída informada) */}
          {filteredHistoryMembers.length > 0 && (
            <div className="space-y-4 pt-4">
              <div className="flex items-center gap-3">
                <History className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
                <div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-white">
                    Histórico de Membros
                  </h3>
                  <p className="text-xs text-slate-400">
                    Integrantes com data de saída registrada no Ministério de Louvor
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                {filteredHistoryMembers.map((member) => {
                  const isExpanded = Boolean(expandedMemberIds[member.id]);
                  const isSettingExitDate = exitDateMemberId === member.id;
                  const roleBadges = getSortedRoleBadges(member.roles);

                  return (
                    <div
                      key={member.id}
                      className="px-4 pt-2.5 pb-2.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 shadow-lg transition-all flex flex-col gap-1"
                    >
                      {/* Linha do Nome com flechinha no lado direito para expandir o card */}
                      <div
                        onClick={() => toggleExpandMember(member.id)}
                        className="flex items-center justify-between gap-2 cursor-pointer select-none"
                      >
                        <h4 className="font-extrabold text-white text-base sm:text-lg leading-tight">
                          {member.name}
                        </h4>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleExpandMember(member.id);
                          }}
                          title={isExpanded ? 'Recolher card' : 'Expandir card'}
                          aria-label={isExpanded ? 'Recolher card' : 'Expandir card'}
                          className="w-7 h-7 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 flex items-center justify-center text-cyan-400 transition-all cursor-pointer shrink-0"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {/* Abaixo do nome: no card em lista mostra apenas as funções em ícones */}
                      {roleBadges.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1">
                          {roleBadges.map((role, idx) => (
                            <span
                              key={idx}
                              title={role}
                              className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 inline-flex items-center justify-center"
                            >
                              {renderRoleIcon(role, 'w-3.5 h-3.5')}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 leading-tight">Nenhuma função informada</p>
                      )}

                      {/* Card estendido no Histórico: abas "Dados" e "Avaliações" */}
                      {isExpanded &&
                        (() => {
                          const cardTab =
                            memberCardActiveTab[member.id] || 'dados';
                          return (
                            <div className="space-y-3 pt-2.5 mt-1.5 border-t border-slate-800/80 animate-in fade-in">
                              {/* Seletor de Abas do Card: Dados | Avaliações */}
                              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setMemberCardActiveTab((prev) => ({
                                      ...prev,
                                      [member.id]: 'dados',
                                    }))
                                  }
                                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                                    cardTab === 'dados'
                                      ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-300'
                                      : 'text-slate-400 hover:text-white border border-transparent'
                                  }`}
                                >
                                  <Users className="w-3.5 h-3.5 text-cyan-400" />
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
                                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                                    cardTab === 'avaliacoes'
                                      ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-300'
                                      : 'text-slate-400 hover:text-white border border-transparent'
                                  }`}
                                >
                                  <Mic2 className="w-3.5 h-3.5 text-cyan-400" />
                                  <span>Avaliações</span>
                                </button>
                              </div>

                              {cardTab === 'dados' ? (
                                <div className="space-y-3 animate-in fade-in">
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
                                  <div className="space-y-1.5 pt-1">
                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                                      <Briefcase className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                      <span>Funções que desempenha:</span>
                                    </div>
                                    {roleBadges.length > 0 ? (
                                      <div className="flex flex-wrap gap-1.5">
                                        {roleBadges.map((role, idx) => (
                                          <span
                                            key={idx}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold"
                                          >
                                            {renderRoleIcon(role, 'w-3.5 h-3.5')}
                                            <span>{role}</span>
                                          </span>
                                        ))}
                                      </div>
                                    ) : (
                                      <p className="text-xs text-slate-500">
                                        Nenhuma função informada
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <div className="animate-in fade-in">
                                  {/* Avaliação Vocal salva dentro do cadastro */}
                                  {renderMemberSavedVocalEvaluation(member)}
                                </div>
                              )}

                          {isSettingExitDate && (
                            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 animate-in fade-in">
                              <label className="block text-xs font-semibold text-slate-300">
                                Alterar data de saída do ministério:
                              </label>
                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                <input
                                  type="date"
                                  value={exitDateInput}
                                  onChange={(e) => setExitDateInput(e.target.value)}
                                  className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-cyan-500"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleConfirmMemberExit(member)}
                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Salvar Data</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setExitDateMemberId(null)}
                                    title="Cancelar"
                                    className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Ícone de avaliação vocal ao lado do ícone de edição + ícone de exclusão */}
                          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800/80">
                            <button
                              type="button"
                              onClick={() => handleOpenMemberVocalEvaluation(member)}
                              title="Avaliação Vocal"
                              aria-label="Avaliação Vocal"
                              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Mic2 className="w-4 h-4 text-cyan-400" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleEditMember(member)}
                              title="Editar cadastro"
                              aria-label="Editar cadastro"
                              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4 text-cyan-400" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenExitDatePrompt(member)}
                              title="Alterar data de saída"
                              aria-label="Alterar data de saída"
                              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                                isSettingExitDate
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              }`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                            </div>
                          );
                        })()}
                    </div>
                  );
                })}
              </div>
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

              {/* 4. Ingresso no ministério */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-400">
                  Ingresso no ministério:
                </label>
                <input
                  type="date"
                  value={memberJoinedAt}
                  onChange={(e) => setMemberJoinedAt(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                />
              </div>

              {/* 5. Funções que desempenha */}
              <div className="sm:col-span-2 space-y-2">
                <label className="block text-xs font-semibold text-slate-400">
                  Funções que desempenha:
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_MINISTRY_ROLES.map((roleItem) => {
                    const isSelected = selectedRoleList.some(
                      (r) => r.toLowerCase() === roleItem.toLowerCase()
                    );
                    return (
                      <button
                        key={roleItem}
                        type="button"
                        onClick={() => handleToggleSuggestedRole(roleItem)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                        }`}
                      >
                        <span className="text-cyan-400">
                          {renderRoleIcon(roleItem, 'w-3.5 h-3.5')}
                        </span>
                        <span>{roleItem}</span>
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={memberRoles}
                  onChange={(e) => setMemberRoles(e.target.value)}
                  placeholder="Selecione acima ou digite as funções separadas por vírgula (ex: Ministro, Violão, Backing Vocal)..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                />
              </div>

              {/* 6. Avaliação Vocal salva dentro do cadastro (quando estiver editando o cadastro) */}
              {editingMemberId &&
                (() => {
                  const currentMember = members.find(
                    (m) => m.id === editingMemberId
                  );
                  return currentMember ? (
                    <div className="sm:col-span-2 pt-2 border-t border-slate-800/80">
                      {renderMemberSavedVocalEvaluation(currentMember)}
                    </div>
                  ) : null;
                })()}
            </div>

            {/* Ações do Card (mesmo formato dos cards da lista de Pessoas) */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => setActiveTab('pessoas')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-cyan-400" />
                Voltar para Pessoas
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
        </form>
      )}

      {/* ==========================================================================
          ABA 3 (VIA MENU): FICHA DE AVALIAÇÃO TÉCNICA VOCAL — MINISTÉRIO DE LOUVOR
          ========================================================================== */}
      {activeTab === 'avaliacao' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveEvaluation} className="space-y-6">
            {/* Cabeçalho direto no fundo da página (mesmo formato da aba Pessoas) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-3">
                <Mic2 className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg sm:text-xl font-extrabold text-white">
                      Ficha de Avaliação Técnica Vocal
                    </h3>
                    {editingId && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold">
                        Editando ficha salva
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    Preencha a identificação, atribua notas de 1 a 5 em cada critério técnico e registre observações rápidas
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('pessoas')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-cyan-400" />
                  Voltar para Pessoas
                </button>

                <button
                  type="button"
                  onClick={handleResetForm}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                  Nova Ficha
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-cyan-400" />
                  Imprimir
                </button>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSaving ? 'Salvando...' : 'Salvar no Cadastro'}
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

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Nome */}
                <div className="lg:col-span-5 space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-400">
                    Nome:
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Digite o nome completo do integrante..."
                    list="ministry-members-datalist"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                  />
                  <datalist id="ministry-members-datalist">
                    {members.map((m) => (
                      <option key={m.id} value={m.name} />
                    ))}
                  </datalist>
                </div>

                {/* Classificação vocal */}
                <div className="lg:col-span-7 space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-400">
                    Classificação vocal:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {VOCAL_CLASSIFICATIONS.map((item) => {
                      const isSelected = classification === item;
                      return (
                        <label
                          key={item}
                          onClick={() => setClassification(item)}
                          className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer select-none ${
                            isSelected
                              ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'border-cyan-400 bg-cyan-400/20'
                                : 'border-slate-600 bg-slate-950'
                            }`}
                          >
                            {isSelected && (
                              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                            )}
                          </span>
                          <span className="truncate">{item}</span>
                        </label>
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

                return (
                  <div
                    key={criterion.id}
                    className={`p-5 rounded-2xl bg-slate-900 border shadow-lg space-y-3 transition-all ${
                      selectedScore
                        ? 'border-cyan-500/40'
                        : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {/* 1. Critério como título & 2. Embaixo o descritivo */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h4 className="font-extrabold text-white text-base sm:text-lg leading-snug">
                          {criterion.title}
                        </h4>
                        {selectedScore && (
                          <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold">
                            Nota {selectedScore} • {selectedScaleLabel}
                          </span>
                        )}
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

            {/* Botões de ação no rodapé do formulário de Avaliação Vocal */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('pessoas')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-cyan-400" />
                Voltar para Pessoas
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {isSaving ? 'Salvando...' : 'Salvar Avaliação no Cadastro'}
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
