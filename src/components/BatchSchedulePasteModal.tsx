import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  MinistryMember,
  MinistrySchedule,
  RepertoireSong,
  ScheduleAssignment,
  ScheduleSongItem,
  ScheduleStatus,
} from '../types/index.ts';
import { persistToFirestore } from '../lib/firebase.ts';
import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Columns3,
  Crown,
  Download,
  FileSpreadsheet,
  FileText,
  ListPlus,
  Music,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';

interface BatchSchedulePasteModalProps {
  isOpen: boolean;
  onClose: () => void;
  members: MinistryMember[];
  repertoireSongs: RepertoireSong[];
  onImported: (createdSchedules: MinistrySchedule[]) => void;
}

type ImportMode = 'excel' | 'paste';

type ColumnMappingKey =
  | 'ignore'
  | 'date'
  | 'time'
  | 'title'
  | 'minister'
  | 'status'
  | 'rehearsal'
  | 'rehearsalDate'
  | 'rehearsalTime'
  | 'assignments'
  | 'songs'
  | 'notes'
  | `role:${string}`;

interface ParsedBatchRow {
  rowKey: string;
  lineNumber: number;
  rawLine: string;
  error?: string;
  schedule?: {
    title: string;
    date: string;
    time?: string;
    rehearsalDate?: string;
    rehearsalTime?: string;
    status: ScheduleStatus;
    ministerId?: string;
    ministerName?: string;
    assignments: ScheduleAssignment[];
    songs: ScheduleSongItem[];
    notes?: string;
  };
}

interface ParsedSheetGrid {
  sheetName: string;
  matrix: unknown[][];
  suggestedHeaderRowIndex: number;
  columnCount: number;
}

interface LoadedExcelFile {
  fileName: string;
  fileSizeBytes: number;
  sheets: ParsedSheetGrid[];
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const WEEKDAYS_PT = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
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

const MONTH_NAME_TO_NUM: Record<string, number> = {
  jan: 1,
  janeiro: 1,
  fev: 2,
  fevereiro: 2,
  mar: 3,
  marco: 3,
  abr: 4,
  abril: 4,
  mai: 5,
  maio: 5,
  jun: 6,
  junho: 6,
  jul: 7,
  julho: 7,
  ago: 8,
  agosto: 8,
  set: 9,
  setembro: 9,
  out: 10,
  outubro: 10,
  nov: 11,
  novembro: 11,
  dez: 12,
  dezembro: 12,
};

const SCHEDULE_STATUSES: ScheduleStatus[] = [
  'Publicada',
  'Rascunho',
  'Concluída',
];

const STANDARD_ROLES = [
  'Vocal',
  'Violão',
  'Guitarra',
  'Baixo',
  'Teclado',
  'Bateria',
  'Sax',
  'Trompete',
  'Percussão',
  'Som / Mesa',
  'Projeção',
] as const;

const MAPPING_SELECT_GROUPS: {
  label: string;
  options: { value: ColumnMappingKey; label: string }[];
}[] = [
  {
    label: 'Geral',
    options: [{ value: 'ignore', label: 'Ignorar coluna' }],
  },
  {
    label: 'Dados da Escala',
    options: [
      { value: 'date', label: 'Data do culto' },
      { value: 'time', label: 'Horário do culto' },
      { value: 'title', label: 'Culto / Evento' },
      { value: 'minister', label: 'Ministro de louvor' },
      { value: 'status', label: 'Situação' },
      { value: 'rehearsal', label: 'Ensaio (Data e Hora)' },
      { value: 'rehearsalDate', label: 'Data do ensaio' },
      { value: 'rehearsalTime', label: 'Horário do ensaio' },
      { value: 'assignments', label: 'Equipe (texto combinado)' },
      { value: 'songs', label: 'Músicas / Repertório' },
      { value: 'notes', label: 'Observações' },
    ],
  },
  {
    label: 'Funções da Equipe (1 coluna por função)',
    options: STANDARD_ROLES.map((role) => ({
      value: `role:${role}` as ColumnMappingKey,
      label: `Função: ${role}`,
    })),
  },
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getExcelColumnLetter(index: number): string {
  let n = index;
  let letters = '';
  while (n >= 0) {
    letters = String.fromCharCode((n % 26) + 65) + letters;
    n = Math.floor(n / 26) - 1;
  }
  return letters;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function canonicalizeRoleName(raw: string): string | null {
  const n = normalizeText(raw).replace(/\s*#?\d+\s*$/, '').trim();
  if (!n) return null;

  if (
    n === 'vocal' ||
    n === 'vocais' ||
    n === 'voz' ||
    n === 'vozes' ||
    n === 'back' ||
    n === 'backing' ||
    n === 'backing vocal' ||
    n === 'back vocal' ||
    n === 'cantor' ||
    n === 'cantores' ||
    n === 'soprano' ||
    n === 'contralto' ||
    n === 'tenor' ||
    n.startsWith('vocal ') ||
    n.startsWith('voz ') ||
    n.startsWith('back ')
  ) {
    return 'Vocal';
  }
  if (n === 'violao' || n === 'violoes' || n.startsWith('violao ')) {
    return 'Violão';
  }
  if (
    n === 'guitarra' ||
    n === 'guita' ||
    n === 'guitarra base' ||
    n === 'guitarra solo' ||
    n.startsWith('guitarra ')
  ) {
    return 'Guitarra';
  }
  if (n === 'baixo' || n === 'contrabaixo' || n === 'bass') {
    return 'Baixo';
  }
  if (
    n === 'teclado' ||
    n === 'piano' ||
    n === 'keys' ||
    n === 'synth' ||
    n === 'sintetizador' ||
    n.startsWith('teclado ')
  ) {
    return 'Teclado';
  }
  if (n === 'bateria' || n === 'batera' || n === 'drums') {
    return 'Bateria';
  }
  if (n === 'sax' || n === 'saxofone') {
    return 'Sax';
  }
  if (n === 'trompete' || n === 'metais' || n === 'trombone') {
    return 'Trompete';
  }
  if (n === 'percussao' || n === 'cajon' || n === 'percuteria') {
    return 'Percussão';
  }
  if (
    n === 'som' ||
    n === 'mesa' ||
    n === 'som / mesa' ||
    n === 'som/mesa' ||
    n === 'audio' ||
    n === 'tecnico de som' ||
    n === 'tecnico' ||
    n === 'mesa de som' ||
    n === 'sonoplastia'
  ) {
    return 'Som / Mesa';
  }
  if (
    n === 'projecao' ||
    n === 'datashow' ||
    n === 'letras' ||
    n === 'midia' ||
    n === 'telao' ||
    n === 'slides' ||
    n === 'transmissao'
  ) {
    return 'Projeção';
  }

  return null;
}

function mapHeaderToMappingKey(header: string): ColumnMappingKey {
  const n = normalizeText(header);
  if (!n) return 'ignore';

  if (
    n === 'data' ||
    n === 'data do culto' ||
    n === 'dia' ||
    n === 'data culto' ||
    n === 'data evento' ||
    n === 'data/hora' ||
    n === 'data e hora'
  ) {
    return 'date';
  }
  if (
    n === 'hora' ||
    n === 'horario' ||
    n === 'horario do culto' ||
    n === 'hora culto' ||
    n === 'hora do culto'
  ) {
    return 'time';
  }
  if (
    n === 'culto' ||
    n === 'evento' ||
    n === 'titulo' ||
    n === 'culto / evento' ||
    n === 'culto/evento' ||
    n === 'nome do culto' ||
    n === 'programacao' ||
    n === 'celebracao'
  ) {
    return 'title';
  }
  if (
    n === 'ministro' ||
    n === 'ministro de louvor' ||
    n === 'dirigente' ||
    n === 'lider' ||
    n === 'lider de louvor' ||
    n === 'ministracao'
  ) {
    return 'minister';
  }
  if (n === 'status' || n === 'situacao') {
    return 'status';
  }
  if (n === 'ensaio' || n === 'data e hora ensaio' || n === 'ensaio geral') {
    return 'rehearsal';
  }
  if (n === 'data ensaio' || n === 'data do ensaio') {
    return 'rehearsalDate';
  }
  if (
    n === 'hora ensaio' ||
    n === 'horario ensaio' ||
    n === 'horario do ensaio' ||
    n === 'hora do ensaio'
  ) {
    return 'rehearsalTime';
  }
  if (
    n === 'equipe' ||
    n === 'integrantes' ||
    n === 'equipe escalada' ||
    n === 'musicos' ||
    n === 'banda' ||
    n === 'escalados'
  ) {
    return 'assignments';
  }
  if (
    n === 'musicas' ||
    n === 'musica' ||
    n === 'repertorio' ||
    n === 'louvores' ||
    n === 'cancoes' ||
    n === 'setlist'
  ) {
    return 'songs';
  }
  if (
    n === 'obs' ||
    n === 'obs.' ||
    n === 'observacao' ||
    n === 'observacoes' ||
    n === 'notas' ||
    n === 'avisos' ||
    n === 'detalhes'
  ) {
    return 'notes';
  }

  const role = canonicalizeRoleName(header);
  if (role) return `role:${role}`;

  return 'ignore';
}

function parseExcelSerialDate(
  serial: number
): { date: string; time: string } | null {
  if (!Number.isFinite(serial) || serial < 20000 || serial > 100000) {
    return null;
  }
  try {
    const parsed = XLSX.SSF.parse_date_code(serial);
    if (!parsed || !parsed.y || !parsed.m || !parsed.d) return null;
    const date = `${String(parsed.y).padStart(4, '0')}-${String(
      parsed.m
    ).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    const frac = serial - Math.floor(serial);
    let time = '';
    if (frac > 0.0005) {
      time = `${String(parsed.H).padStart(2, '0')}:${String(parsed.M).padStart(
        2,
        '0'
      )}`;
    }
    return { date, time };
  } catch {
    return null;
  }
}

function parseExcelSerialTime(serial: number): string {
  if (!Number.isFinite(serial)) return '';
  const frac = serial >= 1 ? serial - Math.floor(serial) : serial;
  if (frac < 0 || frac >= 1) return '';
  if (serial >= 1 && frac < 0.0005) return '';
  const totalMinutes = Math.round(frac * 24 * 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function parseFlexibleDate(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  // YYYY-MM-DD
  const isoMatch = /\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/.exec(s);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(
        2,
        '0'
      )}`;
    }
  }

  // DD/MM/YYYY or DD/MM/YY or DD/MM
  const brMatch = /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/.exec(s);
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]);
    let year = brMatch[3] ? Number(brMatch[3]) : new Date().getFullYear();
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(
        2,
        '0'
      )}`;
    }
  }

  // Portuguese text dates like "05 de janeiro de 2026" or "12/jan" or "12 jan 2026"
  const norm = normalizeText(s);
  const ptMonthMatch =
    /\b(\d{1,2})\s*(?:de\s+|[/.-])?\s*([a-z]{3,10})(?:\s*(?:de\s+|[/.-])?\s*(\d{2,4}))?\b/.exec(
      norm
    );
  if (ptMonthMatch) {
    const day = Number(ptMonthMatch[1]);
    const month = MONTH_NAME_TO_NUM[ptMonthMatch[2]];
    let year = ptMonthMatch[3]
      ? Number(ptMonthMatch[3])
      : new Date().getFullYear();
    if (year < 100) year += 2000;
    if (month && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(
        2,
        '0'
      )}`;
    }
  }

  return null;
}

