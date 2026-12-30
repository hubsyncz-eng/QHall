import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Booking,
  TimeSlot,
  VocalClassification,
  VocalEvaluation,
  MemberVocalEvaluationData,
  DrumEvaluation,
  MemberDrumEvaluationData,
  InstrumentEvaluation,
  MemberInstrumentEvaluationData,
  MinisterEvaluation,
  MemberMinisterEvaluationData,
  MinistryMember,
  MinistryMemberPeriod,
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
  AlertCircle,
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
  ChevronLeft,
  ChevronRight,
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
  Plus,
  X,
} from 'lucide-react';
import {
  ViolaoIcon,
  GuitarraIcon,
  BaixoIcon,
  SaxIcon,
  TrompeteIcon,
} from './MinistryRoleIcons.tsx';
import { EquipmentTab } from './EquipmentTab.tsx';
import { EscalasTab } from './EscalasTab.tsx';
import { RepertoireTab } from './RepertoireTab.tsx';
import { DrumEvaluationTab, DRUM_CRITERIA } from './DrumEvaluationTab.tsx';
import {
  InstrumentEvaluationTab,
  INSTRUMENT_CRITERIA,
} from './InstrumentEvaluationTab.tsx';
import {
  MinisterEvaluationTab,
  MINISTER_CRITERIA,
} from './MinisterEvaluationTab.tsx';
import {
  EvaluationComparativeTable,
  ComparativeMemberRow,
} from './EvaluationComparativeTable.tsx';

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
  'Sax',
  'Trompete',
];

const MINISTRY_FUNCTION_ROLES = [
  'Vocal',
  'Violão',
  'Guitarra',
  'Baixo',
  'Teclado',
  'Bateria',
  'Sax',
  'Trompete',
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

const VOCAL_CRITERIA_SHORT_LABELS: Record<number, string> = {
  1: '1. Afinação',
  2: '2. Ritmo',
  3: '3. Condução',
  4: '4. Harmonia',
  5: '5. Blending',
  6: '6. Projeção',
  7: '7. Dicção',
  8: '8. Timbre',
  9: '9. Preparo',
  10: '10. Microfone',
};

const DRUM_CRITERIA_SHORT_LABELS: Record<number, string> = {
  1: '1. Tempo/Click',
  2: '2. Groove',
  3: '3. Dinâmica',
  4: '4. Viradas',
  5: '5. Coordenação',
  6: '6. Entrosamento',
  7: '7. Repertório',
  8: '8. Timbre',
  9: '9. Preparo',
  10: '10. Postura',
};

const INSTRUMENT_CRITERIA_SHORT_LABELS: Record<number, string> = {
  1: '1. Tempo/Click',
  2: '2. Harmonia',
  3: '3. Execução',
  4: '4. Dinâmica',
  5: '5. Timbre',
  6: '6. Entrosamento',
  7: '7. Repertório',
  8: '8. Preparo',
  9: '9. Postura',
  10: '10. Autonomia',
};

const MINISTER_CRITERIA_SHORT_LABELS: Record<number, string> = {
  1: '1. Condução',
  2: '2. Comunicação',
  3: '3. Fluidez',
  4: '4. Tempo',
  5: '5. Repertório',
  6: '6. Liderança',
  7: '7. Domínio',
  8: '8. Dinâmica',
  9: '9. Postura',
  10: '10. Alinhamento',
};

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

const MONTH_OPTIONS = [
  { value: '01', short: 'Jan' },
  { value: '02', short: 'Fev' },
  { value: '03', short: 'Mar' },
  { value: '04', short: 'Abr' },
  { value: '05', short: 'Mai' },
  { value: '06', short: 'Jun' },
  { value: '07', short: 'Jul' },
  { value: '08', short: 'Ago' },
  { value: '09', short: 'Set' },
  { value: '10', short: 'Out' },
  { value: '11', short: 'Nov' },
  { value: '12', short: 'Dez' },
] as const;

function normalizeMonthYearValue(val?: string): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed.slice(0, 7);
  }
  if (/^\d{4}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    const [, m, y] = trimmed.split('/');
    return `${y}-${m}`;
  }
  if (/^\d{2}\/\d{4}$/.test(trimmed)) {
    const [m, y] = trimmed.split('/');
    return `${y}-${m}`;
  }
  return '';
}

function formatMonthYearDisplay(val?: string): string {
  if (!val) return 'Não informado';
  const normalized = normalizeMonthYearValue(val);
  if (normalized) {
    const [y, m] = normalized.split('-');
    return `${m}/${y}`;
  }
  return val;
}

function normalizeReentryPeriods(
  periods?: MinistryMemberPeriod[]
): MinistryMemberPeriod[] {
  if (!Array.isArray(periods)) return [];
  return periods
    .map((p) => {
      const joinedAt = normalizeMonthYearValue(p?.joinedAt);
      const exitDate = normalizeMonthYearValue(p?.exitDate);
      return exitDate ? { joinedAt, exitDate } : { joinedAt };
    })
    .filter((p) => Boolean(p.joinedAt || p.exitDate));
}

function getMemberValidReentries(member: MinistryMember): MinistryMemberPeriod[] {
  return normalizeReentryPeriods(member.reentryPeriods);
}

function isMemberHistory(member: MinistryMember): boolean {
  const reentries = getMemberValidReentries(member);
  if (reentries.length > 0) {
    const lastPeriod = reentries[reentries.length - 1];
    return Boolean(normalizeMonthYearValue(lastPeriod.exitDate));
  }
  return Boolean(normalizeMonthYearValue(member.exitDate));
}

function getMemberLatestExitDate(member: MinistryMember): string {
  const reentries = getMemberValidReentries(member);
  if (reentries.length > 0) {
    return normalizeMonthYearValue(reentries[reentries.length - 1].exitDate);
  }
  return normalizeMonthYearValue(member.exitDate);
}

function serializeMemberFormSnapshot(data: {
  name: string;
  birthDate: string;
  phone: string;
  joinedAt: string;
  exitDate: string;
  reentryPeriods: MinistryMemberPeriod[];
  isMinister: boolean;
  primaryRoles: string[];
  complementaryRoles: string[];
  vocalClassification: VocalClassification;
}): string {
  return JSON.stringify({
    name: data.name.trim(),
    birthDate: data.birthDate.trim(),
    phone: data.phone.trim(),
    joinedAt: normalizeMonthYearValue(data.joinedAt),
    exitDate: normalizeMonthYearValue(data.exitDate),
    reentryPeriods: normalizeReentryPeriods(data.reentryPeriods),
    isMinister: Boolean(data.isMinister),
    primaryRoles: [...data.primaryRoles],
    complementaryRoles: [...data.complementaryRoles],
    vocalClassification: data.vocalClassification || 'Não definida',
  });
}

const EMPTY_MEMBER_FORM_SNAPSHOT = serializeMemberFormSnapshot({
  name: '',
  birthDate: '',
  phone: '',
  joinedAt: '',
  exitDate: '',
  reentryPeriods: [],
  isMinister: false,
  primaryRoles: [],
  complementaryRoles: [],
  vocalClassification: 'Não definida',
});

