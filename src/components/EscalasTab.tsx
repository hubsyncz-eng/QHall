import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  MinistrySchedule,
  ScheduleStatus,
  ScheduleAssignment,
  ScheduleSongItem,
  MinistryMember,
  RepertoireSong,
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
  CalendarDays,
  Clock,
  Users,
  Music,
  Edit3,
  Trash2,
  Save,
  X,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  FileText,
  Plus,
  Crown,
  Mic2,
  Piano,
  Drum,
  Sliders,
  Monitor,
  Copy,
  Check,
  ArrowUp,
  ArrowDown,
  ListPlus,
} from 'lucide-react';
import {
  ViolaoIcon,
  GuitarraIcon,
  BaixoIcon,
  SaxIcon,
  TrompeteIcon,
} from './MinistryRoleIcons.tsx';
import { BatchSchedulePasteModal } from './BatchSchedulePasteModal.tsx';

interface EscalasTabProps {
  isMinistryAdmin: boolean;
}

const SCHEDULE_STATUSES: ScheduleStatus[] = [
  'Rascunho',
  'Publicada',
  'Concluída',
];

const SCHEDULE_ROLES = [
  'Vocal',
  'Violão',
  'Guitarra',
  'Baixo',
  'Teclado',
  'Bateria',
  'Sax',
  'Trompete',
  'Som / Mesa',
  'Projeção',
];

const SHORT_MONTHS_PT = [
  'JAN',
  'FEV',
  'MAR',
  'ABR',
  'MAI',
  'JUN',
  'JUL',
  'AGO',
  'SET',
  'OUT',
  'NOV',
  'DEZ',
];

const WEEKDAYS_PT = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
];

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseISODateParts(iso: string): {
  day: string;
  monthShort: string;
  weekday: string;
  formatted: string;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!match) {
    return { day: '--', monthShort: '---', weekday: '', formatted: iso || '' };
  }
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const dayNum = Number(match[3]);
  const dateObj = new Date(year, monthIdx, dayNum);
  return {
    day: String(dayNum).padStart(2, '0'),
    monthShort: SHORT_MONTHS_PT[monthIdx] || '---',
    weekday: WEEKDAYS_PT[dateObj.getDay()] || '',
    formatted: `${String(dayNum).padStart(2, '0')}/${String(monthIdx + 1).padStart(2, '0')}/${year}`,
  };
}

function renderScheduleRoleIcon(role: string, className = 'w-3.5 h-3.5') {
  const normalized = role.toLowerCase();
  if (normalized.includes('ministro')) return <Crown className={className} />;
  if (normalized.includes('vocal')) return <Mic2 className={className} />;
  if (normalized.includes('viol')) return <ViolaoIcon className={className} />;
  if (normalized.includes('guit')) return <GuitarraIcon className={className} />;
  if (normalized.includes('baix')) return <BaixoIcon className={className} />;
  if (normalized.includes('tecl')) return <Piano className={className} />;
  if (normalized.includes('bat')) return <Drum className={className} />;
  if (normalized.includes('sax')) return <SaxIcon className={className} />;
  if (normalized.includes('tromp')) return <TrompeteIcon className={className} />;
  if (normalized.includes('som') || normalized.includes('mesa')) {
    return <Sliders className={className} />;
  }
  if (normalized.includes('proj')) return <Monitor className={className} />;
  return <Music className={className} />;
}

function memberHasRole(member: MinistryMember, role: string): 'primary' | 'complementary' | null {
  const target = role.toLowerCase();
  const primary = (member.primaryRoles || []).some(
    (r) => r.toLowerCase() === target
  );
  if (primary) return 'primary';
  const complementary = (member.complementaryRoles || []).some(
    (r) => r.toLowerCase() === target
  );
  if (complementary) return 'complementary';
  if ((member.roles || '').toLowerCase().includes(target)) {
    return 'complementary';
  }
  return null;
}

function serializeScheduleSnapshot(data: {
  title: string;
  date: string;
  time: string;
  rehearsalDate: string;
  rehearsalTime: string;
  status: ScheduleStatus;
  ministerId: string;
  ministerName: string;
  assignments: ScheduleAssignment[];
  songs: ScheduleSongItem[];
  notes: string;
}): string {
  return JSON.stringify({
    title: data.title.trim(),
    date: data.date.trim(),
    time: data.time.trim(),
    rehearsalDate: data.rehearsalDate.trim(),
    rehearsalTime: data.rehearsalTime.trim(),
    status: data.status,
    ministerId: data.ministerId,
    ministerName: data.ministerName.trim(),
    assignments: data.assignments,
    songs: data.songs,
    notes: data.notes.trim(),
  });
}