function parseFlexibleTime(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  const match = /\b(\d{1,2})(?::(\d{2})|h(\d{2})?)\b/i.exec(s);
  if (!match) return '';
  const hh = Number(match[1]);
  const mm = Number(match[2] ?? match[3] ?? '0');
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return '';
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function parseCellDateAndTime(cell: unknown): { date: string; time: string } {
  if (cell === null || cell === undefined || cell === '') {
    return { date: '', time: '' };
  }
  if (typeof cell === 'number') {
    const serial = parseExcelSerialDate(cell);
    if (serial) return serial;
    return { date: '', time: '' };
  }
  if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
    const y = cell.getFullYear();
    const m = cell.getMonth() + 1;
    const d = cell.getDate();
    const hh = cell.getHours();
    const mm = cell.getMinutes();
    return {
      date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      time:
        hh > 0 || mm > 0
          ? `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
          : '',
    };
  }
  const str = String(cell).trim();
  return {
    date: parseFlexibleDate(str) || '',
    time: parseFlexibleTime(str),
  };
}

function parseCellTime(cell: unknown): string {
  if (cell === null || cell === undefined || cell === '') return '';
  if (typeof cell === 'number') {
    if (cell >= 0 && cell < 1) {
      return parseExcelSerialTime(cell);
    }
    if (cell >= 20000 && cell < 100000) {
      return parseExcelSerialTime(cell);
    }
    // Plain hour integer like 19 -> 19:00
    if (Number.isInteger(cell) && cell >= 0 && cell <= 23) {
      return `${String(cell).padStart(2, '0')}:00`;
    }
    return '';
  }
  if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
    return `${String(cell.getHours()).padStart(2, '0')}:${String(
      cell.getMinutes()
    ).padStart(2, '0')}`;
  }
  return parseFlexibleTime(String(cell));
}

function cellToDisplayString(cell: unknown): string {
  if (cell === null || cell === undefined || cell === '') return '';
  if (typeof cell === 'number') {
    if (cell > 20000 && cell < 100000) {
      const parsed = parseExcelSerialDate(cell);
      if (parsed) {
        const [y, m, d] = parsed.date.split('-');
        return parsed.time
          ? `${d}/${m}/${y} ${parsed.time}`
          : `${d}/${m}/${y}`;
      }
    }
    if (cell > 0 && cell < 1) {
      const t = parseExcelSerialTime(cell);
      if (t) return t;
    }
    return String(cell);
  }
  if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
    const d = String(cell.getDate()).padStart(2, '0');
    const m = String(cell.getMonth() + 1).padStart(2, '0');
    const y = cell.getFullYear();
    return `${d}/${m}/${y}`;
  }
  return String(cell).trim();
}

function parseStatusValue(raw: string, fallback: ScheduleStatus): ScheduleStatus {
  const n = normalizeText(raw);
  if (!n) return fallback;
  if (n.includes('rascunho') || n.includes('pendente')) return 'Rascunho';
  if (
    n.includes('concluid') ||
    n.includes('finaliz') ||
    n.includes('realizada')
  ) {
    return 'Concluída';
  }
  if (n.includes('public') || n.includes('confirm')) return 'Publicada';
  return fallback;
}

function matchMemberByName(
  rawName: string,
  members: MinistryMember[]
): { memberId?: string; memberName: string } {
  const clean = rawName.trim();
  if (!clean) return { memberName: '' };
  const target = normalizeText(clean);

  const exact = members.find((m) => normalizeText(m.name) === target);
  if (exact) return { memberId: exact.id, memberName: exact.name };

  const firstNameMatches = members.filter(
    (m) => normalizeText(m.name.split(/\s+/)[0] || '') === target
  );
  if (firstNameMatches.length === 1) {
    return {
      memberId: firstNameMatches[0].id,
      memberName: firstNameMatches[0].name,
    };
  }

  return { memberName: clean.slice(0, 150) };
}

function parseRoleColumnCell(
  role: string,
  rawCell: string,
  members: MinistryMember[]
): ScheduleAssignment[] {
  const cell = rawCell.trim();
  const norm = normalizeText(cell);
  if (
    !cell ||
    cell === '-' ||
    cell === '—' ||
    norm === 'nenhum' ||
    norm === 'n/a' ||
    norm === 'sem'
  ) {
    return [];
  }
  const names = cell
    .split(/[,/+&\n;]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  return names.map((name) => {
    const matched = matchMemberByName(name, members);
    return {
      role,
      ...(matched.memberId ? { memberId: matched.memberId } : {}),
      memberName: matched.memberName,
    };
  });
}

function parseAssignmentsBlock(
  rawCell: string,
  members: MinistryMember[]
): ScheduleAssignment[] {
  const cell = rawCell.trim();
  if (!cell) return [];

  const segments = cell
    .split(/[|/\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const results: ScheduleAssignment[] = [];

  for (const seg of segments) {
    const colonIdx = seg.indexOf(':');
    if (colonIdx > 0) {
      const rolePart = seg.slice(0, colonIdx).trim();
      const peoplePart = seg.slice(colonIdx + 1).trim();
      const canonicalRole =
        canonicalizeRoleName(rolePart) || rolePart.slice(0, 40);
      if (canonicalRole && peoplePart) {
        results.push(...parseRoleColumnCell(canonicalRole, peoplePart, members));
      }
    } else {
      const people = seg
        .split(/[,+&]+/)
        .map((p) => p.trim())
        .filter(Boolean);
      for (const person of people) {
        const matched = matchMemberByName(person, members);
        const foundMember = matched.memberId
          ? members.find((m) => m.id === matched.memberId)
          : undefined;
        const inferredRole = foundMember?.primaryRoles?.[0] || 'Vocal';
        if (matched.memberName) {
          results.push({
            role: inferredRole,
            ...(matched.memberId ? { memberId: matched.memberId } : {}),
            memberName: matched.memberName,
          });
        }
      }
    }
  }

  return results;
}

function parseSongsBlock(
  rawCell: string,
  repertoireSongs: RepertoireSong[]
): ScheduleSongItem[] {
  const cell = rawCell.trim();
  if (!cell || cell === '-' || cell === '—') return [];

  const parts = cell
    .split(/[,/|\n;]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const results: ScheduleSongItem[] = [];

  for (const part of parts) {
    let rawTitle = part.replace(/^\d+[.)\-]\s*/, '').trim();
    let keyOverride = '';

    const parenMatch = /^(.*?)\s*\(\s*([A-Ga-g][#b]?m?)\s*\)\s*$/.exec(
      rawTitle
    );
    if (parenMatch) {
      rawTitle = parenMatch[1].trim();
      keyOverride = parenMatch[2].trim();
    } else {
      const dashKeyMatch =
        /^(.*?)(?:\s*-\s*|\s+tom\s+)([A-Ga-g][#b]?m?)\s*$/i.exec(rawTitle);
      if (dashKeyMatch && dashKeyMatch[1].trim().length > 1) {
        rawTitle = dashKeyMatch[1].trim();
        keyOverride = dashKeyMatch[2].trim();
      }
    }

    if (!rawTitle) continue;
    if (keyOverride) {
      keyOverride =
        keyOverride.charAt(0).toUpperCase() + keyOverride.slice(1);
    }

    const normTitle = normalizeText(rawTitle);
    const matchedSong = repertoireSongs.find(
      (s) => normalizeText(s.title) === normTitle
    );

    if (matchedSong) {
      const finalKey = keyOverride || matchedSong.musicalKey || '';
      results.push({
        songId: matchedSong.id,
        title: matchedSong.title.slice(0, 200),
        ...(matchedSong.artist
          ? { artist: matchedSong.artist.slice(0, 150) }
          : {}),
        ...(finalKey ? { musicalKey: finalKey.slice(0, 20) } : {}),
        ...(matchedSong.bpm !== undefined && matchedSong.bpm !== null
          ? { bpm: matchedSong.bpm }
          : {}),
      });
    } else {
      results.push({
        title: rawTitle.slice(0, 200),
        ...(keyOverride ? { musicalKey: keyOverride.slice(0, 20) } : {}),
      });
    }
  }

  return results;
}

function getDefaultTitleForDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return 'Culto';
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const weekday = WEEKDAYS_PT[d.getDay()];
  return weekday ? `Culto de ${weekday}` : 'Culto';
}

function formatDateChip(isoDate: string): { day: string; monthShort: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return { day: '--', monthShort: '---' };
  const monthIdx = Number(match[2]) - 1;
  return {
    day: match[3],
    monthShort: SHORT_MONTHS_PT[monthIdx] || '---',
  };
}

function isRowEmpty(row: unknown[]): boolean {
  return !row.some((cell) => {
    if (cell === null || cell === undefined) return false;
    return String(cell).trim().length > 0;
  });
}

function detectSuggestedHeaderRow(matrix: unknown[][]): number {
  let bestRowIdx = -1;
  let bestScore = 0;

  const limit = Math.min(matrix.length, 12);
  for (let r = 0; r < limit; r += 1) {
    const row = matrix[r];
    if (!row || isRowEmpty(row)) continue;

    // Skip rows that already look like data rows containing dates
    const hasDateValue = row.some((cell) => {
      if (typeof cell === 'number' && cell > 20000 && cell < 100000) return true;
      if (cell instanceof Date) return true;
      if (typeof cell === 'string' && parseFlexibleDate(cell)) return true;
      return false;
    });
    if (hasDateValue) continue;

    let score = 0;
    for (const cell of row) {
      if (typeof cell !== 'string') continue;
      const mapped = mapHeaderToMappingKey(cell);
      if (mapped !== 'ignore') score += 1;
    }

    if (score > bestScore) {
      bestScore = score;
      bestRowIdx = r;
    }
  }

  if (bestScore >= 2) return bestRowIdx;

  // Fallback: if first non-empty row has multiple non-date text strings, assume it is the header
  for (let r = 0; r < Math.min(matrix.length, 5); r += 1) {
    const row = matrix[r];
    if (!row || isRowEmpty(row)) continue;
    const hasDateValue = row.some((cell) => {
      if (typeof cell === 'number' && cell > 20000 && cell < 100000) return true;
      if (typeof cell === 'string' && parseFlexibleDate(cell)) return true;
      return false;
    });
    const textCells = row.filter(
      (c) => typeof c === 'string' && c.trim().length > 0
    ).length;
    if (!hasDateValue && textCells >= 2) {
      return r;
    }
    break;
  }

  return -1;
}

function inferColumnMappings(
  matrix: unknown[][],
  headerRowIndex: number,
  columnCount: number
): ColumnMappingKey[] {
  const mappings: ColumnMappingKey[] = Array.from(
    { length: columnCount },
    () => 'ignore'
  );

  if (headerRowIndex >= 0 && matrix[headerRowIndex]) {
    const headerRow = matrix[headerRowIndex];
    for (let c = 0; c < columnCount; c += 1) {
      const label = cellToDisplayString(headerRow[c]);
      mappings[c] = mapHeaderToMappingKey(label);
    }
    return mappings;
  }

  // No header row: infer from data types in the first few rows
  const sampleRows = matrix
    .filter((row) => !isRowEmpty(row))
    .slice(0, 8);
  const used = new Set<ColumnMappingKey>();

  for (let c = 0; c < columnCount; c += 1) {
    const values = sampleRows.map((r) => r[c]).filter((v) => v !== '' && v !== null && v !== undefined);
    if (values.length === 0) continue;

    const dateHits = values.filter((v) => Boolean(parseCellDateAndTime(v).date)).length;
    const timeHits = values.filter(
      (v) => !parseCellDateAndTime(v).date && Boolean(parseCellTime(v))
    ).length;

    if (dateHits >= Math.ceil(values.length * 0.5) && !used.has('date')) {
      mappings[c] = 'date';
      used.add('date');
      continue;
    }
    if (timeHits >= Math.ceil(values.length * 0.5) && !used.has('time')) {
      mappings[c] = 'time';
      used.add('time');
      continue;
    }
  }

  // Fill remaining positional defaults after date/time
  const fallbackOrder: ColumnMappingKey[] = [
    'title',
    'minister',
    'assignments',
    'songs',
    'rehearsal',
    'notes',
  ];
  let orderIdx = 0;
  for (let c = 0; c < columnCount; c += 1) {
    if (mappings[c] !== 'ignore') continue;
    while (orderIdx < fallbackOrder.length && used.has(fallbackOrder[orderIdx])) {
      orderIdx += 1;
    }
    if (orderIdx < fallbackOrder.length) {
      mappings[c] = fallbackOrder[orderIdx];
      used.add(fallbackOrder[orderIdx]);
      orderIdx += 1;
    }
  }

  return mappings;
}

function parseExcelWorkbook(file: File, buffer: ArrayBuffer): LoadedExcelFile {
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const sheets: ParsedSheetGrid[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: true,
      defval: '',
    });

    // Normalize row lengths & clone so we can safely expand vertical merged cells
    let columnCount = 0;
    for (const row of rawMatrix) {
      if (Array.isArray(row) && row.length > columnCount) {
        columnCount = row.length;
      }
    }

    if (columnCount === 0 || rawMatrix.length === 0) continue;

    const matrix: unknown[][] = rawMatrix.map((row) => {
      const padded = new Array<unknown>(columnCount).fill('');
      if (Array.isArray(row)) {
        for (let c = 0; c < row.length; c += 1) {
          padded[c] = row[c] ?? '';
        }
      }
      return padded;
    });

    // Propagate vertical single-column merges (e.g. merged Date cell across Morning & Evening services)
    const merges = sheet['!merges'] || [];
    for (const merge of merges) {
      if (merge.s.c === merge.e.c && merge.e.r > merge.s.r) {
        const topVal = matrix[merge.s.r]?.[merge.s.c];
        if (topVal !== undefined && topVal !== null && String(topVal).trim() !== '') {
          for (let r = merge.s.r + 1; r <= merge.e.r && r < matrix.length; r += 1) {
            if (!String(matrix[r][merge.s.c] ?? '').trim()) {
              matrix[r][merge.s.c] = topVal;
            }
          }
        }
      }
    }

    // Trim completely empty trailing columns
    while (columnCount > 0) {
      const colHasData = matrix.some(
        (row) => String(row[columnCount - 1] ?? '').trim().length > 0
      );
      if (colHasData) break;
      columnCount -= 1;
    }

    if (columnCount === 0) continue;
    const trimmedMatrix = matrix.map((row) => row.slice(0, columnCount));
    const suggestedHeaderRowIndex = detectSuggestedHeaderRow(trimmedMatrix);

    sheets.push({
      sheetName,
      matrix: trimmedMatrix,
      suggestedHeaderRowIndex,
      columnCount,
    });
  }

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    sheets,
  };
}

function buildRowsFromMappedMatrix(
  matrix: unknown[][],
  headerRowIndex: number,
  columnMappings: ColumnMappingKey[],
  defaultStatus: ScheduleStatus,
  members: MinistryMember[],
  repertoireSongs: RepertoireSong[]
): ParsedBatchRow[] {
  const startIdx = headerRowIndex >= 0 ? headerRowIndex + 1 : 0;
  const rows: ParsedBatchRow[] = [];

  for (let r = startIdx; r < matrix.length; r += 1) {
    const rawRow = matrix[r];
    if (!rawRow || isRowEmpty(rawRow)) continue;

    let date = '';
    let time = '';
    let title = '';
    let ministerRaw = '';
    let statusRaw = '';
    let rehearsalDate = '';
    let rehearsalTime = '';
    let notes = '';
    const assignments: ScheduleAssignment[] = [];
    const songs: ScheduleSongItem[] = [];

    for (let c = 0; c < columnMappings.length; c += 1) {
      const mapping = columnMappings[c];
      if (!mapping || mapping === 'ignore') continue;
      const cell = rawRow[c];
      if (cell === null || cell === undefined || String(cell).trim() === '') {
        continue;
      }

      if (mapping === 'date') {
        const parsed = parseCellDateAndTime(cell);
        if (parsed.date) date = parsed.date;
        if (!time && parsed.time) time = parsed.time;
      } else if (mapping === 'time') {
        const parsedTime = parseCellTime(cell);
        if (parsedTime) time = parsedTime;
      } else if (mapping === 'title') {
        title = cellToDisplayString(cell);
      } else if (mapping === 'minister') {
        ministerRaw = cellToDisplayString(cell);
      } else if (mapping === 'status') {
        statusRaw = cellToDisplayString(cell);
      } else if (mapping === 'rehearsal') {
        const parsed = parseCellDateAndTime(cell);
        const parsedTime = parsed.time || parseCellTime(cell);
        if (parsed.date) rehearsalDate = parsed.date;
        if (parsedTime) rehearsalTime = parsedTime;
      } else if (mapping === 'rehearsalDate') {
        const parsed = parseCellDateAndTime(cell);
        if (parsed.date) rehearsalDate = parsed.date;
      } else if (mapping === 'rehearsalTime') {
        const parsedTime = parseCellTime(cell);
        if (parsedTime) rehearsalTime = parsedTime;
      } else if (mapping === 'assignments') {
        assignments.push(
          ...parseAssignmentsBlock(cellToDisplayString(cell), members)
        );
      } else if (mapping === 'songs') {
        songs.push(
          ...parseSongsBlock(cellToDisplayString(cell), repertoireSongs)
        );
      } else if (mapping === 'notes') {
        const txt = cellToDisplayString(cell);
        if (txt) notes = notes ? `${notes}\n${txt}` : txt;
      } else if (mapping.startsWith('role:')) {
        const role = mapping.slice(5);
        assignments.push(
          ...parseRoleColumnCell(role, cellToDisplayString(cell), members)
        );
      }
    }

    const rawLineSummary = rawRow
      .map((cell) => cellToDisplayString(cell))
      .filter(Boolean)
      .join(' | ');

    if (!date) {
      rows.push({
        rowKey: `excel-row-${r + 1}`,
        lineNumber: r + 1,
        rawLine: rawLineSummary,
        error:
          'Data não encontrada nesta linha (verifique se a coluna "Data do culto" está mapeada corretamente).',
      });
      continue;
    }

    const finalTitle = (title.trim() || getDefaultTitleForDate(date)).slice(
      0,
      200
    );
    const matchedMinister = ministerRaw
      ? matchMemberByName(ministerRaw, members)
      : { memberName: '' };

    const dedupAssignments: ScheduleAssignment[] = [];
    for (const a of assignments) {
      if (!a.memberName) continue;
      const exists = dedupAssignments.some(
        (d) =>
          d.role === a.role &&
          normalizeText(d.memberName) === normalizeText(a.memberName)
      );
      if (!exists && dedupAssignments.length < 30) {
        dedupAssignments.push(a);
      }
    }

    rows.push({
      rowKey: `excel-row-${r + 1}`,
      lineNumber: r + 1,
      rawLine: rawLineSummary,
      schedule: {
        title: finalTitle,
        date: date.slice(0, 20),
        ...(time ? { time: time.slice(0, 10) } : {}),
        ...(rehearsalDate ? { rehearsalDate: rehearsalDate.slice(0, 20) } : {}),
        ...(rehearsalTime ? { rehearsalTime: rehearsalTime.slice(0, 10) } : {}),
        status: parseStatusValue(statusRaw, defaultStatus),
        ...(matchedMinister.memberId
          ? { ministerId: matchedMinister.memberId.slice(0, 128) }
          : {}),
        ...(matchedMinister.memberName
          ? { ministerName: matchedMinister.memberName.slice(0, 150) }
          : {}),
        assignments: dedupAssignments,
        songs: songs.slice(0, 25),
        ...(notes.trim() ? { notes: notes.trim().slice(0, 1500) } : {}),
      },
    });
  }

  return rows;
}

function detectDelimiter(lines: string[]): '\t' | ';' | '|' {
  const sample = lines.slice(0, 5);
  const tabScore = sample.reduce(
    (acc, l) => acc + (l.split('\t').length - 1),
    0
  );
  if (tabScore > 0) return '\t';
  const semiScore = sample.reduce(
    (acc, l) => acc + (l.split(';').length - 1),
    0
  );
  if (semiScore > 0) return ';';
  const pipeScore = sample.reduce(
    (acc, l) => acc + (l.split('|').length - 1),
    0
  );
  if (pipeScore > 0) return '|';
  return ';';
}

function parseBatchScheduleText(
  rawText: string,
  defaultStatus: ScheduleStatus,
  members: MinistryMember[],
  repertoireSongs: RepertoireSong[]
): { rows: ParsedBatchRow[]; detectedHeaderColumns: boolean } {
  const rawLines = rawText
    .split(/\r?\n/)
    .map((line, idx) => ({ text: line.trim(), lineNumber: idx + 1 }))
    .filter((item) => item.text.length > 0);

  if (rawLines.length === 0) {
    return { rows: [], detectedHeaderColumns: false };
  }

  const delimiter = detectDelimiter(rawLines.map((l) => l.text));
  const firstCols = rawLines[0].text.split(delimiter).map((c) => c.trim());
  const mappedHeader = firstCols.map(mapHeaderToMappingKey);
  const recognizedHeaders = mappedHeader.filter((k) => k !== 'ignore').length;
  const hasHeaderRow =
    recognizedHeaders >= 2 &&
    !parseFlexibleDate(firstCols[0] || '') &&
    !parseFlexibleDate(firstCols[1] || '');

  if (hasHeaderRow) {
    const matrix: unknown[][] = rawLines.map((l) =>
      l.text.split(delimiter).map((c) => c.trim())
    );
    return {
      rows: buildRowsFromMappedMatrix(
        matrix,
        0,
        mappedHeader,
        defaultStatus,
        members,
        repertoireSongs
      ),
      detectedHeaderColumns: true,
    };
  }

  const rows: ParsedBatchRow[] = [];

  for (const lineItem of rawLines) {
    const cols = lineItem.text.split(delimiter).map((c) => c.trim());
    let date = '';
    let time = '';
    let title = '';
    let ministerRaw = '';
    let rehearsalDate = '';
    let rehearsalTime = '';
    let notes = '';
    const assignments: ScheduleAssignment[] = [];
    const songs: ScheduleSongItem[] = [];

    let cursor = 0;
    const c0Date = parseFlexibleDate(cols[0] || '');
    const c1Date = parseFlexibleDate(cols[1] || '');

    if (c0Date) {
      date = c0Date;
      const embeddedTime = parseFlexibleTime(cols[0] || '');
      if (embeddedTime) time = embeddedTime;
      cursor = 1;

      const nextTime = parseFlexibleTime(cols[cursor] || '');
      if (nextTime && (cols[cursor] || '').length <= 8) {
        time = nextTime;
        cursor += 1;
      }
      title = cols[cursor] || '';
      cursor += 1;
    } else if (c1Date) {
      title = cols[0] || '';
      date = c1Date;
      const embeddedTime = parseFlexibleTime(cols[1] || '');
      if (embeddedTime) time = embeddedTime;
      cursor = 2;

      const nextTime = parseFlexibleTime(cols[cursor] || '');
      if (nextTime && (cols[cursor] || '').length <= 8) {
        time = nextTime;
        cursor += 1;
      }
    } else {
      const dateIdx = cols.findIndex((c) => Boolean(parseFlexibleDate(c)));
      if (dateIdx >= 0) {
        date = parseFlexibleDate(cols[dateIdx]) || '';
        title = cols[0] && dateIdx !== 0 ? cols[0] : '';
        cursor = dateIdx + 1;
      }
    }

    ministerRaw = cols[cursor] || '';
    const equipeRaw = cols[cursor + 1] || '';
    const musicasRaw = cols[cursor + 2] || '';
    const ensaioRaw = cols[cursor + 3] || '';
    const obsRaw = cols[cursor + 4] || '';

    if (equipeRaw) {
      assignments.push(...parseAssignmentsBlock(equipeRaw, members));
    }
    if (musicasRaw) {
      songs.push(...parseSongsBlock(musicasRaw, repertoireSongs));
    }
    if (ensaioRaw) {
      const rDate = parseFlexibleDate(ensaioRaw);
      const rTime = parseFlexibleTime(ensaioRaw);
      if (rDate) rehearsalDate = rDate;
      if (rTime) rehearsalTime = rTime;
      if (!rDate && !rTime) {
        notes = ensaioRaw;
      }
    }
    if (obsRaw) {
      notes = notes ? `${notes}\n${obsRaw}` : obsRaw;
    }

    if (!date) {
      rows.push({
        rowKey: `line-${lineItem.lineNumber}`,
        lineNumber: lineItem.lineNumber,
        rawLine: lineItem.text,
        error: 'Data não reconhecida (use DD/MM/AAAA ou AAAA-MM-DD).',
      });
      continue;
    }

    const finalTitle = (title.trim() || getDefaultTitleForDate(date)).slice(
      0,
      200
    );
    const matchedMinister = ministerRaw
      ? matchMemberByName(ministerRaw, members)
      : { memberName: '' };

    const dedupAssignments: ScheduleAssignment[] = [];
    for (const a of assignments) {
      if (!a.memberName) continue;
      const exists = dedupAssignments.some(
        (d) =>
          d.role === a.role &&
          normalizeText(d.memberName) === normalizeText(a.memberName)
      );
      if (!exists && dedupAssignments.length < 30) {
        dedupAssignments.push(a);
      }
    }

    rows.push({
      rowKey: `line-${lineItem.lineNumber}`,
      lineNumber: lineItem.lineNumber,
      rawLine: lineItem.text,
      schedule: {
        title: finalTitle,
        date: date.slice(0, 20),
        ...(time ? { time: time.slice(0, 10) } : {}),
        ...(rehearsalDate ? { rehearsalDate: rehearsalDate.slice(0, 20) } : {}),
        ...(rehearsalTime ? { rehearsalTime: rehearsalTime.slice(0, 10) } : {}),
        status: defaultStatus,
        ...(matchedMinister.memberId
          ? { ministerId: matchedMinister.memberId.slice(0, 128) }
          : {}),
        ...(matchedMinister.memberName
          ? { ministerName: matchedMinister.memberName.slice(0, 150) }
          : {}),
        assignments: dedupAssignments,
        songs: songs.slice(0, 25),
        ...(notes.trim() ? { notes: notes.trim().slice(0, 1500) } : {}),
      },
    });
  }

  return { rows, detectedHeaderColumns: false };
}

function downloadExcelTemplate() {
  const rows = [
    [
      'Data',
      'Horário',
      'Culto',
      'Ministro',
      'Vocal',
      'Violão',
      'Guitarra',
      'Baixo',
      'Teclado',
      'Bateria',
      'Som / Mesa',
      'Projeção',
      'Músicas',
      'Ensaio',
      'Observações',
    ],
    [
      '05/01/2026',
      '19:00',
      'Culto de Domingo — Noite',
      'João',
      'Maria, Ana',
      'Lucas',
      'Mateus',
      'Marcos',
      'Pedro',
      'Carlos',
      'Rafael',
      'Bianca',
      'Bondade de Deus (G), Santo Pra Sempre (A)',
      '03/01/2026 19:30',
      'Passagem de som 18h',
    ],
    [
      '08/01/2026',
      '19:30',
      'Culto de Quarta',
      'Maria',
      'Ana',
      'João',
      '',
      'Marcos',
      'Pedro',
      '',
      'Rafael',
      '',
      'Quão Grande é o Meu Deus (A), A Ele a Glória (Em)',
      '',
      'Culto de oração',
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 13 },
    { wch: 9 },
    { wch: 26 },
    { wch: 15 },
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 38 },
    { wch: 18 },
    { wch: 26 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Escalas');
  XLSX.writeFile(wb, 'modelo-escalas-louvor.xlsx');
}

const SAMPLE_LINES = [
  '05/01/2026 ; 19:00 ; Culto de Domingo — Noite ; João ; Vocal: Maria, Ana / Violão: Lucas / Teclado: Pedro / Bateria: Carlos ; Bondade de Deus (G), Santo Pra Sempre (A) ; 03/01/2026 19:30 ; Passagem de som 18h',
  '08/01/2026 ; 19:30 ; Culto de Quarta ; Maria ; Vocal: Ana / Violão: João / Baixo: Marcos ; Quão Grande é o Meu Deus (A), A Ele a Glória (Em) ; ; Culto de oração',
].join('\n');

const SPREADSHEET_HEADER_TSV = [
  'Data',
  'Horário',
  'Culto',
  'Ministro',
  'Vocal',
  'Violão',
  'Guitarra',
  'Baixo',
  'Teclado',
  'Bateria',
  'Sax',
  'Trompete',
  'Músicas',
  'Ensaio',
  'Observações',
].join('\t');

export const BatchSchedulePasteModal: React.FC<
  BatchSchedulePasteModalProps
> = ({ isOpen, onClose, members, repertoireSongs, onImported }) => {
  const [mode, setMode] = useState<ImportMode>('excel');
  const [defaultStatus, setDefaultStatus] =
    useState<ScheduleStatus>('Publicada');
  const [excludedKeys, setExcludedKeys] = useState<Record<string, boolean>>({});
  const [isImporting, setIsImporting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Excel mode state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [loadedExcel, setLoadedExcel] = useState<LoadedExcelFile | null>(null);
  const [selectedSheetIndex, setSelectedSheetIndex] = useState(0);
  const [headerRowIndex, setHeaderRowIndex] = useState<number>(0);
  const [columnMappings, setColumnMappings] = useState<ColumnMappingKey[]>([]);
  const [isMapperExpanded, setIsMapperExpanded] = useState(true);

  // Text paste mode state
  const [rawText, setRawText] = useState('');
  const [copiedHeader, setCopiedHeader] = useState(false);

  const resetAllState = () => {
    setMode('excel');
    setRawText('');
    setLoadedExcel(null);
    setSelectedSheetIndex(0);
    setHeaderRowIndex(0);
    setColumnMappings([]);
    setIsMapperExpanded(true);
    setExcludedKeys({});
    setErrorText(null);
    setCopiedHeader(false);
    setIsDragging(false);
    setIsReadingFile(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  useEffect(() => {
    if (!isOpen) {
      resetAllState();
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isImporting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isImporting, onClose]);

  const activeSheet = loadedExcel?.sheets[selectedSheetIndex] || null;

  const applySheetSelection = (
    sheet: ParsedSheetGrid,
    customHeaderRow?: number
  ) => {
    const nextHeaderRow =
      customHeaderRow !== undefined
        ? customHeaderRow
        : sheet.suggestedHeaderRowIndex;
    setHeaderRowIndex(nextHeaderRow);
    setColumnMappings(
      inferColumnMappings(sheet.matrix, nextHeaderRow, sheet.columnCount)
    );
    setExcludedKeys({});
  };

  const handleSelectExcelFile = async (file: File | null | undefined) => {
    if (!file) return;
    setErrorText(null);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['xlsx', 'xls', 'csv', 'ods'].includes(ext)) {
      setErrorText(
        'Formato não suportado. Envie um arquivo Excel (.xlsx, .xls, .csv ou .ods).'
      );
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorText(
        'O arquivo excede o limite de 5 MB. Envie uma planilha menor.'
      );
      return;
    }

    setIsReadingFile(true);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseExcelWorkbook(file, buffer);
      if (parsed.sheets.length === 0) {
        setErrorText(
          'A planilha está vazia ou não contém colunas com dados legíveis.'
        );
        setLoadedExcel(null);
        return;
      }

      setLoadedExcel(parsed);
      setSelectedSheetIndex(0);
      applySheetSelection(parsed.sheets[0]);
      setIsMapperExpanded(true);
    } catch {
      setErrorText(
        'Não foi possível ler esta planilha. Verifique se o arquivo não está corrompido ou protegido por senha.'
      );
    } finally {
      setIsReadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSheetChange = (nextIdx: number) => {
    if (!loadedExcel) return;
    const sheet = loadedExcel.sheets[nextIdx];
    if (!sheet) return;
    setSelectedSheetIndex(nextIdx);
    applySheetSelection(sheet);
  };

  const handleHeaderRowChange = (nextHeaderRow: number) => {
    if (!activeSheet) return;
    applySheetSelection(activeSheet, nextHeaderRow);
  };

  const excelRows = useMemo(() => {
    if (!activeSheet) return [];
    return buildRowsFromMappedMatrix(
      activeSheet.matrix,
      headerRowIndex,
      columnMappings,
      defaultStatus,
      members,
      repertoireSongs
    );
  }, [
    activeSheet,
    headerRowIndex,
    columnMappings,
    defaultStatus,
    members,
    repertoireSongs,
  ]);

  const pasteParsed = useMemo(
    () =>
      parseBatchScheduleText(rawText, defaultStatus, members, repertoireSongs),
    [rawText, defaultStatus, members, repertoireSongs]
  );

  const activeRows = mode === 'excel' ? excelRows : pasteParsed.rows;

  const visibleRows = useMemo(
    () => activeRows.filter((r) => !excludedKeys[r.rowKey]),
    [activeRows, excludedKeys]
  );

  const validRows = useMemo(
    () => visibleRows.filter((r) => Boolean(r.schedule) && !r.error),
    [visibleRows]
  );

  const errorRows = useMemo(
    () => visibleRows.filter((r) => Boolean(r.error)),
    [visibleRows]
  );

  const mappedColumnsCount = useMemo(
    () => columnMappings.filter((m) => m !== 'ignore').length,
    [columnMappings]
  );

  const hasDateColumnMapped = useMemo(
    () => columnMappings.includes('date'),
    [columnMappings]
  );

  const columnPreviews = useMemo(() => {
    if (!activeSheet) return [];
    const startRow = headerRowIndex >= 0 ? headerRowIndex + 1 : 0;

    return Array.from({ length: activeSheet.columnCount }, (_, colIdx) => {
      const headerLabel =
        headerRowIndex >= 0
          ? cellToDisplayString(activeSheet.matrix[headerRowIndex]?.[colIdx])
          : '';
      let sampleValue = '';
      for (
        let r = startRow;
        r < Math.min(activeSheet.matrix.length, startRow + 15);
        r += 1
      ) {
        const txt = cellToDisplayString(activeSheet.matrix[r]?.[colIdx]);
        if (txt) {
          sampleValue = txt;
          break;
        }
      }

      return {
        colIdx,
        colLetter: getExcelColumnLetter(colIdx),
        headerLabel: headerLabel || `Coluna ${getExcelColumnLetter(colIdx)}`,
        sampleValue,
        mapping: columnMappings[colIdx] || 'ignore',
      };
    });
  }, [activeSheet, headerRowIndex, columnMappings]);

  const headerRowOptions = useMemo(() => {
    if (!activeSheet) return [];
    const opts: { value: number; label: string }[] = [
      { value: -1, label: 'Sem cabeçalho (dados já na Linha 1)' },
    ];
    const maxCheck = Math.min(activeSheet.matrix.length, 8);
    for (let r = 0; r < maxCheck; r += 1) {
      const row = activeSheet.matrix[r];
      if (!row || isRowEmpty(row)) continue;
      const preview = row
        .map((c) => cellToDisplayString(c))
        .filter(Boolean)
        .slice(0, 3)
        .join(', ');
      opts.push({
        value: r,
        label: `Linha ${r + 1}${preview ? ` (${preview.slice(0, 34)})` : ''}`,
      });
    }
    return opts;
  }, [activeSheet]);

  const handleCopySpreadsheetHeader = async () => {
    try {
      await navigator.clipboard.writeText(SPREADSHEET_HEADER_TSV);
      setCopiedHeader(true);
      window.setTimeout(() => setCopiedHeader(false), 2000);
    } catch {
      // Clipboard restricted
    }
  };

  const handleConfirmImport = async () => {
    if (validRows.length === 0 || isImporting) return;
    setIsImporting(true);
    setErrorText(null);

    try {
      const nowBase = Date.now();
      const nowIso = new Date(nowBase).toISOString();
      const created: MinistrySchedule[] = [];

      for (let i = 0; i < validRows.length; i += 1) {
        const draft = validRows[i].schedule;
        if (!draft) continue;

        const id = `sched_${nowBase}_${i}_${Math.floor(Math.random() * 1000)}`;
        const record: MinistrySchedule = {
          id,
          title: draft.title,
          date: draft.date,
          ...(draft.time ? { time: draft.time } : {}),
          ...(draft.rehearsalDate
            ? { rehearsalDate: draft.rehearsalDate }
            : {}),
          ...(draft.rehearsalTime
            ? { rehearsalTime: draft.rehearsalTime }
            : {}),
          status: draft.status,
          ...(draft.ministerId ? { ministerId: draft.ministerId } : {}),
          ...(draft.ministerName ? { ministerName: draft.ministerName } : {}),
          assignments: draft.assignments.slice(0, 30),
          songs: draft.songs.slice(0, 25),
          ...(draft.notes ? { notes: draft.notes } : {}),
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        await persistToFirestore('ministry_schedules', id, record);
        created.push(record);
      }

      onImported(created);
      onClose();
    } catch {
      setErrorText(
        'Não foi possível salvar todas as escalas em lote. Tente novamente.'
      );
    } finally {
      setIsImporting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={() => {
        if (!isImporting) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl my-auto bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4"
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileSpreadsheet className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold text-white truncate">
                Inclusão de Escalas em Lote
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Envie uma planilha Excel (.xlsx, .xls, .csv) para leitura e distribuição automática dos dados.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            title="Fechar"
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Alternador de modo + Situação padrão */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('excel');
                setExcludedKeys({});
                setErrorText(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === 'excel'
                  ? 'bg-cyan-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Planilha Excel
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('paste');
                setExcludedKeys({});
                setErrorText(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === 'paste'
                  ? 'bg-cyan-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Colar texto
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadExcelTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-emerald-300 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Baixar modelo Excel
            </button>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400 font-medium">
                Situação padrão:
              </span>
              <select
                value={defaultStatus}
                onChange={(e) =>
                  setDefaultStatus(e.target.value as ScheduleStatus)
                }
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                {SCHEDULE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Erro */}
        {errorText && (
          <div className="p-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2 bg-rose-500/10 border-rose-500/35 text-rose-300">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorText}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorText(null)}
              className="p-1 rounded-lg hover:bg-rose-500/15 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* MODO PLANILHA EXCEL */}
        {mode === 'excel' && (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.ods"
              onChange={(e) => handleSelectExcelFile(e.target.files?.[0])}
              className="hidden"
            />

            {!loadedExcel ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const droppedFile = e.dataTransfer.files?.[0];
                  void handleSelectExcelFile(droppedFile);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-all cursor-pointer ${
                  isDragging
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-slate-700 hover:border-cyan-500/60 bg-slate-950/70 hover:bg-slate-950'
                }`}
              >
                <div className="mx-auto w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center mb-3">
                  <Upload className="w-6 h-6 text-cyan-400" />
                </div>
                <p className="text-sm sm:text-base font-bold text-white">
                  {isReadingFile
                    ? 'Lendo planilha Excel...'
                    : 'Arraste sua planilha Excel aqui ou clique para selecionar'}
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-lg mx-auto">
                  Aceita arquivos <strong className="text-slate-300">.xlsx, .xls, .csv e .ods</strong> (até 5 MB). O sistema reconhece automaticamente colunas de{' '}
                  <strong className="text-slate-300">
                    Data, Horário, Culto, Ministro, Funções (Vocal, Violão, Bateria...), Músicas, Ensaio e Observações
                  </strong>{' '}
                  e permite ajustar qualquer coluna antes de importar.
                </p>
                <div className="mt-4">
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-colors">
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Escolher arquivo Excel
                  </span>
                </div>
              </div>
            ) : (
              <>
                {/* Barra do arquivo carregado + seleção de aba e linha de cabeçalho */}
                <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
                        <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-white truncate">
                          {loadedExcel.fileName}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatBytes(loadedExcel.fileSizeBytes)} •{' '}
                          {activeSheet?.columnCount || 0} colunas detectadas •{' '}
                          {mappedColumnsCount} distribuídas
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isImporting}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
                      Trocar arquivo
                    </button>
                  </div>

                  {/* Controles de aba e linha de cabeçalho */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800/80">
                    {loadedExcel.sheets.length > 1 && (
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-400">
                          Aba da planilha:
                        </label>
                        <select
                          value={selectedSheetIndex}
                          onChange={(e) =>
                            handleSheetChange(Number(e.target.value))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-cyan-500 cursor-pointer"
                        >
                          {loadedExcel.sheets.map((s, idx) => (
                            <option key={s.sheetName} value={idx}>
                              {s.sheetName}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div
                      className={`space-y-1 ${
                        loadedExcel.sheets.length <= 1 ? 'sm:col-span-2' : ''
                      }`}
                    >
                      <label className="block text-[11px] font-semibold text-slate-400">
                        Linha de cabeçalho (títulos das colunas):
                      </label>
                      <select
                        value={headerRowIndex}
                        onChange={(e) =>
                          handleHeaderRowChange(Number(e.target.value))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-cyan-500 cursor-pointer"
                      >
                        {headerRowOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Mapeamento / Distribuição de Colunas */}
                {activeSheet && columnPreviews.length > 0 && (
                  <div className="rounded-xl bg-slate-950/75 border border-slate-800 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setIsMapperExpanded((prev) => !prev)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-900/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Columns3 className="w-4 h-4 text-orange-400 shrink-0" />
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                          Distribuição das colunas
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[10.5px] font-bold tabular-nums">
                          {mappedColumnsCount}/{columnPreviews.length} mapeadas
                        </span>
                        {!hasDateColumnMapped && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10.5px] font-bold">
                            Selecione a coluna de Data
                          </span>
                        )}
                      </div>

                      {isMapperExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>

                    {isMapperExpanded && (
                      <div className="p-3 pt-1 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto">
                        {columnPreviews.map((col) => {
                          const isMapped = col.mapping !== 'ignore';
                          return (
                            <div
                              key={col.colIdx}
                              className={`rounded-lg p-2 border space-y-1.5 transition-colors ${
                                isMapped
                                  ? 'bg-slate-900/90 border-cyan-500/35'
                                  : 'bg-slate-950/60 border-slate-800/80 opacity-75'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-[11px] font-bold text-white truncate">
                                  <span className="text-orange-400 mr-1">
                                    {col.colLetter}
                                  </span>
                                  {col.headerLabel}
                                </span>
                              </div>

                              <p
                                className="text-[10.5px] text-slate-400 truncate"
                                title={col.sampleValue || 'Sem exemplo'}
                              >
                                Ex:{' '}
                                <span className="text-slate-300">
                                  {col.sampleValue || '—'}
                                </span>
                              </p>

                              <select
                                value={col.mapping}
                                onChange={(e) => {
                                  const nextVal = e.target
                                    .value as ColumnMappingKey;
                                  setColumnMappings((prev) =>
                                    prev.map((m, idx) =>
                                      idx === col.colIdx ? nextVal : m
                                    )
                                  );
                                  setExcludedKeys({});
                                }}
                                className={`w-full px-2 py-1 rounded-md text-[11px] font-semibold focus:outline-none cursor-pointer border ${
                                  isMapped
                                    ? 'bg-slate-950 border-cyan-500/40 text-cyan-200 focus:border-cyan-400'
                                    : 'bg-slate-950 border-slate-800 text-slate-400 focus:border-slate-600'
                                }`}
                              >
                                {MAPPING_SELECT_GROUPS.map((group) => (
                                  <optgroup
                                    key={group.label}
                                    label={group.label}
                                  >
                                    {group.options.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </optgroup>
                                ))}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* MODO COLAR TEXTO */}
        {mode === 'paste' && (
          <div className="space-y-3">
            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                  Formato aceito (1 escala por linha)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRawText(SAMPLE_LINES);
                      setExcludedKeys({});
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    Inserir exemplo
                  </button>
                  <button
                    type="button"
                    onClick={handleCopySpreadsheetHeader}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 transition-colors cursor-pointer"
                  >
                    {copiedHeader ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        Cabeçalho copiado
                      </>
                    ) : (
                      <>
                        <ClipboardCopy className="w-3 h-3 text-cyan-400" />
                        Copiar cabeçalho p/ planilha
                      </>
                    )}
                  </button>
                </div>
              </div>

              <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed font-mono bg-slate-900/90 border border-slate-800/80 rounded-lg px-2.5 py-1.5 overflow-x-auto whitespace-nowrap">
                Data ; Horário ; Culto ; Ministro ; Equipe (Função: Nome / ...) ; Músicas (Nome (Tom), ...) ; Ensaio ; Obs
              </p>
            </div>

            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setExcludedKeys({});
              }}
              placeholder={
                'Ex:\n05/01/2026 ; 19:00 ; Culto de Domingo ; João ; Vocal: Maria, Ana / Violão: Lucas / Bateria: Carlos ; Bondade de Deus (G), Santo Pra Sempre\n12/01/2026 ; 19:00 ; Culto de Domingo ; Maria ; Vocal: Ana / Teclado: Pedro ; Quão Grande é o Meu Deus (A)'
              }
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs font-mono leading-relaxed resize-y"
            />
          </div>
        )}

        {/* Pré-visualização em tempo real */}
        {visibleRows.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Pré-visualização distribuída
                </span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-bold tabular-nums">
                  {validRows.length}{' '}
                  {validRows.length === 1 ? 'escala pronta' : 'escalas prontas'}
                </span>
                {errorRows.length > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[11px] font-bold tabular-nums">
                    {errorRows.length}{' '}
                    {errorRows.length === 1 ? 'com aviso' : 'com avisos'}
                  </span>
                )}
              </div>

              {mode === 'paste' && pasteParsed.detectedHeaderColumns && (
                <span className="text-[11px] text-cyan-400 font-medium">
                  Colunas detectadas automaticamente
                </span>
              )}
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {visibleRows.map((row) => {
                if (row.error || !row.schedule) {
                  return (
                    <div
                      key={row.rowKey}
                      className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold text-rose-300 flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Linha {row.lineNumber}: {row.error}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate font-mono">
                          {row.rawLine}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setExcludedKeys((prev) => ({
                            ...prev,
                            [row.rowKey]: true,
                          }))
                        }
                        title="Ignorar linha"
                        className="p-1 text-slate-400 hover:text-rose-300 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }

                const sc = row.schedule;
                const chip = formatDateChip(sc.date);

                return (
                  <div
                    key={row.rowKey}
                    className="px-3 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 flex flex-col items-center justify-center shrink-0">
                          <span className="text-[9px] font-bold text-orange-400 leading-none">
                            {chip.monthShort}
                          </span>
                          <span className="text-sm font-extrabold text-white tabular-nums leading-tight">
                            {chip.day}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs sm:text-sm font-semibold text-white truncate">
                              {sc.title}
                            </span>
                            {sc.time && (
                              <span className="text-[11px] text-slate-400 tabular-nums">
                                • {sc.time}
                              </span>
                            )}
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-semibold">
                              {sc.status}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400 mt-0.5">
                            {sc.ministerName && (
                              <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                                <Crown className="w-3 h-3 text-amber-400" />
                                {sc.ministerName}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Users className="w-3 h-3 text-cyan-400" />
                              {sc.assignments.length}{' '}
                              {sc.assignments.length === 1
                                ? 'integrante'
                                : 'integrantes'}
                            </span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Music className="w-3 h-3 text-orange-400" />
                              {sc.songs.length}{' '}
                              {sc.songs.length === 1 ? 'música' : 'músicas'}
                            </span>
                            {sc.rehearsalDate && (
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <CalendarDays className="w-3 h-3 text-slate-400" />
                                Ensaio: {sc.rehearsalDate}
                                {sc.rehearsalTime ? ` ${sc.rehearsalTime}` : ''}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setExcludedKeys((prev) => ({
                            ...prev,
                            [row.rowKey]: true,
                          }))
                        }
                        title="Remover da importação"
                        className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {(sc.assignments.length > 0 || sc.songs.length > 0) && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-800/70">
                        {sc.assignments.map((a, idx) => (
                          <span
                            key={`${a.role}-${a.memberName}-${idx}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-[10.5px] text-slate-300"
                          >
                            <span className="text-orange-400 font-semibold">
                              {a.role}:
                            </span>
                            <span>{a.memberName}</span>
                          </span>
                        ))}
                        {sc.songs.map((s, idx) => (
                          <span
                            key={`${s.title}-${idx}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/25 text-[10.5px] text-cyan-200"
                          >
                            <Music className="w-2.5 h-2.5 text-cyan-400" />
                            <span>{s.title}</span>
                            {s.musicalKey && (
                              <span className="text-orange-300 font-bold">
                                ({s.musicalKey})
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Rodapé */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={() => {
              if (mode === 'excel') {
                setLoadedExcel(null);
                setColumnMappings([]);
                setExcludedKeys({});
                setErrorText(null);
              } else {
                setRawText('');
                setExcludedKeys({});
              }
            }}
            disabled={
              isImporting || (mode === 'excel' ? !loadedExcel : !rawText)
            }
            className="px-3 py-2 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40"
          >
            {mode === 'excel' ? 'Remover planilha' : 'Limpar texto'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isImporting}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={validRows.length === 0 || isImporting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
            >
              <ListPlus className="w-3.5 h-3.5" />
              {isImporting
                ? 'Importando...'
                : validRows.length > 0
                  ? `Importar ${validRows.length} ${
                      validRows.length === 1 ? 'escala' : 'escalas'
                    }`
                  : 'Importar escalas'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