function MonthYearSelect({
  value,
  onChange,
  ariaLabelPrefix,
}: {
  value: string;
  onChange: (nextVal: string) => void;
  ariaLabelPrefix: string;
}) {
  const normalized = normalizeMonthYearValue(value);
  const [selectedYearStr, selectedMonthStr] = normalized
    ? normalized.split('-')
    : ['', ''];
  const currentYear = new Date().getFullYear();
  const [isOpen, setIsOpen] = useState(false);
  const [showYearGrid, setShowYearGrid] = useState(false);
  const [viewYear, setViewYear] = useState<number>(
    selectedYearStr ? Number(selectedYearStr) : currentYear
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedYearStr) {
      setViewYear(Number(selectedYearStr));
    }
  }, [selectedYearStr]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setShowYearGrid(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const minYear = 1970;
  const maxYear = currentYear + 1;
  const yearSet = new Set<number>();
  for (let y = maxYear; y >= minYear; y--) {
    yearSet.add(y);
  }
  if (selectedYearStr) {
    yearSet.add(Number(selectedYearStr));
  }
  const yearOptions = Array.from(yearSet).sort((a, b) => b - a);

  const displayValue = normalized ? `${selectedMonthStr}/${selectedYearStr}` : '';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={`${ariaLabelPrefix} (mês/ano)`}
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen((prev) => {
            const next = !prev;
            if (next) {
              setViewYear(
                selectedYearStr ? Number(selectedYearStr) : currentYear
              );
              setShowYearGrid(false);
            }
            return next;
          });
        }}
        className={`w-full px-3 py-2 rounded-xl bg-slate-950 border text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-between gap-2 text-left ${
          isOpen
            ? 'border-cyan-500'
            : 'border-slate-800 hover:border-slate-700'
        }`}
      >
        <span
          className={
            displayValue ? 'text-white tabular-nums' : 'text-slate-500'
          }
        >
          {displayValue || 'MM/AAAA'}
        </span>
        <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 sm:w-64 mt-1.5 z-30 p-3 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl space-y-2.5 animate-in fade-in">
          {/* Cabeçalho de ano */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setViewYear((y) => Math.max(minYear, y - 1))}
              aria-label="Ano anterior"
              className="p-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowYearGrid((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-slate-800 text-white font-bold text-xs sm:text-sm tabular-nums transition-colors cursor-pointer"
            >
              <span>{viewYear}</span>
              {showYearGrid ? (
                <ChevronUp className="w-3.5 h-3.5 text-cyan-400" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-cyan-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setViewYear((y) => Math.min(maxYear, y + 1))}
              aria-label="Próximo ano"
              className="p-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {showYearGrid ? (
            <div className="grid grid-cols-4 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
              {yearOptions.map((y) => {
                const isSelectedYear = y === viewYear;
                return (
                  <button
                    key={y}
                    type="button"
                    onClick={() => {
                      setViewYear(y);
                      setShowYearGrid(false);
                    }}
                    className={`py-1.5 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      isSelectedYear
                        ? 'bg-cyan-600 text-white font-bold'
                        : 'bg-slate-800/50 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {y}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {MONTH_OPTIONS.map((m) => {
                const isSelected =
                  selectedYearStr === String(viewYear) &&
                  selectedMonthStr === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => {
                      onChange(`${viewYear}-${m.value}`);
                      setIsOpen(false);
                      setShowYearGrid(false);
                    }}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-600 text-white font-bold'
                        : 'bg-slate-800/50 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {m.short}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function formatDateDisplay(val: string): string {
  if (!val) return 'Não informado';
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-');
    return `${d}/${m}/${y}`;
  }
  if (/^\d{4}-\d{2}$/.test(val)) {
    const [y, m] = val.split('-');
    return `${m}/${y}`;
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
  const diffMonths =
    (end.getFullYear() - start.getFullYear()) * 12 +
    (end.getMonth() - start.getMonth());
  if (diffMonths < 0) return 0;
  return diffMonths + 1;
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

function getMemberTotalTenureMonths(member: MinistryMember): number | null {
  const periods: MinistryMemberPeriod[] = [];
  if (normalizeMonthYearValue(member.joinedAt)) {
    periods.push({
      joinedAt: member.joinedAt,
      exitDate: member.exitDate,
    });
  }
  for (const p of getMemberValidReentries(member)) {
    if (normalizeMonthYearValue(p.joinedAt)) {
      periods.push(p);
    }
  }
  if (periods.length === 0) return null;
  let total = 0;
  let counted = 0;
  for (const p of periods) {
    const months = getMinistryTenureMonths(p.joinedAt, p.exitDate);
    if (months !== null) {
      total += months;
      counted += 1;
    }
  }
  return counted > 0 ? total : null;
}

function formatMemberTotalTenure(member: MinistryMember): string | null {
  const totalMonths = getMemberTotalTenureMonths(member);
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
    ministrySelectedEvaluationType,
    setMinistrySelectedEvaluationType,
    ministryNewEvaluationTrigger,
    ministryEvaluationSubView,
    setMinistryEvaluationSubView,
    ministryDrumEvaluationSubView,
    setMinistryDrumEvaluationSubView,
    ministryInstrumentEvaluationSubView,
    setMinistryInstrumentEvaluationSubView,
    ministryMinisterEvaluationSubView,
    setMinistryMinisterEvaluationSubView,
    ministryReportStatusFilter: reportStatusFilter,
    setMinistryReportStatusFilter: setReportStatusFilter,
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
  const [memberReentryPeriods, setMemberReentryPeriods] = useState<
    MinistryMemberPeriod[]
  >([]);
  const [memberIsMinister, setMemberIsMinister] = useState(false);
  const [memberPrimaryRoles, setMemberPrimaryRoles] = useState<string[]>([]);
  const [memberComplementaryRoles, setMemberComplementaryRoles] = useState<
    string[]
  >([]);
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
  const [openVocalClassificationMemberId, setOpenVocalClassificationMemberId] =
    useState<string | null>(null);
  const [
    savingVocalClassificationMemberId,
    setSavingVocalClassificationMemberId,
  ] = useState<string | null>(null);
  const [memberFormReturnTab, setMemberFormReturnTab] = useState<
    'pessoas' | 'historico'
  >('pessoas');
  const [showMemberExitConfirm, setShowMemberExitConfirm] = useState(false);
  const [memberFormInitialSnapshot, setMemberFormInitialSnapshot] = useState<string>(
    EMPTY_MEMBER_FORM_SNAPSHOT
  );
  const [pendingPermanentDelete, setPendingPermanentDelete] = useState<
    | { type: 'member'; member: MinistryMember }
    | { type: 'member_vocal_eval'; member: MinistryMember }
    | { type: 'evaluation'; evaluationId: string; label: string }
    | { type: 'member_drum_eval'; member: MinistryMember }
    | { type: 'drum_evaluation'; evaluationId: string; label: string }
    | { type: 'member_instrument_eval'; member: MinistryMember }
    | { type: 'instrument_evaluation'; evaluationId: string; label: string }
    | { type: 'member_minister_eval'; member: MinistryMember }
    | { type: 'minister_evaluation'; evaluationId: string; label: string }
    | null
  >(null);
  const [isDeletingPermanent, setIsDeletingPermanent] = useState(false);

  // --- ABA AVALIAÇÃO VOCAL STATE ---
  const isEvaluationFormOpen = ministryEvaluationSubView === 'form';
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

  // --- ABA AVALIAÇÃO BATERIA STATE ---
  const [savedDrumEvaluations, setSavedDrumEvaluations] = useState<
    DrumEvaluation[]
  >([]);
  const [drumMemberToEvaluate, setDrumMemberToEvaluate] =
    useState<MinistryMember | null>(null);
  const [deletedDrumEvalSignal, setDeletedDrumEvalSignal] = useState<
    string | null
  >(null);

  // --- ABA AVALIAÇÃO INSTRUMENTISTAS STATE ---
  const [savedInstrumentEvaluations, setSavedInstrumentEvaluations] = useState<
    InstrumentEvaluation[]
  >([]);
  const [instrumentMemberToEvaluate, setInstrumentMemberToEvaluate] =
    useState<MinistryMember | null>(null);
  const [deletedInstrumentEvalSignal, setDeletedInstrumentEvalSignal] =
    useState<string | null>(null);

  // --- ABA AVALIAÇÃO MINISTROS STATE ---
  const [savedMinisterEvaluations, setSavedMinisterEvaluations] = useState<
    MinisterEvaluation[]
  >([]);
  const [ministerMemberToEvaluate, setMinisterMemberToEvaluate] =
    useState<MinistryMember | null>(null);
  const [deletedMinisterEvalSignal, setDeletedMinisterEvalSignal] = useState<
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

  // --- ABA RELATÓRIOS (EXCLUSIVA DO ADMINISTRADOR) STATE ---
  const [reportRoleDistributionMode, setReportRoleDistributionMode] = useState<
    'primary' | 'all'
  >('primary');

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

    const unsubDrumEvals = onSnapshot(
      collection(db, 'drum_evaluations'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as DrumEvaluation)
          .sort((a, b) =>
            (b.updatedAt || b.createdAt || '').localeCompare(
              a.updatedAt || a.createdAt || ''
            )
          );
        setSavedDrumEvaluations(list);
      },
      () => {}
    );

    const unsubInstrumentEvals = onSnapshot(
      collection(db, 'instrument_evaluations'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as InstrumentEvaluation)
          .sort((a, b) =>
            (b.updatedAt || b.createdAt || '').localeCompare(
              a.updatedAt || a.createdAt || ''
            )
          );
        setSavedInstrumentEvaluations(list);
      },
      () => {}
    );

    const unsubMinisterEvals = onSnapshot(
      collection(db, 'minister_evaluations'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as MinisterEvaluation)
          .sort((a, b) =>
            (b.updatedAt || b.createdAt || '').localeCompare(
              a.updatedAt || a.createdAt || ''
            )
          );
        setSavedMinisterEvaluations(list);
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
      unsubDrumEvals();
      unsubInstrumentEvals();
      unsubMinisterEvals();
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
    if (r.includes('sax')) {
      return 'Sax';
    }
    if (r.includes('tromp')) {
      return 'Trompete';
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
    // 7: Sax
    if (r.includes('sax')) {
      return 7;
    }
    // 8: Trompete
    if (r.includes('tromp')) {
      return 8;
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

  const combinedMemberRolesString = useMemo(() => {
    const all = [
      ...(memberIsMinister ? ['Ministro'] : []),
      ...memberPrimaryRoles,
      ...memberComplementaryRoles,
    ];
    return getSortedRoleBadges(all.join(', ')).join(', ');
  }, [memberIsMinister, memberPrimaryRoles, memberComplementaryRoles]);

  const canSelectPrimaryRole = (roleItem: string): boolean => {
    if (memberPrimaryRoles.includes(roleItem)) return true;
    if (memberComplementaryRoles.includes(roleItem)) return false;
    if (memberPrimaryRoles.length === 0) return true;
    if (memberPrimaryRoles.length === 1) {
      return memberPrimaryRoles.includes('Vocal') || roleItem === 'Vocal';
    }
    return false;
  };

  const handleTogglePrimaryRole = (roleItem: string) => {
    if (memberPrimaryRoles.includes(roleItem)) {
      setMemberPrimaryRoles((prev) => prev.filter((r) => r !== roleItem));
      return;
    }
    if (!canSelectPrimaryRole(roleItem)) return;
    setMemberPrimaryRoles((prev) =>
      MINISTRY_FUNCTION_ROLES.filter((r) => r === roleItem || prev.includes(r))
    );
  };

  const handleToggleComplementaryRole = (roleItem: string) => {
    if (memberPrimaryRoles.includes(roleItem)) return;
    setMemberComplementaryRoles((prev) => {
      if (prev.includes(roleItem)) {
        return prev.filter((r) => r !== roleItem);
      }
      return MINISTRY_FUNCTION_ROLES.filter(
        (r) => r === roleItem || prev.includes(r)
      );
    });
  };

  const handleAddReentryPeriod = () => {
    setMemberReentryPeriods((prev) => [...prev, { joinedAt: '', exitDate: '' }]);
  };

  const handleUpdateReentryPeriod = (
    index: number,
    field: 'joinedAt' | 'exitDate',
    value: string
  ) => {
    setMemberReentryPeriods((prev) =>
      prev.map((period, idx) =>
        idx === index ? { ...period, [field]: value } : period
      )
    );
  };

  const handleRemoveReentryPeriod = (index: number) => {
    setMemberReentryPeriods((prev) => prev.filter((_, idx) => idx !== index));
  };

  const hasMemberFormChanges = useMemo(() => {
    const currentSnapshot = serializeMemberFormSnapshot({
      name: memberName,
      birthDate: memberBirthDate,
      phone: memberPhone,
      joinedAt: memberJoinedAt,
      exitDate: memberExitDate,
      reentryPeriods: memberReentryPeriods,
      isMinister: memberIsMinister,
      primaryRoles: memberPrimaryRoles,
      complementaryRoles: memberComplementaryRoles,
      vocalClassification: memberVocalClassification,
    });
    return currentSnapshot !== memberFormInitialSnapshot;
  }, [
    memberName,
    memberBirthDate,
    memberPhone,
    memberJoinedAt,
    memberExitDate,
    memberReentryPeriods,
    memberIsMinister,
    memberPrimaryRoles,
    memberComplementaryRoles,
    memberVocalClassification,
    memberFormInitialSnapshot,
  ]);

  const handleResetMemberForm = () => {
    setEditingMemberId(null);
    setMemberName('');
    setMemberBirthDate('');
    setMemberPhone('');
    setMemberJoinedAt('');
    setMemberExitDate('');
    setMemberReentryPeriods([]);
    setMemberIsMinister(false);
    setMemberPrimaryRoles([]);
    setMemberComplementaryRoles([]);
    setMemberVocalClassification('Não definida');
    setMemberFormInitialSnapshot(EMPTY_MEMBER_FORM_SNAPSHOT);
    setMemberFeedback(null);
    setShowMemberExitConfirm(false);
  };

  useEffect(() => {
    if (activeTab === 'pessoas' || activeTab === 'historico') {
      setMemberFormReturnTab(activeTab);
    }
    if (activeTab !== 'incluir_cadastro') {
      setShowMemberExitConfirm(false);
    }
    if (activeTab !== 'avaliacao') {
      setMinistrySelectedEvaluationType('none');
      setMinistryEvaluationSubView('none');
      setMinistryDrumEvaluationSubView('none');
      setMinistryInstrumentEvaluationSubView('none');
      setMinistryMinisterEvaluationSubView('none');
    }
  }, [
    activeTab,
    setMinistrySelectedEvaluationType,
    setMinistryEvaluationSubView,
    setMinistryDrumEvaluationSubView,
    setMinistryInstrumentEvaluationSubView,
    setMinistryMinisterEvaluationSubView,
  ]);

  useEffect(() => {
    if (ministryNewMemberTrigger > 0) {
      handleResetMemberForm();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [ministryNewMemberTrigger]);

  useEffect(() => {
    if (ministryNewEvaluationTrigger > 0) {
      handleResetForm();
      setMinistryEvaluationSubView('form');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [ministryNewEvaluationTrigger, setMinistryEvaluationSubView]);

  const handleDiscardMemberChanges = () => {
    setShowMemberExitConfirm(false);
    handleResetMemberForm();
    setActiveTab(memberFormReturnTab);
  };

  const handleRequestCloseMemberForm = () => {
    if (isSavingMember) return;
    if (!hasMemberFormChanges) {
      handleDiscardMemberChanges();
      return;
    }
    setShowMemberExitConfirm(true);
  };

  useEffect(() => {
    if (!pendingPermanentDelete && activeTab !== 'incluir_cadastro') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (pendingPermanentDelete) {
        if (!isDeletingPermanent) {
          setPendingPermanentDelete(null);
        }
        return;
      }
      if (activeTab === 'incluir_cadastro') {
        if (showMemberExitConfirm) {
          setShowMemberExitConfirm(false);
        } else if (!isSavingMember) {
          if (!hasMemberFormChanges) {
            handleDiscardMemberChanges();
          } else {
            setShowMemberExitConfirm(true);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeTab,
    showMemberExitConfirm,
    pendingPermanentDelete,
    isDeletingPermanent,
    isSavingMember,
    hasMemberFormChanges,
    memberFormReturnTab,
  ]);

  const handleOpenNewMemberTab = () => {
    if (activeTab === 'historico') {
      setMemberFormReturnTab('historico');
    } else if (activeTab === 'pessoas') {
      setMemberFormReturnTab('pessoas');
    }
    handleResetMemberForm();
    setActiveTab('incluir_cadastro');
  };

  const saveMemberRecord = async (): Promise<boolean> => {
    if (!memberName.trim()) {
      setMemberFeedback({
        type: 'error',
        text: 'Por favor, informe o Nome da pessoa.',
      });
      return false;
    }

    setIsSavingMember(true);
    setMemberFeedback(null);

    try {
      const nowIso = new Date().toISOString();
      const id =
        editingMemberId ||
        `member_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const existing = members.find((m) => m.id === id);

      const trimmedJoinedAt = normalizeMonthYearValue(memberJoinedAt);
      const trimmedExitDate = normalizeMonthYearValue(memberExitDate);
      const cleanedReentries = normalizeReentryPeriods(memberReentryPeriods);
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
        joinedAt: trimmedJoinedAt,
        ...(trimmedExitDate ? { exitDate: trimmedExitDate } : {}),
        ...(cleanedReentries.length > 0 ? { reentryPeriods: cleanedReentries } : {}),
        ...(updatedVocalEvaluation ? { vocalEvaluation: updatedVocalEvaluation } : {}),
        accessRole: resolvedAccessRole,
        username: resolvedUsername,
        password: resolvedPassword,
        roles: combinedMemberRolesString,
        isMinister: memberIsMinister,
        primaryRoles: memberPrimaryRoles,
        complementaryRoles: memberComplementaryRoles,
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
      setActiveTab(isMemberHistory(record) ? 'historico' : 'pessoas');
      return true;
    } catch {
      setMemberFeedback({
        type: 'error',
        text: 'Não foi possível salvar o cadastro. Tente novamente.',
      });
      return false;
    } finally {
      setIsSavingMember(false);
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveMemberRecord();
  };

  const getMemberRoleStructure = (member: MinistryMember) => {
    const legacyBadges = getSortedRoleBadges(member.roles);
    const isMinister =
      typeof member.isMinister === 'boolean'
        ? member.isMinister
        : legacyBadges.some((r) => r.toLowerCase() === 'ministro');

    if (
      Array.isArray(member.primaryRoles) ||
      Array.isArray(member.complementaryRoles)
    ) {
      const cleanPrimary = MINISTRY_FUNCTION_ROLES.filter((r) =>
        (member.primaryRoles || []).some(
          (item) => item.toLowerCase() === r.toLowerCase()
        )
      );
      const validPrimary = cleanPrimary.includes('Vocal')
        ? ['Vocal', ...cleanPrimary.filter((r) => r !== 'Vocal').slice(0, 1)]
        : cleanPrimary.slice(0, 1);
      const primaryRoles = MINISTRY_FUNCTION_ROLES.filter((r) =>
        validPrimary.includes(r)
      );
      const complementaryRoles = MINISTRY_FUNCTION_ROLES.filter(
        (r) =>
          !primaryRoles.includes(r) &&
          (member.complementaryRoles || []).some(
            (item) => item.toLowerCase() === r.toLowerCase()
          )
      );
      return { isMinister, primaryRoles, complementaryRoles };
    }

    const legacyFunctions = MINISTRY_FUNCTION_ROLES.filter((r) =>
      legacyBadges.some((item) => item.toLowerCase() === r.toLowerCase())
    );
    const derivedPrimary = legacyFunctions.includes('Vocal')
      ? ['Vocal', ...legacyFunctions.filter((r) => r !== 'Vocal').slice(0, 1)]
      : legacyFunctions.slice(0, 1);
    const primaryRoles = MINISTRY_FUNCTION_ROLES.filter((r) =>
      derivedPrimary.includes(r)
    );
    const complementaryRoles = legacyFunctions.filter(
      (r) => !primaryRoles.includes(r)
    );
    return { isMinister, primaryRoles, complementaryRoles };
  };

  const handleEditMember = (member: MinistryMember) => {
    const currentEval = getMemberVocalEvaluation(member);
    const roleStruct = getMemberRoleStructure(member);
    const initialName = member.name || '';
    const initialBirthDate = member.birthDate || '';
    const initialPhone = member.phone || '';
    const initialJoinedAt = normalizeMonthYearValue(member.joinedAt);
    const initialExitDate = normalizeMonthYearValue(member.exitDate);
    const initialReentries = normalizeReentryPeriods(member.reentryPeriods);
    const initialVocalClassification: VocalClassification =
      currentEval?.classification || 'Não definida';

    setMemberFormReturnTab(isMemberHistory(member) ? 'historico' : 'pessoas');
    setEditingMemberId(member.id);
    setMemberName(initialName);
    setMemberBirthDate(initialBirthDate);
    setMemberPhone(initialPhone);
    setMemberJoinedAt(initialJoinedAt);
    setMemberExitDate(initialExitDate);
    setMemberReentryPeriods(initialReentries);
    setMemberIsMinister(roleStruct.isMinister);
    setMemberPrimaryRoles(roleStruct.primaryRoles);
    setMemberComplementaryRoles(roleStruct.complementaryRoles);
    setMemberVocalClassification(initialVocalClassification);
    setMemberFormInitialSnapshot(
      serializeMemberFormSnapshot({
        name: initialName,
        birthDate: initialBirthDate,
        phone: initialPhone,
        joinedAt: initialJoinedAt,
        exitDate: initialExitDate,
        reentryPeriods: initialReentries,
        isMinister: roleStruct.isMinister,
        primaryRoles: roleStruct.primaryRoles,
        complementaryRoles: roleStruct.complementaryRoles,
        vocalClassification: initialVocalClassification,
      })
    );
    setMemberFeedback(null);
    setShowMemberExitConfirm(false);
    setActiveTab('incluir_cadastro');
  };

  const toggleExpandMember = (id: string) => {
    setExpandedMemberIds((prev) => (prev[id] ? {} : { [id]: true }));
  };

  const executeDeleteMember = async (member: MinistryMember) => {
    if (!isMinistryAdmin) return;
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

      const linkedDrumEvals = savedDrumEvaluations.filter(
        (ev) =>
          (ev.memberId && ev.memberId === member.id) ||
          ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
      );
      for (const ev of linkedDrumEvals) {
        await removeFromFirestore('drum_evaluations', ev.id);
      }

      const linkedInstrumentEvals = savedInstrumentEvaluations.filter(
        (ev) =>
          (ev.memberId && ev.memberId === member.id) ||
          ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
      );
      for (const ev of linkedInstrumentEvals) {
        await removeFromFirestore('instrument_evaluations', ev.id);
      }

      const linkedMinisterEvals = savedMinisterEvaluations.filter(
        (ev) =>
          (ev.memberId && ev.memberId === member.id) ||
          ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
      );
      for (const ev of linkedMinisterEvals) {
        await removeFromFirestore('minister_evaluations', ev.id);
      }

      setMembers((prev) => prev.filter((item) => item.id !== member.id));
      if (linkedEvals.length > 0) {
        const linkedIds = new Set(linkedEvals.map((e) => e.id));
        setSavedEvaluations((prev) => prev.filter((ev) => !linkedIds.has(ev.id)));
      }
      if (linkedDrumEvals.length > 0) {
        const linkedDrumIds = new Set(linkedDrumEvals.map((e) => e.id));
        setSavedDrumEvaluations((prev) =>
          prev.filter((ev) => !linkedDrumIds.has(ev.id))
        );
      }
      if (linkedInstrumentEvals.length > 0) {
        const linkedInstrumentIds = new Set(
          linkedInstrumentEvals.map((e) => e.id)
        );
        setSavedInstrumentEvaluations((prev) =>
          prev.filter((ev) => !linkedInstrumentIds.has(ev.id))
        );
      }
      if (linkedMinisterEvals.length > 0) {
        const linkedMinisterIds = new Set(
          linkedMinisterEvals.map((e) => e.id)
        );
        setSavedMinisterEvaluations((prev) =>
          prev.filter((ev) => !linkedMinisterIds.has(ev.id))
        );
      }
      handleResetMemberForm();
      setActiveTab(isMemberHistory(member) ? 'historico' : 'pessoas');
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
    if (r.includes('sax')) {
      return <SaxIcon className={className} />;
    }
    if (r.includes('tromp')) {
      return <TrompeteIcon className={className} />;
    }
    return <Briefcase className={className} />;
  };

  const filteredActiveMembers = useMemo(() => {
    const activeList = members.filter((m) => !isMemberHistory(m));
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
    const historyList = members.filter((m) => isMemberHistory(m));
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
    const activeMembers = members.filter((m) => !isMemberHistory(m));
    const historyCount = members.length - activeMembers.length;

    const calcAverage = (list: number[]): number | null =>
      list.length > 0
        ? list.reduce((acc, n) => acc + n, 0) / list.length
        : null;

    const calcMedian = (list: number[]): number | null => {
      if (list.length === 0) return null;
      const mid = Math.floor(list.length / 2);
      return list.length % 2 === 1
        ? list[mid]
        : (list[mid - 1] + list[mid]) / 2;
    };

    const tenureMonthsList = activeMembers
      .map((m) => getMemberTotalTenureMonths(m))
      .filter((val): val is number => val !== null)
      .sort((a, b) => a - b);

    const allTenureMonthsList = members
      .map((m) => getMemberTotalTenureMonths(m))
      .filter((val): val is number => val !== null)
      .sort((a, b) => a - b);

    const averageTenureMonths = calcAverage(tenureMonthsList);
    const medianTenureMonths = calcMedian(tenureMonthsList);

    const allAverageTenureMonths = calcAverage(allTenureMonthsList);
    const allMedianTenureMonths = calcMedian(allTenureMonthsList);

    const minTenureMonths =
      allTenureMonthsList.length > 0 ? allTenureMonthsList[0] : null;
    const maxTenureMonths =
      allTenureMonthsList.length > 0
        ? allTenureMonthsList[allTenureMonthsList.length - 1]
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
      totalCount: members.length,
      activeSharePercent,
      tenureSampleCount: tenureMonthsList.length,
      allTenureSampleCount: allTenureMonthsList.length,
      averageTenureLabel:
        averageTenureMonths !== null
          ? formatMonthsDuration(averageTenureMonths)
          : null,
      allAverageTenureLabel:
        allAverageTenureMonths !== null
          ? formatMonthsDuration(allAverageTenureMonths)
          : null,
      medianTenureLabel:
        medianTenureMonths !== null
          ? formatMonthsDuration(medianTenureMonths)
          : null,
      allMedianTenureLabel:
        allMedianTenureMonths !== null
          ? formatMonthsDuration(allMedianTenureMonths)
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

  const reportAnalytics = useMemo(() => {
    const baseList = members.filter((m) => {
      if (reportStatusFilter === 'active') return !isMemberHistory(m);
      if (reportStatusFilter === 'history') return isMemberHistory(m);
      return true;
    });

    const filteredRows = baseList.map((member) => {
      const roles = getSortedRoleBadges(member.roles);
      const roleStruct = getMemberRoleStructure(member);
      const memberEval = getMemberVocalEvaluation(member);
      const vocalClassification =
        memberEval?.classification &&
        memberEval.classification !== 'Não definida'
          ? memberEval.classification
          : null;
      const hasCompletedEval = hasCompletedVocalEvaluation(member, memberEval);
      const tenureMonths = getMemberTotalTenureMonths(member);
      const tenureLabel =
        tenureMonths !== null ? formatMonthsDuration(tenureMonths) : null;

      return {
        member,
        roles,
        roleStruct,
        memberEval,
        vocalClassification,
        hasCompletedEval,
        tenureMonths,
        tenureLabel,
      };
    });

    const totalCount = filteredRows.length;
    const activeInFilter = filteredRows.filter(
      (r) => !isMemberHistory(r.member)
    ).length;
    const historyInFilter = totalCount - activeInFilter;

    const tenureList = filteredRows
      .map((r) => r.tenureMonths)
      .filter((v): v is number => v !== null)
      .sort((a, b) => a - b);

    const avgTenureMonths =
      tenureList.length > 0
        ? tenureList.reduce((acc, n) => acc + n, 0) / tenureList.length
        : null;

    let medianTenureMonths: number | null = null;
    if (tenureList.length > 0) {
      const mid = Math.floor(tenureList.length / 2);
      medianTenureMonths =
        tenureList.length % 2 === 1
          ? tenureList[mid]
          : (tenureList[mid - 1] + tenureList[mid]) / 2;
    }

    const evaluatedRows = filteredRows.filter((r) => r.hasCompletedEval);
    const evaluatedCount = evaluatedRows.length;
    const pendingCount = Math.max(0, totalCount - evaluatedCount);
    const evaluatedPercent =
      totalCount > 0 ? Math.round((evaluatedCount / totalCount) * 100) : 0;

    const validAverages = evaluatedRows
      .map((r) => r.memberEval?.averageScore)
      .filter((v): v is number => typeof v === 'number' && !isNaN(v));

    const overallVocalAverage =
      validAverages.length > 0
        ? Number(
            (
              validAverages.reduce((acc, n) => acc + n, 0) /
              validAverages.length
            ).toFixed(1)
          )
        : null;

    const roleDistribution = SUGGESTED_MINISTRY_ROLES.map((role) => {
      const count = filteredRows.filter((row) => {
        if (role === 'Ministro') {
          return row.roleStruct.isMinister;
        }
        if (reportRoleDistributionMode === 'primary') {
          return row.roleStruct.primaryRoles.includes(role);
        }
        return (
          row.roleStruct.primaryRoles.includes(role) ||
          row.roleStruct.complementaryRoles.includes(role)
        );
      }).length;
      const percent =
        totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
      return { role, count, percent };
    });

    const vocalDistribution = [
      ...VOCAL_CLASSIFICATIONS.map((item) => {
        const count = filteredRows.filter(
          (row) =>
            row.vocalClassification?.toLowerCase() === item.toLowerCase()
        ).length;
        const percent =
          totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
        return { key: item, label: item, count, percent };
      }),
      (() => {
        const count = filteredRows.filter(
          (row) => !row.vocalClassification
        ).length;
        const percent =
          totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
        return { key: 'none', label: 'Sem classificação', count, percent };
      })(),
    ];

    const criteriaAverages = VOCAL_CRITERIA.map((criterion) => {
      const vals = evaluatedRows
        .map((r) => r.memberEval?.scores?.[criterion.id])
        .filter((v): v is number => typeof v === 'number' && v >= 1 && v <= 5);
      const average =
        vals.length > 0
          ? Number(
              (vals.reduce((acc, n) => acc + n, 0) / vals.length).toFixed(1)
            )
          : null;
      return {
        id: criterion.id,
        title: criterion.title,
        average,
        percent: average !== null ? Math.round((average / 5) * 100) : 0,
        count: vals.length,
      };
    });

    return {
      rows: filteredRows,
      totalCount,
      activeInFilter,
      historyInFilter,
      averageTenureLabel:
        avgTenureMonths !== null ? formatMonthsDuration(avgTenureMonths) : null,
      medianTenureLabel:
        medianTenureMonths !== null
          ? formatMonthsDuration(medianTenureMonths)
          : null,
      evaluatedCount,
      pendingCount,
      evaluatedPercent,
      overallVocalAverage,
      roleDistribution,
      vocalDistribution,
      criteriaAverages,
    };
  }, [
    members,
    savedEvaluations,
    reportStatusFilter,
    reportRoleDistributionMode,
  ]);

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
    setMinistrySelectedEvaluationType('vocal');
    setMinistryEvaluationSubView('form');
    setActiveTab('avaliacao');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeDeleteMemberVocalEvaluation = async (member: MinistryMember) => {
    if (!isMinistryAdmin) return;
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
  };

  const getMemberDrumEvaluation = (
    member: MinistryMember
  ): MemberDrumEvaluationData | null => {
    const matched = savedDrumEvaluations.find(
      (ev) =>
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    if (member.drumEvaluation) {
      return member.drumEvaluation;
    }
    if (!matched) return null;
    return {
      scores: matched.scores || {},
      notes: matched.notes || {},
      averageScore: matched.averageScore,
      evaluatedAt: matched.updatedAt || matched.createdAt,
    };
  };

  const hasCompletedDrumEvaluation = (
    member: MinistryMember,
    memberEval: MemberDrumEvaluationData | null
  ): boolean => {
    const hasFilledCriteria = (
      scoresMap?: Record<number, number | null>
    ): boolean => {
      if (!scoresMap) return false;
      return DRUM_CRITERIA.every((c) => {
        const v = scoresMap[c.id];
        return typeof v === 'number' && v >= 1 && v <= 5;
      });
    };

    if (hasFilledCriteria(memberEval?.scores)) {
      return true;
    }

    if (!member.drumEvaluation) {
      const matched = savedDrumEvaluations.find(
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

  const handleOpenMemberDrumEvaluation = (member: MinistryMember) => {
    setDrumMemberToEvaluate(member);
    setMinistrySelectedEvaluationType('bateria');
    setMinistryDrumEvaluationSubView('form');
    setActiveTab('avaliacao');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeDeleteMemberDrumEvaluation = async (member: MinistryMember) => {
    if (!isMinistryAdmin) return;
    const nowIso = new Date().toISOString();
    const { drumEvaluation: _removedDrumEval, ...restMember } = member;
    const updatedMember: MinistryMember = {
      ...restMember,
      updatedAt: nowIso,
    };

    await persistToFirestore('ministry_members', member.id, updatedMember);
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? updatedMember : m))
    );

    const matchingEvals = savedDrumEvaluations.filter(
      (ev) =>
        ev.id === `drum_${member.id}` ||
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    for (const ev of matchingEvals) {
      await removeFromFirestore('drum_evaluations', ev.id);
    }
    if (matchingEvals.length > 0) {
      const removedIds = new Set(matchingEvals.map((e) => e.id));
      setSavedDrumEvaluations((prev) =>
        prev.filter((item) => !removedIds.has(item.id))
      );
    }
    setDeletedDrumEvalSignal(`drum_${member.id}:${Date.now()}`);
  };

  const executeDeleteDrumEvaluation = async (id: string) => {
    if (!isMinistryAdmin) return;
    const targetEval = savedDrumEvaluations.find((ev) => ev.id === id);
    await removeFromFirestore('drum_evaluations', id);
    setSavedDrumEvaluations((prev) => prev.filter((item) => item.id !== id));

    const targetMember = members.find(
      (m) =>
        (targetEval?.memberId && m.id === targetEval.memberId) ||
        `drum_${m.id}` === id ||
        (targetEval?.name &&
          m.name.trim().toLowerCase() === targetEval.name.trim().toLowerCase())
    );
    if (targetMember && targetMember.drumEvaluation) {
      const nowIso = new Date().toISOString();
      const { drumEvaluation: _removed, ...rest } = targetMember;
      const updatedMember: MinistryMember = {
        ...rest,
        updatedAt: nowIso,
      };
      await persistToFirestore('ministry_members', targetMember.id, updatedMember);
      setMembers((prev) =>
        prev.map((m) => (m.id === targetMember.id ? updatedMember : m))
      );
    }

    setDeletedDrumEvalSignal(id);
    if (targetMember) {
      setExpandedMemberIds({ [targetMember.id]: true });
      setMemberCardActiveTab((prev) => ({
        ...prev,
        [targetMember.id]: 'avaliacoes',
      }));
      setActiveTab(isMemberHistory(targetMember) ? 'historico' : 'pessoas');
    }
  };

  const getMemberInstrumentEvaluation = (
    member: MinistryMember
  ): MemberInstrumentEvaluationData | null => {
    const matched = savedInstrumentEvaluations.find(
      (ev) =>
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    if (member.instrumentEvaluation) {
      return member.instrumentEvaluation;
    }
    if (!matched) return null;
    return {
      ...(matched.instrument ? { instrument: matched.instrument } : {}),
      scores: matched.scores || {},
      notes: matched.notes || {},
      averageScore: matched.averageScore,
      evaluatedAt: matched.updatedAt || matched.createdAt,
    };
  };

  const hasCompletedInstrumentEvaluation = (
    member: MinistryMember,
    memberEval: MemberInstrumentEvaluationData | null
  ): boolean => {
    const hasFilledCriteria = (
      scoresMap?: Record<number, number | null>
    ): boolean => {
      if (!scoresMap) return false;
      return INSTRUMENT_CRITERIA.every((c) => {
        const v = scoresMap[c.id];
        return typeof v === 'number' && v >= 1 && v <= 5;
      });
    };

    if (hasFilledCriteria(memberEval?.scores)) {
      return true;
    }

    if (!member.instrumentEvaluation) {
      const matched = savedInstrumentEvaluations.find(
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

  const getMemberMinisterEvaluation = (
    member: MinistryMember
  ): MemberMinisterEvaluationData | null => {
    const matched = savedMinisterEvaluations.find(
      (ev) =>
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    if (member.ministerEvaluation) {
      return member.ministerEvaluation;
    }
    if (!matched) return null;
    return {
      scores: matched.scores || {},
      notes: matched.notes || {},
      averageScore: matched.averageScore,
      evaluatedAt: matched.updatedAt || matched.createdAt,
    };
  };

  const hasCompletedMinisterEvaluation = (
    member: MinistryMember,
    memberEval: MemberMinisterEvaluationData | null
  ): boolean => {
    const hasFilledCriteria = (
      scoresMap?: Record<number, number | null>
    ): boolean => {
      if (!scoresMap) return false;
      return MINISTER_CRITERIA.every((c) => {
        const v = scoresMap[c.id];
        return typeof v === 'number' && v >= 1 && v <= 5;
      });
    };

    if (hasFilledCriteria(memberEval?.scores)) {
      return true;
    }

    if (!member.ministerEvaluation) {
      const matched = savedMinisterEvaluations.find(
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

  const vocalComparativeRows = useMemo<ComparativeMemberRow[]>(() => {
    return members.reduce<ComparativeMemberRow[]>((acc, member) => {
      const roleStruct = getMemberRoleStructure(member);
      const selectedRoles = [
        ...roleStruct.primaryRoles,
        ...roleStruct.complementaryRoles,
      ];
      const isVocalOrMinister =
        selectedRoles.includes('Vocal') || roleStruct.isMinister;
      if (!isVocalOrMinister) return acc;

      const memberEval = getMemberVocalEvaluation(member);
      const hasCompletedEval = hasCompletedVocalEvaluation(member, memberEval);
      const vocalClassification =
        memberEval?.classification &&
        memberEval.classification !== 'Não definida'
          ? memberEval.classification
          : null;

      acc.push({
        member,
        subtitle: vocalClassification,
        isHistory: isMemberHistory(member),
        hasCompletedEval,
        scores: memberEval?.scores,
        notes: memberEval?.notes,
        averageScore:
          typeof memberEval?.averageScore === 'number'
            ? memberEval.averageScore
            : null,
      });
      return acc;
    }, []);
  }, [members, savedEvaluations]);

  const instrumentComparativeRows = useMemo<ComparativeMemberRow[]>(() => {
    return members.reduce<ComparativeMemberRow[]>((acc, member) => {
      const roleStruct = getMemberRoleStructure(member);
      const selectedRoles = [
        ...roleStruct.primaryRoles,
        ...roleStruct.complementaryRoles,
      ];
      const instrumentRoles = selectedRoles.filter((role) =>
        ['Violão', 'Guitarra', 'Baixo', 'Teclado', 'Sax', 'Trompete'].includes(
          role
        )
      );
      if (instrumentRoles.length === 0) return acc;

      const instEval = getMemberInstrumentEvaluation(member);
      const hasCompletedInst = hasCompletedInstrumentEvaluation(
        member,
        instEval
      );
      const subtitle =
        instEval?.instrument?.trim() || instrumentRoles.join(', ');

      acc.push({
        member,
        subtitle,
        isHistory: isMemberHistory(member),
        hasCompletedEval: hasCompletedInst,
        scores: instEval?.scores,
        notes: instEval?.notes,
        averageScore:
          typeof instEval?.averageScore === 'number'
            ? instEval.averageScore
            : null,
      });
      return acc;
    }, []);
  }, [members, savedInstrumentEvaluations]);

  const drumComparativeRows = useMemo<ComparativeMemberRow[]>(() => {
    return members.reduce<ComparativeMemberRow[]>((acc, member) => {
      const roleStruct = getMemberRoleStructure(member);
      const selectedRoles = [
        ...roleStruct.primaryRoles,
        ...roleStruct.complementaryRoles,
      ];
      if (!selectedRoles.includes('Bateria')) return acc;

      const drumEval = getMemberDrumEvaluation(member);
      const hasCompletedDrum = hasCompletedDrumEvaluation(member, drumEval);

      acc.push({
        member,
        subtitle: null,
        isHistory: isMemberHistory(member),
        hasCompletedEval: hasCompletedDrum,
        scores: drumEval?.scores,
        notes: drumEval?.notes,
        averageScore:
          typeof drumEval?.averageScore === 'number'
            ? drumEval.averageScore
            : null,
      });
      return acc;
    }, []);
  }, [members, savedDrumEvaluations]);

  const ministerComparativeRows = useMemo<ComparativeMemberRow[]>(() => {
    return members.reduce<ComparativeMemberRow[]>((acc, member) => {
      const roleStruct = getMemberRoleStructure(member);
      if (!roleStruct.isMinister) return acc;

      const ministerEval = getMemberMinisterEvaluation(member);
      const hasCompletedMinister = hasCompletedMinisterEvaluation(
        member,
        ministerEval
      );

      acc.push({
        member,
        subtitle: null,
        isHistory: isMemberHistory(member),
        hasCompletedEval: hasCompletedMinister,
        scores: ministerEval?.scores,
        notes: ministerEval?.notes,
        averageScore:
          typeof ministerEval?.averageScore === 'number'
            ? ministerEval.averageScore
            : null,
      });
      return acc;
    }, []);
  }, [members, savedMinisterEvaluations]);

  const handleQuickUpdateVocalScore = async (
    member: MinistryMember,
    criterionId: number,
    newScore: number
  ) => {
    if (!canEvaluateVocal || newScore < 1 || newScore > 5) return;
    const nowIso = new Date().toISOString();
    const existingEval = savedEvaluations.find(
      (ev) =>
        ev.id === `vocal_${member.id}` ||
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    const embeddedEval = member.vocalEvaluation;

    const nextScores: Record<number, number | null> = {
      ...buildEmptyScores(),
      ...(existingEval?.scores || {}),
      ...(embeddedEval?.scores || {}),
      [criterionId]: newScore,
    };
    const nextNotes: Record<number, string> = {
      ...buildEmptyNotes(),
      ...(existingEval?.notes || {}),
      ...(embeddedEval?.notes || {}),
    };
    const validVals = Object.values(nextScores).filter(
      (v): v is number => typeof v === 'number' && v >= 1 && v <= 5
    );
    const nextAvg =
      validVals.length > 0
        ? Number(
            (
              validVals.reduce((acc, n) => acc + n, 0) / validVals.length
            ).toFixed(2)
          )
        : null;

    const evalId = existingEval?.id || `vocal_${member.id}`;
    const classificationVal: VocalClassification =
      embeddedEval?.classification ||
      existingEval?.classification ||
      'Não definida';

    const updatedEval: VocalEvaluation = {
      id: evalId,
      memberId: member.id,
      name: member.name,
      classification: classificationVal,
      scores: nextScores,
      notes: nextNotes,
      averageScore: nextAvg,
      createdAt: existingEval?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const updatedMemberEval: MemberVocalEvaluationData = {
      classification: classificationVal,
      scores: nextScores,
      notes: nextNotes,
      averageScore: nextAvg,
      evaluatedAt: nowIso,
    };

    const updatedMember: MinistryMember = {
      ...member,
      vocalEvaluation: updatedMemberEval,
      updatedAt: nowIso,
    };

    setSavedEvaluations((prev) => {
      const exists = prev.some((ev) => ev.id === evalId);
      return exists
        ? prev.map((ev) => (ev.id === evalId ? updatedEval : ev))
        : [updatedEval, ...prev];
    });
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? updatedMember : m))
    );

    await Promise.all([
      persistToFirestore('vocal_evaluations', evalId, updatedEval),
      persistToFirestore('ministry_members', member.id, updatedMember),
    ]);
  };

  const handleQuickUpdateInstrumentScore = async (
    member: MinistryMember,
    criterionId: number,
    newScore: number
  ) => {
    if (!canEvaluateVocal || newScore < 1 || newScore > 5) return;
    const nowIso = new Date().toISOString();
    const existingEval = savedInstrumentEvaluations.find(
      (ev) =>
        ev.id === `instrument_${member.id}` ||
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    const embeddedEval = member.instrumentEvaluation;

    const emptyScores: Record<number, number | null> = {};
    const emptyNotes: Record<number, string> = {};
    INSTRUMENT_CRITERIA.forEach((c) => {
      emptyScores[c.id] = null;
      emptyNotes[c.id] = '';
    });

    const nextScores: Record<number, number | null> = {
      ...emptyScores,
      ...(existingEval?.scores || {}),
      ...(embeddedEval?.scores || {}),
      [criterionId]: newScore,
    };
    const nextNotes: Record<number, string> = {
      ...emptyNotes,
      ...(existingEval?.notes || {}),
      ...(embeddedEval?.notes || {}),
    };
    const validVals = Object.values(nextScores).filter(
      (v): v is number => typeof v === 'number' && v >= 1 && v <= 5
    );
    const nextAvg =
      validVals.length > 0
        ? Number(
            (
              validVals.reduce((acc, n) => acc + n, 0) / validVals.length
            ).toFixed(2)
          )
        : null;

    const roleStruct = getMemberRoleStructure(member);
    const inferredInstrument =
      [...roleStruct.primaryRoles, ...roleStruct.complementaryRoles].find((r) =>
        ['Violão', 'Guitarra', 'Baixo', 'Teclado', 'Sax', 'Trompete'].includes(
          r
        )
      ) || '';
    const instrumentVal = (
      embeddedEval?.instrument ||
      existingEval?.instrument ||
      inferredInstrument
    )
      .trim()
      .slice(0, 80);

    const evalId = existingEval?.id || `instrument_${member.id}`;

    const updatedEval: InstrumentEvaluation = {
      id: evalId,
      memberId: member.id,
      name: member.name.slice(0, 200),
      ...(instrumentVal ? { instrument: instrumentVal } : {}),
      scores: nextScores,
      notes: nextNotes,
      averageScore: nextAvg,
      createdAt: existingEval?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const updatedMemberEval: MemberInstrumentEvaluationData = {
      ...(instrumentVal ? { instrument: instrumentVal } : {}),
      scores: nextScores,
      notes: nextNotes,
      averageScore: nextAvg,
      evaluatedAt: nowIso,
    };

    const updatedMember: MinistryMember = {
      ...member,
      instrumentEvaluation: updatedMemberEval,
      updatedAt: nowIso,
    };

    setSavedInstrumentEvaluations((prev) => {
      const exists = prev.some((ev) => ev.id === evalId);
      return exists
        ? prev.map((ev) => (ev.id === evalId ? updatedEval : ev))
        : [updatedEval, ...prev];
    });
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? updatedMember : m))
    );

    await Promise.all([
      persistToFirestore('instrument_evaluations', evalId, updatedEval),
      persistToFirestore('ministry_members', member.id, updatedMember),
    ]);
  };

  const handleQuickUpdateDrumScore = async (
    member: MinistryMember,
    criterionId: number,
    newScore: number
  ) => {
    if (!canEvaluateVocal || newScore < 1 || newScore > 5) return;
    const nowIso = new Date().toISOString();
    const existingEval = savedDrumEvaluations.find(
      (ev) =>
        ev.id === `drum_${member.id}` ||
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    const embeddedEval = member.drumEvaluation;

    const emptyScores: Record<number, number | null> = {};
    const emptyNotes: Record<number, string> = {};
    DRUM_CRITERIA.forEach((c) => {
      emptyScores[c.id] = null;
      emptyNotes[c.id] = '';
    });

    const nextScores: Record<number, number | null> = {
      ...emptyScores,
      ...(existingEval?.scores || {}),
      ...(embeddedEval?.scores || {}),
      [criterionId]: newScore,
    };
    const nextNotes: Record<number, string> = {
      ...emptyNotes,
      ...(existingEval?.notes || {}),
      ...(embeddedEval?.notes || {}),
    };
    const validVals = Object.values(nextScores).filter(
      (v): v is number => typeof v === 'number' && v >= 1 && v <= 5
    );
    const nextAvg =
      validVals.length > 0
        ? Number(
            (
              validVals.reduce((acc, n) => acc + n, 0) / validVals.length
            ).toFixed(2)
          )
        : null;

    const evalId = existingEval?.id || `drum_${member.id}`;

    const updatedEval: DrumEvaluation = {
      id: evalId,
      memberId: member.id,
      name: member.name.slice(0, 200),
      scores: nextScores,
      notes: nextNotes,
      averageScore: nextAvg,
      createdAt: existingEval?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const updatedMemberEval: MemberDrumEvaluationData = {
      scores: nextScores,
      notes: nextNotes,
      averageScore: nextAvg,
      evaluatedAt: nowIso,
    };

    const updatedMember: MinistryMember = {
      ...member,
      drumEvaluation: updatedMemberEval,
      updatedAt: nowIso,
    };

    setSavedDrumEvaluations((prev) => {
      const exists = prev.some((ev) => ev.id === evalId);
      return exists
        ? prev.map((ev) => (ev.id === evalId ? updatedEval : ev))
        : [updatedEval, ...prev];
    });
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? updatedMember : m))
    );

    await Promise.all([
      persistToFirestore('drum_evaluations', evalId, updatedEval),
      persistToFirestore('ministry_members', member.id, updatedMember),
    ]);
  };

  const handleQuickUpdateMinisterScore = async (
    member: MinistryMember,
    criterionId: number,
    newScore: number
  ) => {
    if (!canEvaluateVocal || newScore < 1 || newScore > 5) return;
    const nowIso = new Date().toISOString();
    const existingEval = savedMinisterEvaluations.find(
      (ev) =>
        ev.id === `minister_${member.id}` ||
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    const embeddedEval = member.ministerEvaluation;

    const emptyScores: Record<number, number | null> = {};
    const emptyNotes: Record<number, string> = {};
    MINISTER_CRITERIA.forEach((c) => {
      emptyScores[c.id] = null;
      emptyNotes[c.id] = '';
    });

    const nextScores: Record<number, number | null> = {
      ...emptyScores,
      ...(existingEval?.scores || {}),
      ...(embeddedEval?.scores || {}),
      [criterionId]: newScore,
    };
    const nextNotes: Record<number, string> = {
      ...emptyNotes,
      ...(existingEval?.notes || {}),
      ...(embeddedEval?.notes || {}),
    };
    const validVals = Object.values(nextScores).filter(
      (v): v is number => typeof v === 'number' && v >= 1 && v <= 5
    );
    const nextAvg =
      validVals.length > 0
        ? Number(
            (
              validVals.reduce((acc, n) => acc + n, 0) / validVals.length
            ).toFixed(2)
          )
        : null;

    const evalId = existingEval?.id || `minister_${member.id}`;

    const updatedEval: MinisterEvaluation = {
      id: evalId,
      memberId: member.id,
      name: member.name.slice(0, 200),
      scores: nextScores,
      notes: nextNotes,
      averageScore: nextAvg,
      createdAt: existingEval?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const updatedMemberEval: MemberMinisterEvaluationData = {
      scores: nextScores,
      notes: nextNotes,
      averageScore: nextAvg,
      evaluatedAt: nowIso,
    };

    const updatedMember: MinistryMember = {
      ...member,
      ministerEvaluation: updatedMemberEval,
      updatedAt: nowIso,
    };

    setSavedMinisterEvaluations((prev) => {
      const exists = prev.some((ev) => ev.id === evalId);
      return exists
        ? prev.map((ev) => (ev.id === evalId ? updatedEval : ev))
        : [updatedEval, ...prev];
    });
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? updatedMember : m))
    );

    await Promise.all([
      persistToFirestore('minister_evaluations', evalId, updatedEval),
      persistToFirestore('ministry_members', member.id, updatedMember),
    ]);
  };

  const handleOpenMemberInstrumentEvaluation = (member: MinistryMember) => {
    setInstrumentMemberToEvaluate(member);
    setMinistrySelectedEvaluationType('instrumentistas');
    setMinistryInstrumentEvaluationSubView('form');
    setActiveTab('avaliacao');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeDeleteMemberInstrumentEvaluation = async (
    member: MinistryMember
  ) => {
    if (!isMinistryAdmin) return;
    const nowIso = new Date().toISOString();
    const { instrumentEvaluation: _removedInstEval, ...restMember } = member;
    const updatedMember: MinistryMember = {
      ...restMember,
      updatedAt: nowIso,
    };

    await persistToFirestore('ministry_members', member.id, updatedMember);
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? updatedMember : m))
    );

    const matchingEvals = savedInstrumentEvaluations.filter(
      (ev) =>
        ev.id === `instrument_${member.id}` ||
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    for (const ev of matchingEvals) {
      await removeFromFirestore('instrument_evaluations', ev.id);
    }
    if (matchingEvals.length > 0) {
      const removedIds = new Set(matchingEvals.map((e) => e.id));
      setSavedInstrumentEvaluations((prev) =>
        prev.filter((item) => !removedIds.has(item.id))
      );
    }
    setDeletedInstrumentEvalSignal(`instrument_${member.id}:${Date.now()}`);
  };

  const executeDeleteInstrumentEvaluation = async (id: string) => {
    if (!isMinistryAdmin) return;
    const targetEval = savedInstrumentEvaluations.find((ev) => ev.id === id);
    await removeFromFirestore('instrument_evaluations', id);
    setSavedInstrumentEvaluations((prev) =>
      prev.filter((item) => item.id !== id)
    );

    const targetMember = members.find(
      (m) =>
        (targetEval?.memberId && m.id === targetEval.memberId) ||
        `instrument_${m.id}` === id ||
        (targetEval?.name &&
          m.name.trim().toLowerCase() === targetEval.name.trim().toLowerCase())
    );
    if (targetMember && targetMember.instrumentEvaluation) {
      const nowIso = new Date().toISOString();
      const { instrumentEvaluation: _removed, ...rest } = targetMember;
      const updatedMember: MinistryMember = {
        ...rest,
        updatedAt: nowIso,
      };
      await persistToFirestore(
        'ministry_members',
        targetMember.id,
        updatedMember
      );
      setMembers((prev) =>
        prev.map((m) => (m.id === targetMember.id ? updatedMember : m))
      );
    }

    setDeletedInstrumentEvalSignal(id);
    if (targetMember) {
      setExpandedMemberIds({ [targetMember.id]: true });
      setMemberCardActiveTab((prev) => ({
        ...prev,
        [targetMember.id]: 'avaliacoes',
      }));
      setActiveTab(isMemberHistory(targetMember) ? 'historico' : 'pessoas');
    }
  };

  const handleOpenMemberMinisterEvaluation = (member: MinistryMember) => {
    setMinisterMemberToEvaluate(member);
    setMinistrySelectedEvaluationType('ministros');
    setMinistryMinisterEvaluationSubView('form');
    setActiveTab('avaliacao');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeDeleteMemberMinisterEvaluation = async (
    member: MinistryMember
  ) => {
    if (!isMinistryAdmin) return;
    const nowIso = new Date().toISOString();
    const { ministerEvaluation: _removedMinEval, ...restMember } = member;
    const updatedMember: MinistryMember = {
      ...restMember,
      updatedAt: nowIso,
    };

    await persistToFirestore('ministry_members', member.id, updatedMember);
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? updatedMember : m))
    );

    const matchingEvals = savedMinisterEvaluations.filter(
      (ev) =>
        ev.id === `minister_${member.id}` ||
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    for (const ev of matchingEvals) {
      await removeFromFirestore('minister_evaluations', ev.id);
    }
    if (matchingEvals.length > 0) {
      const removedIds = new Set(matchingEvals.map((e) => e.id));
      setSavedMinisterEvaluations((prev) =>
        prev.filter((item) => !removedIds.has(item.id))
      );
    }
    setDeletedMinisterEvalSignal(`minister_${member.id}:${Date.now()}`);
  };

  const executeDeleteMinisterEvaluation = async (id: string) => {
    if (!isMinistryAdmin) return;
    const targetEval = savedMinisterEvaluations.find((ev) => ev.id === id);
    await removeFromFirestore('minister_evaluations', id);
    setSavedMinisterEvaluations((prev) =>
      prev.filter((item) => item.id !== id)
    );

    const targetMember = members.find(
      (m) =>
        (targetEval?.memberId && m.id === targetEval.memberId) ||
        `minister_${m.id}` === id ||
        (targetEval?.name &&
          m.name.trim().toLowerCase() === targetEval.name.trim().toLowerCase())
    );
    if (targetMember && targetMember.ministerEvaluation) {
      const nowIso = new Date().toISOString();
      const { ministerEvaluation: _removed, ...rest } = targetMember;
      const updatedMember: MinistryMember = {
        ...rest,
        updatedAt: nowIso,
      };
      await persistToFirestore(
        'ministry_members',
        targetMember.id,
        updatedMember
      );
      setMembers((prev) =>
        prev.map((m) => (m.id === targetMember.id ? updatedMember : m))
      );
    }

    setDeletedMinisterEvalSignal(id);
    if (targetMember) {
      setExpandedMemberIds({ [targetMember.id]: true });
      setMemberCardActiveTab((prev) => ({
        ...prev,
        [targetMember.id]: 'avaliacoes',
      }));
      setActiveTab(isMemberHistory(targetMember) ? 'historico' : 'pessoas');
    }
  };

  const renderMemberSavedVocalEvaluation = (
    member: MinistryMember,
    showClassificationBar = true
  ) => {
    const roleStruct = getMemberRoleStructure(member);
    const selectedRoles = [
      ...roleStruct.primaryRoles,
      ...roleStruct.complementaryRoles,
    ];
    const hasVocalRole = selectedRoles.includes('Vocal');
    const hasMinisterRole = roleStruct.isMinister;
    const hasInstrumentRole = selectedRoles.some((role) =>
      ['Violão', 'Guitarra', 'Baixo', 'Teclado', 'Sax', 'Trompete'].includes(
        role
      )
    );
    const hasDrumRole = selectedRoles.includes('Bateria');

    const showVocalClassification =
      showClassificationBar && (hasVocalRole || hasMinisterRole);
    const showVocalEval = hasVocalRole || hasMinisterRole;
    const showInstrumentEval = hasInstrumentRole;
    const showDrumEval = hasDrumRole;
    const showMinisterEval = hasMinisterRole;

    const memberEval = getMemberVocalEvaluation(member);
    const hasCompletedEval = hasCompletedVocalEvaluation(member, memberEval);
    const vocalClassification =
      memberEval?.classification &&
      memberEval.classification !== 'Não definida'
        ? memberEval.classification
        : null;

    const instEval = getMemberInstrumentEvaluation(member);
    const hasCompletedInst = hasCompletedInstrumentEvaluation(member, instEval);

    const drumEval = getMemberDrumEvaluation(member);
    const hasCompletedDrum = hasCompletedDrumEvaluation(member, drumEval);

    const ministerEval = getMemberMinisterEvaluation(member);
    const hasCompletedMinister = hasCompletedMinisterEvaluation(
      member,
      ministerEval
    );

    const formatEvaluationDate = (isoDate?: string): string => {
      if (!isoDate) return '';
      const parsed = new Date(isoDate);
      if (Number.isNaN(parsed.getTime())) return '';
      return parsed.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    };

    const renderEvaluationRow = (
      icon: React.ReactNode,
      label: string,
      hasCompleted: boolean,
      averageScore: number | null | undefined,
      evaluatedAt: string | undefined,
      onOpen: () => void
    ) => {
      const dateStr = formatEvaluationDate(evaluatedAt);
      const formattedScore =
        averageScore !== null && averageScore !== undefined
          ? Number(averageScore).toFixed(1)
          : '—';

      return (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13.5px] sm:text-sm font-semibold text-slate-400 min-w-0">
            {icon}
            <span className="truncate">{label}</span>
          </div>

          {hasCompleted ? (
            <button
              type="button"
              onClick={onOpen}
              title={
                dateStr
                  ? `Abrir ${label} (${dateStr})`
                  : `Abrir ${label}`
              }
              aria-label={`Abrir ${label} - Nota ${formattedScore}`}
              className="min-w-[46px] text-center px-2.5 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs sm:text-[13px] font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {formattedScore}
            </button>
          ) : canEvaluateVocal ? (
            <button
              type="button"
              onClick={onOpen}
              title={`Avaliar (${label})`}
              aria-label={`Avaliar (${label})`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Avaliar</span>
            </button>
          ) : (
            <span className="px-2.5 py-1 rounded-md border bg-slate-800/50 border-slate-700/70 text-slate-400 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0">
              —
            </span>
          )}
        </div>
      );
    };

    const sections: Array<{ key: string; content: React.ReactNode }> = [];

    const handleQuickUpdateVocalClassification = async (
      targetMember: MinistryMember,
      nextClassification: VocalClassification
    ) => {
      if (!canEvaluateVocal || savingVocalClassificationMemberId) return;
      setSavingVocalClassificationMemberId(targetMember.id);
      try {
        const nowIso = new Date().toISOString();
        const currentVocalEval = getMemberVocalEvaluation(targetMember);
        const updatedVocalEvaluation: MemberVocalEvaluationData =
          currentVocalEval
            ? {
                ...currentVocalEval,
                classification: nextClassification,
                evaluatedAt: currentVocalEval.evaluatedAt || nowIso,
              }
            : {
                classification: nextClassification,
                scores: buildEmptyScores(),
                notes: buildEmptyNotes(),
                averageScore: null,
                evaluatedAt: nowIso,
              };

        const updatedMember: MinistryMember = {
          ...targetMember,
          vocalEvaluation: updatedVocalEvaluation,
          updatedAt: nowIso,
        };

        await persistToFirestore(
          'ministry_members',
          targetMember.id,
          updatedMember
        );
        setMembers((prev) =>
          prev.map((m) => (m.id === targetMember.id ? updatedMember : m))
        );

        const linkedEval = savedEvaluations.find(
          (ev) =>
            (ev.memberId && ev.memberId === targetMember.id) ||
            ev.name.trim().toLowerCase() ===
              targetMember.name.trim().toLowerCase()
        );
        if (linkedEval && linkedEval.classification !== nextClassification) {
          const updatedLinkedEval: VocalEvaluation = {
            ...linkedEval,
            memberId: targetMember.id,
            name: targetMember.name,
            classification: nextClassification,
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

        setOpenVocalClassificationMemberId(null);
      } catch (err) {
        console.error('Erro ao atualizar classificação vocal:', err);
      } finally {
        setSavingVocalClassificationMemberId(null);
      }
    };

    if (showVocalClassification) {
      const isClassificationPickerOpen =
        canEvaluateVocal && openVocalClassificationMemberId === member.id;
      const isSavingClassification =
        savingVocalClassificationMemberId === member.id;

      sections.push({
        key: 'vocal_classification',
        content: (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13.5px] sm:text-sm font-semibold text-slate-400 min-w-0">
                <UserCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="truncate">Classificação Vocal</span>
              </div>
              {canEvaluateVocal ? (
                <button
                  type="button"
                  onClick={() =>
                    setOpenVocalClassificationMemberId((prev) =>
                      prev === member.id ? null : member.id
                    )
                  }
                  aria-expanded={isClassificationPickerOpen}
                  title="Clique para definir ou alterar a classificação vocal"
                  className={`px-2.5 py-1 rounded-md border text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    vocalClassification
                      ? 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-500/30 text-cyan-300'
                      : 'bg-slate-800/50 hover:bg-slate-800 border-slate-700/70 hover:border-cyan-500/40 text-slate-400 hover:text-cyan-300'
                  } ${
                    isClassificationPickerOpen
                      ? 'ring-1 ring-orange-400/70'
                      : ''
                  }`}
                >
                  {vocalClassification || 'Não definida'}
                </button>
              ) : (
                <span
                  className={`px-2.5 py-1 rounded-md border text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 ${
                    vocalClassification
                      ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                      : 'bg-slate-800/50 border-slate-700/70 text-slate-400'
                  }`}
                >
                  {vocalClassification || 'Não definida'}
                </span>
              )}
            </div>

            {isClassificationPickerOpen && (
              <div className="min-w-0 w-full grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-0.5 animate-in fade-in">
                {VOCAL_CLASSIFICATIONS.map((item) => {
                  const isSelected =
                    Boolean(vocalClassification) &&
                    (vocalClassification as string).toLowerCase() ===
                      item.toLowerCase();
                  return (
                    <button
                      key={item}
                      type="button"
                      disabled={isSavingClassification}
                      onClick={() =>
                        handleQuickUpdateVocalClassification(
                          member,
                          isSelected ? 'Não definida' : item
                        )
                      }
                      aria-pressed={isSelected}
                      title={
                        isSelected
                          ? `${item} (selecionada — clique para limpar)`
                          : `Selecionar ${item}`
                      }
                      className={`w-full min-w-0 inline-flex items-center justify-center h-[30px] px-1.5 rounded-md border text-[11px] font-semibold tracking-tight leading-none whitespace-nowrap transition-all cursor-pointer select-none disabled:opacity-50 ${
                        isSelected
                          ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                          : 'bg-slate-800/40 border-slate-800 text-slate-400 hover:border-cyan-500/40 hover:text-slate-200'
                      }`}
                    >
                      <span className="truncate">{item}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ),
      });
    }

    if (showVocalEval) {
      sections.push({
        key: 'vocal_eval',
        content: renderEvaluationRow(
          <Mic2 className="w-4 h-4 text-cyan-400 shrink-0" />,
          'Avaliação Vocal',
          Boolean(hasCompletedEval && memberEval),
          memberEval?.averageScore,
          memberEval?.evaluatedAt,
          () => handleOpenMemberVocalEvaluation(member)
        ),
      });
    }

    if (showInstrumentEval) {
      sections.push({
        key: 'instrument_eval',
        content: renderEvaluationRow(
          <ViolaoIcon className="w-4 h-4 text-cyan-400 shrink-0" />,
          'Avaliação Instrumentista',
          Boolean(hasCompletedInst && instEval),
          instEval?.averageScore,
          instEval?.evaluatedAt,
          () => handleOpenMemberInstrumentEvaluation(member)
        ),
      });
    }

    if (showDrumEval) {
      sections.push({
        key: 'drum_eval',
        content: renderEvaluationRow(
          <Drum className="w-4 h-4 text-cyan-400 shrink-0" />,
          'Avaliação Baterista',
          Boolean(hasCompletedDrum && drumEval),
          drumEval?.averageScore,
          drumEval?.evaluatedAt,
          () => handleOpenMemberDrumEvaluation(member)
        ),
      });
    }

    if (showMinisterEval) {
      sections.push({
        key: 'minister_eval',
        content: renderEvaluationRow(
          <Award className="w-4 h-4 text-cyan-400 shrink-0" />,
          'Avaliação Ministro',
          Boolean(hasCompletedMinister && ministerEval),
          ministerEval?.averageScore,
          ministerEval?.evaluatedAt,
          () => handleOpenMemberMinisterEvaluation(member)
        ),
      });
    }

    if (sections.length === 0) {
      return (
        <p className="text-[13px] sm:text-sm text-slate-500 pt-1">
          Nenhuma função selecionada no cadastro para exibir avaliações.
        </p>
      );
    }

    return (
      <div className="space-y-3 pt-1">
        {sections.map((section, idx) => (
          <div
            key={section.key}
            className={idx > 0 ? 'pt-3 border-t border-slate-800/80' : ''}
          >
            {section.content}
          </div>
        ))}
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

      setMinistryEvaluationSubView('list');

      if (targetMember) {
        setExpandedMemberIds({ [targetMember.id]: true });
        setMemberCardActiveTab((prev) => ({
          ...prev,
          [targetMember.id]: 'avaliacoes',
        }));
        setEvaluatingMemberId(null);
        setActiveTab(isMemberHistory(targetMember) ? 'historico' : 'pessoas');
        window.scrollTo({ top: 0, behavior: 'smooth' });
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
    setMinistryEvaluationSubView('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeDeleteEvaluation = async (id: string) => {
    if (!isMinistryAdmin) return;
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
      setMinistryEvaluationSubView('list');
    }
    if (targetMember) {
      setExpandedMemberIds({ [targetMember.id]: true });
      setMemberCardActiveTab((prev) => ({
        ...prev,
        [targetMember.id]: 'avaliacoes',
      }));
      setActiveTab(isMemberHistory(targetMember) ? 'historico' : 'pessoas');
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
    setConfigFeedback(null);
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
    setConfigFeedback(null);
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
    setConfigFeedback(null);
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

      setConfigFeedback(null);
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
        <div>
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

            {/* Card 2: Média de tempo de ministério (Ativos vs Total) */}
            <article className="qhall-kpi-card group relative overflow-hidden rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5">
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

              <div className="relative space-y-2">
                <div className="space-y-0.5">
                  <span className="qhall-kpi-sub block text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide">
                    Ativos
                  </span>
                  <div className="qhall-kpi-value text-base sm:text-xl font-extrabold tabular-nums tracking-tight leading-tight">
                    {dashboardStats.averageTenureLabel ?? '—'}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800/70 space-y-0.5">
                  <span className="qhall-kpi-sub block text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide">
                    Total (ativos + hist.)
                  </span>
                  <div className="qhall-kpi-value-accent text-base sm:text-xl font-extrabold tabular-nums tracking-tight leading-tight">
                    {dashboardStats.allAverageTenureLabel ?? '—'}
                  </div>
                </div>
              </div>

              <div className="relative">
                <p className="qhall-kpi-sub text-[11px] sm:text-xs leading-snug tabular-nums truncate">
                  {dashboardStats.allTenureSampleCount > 0
                    ? `Base: ${dashboardStats.tenureSampleCount} ativos · ${dashboardStats.allTenureSampleCount} total`
                    : 'Sem data de ingresso'}
                </p>
              </div>
            </article>

            {/* Card 3: Mediana de tempo de ministério (Ativos vs Total) */}
            <article className="qhall-kpi-card group relative overflow-hidden rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5">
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

              <div className="relative space-y-2">
                <div className="space-y-0.5">
                  <span className="qhall-kpi-sub block text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide">
                    Ativos
                  </span>
                  <div className="qhall-kpi-value text-base sm:text-xl font-extrabold tabular-nums tracking-tight leading-tight">
                    {dashboardStats.medianTenureLabel ?? '—'}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800/70 space-y-0.5">
                  <span className="qhall-kpi-sub block text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide">
                    Total (ativos + hist.)
                  </span>
                  <div className="qhall-kpi-value-accent text-base sm:text-xl font-extrabold tabular-nums tracking-tight leading-tight">
                    {dashboardStats.allMedianTenureLabel ?? '—'}
                  </div>
                </div>
              </div>

              <div className="relative">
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
              onClick={() => {
                if (canEvaluateVocal) {
                  setMinistrySelectedEvaluationType('vocal');
                  setMinistryEvaluationSubView('comparative');
                  setMinistryDrumEvaluationSubView('none');
                  setMinistryInstrumentEvaluationSubView('none');
                  setMinistryMinisterEvaluationSubView('none');
                  setActiveTab('avaliacao');
                } else {
                  setActiveTab('pessoas');
                }
              }}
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
      {(activeTab === 'pessoas' ||
        (activeTab === 'incluir_cadastro' &&
          memberFormReturnTab === 'pessoas')) && (
        <div className="space-y-6">
          {/* Alerta de Erro */}
          {memberFeedback?.type === 'error' && (
            <div className="p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2.5 bg-rose-500/10 border-rose-500/35 text-rose-300">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{memberFeedback.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setMemberFeedback(null)}
                aria-label="Fechar alerta"
                className="p-1 rounded-lg hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Descrição de Pessoas ao lado do ícone */}
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-cyan-400 shrink-0" />
            <p className="text-xs sm:text-sm text-slate-400">
              Integrantes ativos no Ministério de Louvor
            </p>
          </div>

          {/* Cards dos membros ativos direto no fundo da página */}
          {filteredActiveMembers.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4 shadow-lg">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto">
                <Users className="w-6 h-6 text-cyan-400" />
              </div>
              <div className="space-y-1">
                <p className="text-sm sm:text-base font-bold text-white">
                  {members.filter((m) => !isMemberHistory(m)).length === 0
                    ? 'Nenhuma pessoa cadastrada ainda'
                    : 'Nenhum integrante encontrado para a busca'}
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {members.filter((m) => !isMemberHistory(m)).length === 0
                    ? 'Clique no botão abaixo para abrir a aba de cadastro e incluir o primeiro integrante do Ministério de Louvor.'
                    : 'Tente outro termo de pesquisa.'}
                </p>
              </div>
              {members.filter((m) => !isMemberHistory(m)).length === 0 && (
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
              {(() => {
                const hasExpandedMember = filteredActiveMembers.some((m) =>
                  Boolean(expandedMemberIds[m.id])
                );
                return filteredActiveMembers.map((member) => {
                const isExpanded = Boolean(expandedMemberIds[member.id]);
                const isDimmed = hasExpandedMember && !isExpanded;
                const roleStruct = getMemberRoleStructure(member);
                const ministryTenure = formatMemberTotalTenure(member);
                const memberReentries = getMemberValidReentries(member);

                return (
                  <div
                    key={member.id}
                    className={`group min-w-0 px-3.5 sm:px-5 pt-3 pb-3 rounded-2xl bg-slate-900 border shadow-lg transition-all duration-200 flex flex-col gap-1 ${
                      isExpanded
                        ? 'border-cyan-500/40 shadow-cyan-500/10'
                        : isDimmed
                          ? 'border-slate-800/60 hover:border-slate-700'
                          : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {/* Linha do Nome (+ ícone Ministro e ícones das funções principais ao lado do nome) e edição/flechinha à direita */}
                    <div
                      onClick={() => toggleExpandMember(member.id)}
                      className={`flex items-center justify-between gap-2 cursor-pointer select-none min-w-0 transition-all duration-200 ${
                        isDimmed
                          ? 'opacity-25 blur-[0.8px] grayscale-[50%] group-hover:opacity-75 group-hover:blur-0 group-hover:grayscale-0'
                          : 'opacity-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <h4 className="font-medium text-white text-[16px] sm:text-[18px] leading-tight truncate">
                          {member.name}
                        </h4>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {roleStruct.isMinister && (
                            <span
                              title="Ministro"
                              aria-label="Ministro"
                              className="inline-flex items-center justify-center text-amber-400 shrink-0"
                            >
                              {renderRoleIcon(
                                'Ministro',
                                'w-4 h-4 sm:w-5 sm:h-5 shrink-0'
                              )}
                            </span>
                          )}
                          {roleStruct.primaryRoles.map((role) => (
                            <span
                              key={`primary-${role}`}
                              title={`Função principal: ${role}`}
                              aria-label={`Função principal: ${role}`}
                              className="inline-flex items-center justify-center text-orange-400 shrink-0"
                            >
                              {renderRoleIcon(
                                role,
                                'w-4 h-4 sm:w-5 sm:h-5 shrink-0'
                              )}
                            </span>
                          ))}
                          {roleStruct.complementaryRoles.map((role) => (
                            <span
                              key={`comp-${role}`}
                              title={`Função complementar: ${role}`}
                              aria-label={`Função complementar: ${role}`}
                              className="inline-flex items-center justify-center text-white shrink-0"
                            >
                              {renderRoleIcon(
                                role,
                                'w-4 h-4 sm:w-5 sm:h-5 shrink-0'
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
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
                            <Edit3 className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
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
                            <ChevronUp className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
                          ) : (
                            <ChevronDown className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Card estendido: abas "Dados" e "Avaliação" */}
                    {isExpanded &&
                      (() => {
                        const cardTab = memberCardActiveTab[member.id] || 'dados';
                        return (
                          <div className="space-y-4 pt-2.5 pb-1 animate-in fade-in">
                            {/* Seletor de Abas do Card: Dados | Avaliação (linha deslizante laranja) */}
                            <div className="relative grid grid-cols-2 border-b border-slate-800">
                              <button
                                type="button"
                                onClick={() =>
                                  setMemberCardActiveTab((prev) => ({
                                    ...prev,
                                    [member.id]: 'dados',
                                  }))
                                }
                                className={`py-2.5 px-3 text-[13.5px] sm:text-sm font-bold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-2 ${
                                  cardTab === 'dados'
                                    ? 'text-cyan-400'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                <Users className="w-4 h-4 shrink-0" />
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
                                className={`py-2.5 px-3 text-[13.5px] sm:text-sm font-bold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-2 ${
                                  cardTab === 'avaliacoes'
                                    ? 'text-cyan-400'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                <FileText className="w-4 h-4 shrink-0" />
                                <span>Avaliação</span>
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
                              <div className="space-y-4 pt-0.5 animate-in fade-in">
                                <div className="flex flex-col gap-3 text-[14.5px] sm:text-[15.5px] leading-relaxed text-slate-300">
                                  <div className="flex items-center gap-2.5">
                                    <Calendar className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                    <span>
                                      <strong className="text-slate-400">Nascimento:</strong>{' '}
                                      {formatDateDisplay(member.birthDate)}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2.5">
                                    <Phone className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                    <span>
                                      <strong className="text-slate-400">Telefone:</strong>{' '}
                                      {member.phone || 'Não informado'}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2.5">
                                    <Calendar className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                    <span>
                                      <strong className="text-slate-400">
                                        Ingresso no ministério:
                                      </strong>{' '}
                                      {formatMonthYearDisplay(member.joinedAt)}
                                      {member.exitDate
                                        ? ` — ${formatMonthYearDisplay(member.exitDate)}`
                                        : ''}
                                    </span>
                                  </div>

                                  {memberReentries.map((period, pIdx) => (
                                    <div
                                      key={pIdx}
                                      className="flex items-center gap-2.5"
                                    >
                                      <Calendar className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                      <span>
                                        <strong className="text-slate-400">
                                          {memberReentries.length > 1
                                            ? `Reingresso ${pIdx + 1}:`
                                            : 'Reingresso:'}
                                        </strong>{' '}
                                        {formatMonthYearDisplay(period.joinedAt)}
                                        {period.exitDate
                                          ? ` — ${formatMonthYearDisplay(period.exitDate)}`
                                          : ' — Atual'}
                                      </span>
                                    </div>
                                  ))}

                                  {ministryTenure && (
                                    <div className="flex items-center gap-2.5">
                                      <Calendar className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                      <span>
                                        <strong className="text-slate-400">
                                          Tempo no ministério:
                                        </strong>{' '}
                                        {ministryTenure}
                                      </span>
                                    </div>
                                  )}
                                </div>

                                {/* Funções que desempenha detalhadas */}
                                <div className="space-y-2 pt-1">
                                  <div className="flex items-center gap-2 text-[14.5px] sm:text-[15.5px] font-semibold text-slate-400">
                                    <Briefcase className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                    <span>Funções que desempenha:</span>
                                  </div>
                                  {(() => {
                                    const selectedFunctionRoles =
                                      MINISTRY_FUNCTION_ROLES.filter(
                                        (role) =>
                                          roleStruct.primaryRoles.includes(
                                            role
                                          ) ||
                                          roleStruct.complementaryRoles.includes(
                                            role
                                          )
                                      );

                                    if (
                                      !roleStruct.isMinister &&
                                      selectedFunctionRoles.length === 0
                                    ) {
                                      return (
                                        <p className="text-[13px] sm:text-sm text-slate-500">
                                          Nenhuma função selecionada
                                        </p>
                                      );
                                    }

                                    return (
                                      <div className="min-w-0 w-full flex flex-wrap items-center gap-1.5">
                                        {roleStruct.isMinister && (
                                          <span
                                            title="Ministro (habilitada)"
                                            className="inline-flex items-center justify-center gap-1.5 h-[26px] sm:h-[28px] px-2.5 sm:px-3 rounded-md border text-[11px] sm:text-xs tracking-tight leading-none whitespace-nowrap bg-amber-500/20 border-amber-400/60 text-amber-300 font-bold"
                                          >
                                            {renderRoleIcon(
                                              'Ministro',
                                              'w-3.5 h-3.5 shrink-0 text-amber-400'
                                            )}
                                            <span>Ministro</span>
                                          </span>
                                        )}
                                        {selectedFunctionRoles.map((role) => {
                                          const isPrimary =
                                            roleStruct.primaryRoles.includes(
                                              role
                                            );
                                          return (
                                            <span
                                              key={role}
                                              title={
                                                isPrimary
                                                  ? `${role} (Função principal)`
                                                  : `${role} (Função complementar)`
                                              }
                                              className={`inline-flex items-center justify-center gap-1.5 h-[26px] sm:h-[28px] px-2.5 sm:px-3 rounded-md border text-[11px] sm:text-xs tracking-tight leading-none whitespace-nowrap transition-colors ${
                                                isPrimary
                                                  ? 'bg-cyan-600 border-orange-400 text-white font-bold shadow-sm'
                                                  : 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300 font-semibold'
                                              }`}
                                            >
                                              {renderRoleIcon(
                                                role,
                                                `w-3.5 h-3.5 shrink-0 ${
                                                  isPrimary
                                                    ? 'text-white'
                                                    : 'text-cyan-400'
                                                }`
                                              )}
                                              <span>{role}</span>
                                            </span>
                                          );
                                        })}
                                      </div>
                                    );
                                  })()}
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
              });
              })()}
            </div>
          )}
        </div>
      )}

      {/* ==========================================================================
          ABA 1B (VIA ÍCONE HISTÓRICO EM PESSOAS): HISTÓRICO DE INTEGRANTES
          ========================================================================== */}
      {(activeTab === 'historico' ||
        (activeTab === 'incluir_cadastro' &&
          memberFormReturnTab === 'historico')) && (
        <div className="space-y-6">
          {/* Alerta de Erro */}
          {memberFeedback?.type === 'error' && (
            <div className="p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2.5 bg-rose-500/10 border-rose-500/35 text-rose-300">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{memberFeedback.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setMemberFeedback(null)}
                aria-label="Fechar alerta"
                className="p-1 rounded-lg hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Descrição do Histórico ao lado do ícone */}
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-cyan-400 shrink-0" />
            <p className="text-xs sm:text-sm text-slate-400">
              Integrantes que não fazem mais parte do Ministério de Louvor
            </p>
          </div>

          {filteredHistoryMembers.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4 shadow-lg">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto">
                <History className="w-6 h-6 text-cyan-400" />
              </div>
              <div className="space-y-1">
                <p className="text-sm sm:text-base font-bold text-white">
                  {members.filter((m) => isMemberHistory(m)).length === 0
                    ? 'Nenhum integrante no histórico ainda'
                    : 'Nenhum integrante encontrado no histórico'}
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {members.filter((m) => isMemberHistory(m)).length === 0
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
              {(() => {
                const hasExpandedHistoryMember = filteredHistoryMembers.some(
                  (m) => Boolean(expandedMemberIds[m.id])
                );
                return filteredHistoryMembers.map((member) => {
                  const isExpanded = Boolean(expandedMemberIds[member.id]);
                  const isDimmed = hasExpandedHistoryMember && !isExpanded;
                  const roleStruct = getMemberRoleStructure(member);
                  const ministryTenure = formatMemberTotalTenure(member);
                  const memberReentries = getMemberValidReentries(member);

                  return (
                    <div
                      key={member.id}
                      className={`group min-w-0 px-3.5 sm:px-5 pt-3 pb-3 rounded-2xl bg-slate-900 border shadow-lg transition-all duration-200 flex flex-col gap-1 ${
                        isExpanded
                          ? 'border-cyan-500/40 shadow-cyan-500/10'
                          : isDimmed
                            ? 'border-slate-800/60 hover:border-slate-700'
                            : 'border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {/* Linha do Nome (+ ícone Ministro e ícones das funções principais ao lado do nome) e edição/flechinha à direita */}
                      <div
                        onClick={() => toggleExpandMember(member.id)}
                        className={`flex items-center justify-between gap-2 cursor-pointer select-none min-w-0 transition-all duration-200 ${
                          isDimmed
                            ? 'opacity-25 blur-[0.8px] grayscale-[50%] group-hover:opacity-75 group-hover:blur-0 group-hover:grayscale-0'
                            : 'opacity-100'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <h4 className="font-medium text-white text-[16px] sm:text-[18px] leading-tight truncate">
                            {member.name}
                          </h4>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {roleStruct.isMinister && (
                              <span
                                title="Ministro"
                                aria-label="Ministro"
                                className="inline-flex items-center justify-center text-amber-400 shrink-0"
                              >
                                {renderRoleIcon(
                                  'Ministro',
                                  'w-4 h-4 sm:w-5 sm:h-5 shrink-0'
                                )}
                              </span>
                            )}
                            {roleStruct.primaryRoles.map((role) => (
                              <span
                                key={`primary-${role}`}
                                title={`Função principal: ${role}`}
                                aria-label={`Função principal: ${role}`}
                                className="inline-flex items-center justify-center text-orange-400 shrink-0"
                              >
                                {renderRoleIcon(
                                  role,
                                  'w-4 h-4 sm:w-5 sm:h-5 shrink-0'
                                )}
                              </span>
                            ))}
                            {roleStruct.complementaryRoles.map((role) => (
                              <span
                                key={`comp-${role}`}
                                title={`Função complementar: ${role}`}
                                aria-label={`Função complementar: ${role}`}
                                className="inline-flex items-center justify-center text-white shrink-0"
                              >
                                {renderRoleIcon(
                                  role,
                                  'w-4 h-4 sm:w-5 sm:h-5 shrink-0'
                                )}
                              </span>
                            ))}
                          </div>
                        </div>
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
                              <Edit3 className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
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
                              <ChevronUp className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
                            ) : (
                              <ChevronDown className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Card estendido no Histórico: abas "Dados" e "Avaliação" */}
                      {isExpanded &&
                        (() => {
                          const cardTab = memberCardActiveTab[member.id] || 'dados';
                          return (
                            <div className="space-y-4 pt-2.5 pb-1 animate-in fade-in">
                              {/* Seletor de Abas do Card: Dados | Avaliação (linha deslizante laranja) */}
                              <div className="relative grid grid-cols-2 border-b border-slate-800">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setMemberCardActiveTab((prev) => ({
                                      ...prev,
                                      [member.id]: 'dados',
                                    }))
                                  }
                                  className={`py-2.5 px-3 text-[13.5px] sm:text-sm font-bold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-2 ${
                                    cardTab === 'dados'
                                      ? 'text-cyan-400'
                                      : 'text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  <Users className="w-4 h-4 shrink-0" />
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
                                  className={`py-2.5 px-3 text-[13.5px] sm:text-sm font-bold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-2 ${
                                    cardTab === 'avaliacoes'
                                      ? 'text-cyan-400'
                                      : 'text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  <FileText className="w-4 h-4 shrink-0" />
                                  <span>Avaliação</span>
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
                                <div className="space-y-4 pt-0.5 animate-in fade-in">
                                  <div className="flex flex-col gap-3 text-[14.5px] sm:text-[15.5px] leading-relaxed text-slate-300">
                                    <div className="flex items-center gap-2.5">
                                      <Calendar className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                      <span>
                                        <strong className="text-slate-400">Nascimento:</strong>{' '}
                                        {formatDateDisplay(member.birthDate)}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-2.5">
                                      <Phone className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                      <span>
                                        <strong className="text-slate-400">Telefone:</strong>{' '}
                                        {member.phone || 'Não informado'}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-2.5">
                                      <Calendar className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                      <span>
                                        <strong className="text-slate-400">
                                          Ingresso no ministério:
                                        </strong>{' '}
                                        {formatMonthYearDisplay(member.joinedAt)}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-2.5">
                                      <Calendar className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                      <span>
                                        <strong className="text-slate-400">
                                          Saída do ministério:
                                        </strong>{' '}
                                        {formatMonthYearDisplay(member.exitDate || '')}
                                      </span>
                                    </div>

                                    {memberReentries.map((period, pIdx) => (
                                      <div
                                        key={pIdx}
                                        className="flex items-center gap-2.5"
                                      >
                                        <Calendar className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                        <span>
                                          <strong className="text-slate-400">
                                            {memberReentries.length > 1
                                              ? `Reingresso ${pIdx + 1}:`
                                              : 'Reingresso:'}
                                          </strong>{' '}
                                          {formatMonthYearDisplay(period.joinedAt)}
                                          {period.exitDate
                                            ? ` — ${formatMonthYearDisplay(period.exitDate)}`
                                            : ''}
                                        </span>
                                      </div>
                                    ))}

                                    {ministryTenure && (
                                      <div className="flex items-center gap-2.5">
                                        <Calendar className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                        <span>
                                          <strong className="text-slate-400">
                                            Tempo no ministério:
                                          </strong>{' '}
                                          {ministryTenure}
                                        </span>
                                      </div>
                                    )}
                                  </div>

                                  {/* Funções que desempenha detalhadas */}
                                  <div className="space-y-2 pt-1">
                                    <div className="flex items-center gap-2 text-[14.5px] sm:text-[15.5px] font-semibold text-slate-400">
                                      <Briefcase className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
                                      <span>Funções que desempenha:</span>
                                    </div>
                                    {(() => {
                                      const selectedFunctionRoles =
                                        MINISTRY_FUNCTION_ROLES.filter(
                                          (role) =>
                                            roleStruct.primaryRoles.includes(
                                              role
                                            ) ||
                                            roleStruct.complementaryRoles.includes(
                                              role
                                            )
                                        );

                                      if (
                                        !roleStruct.isMinister &&
                                        selectedFunctionRoles.length === 0
                                      ) {
                                        return (
                                          <p className="text-[13px] sm:text-sm text-slate-500">
                                            Nenhuma função selecionada
                                          </p>
                                        );
                                      }

                                      return (
                                        <div className="min-w-0 w-full flex flex-wrap items-center gap-1.5">
                                          {roleStruct.isMinister && (
                                            <span
                                              title="Ministro (habilitada)"
                                              className="inline-flex items-center justify-center gap-1.5 h-[26px] sm:h-[28px] px-2.5 sm:px-3 rounded-md border text-[11px] sm:text-xs tracking-tight leading-none whitespace-nowrap bg-amber-500/20 border-amber-400/60 text-amber-300 font-bold"
                                            >
                                              {renderRoleIcon(
                                                'Ministro',
                                                'w-3.5 h-3.5 shrink-0 text-amber-400'
                                              )}
                                              <span>Ministro</span>
                                            </span>
                                          )}
                                          {selectedFunctionRoles.map((role) => {
                                            const isPrimary =
                                              roleStruct.primaryRoles.includes(
                                                role
                                              );
                                            return (
                                              <span
                                                key={role}
                                                title={
                                                  isPrimary
                                                    ? `${role} (Função principal)`
                                                    : `${role} (Função complementar)`
                                                }
                                                className={`inline-flex items-center justify-center gap-1.5 h-[26px] sm:h-[28px] px-2.5 sm:px-3 rounded-md border text-[11px] sm:text-xs tracking-tight leading-none whitespace-nowrap transition-colors ${
                                                  isPrimary
                                                    ? 'bg-cyan-600 border-orange-400 text-white font-bold shadow-sm'
                                                    : 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300 font-semibold'
                                                }`}
                                              >
                                                {renderRoleIcon(
                                                  role,
                                                  `w-3.5 h-3.5 shrink-0 ${
                                                    isPrimary
                                                      ? 'text-white'
                                                      : 'text-cyan-400'
                                                  }`
                                                )}
                                                <span>{role}</span>
                                              </span>
                                            );
                                          })}
                                        </div>
                                      );
                                    })()}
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
                });
              })()}
            </div>
          )}
        </div>
      )}

      {/* ==========================================================================
          ABA 2: INCLUIR CADASTRO (FORMULÁRIO DE CADASTRO DE PESSOAS DO MINISTÉRIO)
          ========================================================================== */}
      {activeTab === 'incluir_cadastro' && (
        <div
          onMouseDown={(e) => {
            if (
              e.target === e.currentTarget &&
              !showMemberExitConfirm &&
              !pendingPermanentDelete
            ) {
              handleRequestCloseMemberForm();
            }
          }}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in"
        >
          <form
            onSubmit={handleSaveMember}
            className="w-full max-w-2xl my-auto p-4 sm:p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl space-y-3"
          >
            {/* Cabeçalho do Modal com título Cadastro e ícones Salvar, Excluir (apenas admin) e Fechar no canto direito */}
            <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-800/80">
              <div className="flex items-center gap-3 min-w-0">
                <UserPlus className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-lg sm:text-xl font-extrabold text-white truncate">
                    Cadastro
                  </h3>
                  <p className="text-xs text-slate-400">
                    Preencha os dados do integrante e suas funções
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="submit"
                  disabled={isSavingMember}
                  title="Salvar cadastro"
                  aria-label="Salvar cadastro"
                  className="p-1.5 text-cyan-400 hover:opacity-80 transition-opacity cursor-pointer disabled:opacity-40 flex items-center justify-center"
                >
                  <Save className="w-5 h-5" />
                </button>

                {editingMemberId &&
                  isMinistryAdmin &&
                  (() => {
                    const editingMember = members.find(
                      (m) => m.id === editingMemberId
                    );
                    if (!editingMember) return null;
                    return (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingPermanentDelete({
                            type: 'member',
                            member: editingMember,
                          })
                        }
                        title="Excluir cadastro"
                        aria-label="Excluir cadastro"
                        className="p-1.5 text-rose-400 hover:text-rose-300 transition-colors cursor-pointer flex items-center justify-center"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    );
                  })()}

                <button
                  type="button"
                  onClick={handleRequestCloseMemberForm}
                  title="Fechar"
                  aria-label="Fechar"
                  className="p-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Alerta de Erro */}
            {memberFeedback?.type === 'error' && (
              <div className="p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2.5 bg-rose-500/10 border-rose-500/35 text-rose-300">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{memberFeedback.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMemberFeedback(null)}
                  aria-label="Fechar alerta"
                  className="p-1 rounded-lg hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Campos do Formulário */}
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* 1. Nome */}
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Nome:
                  </label>
                  <input
                    type="text"
                    required
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="Digite o nome completo..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                  />
                </div>

                {/* 2. Data de nascimento */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Data de nascimento:
                  </label>
                  <input
                    type="date"
                    value={memberBirthDate}
                    onChange={(e) => setMemberBirthDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                  />
                </div>

                {/* 3. Telefone */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Telefone:
                  </label>
                  <input
                    type="tel"
                    value={memberPhone}
                    onChange={(e) => setMemberPhone(formatPhoneBR(e.target.value))}
                    placeholder="(00) 00000-0000"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm transition-all"
                  />
                </div>

                {/* 4. Data de entrada (Ingresso no ministério — mês/ano) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-400">
                      Data de entrada (mês/ano):
                    </label>
                    {memberJoinedAt && (
                      <button
                        type="button"
                        onClick={() => setMemberJoinedAt('')}
                        className="text-[11px] font-semibold text-cyan-400 hover:underline cursor-pointer"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <MonthYearSelect
                        value={memberJoinedAt}
                        onChange={setMemberJoinedAt}
                        ariaLabelPrefix="Data de entrada"
                      />
                    </div>
                    {memberJoinedAt &&
                      memberExitDate &&
                      (memberReentryPeriods.length === 0 ||
                        (Boolean(
                          memberReentryPeriods[memberReentryPeriods.length - 1]
                            ?.joinedAt
                        ) &&
                          Boolean(
                            memberReentryPeriods[memberReentryPeriods.length - 1]
                              ?.exitDate
                          ))) && (
                        <button
                          type="button"
                          onClick={handleAddReentryPeriod}
                          title="Incluir período de reingresso"
                          aria-label="Incluir período de reingresso"
                          className="w-9 h-9 shrink-0 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      )}
                  </div>
                </div>

                {/* 5. Data de saída (opcional — mês/ano) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-400">
                      Data de saída (mês/ano):
                    </label>
                    {memberExitDate && (
                      <button
                        type="button"
                        onClick={() => setMemberExitDate('')}
                        className="text-[11px] font-semibold text-cyan-400 hover:underline cursor-pointer"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <MonthYearSelect
                    value={memberExitDate}
                    onChange={setMemberExitDate}
                    ariaLabelPrefix="Data de saída"
                  />
                </div>

                {/* Períodos de Reingresso (entrada e saída adicionais) */}
                {memberReentryPeriods.map((period, index) => {
                  const isLastReentry =
                    index === memberReentryPeriods.length - 1;
                  return (
                    <div
                      key={index}
                      className="sm:col-span-2 p-2.5 sm:p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                          {memberReentryPeriods.length > 1
                            ? `Reingresso ${index + 1}`
                            : 'Reingresso'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveReentryPeriod(index)}
                          title="Remover período de reingresso"
                          aria-label="Remover período de reingresso"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remover</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <label className="block text-xs font-semibold text-slate-400">
                              Data de entrada (mês/ano):
                            </label>
                            {period.joinedAt && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateReentryPeriod(index, 'joinedAt', '')
                                }
                                className="text-[11px] font-semibold text-cyan-400 hover:underline cursor-pointer"
                              >
                                Limpar
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 min-w-0">
                              <MonthYearSelect
                                value={period.joinedAt || ''}
                                onChange={(val) =>
                                  handleUpdateReentryPeriod(index, 'joinedAt', val)
                                }
                                ariaLabelPrefix={`Data de entrada do reingresso ${index + 1}`}
                              />
                            </div>
                            {isLastReentry &&
                              period.joinedAt &&
                              period.exitDate && (
                                <button
                                  type="button"
                                  onClick={handleAddReentryPeriod}
                                  title="Incluir outro período de reingresso"
                                  aria-label="Incluir outro período de reingresso"
                                  className="w-9 h-9 shrink-0 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Plus className="w-4 h-4" />
                                </button>
                              )}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <label className="block text-xs font-semibold text-slate-400">
                              Data de saída (mês/ano):
                            </label>
                            {period.exitDate && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateReentryPeriod(index, 'exitDate', '')
                                }
                                className="text-[11px] font-semibold text-cyan-400 hover:underline cursor-pointer"
                              >
                                Limpar
                              </button>
                            )}
                          </div>
                          <MonthYearSelect
                            value={period.exitDate || ''}
                            onChange={(val) =>
                              handleUpdateReentryPeriod(index, 'exitDate', val)
                            }
                            ariaLabelPrefix={`Data de saída do reingresso ${index + 1}`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* 6. Funções que desempenha: Função principal (+ Ministro) e Funções Complementares */}
                <div className="sm:col-span-2 space-y-2.5 pt-1">
                  {/* Função principal + botão Ministro */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="block text-xs font-semibold text-slate-400">
                        Função principal:
                      </label>
                      <button
                        type="button"
                        onClick={() => setMemberIsMinister((prev) => !prev)}
                        aria-pressed={memberIsMinister}
                        title={
                          memberIsMinister
                            ? 'Ministro (marcado — clique para desmarcar)'
                            : 'Clique para marcar como Ministro'
                        }
                        className={`inline-flex items-center justify-center gap-1.5 h-[26px] sm:h-[28px] px-2.5 sm:px-3 rounded-[6px] border text-[10px] sm:text-xs font-semibold leading-none whitespace-nowrap transition-all cursor-pointer select-none ${
                          memberIsMinister
                            ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                            : 'bg-slate-800/40 border-slate-800 text-slate-400 opacity-60 hover:opacity-90'
                        }`}
                      >
                        {renderRoleIcon(
                          'Ministro',
                          `w-3 h-3 shrink-0 ${
                            memberIsMinister ? 'text-cyan-400' : 'text-slate-400'
                          }`
                        )}
                        <span>Ministro</span>
                      </button>
                    </div>

                    <div className="min-w-0 w-full grid grid-cols-4 gap-1.5 md:flex md:flex-nowrap md:items-center md:gap-[4px]">
                      {MINISTRY_FUNCTION_ROLES.map((roleItem) => {
                        const isSelected = memberPrimaryRoles.includes(roleItem);
                        const isBlockedByComplementary =
                          memberComplementaryRoles.includes(roleItem);
                        const isSelectable = canSelectPrimaryRole(roleItem);
                        const isDisabled = !isSelected && !isSelectable;
                        return (
                          <button
                            key={`primary-${roleItem}`}
                            type="button"
                            disabled={isDisabled}
                            onClick={() => handleTogglePrimaryRole(roleItem)}
                            aria-pressed={isSelected}
                            title={
                              isSelected
                                ? `${roleItem} (função principal — clique para remover)`
                                : isBlockedByComplementary
                                  ? `${roleItem} já selecionada em Funções Complementares`
                                  : isDisabled
                                    ? 'Selecione apenas 1 função principal (ou 2 se uma delas for Vocal)'
                                    : `Selecionar ${roleItem} como função principal`
                            }
                            className={`w-full md:w-auto md:flex-auto min-w-0 inline-flex items-center justify-center gap-1 h-[32px] md:h-[30px] px-1.5 md:px-[5px] rounded-[6px] border text-[10.5px] md:text-[11px] font-semibold tracking-tight leading-none whitespace-nowrap transition-all select-none ${
                              isSelected
                                ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300 cursor-pointer'
                                : isDisabled
                                  ? 'bg-slate-900/60 border-slate-800/70 text-slate-500 opacity-25 cursor-not-allowed'
                                  : 'bg-slate-800/40 border-slate-800 text-slate-400 opacity-55 hover:opacity-90 cursor-pointer'
                            }`}
                          >
                            {renderRoleIcon(
                              roleItem,
                              `w-3 h-3 shrink-0 ${
                                isSelected ? 'text-cyan-400' : 'text-slate-400'
                              }`
                            )}
                            <span className="truncate">{roleItem}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Funções Complementares */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-400">
                      Funções Complementares:
                    </label>

                    <div className="min-w-0 w-full grid grid-cols-4 gap-1.5 md:flex md:flex-nowrap md:items-center md:gap-[4px]">
                      {MINISTRY_FUNCTION_ROLES.map((roleItem) => {
                        const isSelected =
                          memberComplementaryRoles.includes(roleItem);
                        const isBlockedByPrimary =
                          memberPrimaryRoles.includes(roleItem);
                        return (
                          <button
                            key={`comp-${roleItem}`}
                            type="button"
                            disabled={isBlockedByPrimary}
                            onClick={() =>
                              handleToggleComplementaryRole(roleItem)
                            }
                            aria-pressed={isSelected}
                            title={
                              isSelected
                                ? `${roleItem} (função complementar — clique para remover)`
                                : isBlockedByPrimary
                                  ? `${roleItem} já selecionada em Função principal`
                                  : `Selecionar ${roleItem} como função complementar`
                            }
                            className={`w-full md:w-auto md:flex-auto min-w-0 inline-flex items-center justify-center gap-1 h-[32px] md:h-[30px] px-1.5 md:px-[5px] rounded-[6px] border text-[10.5px] md:text-[11px] font-semibold tracking-tight leading-none whitespace-nowrap transition-all select-none ${
                              isSelected
                                ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300 cursor-pointer'
                                : isBlockedByPrimary
                                  ? 'bg-slate-900/60 border-slate-800/70 text-slate-500 opacity-25 cursor-not-allowed'
                                  : 'bg-slate-800/40 border-slate-800 text-slate-400 opacity-55 hover:opacity-90 cursor-pointer'
                            }`}
                          >
                            {renderRoleIcon(
                              roleItem,
                              `w-3 h-3 shrink-0 ${
                                isSelected ? 'text-cyan-400' : 'text-slate-400'
                              }`
                            )}
                            <span className="truncate">{roleItem}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </form>

          {/* Confirmação ao clicar fora / fechar: Salvar ou Descartar */}
          {showMemberExitConfirm && (
            <div
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                  setShowMemberExitConfirm(false);
                }
              }}
              className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4 animate-in fade-in"
            >
              <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl p-5 space-y-4">
                <div className="space-y-1.5">
                  <h4 className="text-base font-extrabold text-white">
                    Salvar alterações?
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    Deseja salvar ou descartar as alterações feitas no cadastro?
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowMemberExitConfirm(false)}
                    disabled={isSavingMember}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Continuar editando
                  </button>
                  <button
                    type="button"
                    onClick={handleDiscardMemberChanges}
                    disabled={isSavingMember}
                    className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Descartar
                  </button>
                  <button
                    type="button"
                    disabled={isSavingMember}
                    onClick={async () => {
                      const ok = await saveMemberRecord();
                      if (!ok) {
                        setShowMemberExitConfirm(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isSavingMember ? 'Salvando...' : 'Salvar'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==========================================================================
          ABA 3 (VIA MENU): FICHA DE AVALIAÇÃO TÉCNICA VOCAL — MINISTÉRIO DE LOUVOR
          ========================================================================== */}
      {activeTab === 'avaliacao' && (
        <div className="space-y-6">
          {/* Seletor de Abas das Avaliações: Vocal | Instrumental | Bateria | Ministro (linha deslizante laranja) */}
          {(() => {
            const evaluationOptions: Array<{
              id: 'vocal' | 'instrumentistas' | 'bateria' | 'ministros';
              label: string;
              title: string;
              description: string;
              icon: React.ReactNode;
            }> = [
              {
                id: 'vocal',
                label: 'Vocal',
                title: 'Avaliação Vocal',
                description:
                  'Avaliação Vocal considerando critérios técnicos e musicais',
                icon: <Mic2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />,
              },
              {
                id: 'instrumentistas',
                label: 'Instrumental',
                title: 'Avaliação Técnica de Instrumentistas',
                description:
                  'Avaliação Técnica de Instrumentistas considerando critérios técnicos e musicais',
                icon: (
                  <ViolaoIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                ),
              },
              {
                id: 'bateria',
                label: 'Bateria',
                title: 'Avaliação Técnica de Bateristas',
                description:
                  'Avaliação Técnica de Bateristas considerando critérios técnicos e musicais',
                icon: <Drum className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />,
              },
              {
                id: 'ministros',
                label: 'Ministro',
                title: 'Avaliação de Ministros',
                description:
                  'Avaliação de Ministros considerando critérios espirituais, de liderança e musicais',
                icon: <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />,
              },
            ];

            const activeType =
              ministrySelectedEvaluationType === 'none'
                ? 'vocal'
                : ministrySelectedEvaluationType;

            const activeIndex = Math.max(
              0,
              evaluationOptions.findIndex((opt) => opt.id === activeType)
            );
            const selectedOption = evaluationOptions[activeIndex];

            const indicatorTranslateClass =
              activeIndex === 0
                ? 'translate-x-0'
                : activeIndex === 1
                  ? 'translate-x-full'
                  : activeIndex === 2
                    ? 'translate-x-[200%]'
                    : 'translate-x-[300%]';

            const handleSelectEvaluationOption = (
              optionId: 'vocal' | 'instrumentistas' | 'bateria' | 'ministros'
            ) => {
              if (ministrySelectedEvaluationType === optionId) return;

              const currentSubView =
                activeType === 'vocal'
                  ? ministryEvaluationSubView
                  : activeType === 'bateria'
                    ? ministryDrumEvaluationSubView
                    : activeType === 'instrumentistas'
                      ? ministryInstrumentEvaluationSubView
                      : ministryMinisterEvaluationSubView;

              const preservedSubView: 'none' | 'list' | 'comparative' =
                currentSubView === 'comparative' || currentSubView === 'list'
                  ? currentSubView
                  : 'none';

              handleResetForm();
              setMinistryEvaluationSubView(
                optionId === 'vocal' ? preservedSubView : 'none'
              );
              setMinistryDrumEvaluationSubView(
                optionId === 'bateria' ? preservedSubView : 'none'
              );
              setMinistryInstrumentEvaluationSubView(
                optionId === 'instrumentistas' ? preservedSubView : 'none'
              );
              setMinistryMinisterEvaluationSubView(
                optionId === 'ministros' ? preservedSubView : 'none'
              );
              setMinistrySelectedEvaluationType(optionId);
            };

            return (
              <div className="space-y-3">
                <div className="relative grid grid-cols-4 border-b border-slate-800">
                  {evaluationOptions.map((opt) => {
                    const isActive = opt.id === activeType;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectEvaluationOption(opt.id)}
                        title={opt.title}
                        aria-label={opt.description}
                        aria-pressed={isActive}
                        className={`py-2.5 px-1 sm:px-3 text-[11px] sm:text-sm font-bold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1 sm:gap-2 min-w-0 ${
                          isActive
                            ? 'text-cyan-400'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.icon}
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}

                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-0 left-0 h-[2px] w-1/4 bg-orange-500 rounded-full transition-transform duration-300 ease-out ${indicatorTranslateClass}`}
                  />
                </div>

                {selectedOption && (
                  <p className="text-xs sm:text-sm text-slate-400">
                    {selectedOption.description}
                  </p>
                )}
              </div>
            );
          })()}

          {ministrySelectedEvaluationType === 'vocal' && isEvaluationFormOpen && (
          <form onSubmit={handleSaveEvaluation} className="space-y-6">
            {/* Feedback Error Alert */}
            {feedbackMsg?.type === 'error' && (
              <div className="p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2.5 bg-rose-500/10 border-rose-500/35 text-rose-300">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{feedbackMsg.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedbackMsg(null)}
                  aria-label="Fechar alerta"
                  className="p-1 rounded-lg hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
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
              <div className="flex items-center gap-2">
                {editingId && isMinistryAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      setPendingPermanentDelete({
                        type: 'evaluation',
                        evaluationId: editingId,
                        label: name.trim() || 'esta avaliação vocal',
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Excluir</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const wasEditing = Boolean(editingId);
                    handleResetForm();
                    setMinistryEvaluationSubView(wasEditing ? 'list' : 'none');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-slate-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>Cancelar</span>
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSaving ? 'Salvando...' : 'Salvar'}</span>
                </button>
              </div>
            </div>
          </form>
          )}

          {/* Lista compacta de Fichas de Avaliação Vocal Salvas (exibida apenas ao clicar no ícone de fichas no cabeçalho) */}
          {ministrySelectedEvaluationType === 'vocal' &&
            ministryEvaluationSubView === 'list' && (
            savedEvaluations.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-3 shadow-lg">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto">
                  <Mic2 className="w-6 h-6 text-cyan-400" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm sm:text-base font-bold text-white">
                    Nenhuma avaliação vocal registrada
                  </p>
                  <p className="text-xs sm:text-sm text-slate-400">
                    Clique no ícone + no canto superior direito para iniciar uma nova avaliação.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2">
                {savedEvaluations.map((ev) => {
                  const dateStr = ev.updatedAt
                    ? new Date(ev.updatedAt).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })
                    : '';

                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => handleLoadEvaluation(ev)}
                      className="w-full text-left px-4 py-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-cyan-500/40 shadow-md transition-all cursor-pointer flex items-center justify-between gap-3 min-w-0"
                    >
                      <div className="min-w-0">
                        <h4 className="font-semibold text-white text-[15.5px] sm:text-[17px] leading-tight truncate">
                          {ev.name}
                        </h4>
                        <div className="flex items-center gap-2 text-[13px] sm:text-sm text-slate-400 leading-tight mt-0.5">
                          <span>
                            Nota:{' '}
                            <strong className="text-cyan-400 font-semibold tabular-nums">
                              {ev.averageScore !== null &&
                              ev.averageScore !== undefined
                                ? Number(ev.averageScore).toFixed(1)
                                : '—'}
                            </strong>
                          </span>
                          {dateStr && (
                            <>
                              <span className="text-slate-600">•</span>
                              <span className="tabular-nums">{dateStr}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <span className="px-2.5 py-1 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0">
                        {ev.classification}
                      </span>
                    </button>
                  );
                })}
              </div>
            )
          )}

          {/* Comparativo de Avaliação Vocal por Critério (exibido ao clicar no ícone de comparativo no cabeçalho) */}
          {ministrySelectedEvaluationType === 'vocal' &&
            ministryEvaluationSubView === 'comparative' && (
              <EvaluationComparativeTable
                title="Comparativo de Avaliação Vocal por Critério"
                icon={<Mic2 className="w-4 h-4 text-cyan-400 shrink-0" />}
                criteria={VOCAL_CRITERIA}
                shortLabels={VOCAL_CRITERIA_SHORT_LABELS}
                rows={vocalComparativeRows}
                emptyMessage="Nenhum integrante com função Vocal ou Ministro encontrado para o filtro selecionado."
                onSelectMember={(member) =>
                  handleOpenMemberVocalEvaluation(member)
                }
                onUpdateScore={
                  canEvaluateVocal ? handleQuickUpdateVocalScore : undefined
                }
              />
            )}

          {/* Avaliação Técnica de Bateristas (exibida ao selecionar Bateria na aba Avaliações) */}
          {ministrySelectedEvaluationType === 'bateria' && (
            <>
              <DrumEvaluationTab
                hideHeader
                members={members}
                savedDrumEvaluations={savedDrumEvaluations}
                setSavedDrumEvaluations={setSavedDrumEvaluations}
                setMembers={setMembers}
                isMinistryAdmin={isMinistryAdmin}
                memberToEvaluate={drumMemberToEvaluate}
                onClearMemberToEvaluate={() => setDrumMemberToEvaluate(null)}
                onSavedForMember={(targetMember) => {
                  setExpandedMemberIds({ [targetMember.id]: true });
                  setMemberCardActiveTab((prev) => ({
                    ...prev,
                    [targetMember.id]: 'avaliacoes',
                  }));
                  setActiveTab(
                    isMemberHistory(targetMember) ? 'historico' : 'pessoas'
                  );
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onRequestDeleteEvaluation={(evaluationId, label) =>
                  setPendingPermanentDelete({
                    type: 'drum_evaluation',
                    evaluationId,
                    label,
                  })
                }
                deletedEvaluationIdSignal={deletedDrumEvalSignal}
              />

              {ministryDrumEvaluationSubView === 'comparative' && (
                <EvaluationComparativeTable
                  title="Comparativo de Avaliação de Bateristas por Critério"
                  icon={<Drum className="w-4 h-4 text-cyan-400 shrink-0" />}
                  criteria={DRUM_CRITERIA}
                  shortLabels={DRUM_CRITERIA_SHORT_LABELS}
                  rows={drumComparativeRows}
                  emptyMessage="Nenhum integrante com função de Baterista encontrado para o filtro selecionado."
                  onSelectMember={(member) =>
                    handleOpenMemberDrumEvaluation(member)
                  }
                  onUpdateScore={
                    canEvaluateVocal ? handleQuickUpdateDrumScore : undefined
                  }
                />
              )}
            </>
          )}

          {/* Avaliação Técnica de Instrumentistas (exibida ao selecionar Instrumentistas na aba Avaliações) */}
          {ministrySelectedEvaluationType === 'instrumentistas' && (
            <>
              <InstrumentEvaluationTab
                hideHeader
                members={members}
                savedInstrumentEvaluations={savedInstrumentEvaluations}
                setSavedInstrumentEvaluations={setSavedInstrumentEvaluations}
                setMembers={setMembers}
                isMinistryAdmin={isMinistryAdmin}
                memberToEvaluate={instrumentMemberToEvaluate}
                onClearMemberToEvaluate={() =>
                  setInstrumentMemberToEvaluate(null)
                }
                onSavedForMember={(targetMember) => {
                  setExpandedMemberIds({ [targetMember.id]: true });
                  setMemberCardActiveTab((prev) => ({
                    ...prev,
                    [targetMember.id]: 'avaliacoes',
                  }));
                  setActiveTab(
                    isMemberHistory(targetMember) ? 'historico' : 'pessoas'
                  );
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onRequestDeleteEvaluation={(evaluationId, label) =>
                  setPendingPermanentDelete({
                    type: 'instrument_evaluation',
                    evaluationId,
                    label,
                  })
                }
                deletedEvaluationIdSignal={deletedInstrumentEvalSignal}
              />

              {ministryInstrumentEvaluationSubView === 'comparative' && (
                <EvaluationComparativeTable
                  title="Comparativo de Avaliação de Instrumentistas por Critério"
                  icon={
                    <ViolaoIcon className="w-4 h-4 text-cyan-400 shrink-0" />
                  }
                  criteria={INSTRUMENT_CRITERIA}
                  shortLabels={INSTRUMENT_CRITERIA_SHORT_LABELS}
                  rows={instrumentComparativeRows}
                  emptyMessage="Nenhum integrante com função de Instrumentista encontrado para o filtro selecionado."
                  onSelectMember={(member) =>
                    handleOpenMemberInstrumentEvaluation(member)
                  }
                  onUpdateScore={
                    canEvaluateVocal
                      ? handleQuickUpdateInstrumentScore
                      : undefined
                  }
                />
              )}
            </>
          )}

          {/* Avaliação de Ministros (exibida ao selecionar Ministros na aba Avaliações) */}
          {ministrySelectedEvaluationType === 'ministros' && (
            <>
              <MinisterEvaluationTab
                hideHeader
                members={members}
                savedMinisterEvaluations={savedMinisterEvaluations}
                setSavedMinisterEvaluations={setSavedMinisterEvaluations}
                setMembers={setMembers}
                isMinistryAdmin={isMinistryAdmin}
                memberToEvaluate={ministerMemberToEvaluate}
                onClearMemberToEvaluate={() =>
                  setMinisterMemberToEvaluate(null)
                }
                onSavedForMember={(targetMember) => {
                  setExpandedMemberIds({ [targetMember.id]: true });
                  setMemberCardActiveTab((prev) => ({
                    ...prev,
                    [targetMember.id]: 'avaliacoes',
                  }));
                  setActiveTab(
                    isMemberHistory(targetMember) ? 'historico' : 'pessoas'
                  );
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onRequestDeleteEvaluation={(evaluationId, label) =>
                  setPendingPermanentDelete({
                    type: 'minister_evaluation',
                    evaluationId,
                    label,
                  })
                }
                deletedEvaluationIdSignal={deletedMinisterEvalSignal}
              />

              {ministryMinisterEvaluationSubView === 'comparative' && (
                <EvaluationComparativeTable
                  title="Comparativo de Avaliação de Ministros por Critério"
                  icon={<Award className="w-4 h-4 text-cyan-400 shrink-0" />}
                  criteria={MINISTER_CRITERIA}
                  shortLabels={MINISTER_CRITERIA_SHORT_LABELS}
                  rows={ministerComparativeRows}
                  emptyMessage="Nenhum integrante com função de Ministro encontrado para o filtro selecionado."
                  onSelectMember={(member) =>
                    handleOpenMemberMinisterEvaluation(member)
                  }
                  onUpdateScore={
                    canEvaluateVocal
                      ? handleQuickUpdateMinisterScore
                      : undefined
                  }
                />
              )}
            </>
          )}
        </div>
      )}

      {/* ==========================================================================
          ABA: ESCALAS DO MINISTÉRIO DE LOUVOR
          ========================================================================== */}
      {activeTab === 'escalas' && (
        <EscalasTab isMinistryAdmin={isMinistryAdmin} />
      )}

      {/* ==========================================================================
          ABA: REPERTÓRIO DO MINISTÉRIO DE LOUVOR
          ========================================================================== */}
      {activeTab === 'repertorio' && (
        <RepertoireTab canManageRepertoire={canEvaluateVocal} />
      )}

      {/* ==========================================================================
          ABA: EQUIPAMENTOS DO MINISTÉRIO DE LOUVOR
          ========================================================================== */}
      {activeTab === 'equipamentos' && (
        <EquipmentTab isMinistryAdmin={isMinistryAdmin} />
      )}

      {/* ==========================================================================
          ABA 4 (VIA MENU): RELATÓRIOS (EXCLUSIVA DO ADMINISTRADOR)
          ========================================================================== */}
      {activeTab === 'relatorios' && isMinistryAdmin && (
        <div className="space-y-6">
          {/* Descrição de Relatórios ao lado do ícone */}
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-cyan-400 shrink-0" />
            <p className="text-xs sm:text-sm text-slate-400">
              Visão consolidada da equipe, tempo de ministério, funções e desempenho vocal
            </p>
          </div>

          {/* 4 KPIs Consolidados do Relatório */}
          <section
            aria-label="Resumo do Relatório"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
          >
            <article className="qhall-kpi-card relative overflow-hidden rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="qhall-kpi-label text-xs font-semibold">
                  Integrantes no filtro
                </span>
                <Users className="qhall-kpi-icon w-4 h-4 shrink-0" />
              </div>
              <div className="qhall-kpi-value text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight leading-none">
                {reportAnalytics.totalCount}
              </div>
              <p className="qhall-kpi-sub text-[11px] sm:text-xs tabular-nums truncate">
                {reportAnalytics.activeInFilter} ativos · {reportAnalytics.historyInFilter} histórico
              </p>
            </article>

            <article className="qhall-kpi-card relative overflow-hidden rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="qhall-kpi-label text-xs font-semibold">
                  Tempo médio
                </span>
                <Clock className="qhall-kpi-icon w-4 h-4 shrink-0" />
              </div>
              <div className="qhall-kpi-value text-lg sm:text-2xl font-extrabold tabular-nums tracking-tight leading-tight">
                {reportAnalytics.averageTenureLabel ?? '—'}
              </div>
              <p className="qhall-kpi-sub text-[11px] sm:text-xs tabular-nums truncate">
                Mediana: {reportAnalytics.medianTenureLabel ?? '—'}
              </p>
            </article>

            <article className="qhall-kpi-card relative overflow-hidden rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="qhall-kpi-label text-xs font-semibold">
                  Avaliação vocal
                </span>
                <Mic2 className="qhall-kpi-icon w-4 h-4 shrink-0" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="qhall-kpi-value-accent text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight leading-none">
                  {reportAnalytics.evaluatedCount}
                </span>
                <span className="qhall-kpi-sub text-xs sm:text-sm font-semibold tabular-nums">
                  /{reportAnalytics.totalCount} ({reportAnalytics.evaluatedPercent}%)
                </span>
              </div>
              <p className="qhall-kpi-sub text-[11px] sm:text-xs tabular-nums truncate">
                {reportAnalytics.pendingCount === 0
                  ? 'Sem pendências no filtro'
                  : `${reportAnalytics.pendingCount} ${reportAnalytics.pendingCount === 1 ? 'pendente' : 'pendentes'}`}
              </p>
            </article>

            <article className="qhall-kpi-card relative overflow-hidden rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="qhall-kpi-label text-xs font-semibold">
                  Média geral vocal
                </span>
                <Star className="qhall-kpi-icon w-4 h-4 shrink-0" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="qhall-kpi-value text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight leading-none">
                  {reportAnalytics.overallVocalAverage !== null
                    ? reportAnalytics.overallVocalAverage.toFixed(1)
                    : '—'}
                </span>
                {reportAnalytics.overallVocalAverage !== null && (
                  <span className="qhall-kpi-sub text-xs sm:text-sm font-semibold tabular-nums">
                    / 5.0
                  </span>
                )}
              </div>
              <p className="qhall-kpi-sub text-[11px] sm:text-xs truncate">
                {reportAnalytics.overallVocalAverage !== null
                  ? EVALUATION_SCALE.find(
                      (s) =>
                        s.score ===
                        Math.round(reportAnalytics.overallVocalAverage as number)
                    )?.label || 'Consolidado vocal'
                  : 'Sem avaliações concluídas'}
              </p>
            </article>
          </section>

          {/* Quebras Analíticas: Funções e Classificação Vocal */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Distribuição por Função */}
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-cyan-400 shrink-0" />
                  <h4 className="font-extrabold text-white text-sm sm:text-base">
                    Distribuição por Função
                  </h4>
                </div>
                <div
                  role="group"
                  aria-label="Escopo da distribuição por função"
                  className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-800"
                >
                  {(
                    [
                      { id: 'primary', label: 'Principais' },
                      { id: 'all', label: 'Todas' },
                    ] as { id: 'primary' | 'all'; label: string }[]
                  ).map((opt) => {
                    const isSelected = reportRoleDistributionMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setReportRoleDistributionMode(opt.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          isSelected
                            ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-300'
                            : 'text-slate-400 hover:text-white border border-transparent'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                {reportAnalytics.roleDistribution.map((item) => (
                  <div
                    key={item.role}
                    className="w-full text-left space-y-1.5 p-2 rounded-xl"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-slate-200">
                        {renderRoleIcon(
                          item.role,
                          'w-3.5 h-3.5 text-cyan-400 shrink-0'
                        )}
                        <span>{item.role}</span>
                      </span>
                      <span className="text-slate-400 tabular-nums font-semibold">
                        <strong className="text-white">{item.count}</strong> · {item.percent}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-orange-500 transition-all duration-300"
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Distribuição por Classificação Vocal */}
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                  <h4 className="font-extrabold text-white text-sm sm:text-base">
                    Classificação Vocal
                  </h4>
                </div>
              </div>

              <div className="space-y-2.5">
                {reportAnalytics.vocalDistribution.map((item) => (
                  <div
                    key={item.key}
                    className="w-full text-left space-y-1.5 p-2 rounded-xl"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-200">
                        {item.label}
                      </span>
                      <span className="text-slate-400 tabular-nums font-semibold">
                        <strong className="text-white">{item.count}</strong> · {item.percent}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-orange-500 transition-all duration-300"
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Desempenho Médio por Critério Vocal */}
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-cyan-400 shrink-0" />
                <h4 className="font-extrabold text-white text-sm sm:text-base">
                  Média por Critério Técnico Vocal
                </h4>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                Base: {reportAnalytics.evaluatedCount}{' '}
                {reportAnalytics.evaluatedCount === 1
                  ? 'avaliação concluída'
                  : 'avaliações concluídas'}
              </span>
            </div>

            {reportAnalytics.evaluatedCount === 0 ? (
              <p className="text-xs text-slate-400">
                Nenhuma avaliação vocal concluída dentro dos filtros selecionados.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {reportAnalytics.criteriaAverages.map((crit) => (
                  <div
                    key={crit.id}
                    className="space-y-1.5 p-3 rounded-xl bg-slate-950 border border-slate-800"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-200 truncate">
                        {crit.title}
                      </span>
                      <span className="font-extrabold text-amber-400 tabular-nums shrink-0">
                        {crit.average !== null ? `${crit.average.toFixed(1)} / 5` : '—'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-500 transition-all duration-300"
                        style={{ width: `${crit.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tabela Detalhada de Integrantes */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 shadow-lg overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-cyan-400 shrink-0" />
                <h4 className="font-extrabold text-white text-sm sm:text-base">
                  Relatório Detalhado de Integrantes
                </h4>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                {reportAnalytics.totalCount}{' '}
                {reportAnalytics.totalCount === 1 ? 'registro' : 'registros'}
              </span>
            </div>

            {reportAnalytics.rows.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-sm font-bold text-white">
                  Nenhum integrante encontrado nesta seleção
                </p>
                <p className="text-xs text-slate-400">
                  Alterne entre Ativos, Histórico ou Todos para visualizar outros resultados.
                </p>
                <button
                  type="button"
                  onClick={() => setReportStatusFilter('all')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Mostrar todos os integrantes</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">
                        Integrante
                      </th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">
                        Situação
                      </th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">
                        Funções
                      </th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">
                        Voz
                      </th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">
                        Período
                      </th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap text-right">
                        Tempo
                      </th>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap text-right">
                        Média Vocal
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {reportAnalytics.rows.map((row) => {
                      const isHistory = isMemberHistory(row.member);
                      const latestExitDate = getMemberLatestExitDate(row.member);
                      return (
                        <tr
                          key={row.member.id}
                          onClick={() => {
                            setExpandedMemberIds({ [row.member.id]: true });
                            setMemberCardActiveTab((prev) => ({
                              ...prev,
                              [row.member.id]: 'dados',
                            }));
                            setActiveTab(isHistory ? 'historico' : 'pessoas');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="hover:bg-slate-800/50 transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-4 font-bold text-white whitespace-nowrap">
                            {row.member.name}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={
                                isHistory
                                  ? 'text-slate-400 font-medium'
                                  : 'text-cyan-400 font-semibold'
                              }
                            >
                              {isHistory ? 'Histórico' : 'Ativo'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-300 max-w-[220px] truncate">
                            {row.roles.length > 0
                              ? row.roles.join(' · ')
                              : '—'}
                          </td>
                          <td className="py-3 px-3 text-slate-300 whitespace-nowrap">
                            {row.vocalClassification || '—'}
                          </td>
                          <td className="py-3 px-3 text-slate-400 tabular-nums whitespace-nowrap">
                            {row.member.joinedAt
                              ? formatMonthYearDisplay(row.member.joinedAt)
                              : '—'}
                            {isHistory && latestExitDate
                              ? ` — ${formatMonthYearDisplay(latestExitDate)}`
                              : ''}
                          </td>
                          <td className="py-3 px-3 text-slate-200 font-semibold tabular-nums whitespace-nowrap text-right">
                            {row.tenureLabel || '—'}
                          </td>
                          <td className="py-3 px-4 tabular-nums whitespace-nowrap text-right">
                            {row.hasCompletedEval &&
                            row.memberEval?.averageScore !== null &&
                            row.memberEval?.averageScore !== undefined ? (
                              <span className="font-extrabold text-cyan-400">
                                {Number(row.memberEval.averageScore).toFixed(1)}
                              </span>
                            ) : (
                              <span className="text-slate-500">Pendente</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==========================================================================
          ABA 5 (VIA MENU): CONFIGURAÇÕES — PERFIS DE ACESSO, USUÁRIOS E SENHAS
          ========================================================================== */}
      {activeTab === 'configuracoes' && isMinistryAdmin && (
        <div className="space-y-6">
          {/* Cabeçalho Configurações */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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

          {/* Alerta de Erro das Configurações */}
          {configFeedback?.type === 'error' && (
            <div className="p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2.5 bg-rose-500/10 border-rose-500/35 text-rose-300">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{configFeedback.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setConfigFeedback(null)}
                aria-label="Fechar alerta"
                className="p-1 rounded-lg hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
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

      {/* Modal de confirmação de exclusão permanente (exclusivo do Administrador) */}
      {isMinistryAdmin && pendingPermanentDelete && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isDeletingPermanent) {
              setPendingPermanentDelete(null);
            }
          }}
          className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4 animate-in fade-in"
        >
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <h4 className="text-base font-extrabold text-white">
                  Deseja excluir permanentemente?
                </h4>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  {pendingPermanentDelete.type === 'member'
                    ? `O cadastro de "${pendingPermanentDelete.member.name}" será removido permanentemente e não poderá ser recuperado.`
                    : pendingPermanentDelete.type === 'member_vocal_eval'
                      ? `A avaliação vocal de "${pendingPermanentDelete.member.name}" será removida permanentemente.`
                      : pendingPermanentDelete.type === 'member_drum_eval'
                        ? `A avaliação de bateria de "${pendingPermanentDelete.member.name}" será removida permanentemente.`
                        : pendingPermanentDelete.type === 'drum_evaluation'
                          ? `A avaliação de bateria de "${pendingPermanentDelete.label}" será removida permanentemente.`
                          : pendingPermanentDelete.type ===
                              'member_instrument_eval'
                            ? `A avaliação de instrumentista de "${pendingPermanentDelete.member.name}" será removida permanentemente.`
                            : pendingPermanentDelete.type ===
                                'instrument_evaluation'
                              ? `A avaliação de instrumentista de "${pendingPermanentDelete.label}" será removida permanentemente.`
                              : pendingPermanentDelete.type ===
                                  'member_minister_eval'
                                ? `A avaliação de ministro de "${pendingPermanentDelete.member.name}" será removida permanentemente.`
                                : pendingPermanentDelete.type ===
                                    'minister_evaluation'
                                  ? `A avaliação de ministro de "${pendingPermanentDelete.label}" será removida permanentemente.`
                                  : `A avaliação vocal de "${pendingPermanentDelete.label}" será removida permanentemente.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeletingPermanent}
                onClick={() => setPendingPermanentDelete(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingPermanent}
                onClick={async () => {
                  if (!isMinistryAdmin || !pendingPermanentDelete) return;
                  setIsDeletingPermanent(true);
                  try {
                    if (pendingPermanentDelete.type === 'member') {
                      await executeDeleteMember(pendingPermanentDelete.member);
                    } else if (
                      pendingPermanentDelete.type === 'member_vocal_eval'
                    ) {
                      await executeDeleteMemberVocalEvaluation(
                        pendingPermanentDelete.member
                      );
                    } else if (
                      pendingPermanentDelete.type === 'member_drum_eval'
                    ) {
                      await executeDeleteMemberDrumEvaluation(
                        pendingPermanentDelete.member
                      );
                    } else if (
                      pendingPermanentDelete.type === 'drum_evaluation'
                    ) {
                      await executeDeleteDrumEvaluation(
                        pendingPermanentDelete.evaluationId
                      );
                    } else if (
                      pendingPermanentDelete.type === 'member_instrument_eval'
                    ) {
                      await executeDeleteMemberInstrumentEvaluation(
                        pendingPermanentDelete.member
                      );
                    } else if (
                      pendingPermanentDelete.type === 'instrument_evaluation'
                    ) {
                      await executeDeleteInstrumentEvaluation(
                        pendingPermanentDelete.evaluationId
                      );
                    } else if (
                      pendingPermanentDelete.type === 'member_minister_eval'
                    ) {
                      await executeDeleteMemberMinisterEvaluation(
                        pendingPermanentDelete.member
                      );
                    } else if (
                      pendingPermanentDelete.type === 'minister_evaluation'
                    ) {
                      await executeDeleteMinisterEvaluation(
                        pendingPermanentDelete.evaluationId
                      );
                    } else {
                      await executeDeleteEvaluation(
                        pendingPermanentDelete.evaluationId
                      );
                    }
                  } finally {
                    setIsDeletingPermanent(false);
                    setPendingPermanentDelete(null);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-bold shadow-md transition-colors cursor-pointer disabled:opacity-50"
              >
                {isDeletingPermanent ? 'Excluindo...' : 'Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