export const EscalasTab: React.FC<EscalasTabProps> = ({ isMinistryAdmin }) => {
  const {
    ministryScheduleSearch,
    ministryNewScheduleTrigger,
    ministryBatchScheduleTrigger,
  } = useRealtime();
  const [schedules, setSchedules] = useState<MinistrySchedule[]>([]);
  const [members, setMembers] = useState<MinistryMember[]>([]);
  const [repertoireSongs, setRepertoireSongs] = useState<RepertoireSong[]>([]);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [periodFilter, setPeriodFilter] = useState<
    'upcoming' | 'past' | 'all'
  >('upcoming');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const lastHandledTriggerRef = useRef<number>(ministryNewScheduleTrigger);
  const lastHandledBatchTriggerRef = useRef<number>(
    ministryBatchScheduleTrigger
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState('19:00');
  const [rehearsalDate, setRehearsalDate] = useState('');
  const [rehearsalTime, setRehearsalTime] = useState('');
  const [status, setStatus] = useState<ScheduleStatus>('Publicada');
  const [ministerId, setMinisterId] = useState('');
  const [ministerName, setMinisterName] = useState('');
  const [assignments, setAssignments] = useState<ScheduleAssignment[]>([]);
  const [songs, setSongs] = useState<ScheduleSongItem[]>([]);
  const [notes, setNotes] = useState('');
  const [initialSnapshot, setInitialSnapshot] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<MinistrySchedule | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  // Builder draft controls inside modal
  const [draftRole, setDraftRole] = useState<string>('Vocal');
  const [draftMemberId, setDraftMemberId] = useState<string>('');
  const [draftCustomMember, setDraftCustomMember] = useState<string>('');
  const [draftSongId, setDraftSongId] = useState<string>('');
  const [draftCustomSongTitle, setDraftCustomSongTitle] = useState<string>('');
  const [draftSongKey, setDraftSongKey] = useState<string>('');

  // Firestore real-time listeners
  useEffect(() => {
    if (!db) return;

    const unsubSchedules = onSnapshot(
      collection(db, 'ministry_schedules'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as MinistrySchedule)
          .sort((a, b) => {
            const cmp = (a.date || '').localeCompare(b.date || '');
            if (cmp !== 0) return cmp;
            return (a.time || '').localeCompare(b.time || '');
          });
        setSchedules(list);
      },
      () => {}
    );

    const unsubMembers = onSnapshot(
      collection(db, 'ministry_members'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as MinistryMember)
          .filter((m) => !m.exitDate)
          .sort((a, b) =>
            (a.name || '').localeCompare(b.name || '', 'pt-BR', {
              sensitivity: 'base',
            })
          );
        setMembers(list);
      },
      () => {}
    );

    const unsubSongs = onSnapshot(
      collection(db, 'ministry_repertoire'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as RepertoireSong)
          .filter((s) => s.status !== 'Arquivada')
          .sort((a, b) =>
            (a.title || '').localeCompare(b.title || '', 'pt-BR', {
              sensitivity: 'base',
            })
          );
        setRepertoireSongs(list);
      },
      () => {}
    );

    return () => {
      unsubSchedules();
      unsubMembers();
      unsubSongs();
    };
  }, []);

  const hasChanges = useMemo(() => {
    const currentSnapshot = serializeScheduleSnapshot({
      title,
      date,
      time,
      rehearsalDate,
      rehearsalTime,
      status,
      ministerId,
      ministerName,
      assignments,
      songs,
      notes,
    });
    return currentSnapshot !== initialSnapshot;
  }, [
    title,
    date,
    time,
    rehearsalDate,
    rehearsalTime,
    status,
    ministerId,
    ministerName,
    assignments,
    songs,
    notes,
    initialSnapshot,
  ]);

  const resetForm = () => {
    const today = getTodayISO();
    setEditingId(null);
    setTitle('');
    setDate(today);
    setTime('19:00');
    setRehearsalDate('');
    setRehearsalTime('');
    setStatus('Publicada');
    setMinisterId('');
    setMinisterName('');
    setAssignments([]);
    setSongs([]);
    setNotes('');
    setDraftRole('Vocal');
    setDraftMemberId('');
    setDraftCustomMember('');
    setDraftSongId('');
    setDraftCustomSongTitle('');
    setDraftSongKey('');
    setInitialSnapshot(
      serializeScheduleSnapshot({
        title: '',
        date: today,
        time: '19:00',
        rehearsalDate: '',
        rehearsalTime: '',
        status: 'Publicada',
        ministerId: '',
        ministerName: '',
        assignments: [],
        songs: [],
        notes: '',
      })
    );
    setShowExitConfirm(false);
  };

  const openNewModal = () => {
    resetForm();
    setFeedback(null);
    setIsModalOpen(true);
  };

  useEffect(() => {
    if (
      isMinistryAdmin &&
      ministryNewScheduleTrigger !== lastHandledTriggerRef.current
    ) {
      lastHandledTriggerRef.current = ministryNewScheduleTrigger;
      openNewModal();
    }
  }, [ministryNewScheduleTrigger, isMinistryAdmin]);

  useEffect(() => {
    if (
      isMinistryAdmin &&
      ministryBatchScheduleTrigger !== lastHandledBatchTriggerRef.current
    ) {
      lastHandledBatchTriggerRef.current = ministryBatchScheduleTrigger;
      setFeedback(null);
      setIsBatchModalOpen(true);
    }
  }, [ministryBatchScheduleTrigger, isMinistryAdmin]);

  useEffect(() => {
    if (
      isMinistryAdmin &&
      ministryBatchScheduleTrigger !== lastHandledBatchTriggerRef.current
    ) {
      lastHandledBatchTriggerRef.current = ministryBatchScheduleTrigger;
      setFeedback(null);
      setIsBatchModalOpen(true);
    }
  }, [ministryBatchScheduleTrigger, isMinistryAdmin]);

  const openEditModal = (item: MinistrySchedule) => {
    const nextTitle = item.title || '';
    const nextDate = item.date || getTodayISO();
    const nextTime = item.time || '';
    const nextRehDate = item.rehearsalDate || '';
    const nextRehTime = item.rehearsalTime || '';
    const nextStatus: ScheduleStatus = item.status || 'Publicada';
    const nextMinId = item.ministerId || '';
    const nextMinName = item.ministerName || '';
    const nextAssignments = Array.isArray(item.assignments)
      ? item.assignments
      : [];
    const nextSongs = Array.isArray(item.songs) ? item.songs : [];
    const nextNotes = item.notes || '';

    setEditingId(item.id);
    setTitle(nextTitle);
    setDate(nextDate);
    setTime(nextTime);
    setRehearsalDate(nextRehDate);
    setRehearsalTime(nextRehTime);
    setStatus(nextStatus);
    setMinisterId(nextMinId);
    setMinisterName(nextMinName);
    setAssignments(nextAssignments);
    setSongs(nextSongs);
    setNotes(nextNotes);
    setDraftRole('Vocal');
    setDraftMemberId('');
    setDraftCustomMember('');
    setDraftSongId('');
    setDraftCustomSongTitle('');
    setDraftSongKey('');
    setInitialSnapshot(
      serializeScheduleSnapshot({
        title: nextTitle,
        date: nextDate,
        time: nextTime,
        rehearsalDate: nextRehDate,
        rehearsalTime: nextRehTime,
        status: nextStatus,
        ministerId: nextMinId,
        ministerName: nextMinName,
        assignments: nextAssignments,
        songs: nextSongs,
        notes: nextNotes,
      })
    );
    setShowExitConfirm(false);
    setFeedback(null);
    setIsModalOpen(true);
  };

  const closeModalDirectly = () => {
    setIsModalOpen(false);
    resetForm();
  };

  const handleRequestCloseModal = () => {
    if (isSaving) return;
    if (!hasChanges) {
      closeModalDirectly();
      return;
    }
    setShowExitConfirm(true);
  };

  useEffect(() => {
    if (!isModalOpen && !pendingDelete) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (pendingDelete) {
        if (!isDeleting) setPendingDelete(null);
        return;
      }
      if (isModalOpen) {
        if (showExitConfirm) {
          setShowExitConfirm(false);
        } else if (!isSaving) {
          if (!hasChanges) {
            closeModalDirectly();
          } else {
            setShowExitConfirm(true);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, showExitConfirm, pendingDelete, isDeleting, isSaving, hasChanges]);

  // Sort members prioritizing those who perform the currently selected role
  const sortedMembersForDraftRole = useMemo(() => {
    const primary: MinistryMember[] = [];
    const complementary: MinistryMember[] = [];
    const others: MinistryMember[] = [];

    for (const m of members) {
      const match = memberHasRole(m, draftRole);
      if (match === 'primary') primary.push(m);
      else if (match === 'complementary') complementary.push(m);
      else others.push(m);
    }
    return { primary, complementary, others };
  }, [members, draftRole]);

  const ministerCandidates = useMemo(() => {
    const ministers = members.filter((m) => m.isMinister);
    const others = members.filter((m) => !m.isMinister);
    return { ministers, others };
  }, [members]);

  const handleAddAssignment = () => {
    if (assignments.length >= 30) return;

    let selectedName = draftCustomMember.trim();
    let selectedId: string | undefined;

    if (draftMemberId && draftMemberId !== '__custom__') {
      const found = members.find((m) => m.id === draftMemberId);
      if (found) {
        selectedName = found.name;
        selectedId = found.id;
      }
    }

    if (!selectedName) return;

    const alreadyAdded = assignments.some(
      (a) =>
        a.role === draftRole &&
        a.memberName.toLowerCase() === selectedName.toLowerCase()
    );
    if (alreadyAdded) return;

    setAssignments((prev) => [
      ...prev,
      {
        role: draftRole,
        ...(selectedId ? { memberId: selectedId } : {}),
        memberName: selectedName.slice(0, 150),
      },
    ]);
    setDraftMemberId('');
    setDraftCustomMember('');
  };

  const handleRemoveAssignment = (index: number) => {
    setAssignments((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddSong = () => {
    if (songs.length >= 25) return;

    if (draftSongId && draftSongId !== '__custom__') {
      const found = repertoireSongs.find((s) => s.id === draftSongId);
      if (!found) return;
      const keyOverride = draftSongKey.trim() || found.musicalKey || '';
      setSongs((prev) => [
        ...prev,
        {
          songId: found.id,
          title: found.title.slice(0, 200),
          ...(found.artist ? { artist: found.artist.slice(0, 150) } : {}),
          ...(keyOverride ? { musicalKey: keyOverride.slice(0, 20) } : {}),
          ...(found.bpm !== undefined && found.bpm !== null
            ? { bpm: found.bpm }
            : {}),
        },
      ]);
      setDraftSongId('');
      setDraftSongKey('');
      return;
    }

    const customTitle = draftCustomSongTitle.trim();
    if (!customTitle) return;
    const customKey = draftSongKey.trim();
    setSongs((prev) => [
      ...prev,
      {
        title: customTitle.slice(0, 200),
        ...(customKey ? { musicalKey: customKey.slice(0, 20) } : {}),
      },
    ]);
    setDraftCustomSongTitle('');
    setDraftSongKey('');
  };

  const handleMoveSong = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= songs.length) return;
    setSongs((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const handleRemoveSong = (index: number) => {
    setSongs((prev) => prev.filter((_, idx) => idx !== index));
  };

  const saveScheduleRecord = async (): Promise<boolean> => {
    if (!title.trim()) {
      setFeedback({
        type: 'error',
        text: 'Por favor, informe o nome do culto ou evento.',
      });
      return false;
    }
    if (!date.trim()) {
      setFeedback({
        type: 'error',
        text: 'Por favor, informe a data da escala.',
      });
      return false;
    }

    setIsSaving(true);
    setFeedback(null);

    try {
      const nowIso = new Date().toISOString();
      const id =
        editingId || `sched_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const existing = schedules.find((s) => s.id === id);

      const trimmedTime = time.trim().slice(0, 10);
      const trimmedRehDate = rehearsalDate.trim().slice(0, 20);
      const trimmedRehTime = rehearsalTime.trim().slice(0, 10);
      const trimmedMinId = ministerId.trim().slice(0, 128);
      const trimmedMinName = ministerName.trim().slice(0, 150);
      const trimmedNotes = notes.trim().slice(0, 1500);

      const record: MinistrySchedule = {
        id,
        title: title.trim().slice(0, 200),
        date: date.trim().slice(0, 20),
        ...(trimmedTime ? { time: trimmedTime } : {}),
        ...(trimmedRehDate ? { rehearsalDate: trimmedRehDate } : {}),
        ...(trimmedRehTime ? { rehearsalTime: trimmedRehTime } : {}),
        status,
        ...(trimmedMinId ? { ministerId: trimmedMinId } : {}),
        ...(trimmedMinName ? { ministerName: trimmedMinName } : {}),
        assignments: assignments.slice(0, 30),
        songs: songs.slice(0, 25),
        ...(trimmedNotes ? { notes: trimmedNotes } : {}),
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await persistToFirestore('ministry_schedules', id, record);
      setSchedules((prev) =>
        [record, ...prev.filter((item) => item.id !== id)].sort((a, b) => {
          const cmp = (a.date || '').localeCompare(b.date || '');
          if (cmp !== 0) return cmp;
          return (a.time || '').localeCompare(b.time || '');
        })
      );
      closeModalDirectly();
      setFeedback(null);
      return true;
    } catch {
      setFeedback({
        type: 'error',
        text: 'Não foi possível salvar a escala. Tente novamente.',
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || !isMinistryAdmin) return;
    setIsDeleting(true);
    try {
      await removeFromFirestore('ministry_schedules', pendingDelete.id);
      setSchedules((prev) =>
        prev.filter((item) => item.id !== pendingDelete.id)
      );
      if (editingId === pendingDelete.id) {
        closeModalDirectly();
      }
      setFeedback(null);
      setPendingDelete(null);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Não foi possível excluir a escala. Tente novamente.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopySchedule = async (item: MinistrySchedule) => {
    const parts = parseISODateParts(item.date);
    const lines: string[] = [];
    lines.push(`*${item.title}*`);
    lines.push(
      `Data: ${parts.formatted}${parts.weekday ? ` (${parts.weekday})` : ''}${
        item.time ? ` às ${item.time}` : ''
      }`
    );
    if (item.rehearsalDate) {
      const rehParts = parseISODateParts(item.rehearsalDate);
      lines.push(
        `Ensaio: ${rehParts.formatted}${
          item.rehearsalTime ? ` às ${item.rehearsalTime}` : ''
        }`
      );
    }
    if (item.ministerName) {
      lines.push('');
      lines.push(`Ministro: ${item.ministerName}`);
    }
    if (item.assignments && item.assignments.length > 0) {
      lines.push('');
      lines.push('*Equipe Escalada:*');
      item.assignments.forEach((a) => {
        lines.push(`• ${a.role}: ${a.memberName}`);
      });
    }
    if (item.songs && item.songs.length > 0) {
      lines.push('');
      lines.push('*Repertório:*');
      item.songs.forEach((s, idx) => {
        const meta = [
          s.musicalKey ? `Tom: ${s.musicalKey}` : '',
          s.bpm ? `${s.bpm} BPM` : '',
        ]
          .filter(Boolean)
          .join(' | ');
        lines.push(
          `${idx + 1}. ${s.title}${s.artist ? ` — ${s.artist}` : ''}${
            meta ? ` (${meta})` : ''
          }`
        );
      });
    }
    if (item.notes) {
      lines.push('');
      lines.push(`Obs: ${item.notes}`);
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(item.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const todayISO = getTodayISO();

  const filteredSchedules = useMemo(() => {
    const q = ministryScheduleSearch.trim().toLowerCase();
    const list = schedules.filter((item) => {
      if (periodFilter === 'upcoming' && item.date < todayISO) return false;
      if (periodFilter === 'past' && item.date >= todayISO) return false;

      if (!q) return true;
      const inMembers = (item.assignments || []).some(
        (a) =>
          a.memberName.toLowerCase().includes(q) ||
          a.role.toLowerCase().includes(q)
      );
      const inSongs = (item.songs || []).some(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          (s.artist || '').toLowerCase().includes(q)
      );
      return (
        item.title.toLowerCase().includes(q) ||
        item.date.includes(q) ||
        (item.ministerName || '').toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q) ||
        inMembers ||
        inSongs
      );
    });

    if (periodFilter === 'past') {
      return [...list].reverse();
    }
    return list;
  }, [schedules, periodFilter, ministryScheduleSearch, todayISO]);

  const stats = useMemo(() => {
    const upcomingCount = schedules.filter((s) => s.date >= todayISO).length;
    const publishedCount = schedules.filter(
      (s) => s.status === 'Publicada' && s.date >= todayISO
    ).length;
    return {
      upcomingCount,
      publishedCount,
      total: schedules.length,
    };
  }, [schedules, todayISO]);

  const getStatusBadgeClasses = (st: ScheduleStatus) => {
    switch (st) {
      case 'Publicada':
        return 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300';
      case 'Rascunho':
        return 'bg-amber-500/20 border-amber-400/50 text-amber-300';
      default:
        return 'bg-slate-800/60 border-slate-700 text-slate-400';
    }
  };

  const editingSchedule = editingId
    ? schedules.find((s) => s.id === editingId) || null
    : null;

  return (
    <div className="space-y-5">
      {/* Descrição de Escalas */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <CalendarDays className="w-5 h-5 text-cyan-400 shrink-0" />
          <p className="text-xs sm:text-sm text-slate-400">
            Organização de cultos, equipe escalada, ensaios e músicas.
          </p>
        </div>

        {isMinistryAdmin && (
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setIsBatchModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <ListPlus className="w-3.5 h-3.5 text-cyan-400" />
              Em lote
            </button>
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-colors cursor-pointer shrink-0 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova escala
            </button>
          </div>
        )}
      </div>

      {/* Alerta de Sucesso ou Erro */}
      {feedback && !isModalOpen && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {feedback.type === 'success' ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fechar alerta"
            className="p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Resumo compacto */}
      <div className="grid grid-cols-3 gap-2">
        <div className="qhall-kpi-card rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5">
          <span className="qhall-kpi-label text-[10px] sm:text-[11px] font-semibold block truncate">
            Próximas
          </span>
          <div className="qhall-kpi-value text-base sm:text-lg font-extrabold tabular-nums leading-tight mt-0.5">
            {stats.upcomingCount}
          </div>
          <span className="qhall-kpi-sub text-[9.5px] sm:text-[10.5px] block truncate">
            Agendadas
          </span>
        </div>

        <div className="qhall-kpi-card rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5">
          <span className="qhall-kpi-label text-[10px] sm:text-[11px] font-semibold block truncate">
            Publicadas
          </span>
          <div className="text-emerald-400 text-base sm:text-lg font-extrabold tabular-nums leading-tight mt-0.5">
            {stats.publishedCount}
          </div>
          <span className="qhall-kpi-sub text-[9.5px] sm:text-[10.5px] block truncate">
            Confirmadas
          </span>
        </div>

        <div className="qhall-kpi-card rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5">
          <span className="qhall-kpi-label text-[10px] sm:text-[11px] font-semibold block truncate">
            Total
          </span>
          <div className="qhall-kpi-value-accent text-base sm:text-lg font-extrabold tabular-nums leading-tight mt-0.5">
            {stats.total}
          </div>
          <span className="qhall-kpi-sub text-[9.5px] sm:text-[10.5px] block truncate">
            Histórico geral
          </span>
        </div>
      </div>

      {/* Filtro rápido de período */}
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
        {(
          [
            { id: 'upcoming', label: 'Próximas' },
            { id: 'past', label: 'Anteriores' },
            { id: 'all', label: 'Todas' },
          ] as const
        ).map((opt) => {
          const isSelected = periodFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriodFilter(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Lista de Escalas */}
      {filteredSchedules.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4 shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto">
            <CalendarDays className="w-6 h-6 text-cyan-400" />
          </div>
          <div className="space-y-1">
            <p className="text-sm sm:text-base font-bold text-white">
              {schedules.length === 0
                ? 'Nenhuma escala criada ainda'
                : 'Nenhuma escala encontrada neste filtro'}
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {schedules.length === 0
                ? 'Use o ícone + no cabeçalho para montar a escala de culto com ministro, equipe e repertório.'
                : 'Tente mudar o filtro de período ou termo de busca.'}
            </p>
          </div>
          {schedules.length === 0 && isMinistryAdmin && (
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Criar primeira escala
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 items-start">
          {filteredSchedules.map((item) => {
            const isExpanded = Boolean(expandedIds[item.id]);
            const dateParts = parseISODateParts(item.date);
            const rehearsalParts = item.rehearsalDate
              ? parseISODateParts(item.rehearsalDate)
              : null;
            const teamCount = (item.assignments || []).length;
            const songCount = (item.songs || []).length;

            return (
              <div
                key={item.id}
                className="min-w-0 px-3 sm:px-4 py-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 shadow-lg transition-all flex flex-col gap-2"
              >
                <div
                  onClick={() =>
                    setExpandedIds((prev) =>
                      prev[item.id] ? {} : { [item.id]: true }
                    )
                  }
                  className="flex items-center justify-between gap-3 cursor-pointer select-none min-w-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Bloco de data */}
                    <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold tracking-wider text-orange-400 leading-none">
                        {dateParts.monthShort}
                      </span>
                      <span className="text-base font-extrabold text-white tabular-nums leading-tight mt-0.5">
                        {dateParts.day}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <h4 className="font-semibold text-white text-[14.5px] sm:text-[16px] leading-tight truncate">
                        {item.title}
                      </h4>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-slate-400 mt-0.5">
                        {dateParts.weekday && <span>{dateParts.weekday}</span>}
                        {item.time && (
                          <>
                            <span className="text-slate-600">•</span>
                            <span className="tabular-nums">{item.time}</span>
                          </>
                        )}
                        {item.ministerName && (
                          <>
                            <span className="text-slate-600">•</span>
                            <span className="text-amber-400 font-medium truncate">
                              {item.ministerName}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-0.5">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Users className="w-3 h-3 text-cyan-400" />
                          {teamCount}{' '}
                          {teamCount === 1 ? 'integrante' : 'integrantes'}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Music className="w-3 h-3 text-orange-400" />
                          {songCount}{' '}
                          {songCount === 1 ? 'música' : 'músicas'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap ${getStatusBadgeClasses(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>

                    {isExpanded && isMinistryAdmin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(item);
                        }}
                        title="Editar escala"
                        aria-label="Editar escala"
                        className="p-1 text-cyan-400 hover:opacity-80 transition-opacity cursor-pointer flex items-center justify-center"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedIds((prev) =>
                          prev[item.id] ? {} : { [item.id]: true }
                        );
                      }}
                      title={isExpanded ? 'Recolher escala' : 'Expandir escala'}
                      aria-label={
                        isExpanded ? 'Recolher escala' : 'Expandir escala'
                      }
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

                {isExpanded && (
                  <div className="space-y-3.5 pt-3 pb-1 border-t border-slate-800/80 animate-in fade-in">
                    {/* Informações de Ensaio + Botão Copiar */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-300">
                        {item.ministerName && (
                          <div className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
                            <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>Ministro: {item.ministerName}</span>
                          </div>
                        )}
                        {rehearsalParts && (
                          <div className="inline-flex items-center gap-1.5 text-slate-300">
                            <Clock className="w-4 h-4 text-cyan-400 shrink-0" />
                            <span>
                              <strong className="text-slate-400">Ensaio:</strong>{' '}
                              {rehearsalParts.formatted}
                              {item.rehearsalTime
                                ? ` às ${item.rehearsalTime}`
                                : ''}
                            </span>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopySchedule(item)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            Escala copiada
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-cyan-400" />
                            Copiar escala
                          </>
                        )}
                      </button>
                    </div>

                    {/* Equipe Escalada */}
                    <div className="space-y-1.5">
                      <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Equipe Escalada
                      </h5>
                      {item.assignments && item.assignments.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {item.assignments.map((assign, aIdx) => (
                            <div
                              key={`${assign.role}-${assign.memberName}-${aIdx}`}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs sm:text-sm"
                            >
                              <span className="inline-flex items-center gap-2 text-slate-400 shrink-0">
                                <span className="text-orange-400">
                                  {renderScheduleRoleIcon(
                                    assign.role,
                                    'w-3.5 h-3.5'
                                  )}
                                </span>
                                {assign.role}
                              </span>
                              <span className="font-medium text-white truncate">
                                {assign.memberName}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 italic">
                          Nenhum integrante escalado ainda.
                        </p>
                      )}
                    </div>

                    {/* Repertório do Culto */}
                    <div className="space-y-1.5">
                      <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Repertório do Culto
                      </h5>
                      {item.songs && item.songs.length > 0 ? (
                        <div className="space-y-1.5">
                          {item.songs.map((song, sIdx) => (
                            <div
                              key={`${song.title}-${sIdx}`}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs sm:text-sm"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[11px] font-bold text-slate-500 tabular-nums w-4 shrink-0">
                                  {sIdx + 1}.
                                </span>
                                <span className="font-medium text-white truncate">
                                  {song.title}
                                </span>
                                {song.artist && (
                                  <span className="text-xs text-slate-400 truncate hidden sm:inline">
                                    — {song.artist}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {song.musicalKey && (
                                  <span className="px-1.5 py-0.5 rounded bg-orange-500/15 border border-orange-500/35 text-orange-300 text-[10.5px] font-bold tabular-nums">
                                    {song.musicalKey}
                                  </span>
                                )}
                                {song.bpm ? (
                                  <span className="text-[11px] text-slate-400 tabular-nums">
                                    {song.bpm} BPM
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 italic">
                          Nenhuma música definida para esta escala.
                        </p>
                      )}
                    </div>

                    {/* Observações */}
                    {item.notes && (
                      <div className="flex items-start gap-2.5 text-[13px] sm:text-sm text-slate-300 pt-0.5">
                        <FileText className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                        <span className="whitespace-pre-wrap">
                          <strong className="text-slate-400">
                            Observações:
                          </strong>{' '}
                          {item.notes}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Cadastro / Edição de Escala */}
      {isModalOpen && isMinistryAdmin && (
        <div
          onClick={() => {
            if (!showExitConfirm && !pendingDelete && !isSaving) {
              handleRequestCloseModal();
            }
          }}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl my-auto bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4"
          >
            {/* Cabeçalho do modal */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <CalendarDays className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-400 shrink-0" />
                <h3 className="text-base sm:text-lg font-extrabold text-white truncate">
                  {editingId ? 'Editar Escala' : 'Nova Escala'}
                </h3>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => saveScheduleRecord()}
                  disabled={isSaving}
                  title="Salvar escala"
                  aria-label="Salvar escala"
                  className="p-1.5 rounded-lg text-cyan-400 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                </button>

                {editingSchedule && (
                  <button
                    type="button"
                    onClick={() => setPendingDelete(editingSchedule)}
                    disabled={isSaving}
                    title="Excluir permanentemente"
                    aria-label="Excluir permanentemente"
                    className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleRequestCloseModal}
                  disabled={isSaving}
                  title="Fechar"
                  aria-label="Fechar"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {feedback?.type === 'error' && (
              <div className="p-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2 bg-rose-500/10 border-rose-500/35 text-rose-300">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{feedback.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  aria-label="Fechar alerta"
                  className="p-1 rounded-lg hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveScheduleRecord();
              }}
              className="space-y-4"
            >
              {/* Dados principais do culto */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Culto / Evento: *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex: Culto de Domingo — Noite, Culto de Quarta..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Data do culto: *
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-400">
                      Horário:
                    </label>
                    <input
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-400">
                      Situação:
                    </label>
                    <select
                      value={status}
                      onChange={(e) =>
                        setStatus(e.target.value as ScheduleStatus)
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm cursor-pointer"
                    >
                      {SCHEDULE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Ensaio (opcional) */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Data do ensaio (opcional):
                  </label>
                  <input
                    type="date"
                    value={rehearsalDate}
                    onChange={(e) => setRehearsalDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Horário do ensaio:
                  </label>
                  <input
                    type="time"
                    value={rehearsalTime}
                    onChange={(e) => setRehearsalTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm"
                  />
                </div>

                {/* Ministro de Louvor */}
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Ministro de Louvor:
                  </label>
                  <select
                    value={ministerId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setMinisterId(nextId);
                      const found = members.find((m) => m.id === nextId);
                      setMinisterName(found ? found.name : '');
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm cursor-pointer"
                  >
                    <option value="">Selecionar ministro...</option>
                    {ministerCandidates.ministers.length > 0 && (
                      <optgroup label="Ministros">
                        {ministerCandidates.ministers.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {ministerCandidates.others.length > 0 && (
                      <optgroup label="Outros integrantes">
                        {ministerCandidates.others.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>
              </div>

              {/* Montagem da Equipe */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Equipe Escalada ({assignments.length})
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={draftRole}
                    onChange={(e) => {
                      setDraftRole(e.target.value);
                      setDraftMemberId('');
                    }}
                    className="sm:col-span-4 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-500 cursor-pointer"
                  >
                    {SCHEDULE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>

                  <select
                    value={draftMemberId}
                    onChange={(e) => setDraftMemberId(e.target.value)}
                    className="sm:col-span-6 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-500 cursor-pointer"
                  >
                    <option value="">Selecionar pessoa...</option>
                    {sortedMembersForDraftRole.primary.length > 0 && (
                      <optgroup label={`${draftRole} (Principal)`}>
                        {sortedMembersForDraftRole.primary.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {sortedMembersForDraftRole.complementary.length > 0 && (
                      <optgroup label={`${draftRole} (Complementar)`}>
                        {sortedMembersForDraftRole.complementary.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {sortedMembersForDraftRole.others.length > 0 && (
                      <optgroup label="Outros integrantes">
                        {sortedMembersForDraftRole.others.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <option value="__custom__">+ Digitar nome avulso...</option>
                  </select>

                  <button
                    type="button"
                    onClick={handleAddAssignment}
                    disabled={
                      !draftMemberId ||
                      (draftMemberId === '__custom__' &&
                        !draftCustomMember.trim())
                    }
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Incluir
                  </button>
                </div>

                {draftMemberId === '__custom__' && (
                  <input
                    type="text"
                    value={draftCustomMember}
                    onChange={(e) => setDraftCustomMember(e.target.value)}
                    placeholder="Nome do integrante convidado..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 text-xs sm:text-sm focus:outline-none focus:border-cyan-500"
                  />
                )}

                {assignments.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {assignments.map((a, idx) => (
                      <div
                        key={`${a.role}-${a.memberName}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs sm:text-sm"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-orange-400 shrink-0">
                            {renderScheduleRoleIcon(a.role, 'w-3.5 h-3.5')}
                          </span>
                          <span className="text-slate-400 shrink-0">
                            {a.role}:
                          </span>
                          <span className="font-medium text-white truncate">
                            {a.memberName}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveAssignment(idx)}
                          title="Remover da escala"
                          className="p-1 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Repertório da Escala */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Músicas da Escala ({songs.length})
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={draftSongId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setDraftSongId(nextId);
                      const found = repertoireSongs.find(
                        (s) => s.id === nextId
                      );
                      setDraftSongKey(found?.musicalKey || '');
                    }}
                    className="sm:col-span-7 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-500 cursor-pointer"
                  >
                    <option value="">Selecionar do repertório...</option>
                    {repertoireSongs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                        {s.musicalKey ? ` (${s.musicalKey})` : ''}
                        {s.artist ? ` — ${s.artist}` : ''}
                      </option>
                    ))}
                    <option value="__custom__">+ Digitar música avulsa...</option>
                  </select>

                  <input
                    type="text"
                    value={draftSongKey}
                    onChange={(e) => setDraftSongKey(e.target.value)}
                    placeholder="Tom (ex: G)"
                    className="sm:col-span-3 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 text-xs sm:text-sm focus:outline-none focus:border-cyan-500"
                  />

                  <button
                    type="button"
                    onClick={handleAddSong}
                    disabled={
                      !draftSongId ||
                      (draftSongId === '__custom__' &&
                        !draftCustomSongTitle.trim())
                    }
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Incluir
                  </button>
                </div>

                {draftSongId === '__custom__' && (
                  <input
                    type="text"
                    value={draftCustomSongTitle}
                    onChange={(e) => setDraftCustomSongTitle(e.target.value)}
                    placeholder="Nome da música..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 text-xs sm:text-sm focus:outline-none focus:border-cyan-500"
                  />
                )}

                {songs.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {songs.map((s, idx) => (
                      <div
                        key={`${s.title}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs sm:text-sm"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-bold text-slate-500 tabular-nums shrink-0">
                            {idx + 1}.
                          </span>
                          <span className="font-medium text-white truncate">
                            {s.title}
                          </span>
                          {s.musicalKey && (
                            <span className="px-1.5 py-0.5 rounded bg-orange-500/15 border border-orange-500/35 text-orange-300 text-[10px] font-bold shrink-0">
                              {s.musicalKey}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveSong(idx, -1)}
                            title="Mover para cima"
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === songs.length - 1}
                            onClick={() => handleMoveSong(idx, 1)}
                            title="Mover para baixo"
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSong(idx)}
                            title="Remover música"
                            className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Observações */}
              <div className="space-y-1 pt-2 border-t border-slate-800">
                <label className="block text-xs font-semibold text-slate-400">
                  Observações:
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Passagem de som 18h, paleta de cores, avisos para a equipe..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleRequestCloseModal}
                  disabled={isSaving}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSaving ? 'Salvando...' : 'Salvar escala'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmação de salvar alterações ao sair */}
      {showExitConfirm && (
        <div
          onClick={() => setShowExitConfirm(false)}
          className="fixed inset-0 z-[60] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-5 shadow-2xl space-y-4"
          >
            <div className="space-y-1.5">
              <h4 className="text-base font-extrabold text-white">
                Salvar alterações?
              </h4>
              <p className="text-xs sm:text-sm text-slate-400">
                Você fez alterações nesta escala. Deseja salvar antes de sair?
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                Continuar editando
              </button>
              <button
                type="button"
                onClick={closeModalDirectly}
                className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-xs font-semibold transition-colors cursor-pointer"
              >
                Descartar
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={async () => {
                  const ok = await saveScheduleRecord();
                  if (!ok) setShowExitConfirm(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-cyan-600 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmação de exclusão permanente */}
      {pendingDelete && isMinistryAdmin && (
        <div
          onClick={() => {
            if (!isDeleting) setPendingDelete(null);
          }}
          className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-5 shadow-2xl space-y-4"
          >
            <div className="space-y-1.5">
              <h4 className="text-base font-extrabold text-white">
                Deseja excluir permanentemente?
              </h4>
              <p className="text-xs sm:text-sm text-slate-400">
                A escala{' '}
                <strong className="text-white">{pendingDelete.title}</strong>{' '}
                será removida definitivamente e esta ação não poderá ser
                desfeita.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setPendingDelete(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? 'Excluindo...' : 'Excluir permanentemente'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Inclusão em Lote */}
      {isMinistryAdmin && (
        <BatchSchedulePasteModal
          isOpen={isBatchModalOpen}
          onClose={() => setIsBatchModalOpen(false)}
          members={members}
          repertoireSongs={repertoireSongs}
          onImported={(created) => {
            setSchedules((prev) => {
              const existingIds = new Set(created.map((c) => c.id));
              return [
                ...created,
                ...prev.filter((item) => !existingIds.has(item.id)),
              ].sort((a, b) => {
                const cmp = (a.date || '').localeCompare(b.date || '');
                if (cmp !== 0) return cmp;
                return (a.time || '').localeCompare(b.time || '');
              });
            });
            setPeriodFilter('all');
            setFeedback({
              type: 'success',
              text: `${created.length} ${
                created.length === 1
                  ? 'escala importada'
                  : 'escalas importadas'
              } em lote com sucesso.`,
            });
          }}
        />
      )}
    </div>
  );
};
