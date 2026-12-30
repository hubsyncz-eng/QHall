import React, { useEffect, useMemo, useState } from 'react';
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
  ClipboardCopy,
  Crown,
  FileSpreadsheet,
  ListPlus,
  Music,
  Sparkles,
  Trash2,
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

type ColumnKind =
  | { type: 'date' }
  | { type: 'time' }
  | { type: 'title' }
  | { type: 'minister' }
  | { type: 'status' }
  | { type: 'rehearsal' }
  | { type: 'rehearsalDate' }
  | { type: 'rehearsalTime' }
  | { type: 'assignments' }
  | { type: 'songs' }
  | { type: 'notes' }
  | { type: 'role'; role: string };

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

const SCHEDULE_STATUSES: ScheduleStatus[] = [
  'Publicada',
  'Rascunho',
  'Concluída',
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function canonicalizeRoleName(raw: string): string | null {
  const n = normalizeText(raw);
  if (!n) return null;
  if (n === 'vocal' || n === 'vocais' || n === 'voz' || n === 'vozes' || n === 'back' || n === 'backing' || n === 'backing vocal' || n === 'cantor' || n === 'cantores') {
    return 'Vocal';
  }
  if (n === 'violao' || n === 'violoes') return 'Violão';
  if (n === 'guitarra' || n === 'guita') return 'Guitarra';
  if (n === 'baixo' || n === 'contrabaixo') return 'Baixo';
  if (n === 'teclado' || n === 'piano' || n === 'keys') return 'Teclado';
  if (n === 'bateria' || n === 'batera') return 'Bateria';
  if (n === 'sax' || n === 'saxofone') return 'Sax';
  if (n === 'trompete' || n === 'metais') return 'Trompete';
  if (n === 'som' || n === 'mesa' || n === 'som / mesa' || n === 'som/mesa' || n === 'audio' || n === 'tecnico de som' || n === 'mesa de som') {
    return 'Som / Mesa';
  }
  if (n === 'projecao' || n === 'datashow' || n === 'letras' || n === 'midia' || n === 'telao') {
    return 'Projeção';
  }
  return null;
}

function mapHeaderToColumnKind(header: string): ColumnKind | null {
  const n = normalizeText(header);
  if (!n) return null;

  if (n === 'data' || n === 'data do culto' || n === 'dia' || n === 'data culto') {
    return { type: 'date' };
  }
  if (n === 'hora' || n === 'horario' || n === 'horario do culto' || n === 'hora culto') {
    return { type: 'time' };
  }
  if (n === 'culto' || n === 'evento' || n === 'titulo' || n === 'culto / evento' || n === 'culto/evento' || n === 'nome') {
    return { type: 'title' };
  }
  if (n === 'ministro' || n === 'ministro de louvor' || n === 'dirigente' || n === 'lider') {
    return { type: 'minister' };
  }
  if (n === 'status' || n === 'situacao') {
    return { type: 'status' };
  }
  if (n === 'ensaio' || n === 'data e hora ensaio') {
    return { type: 'rehearsal' };
  }
  if (n === 'data ensaio' || n === 'data do ensaio') {
    return { type: 'rehearsalDate' };
  }
  if (n === 'hora ensaio' || n === 'horario ensaio' || n === 'horario do ensaio') {
    return { type: 'rehearsalTime' };
  }
  if (n === 'equipe' || n === 'integrantes' || n === 'equipe escalada' || n === 'musicos' || n === 'banda') {
    return { type: 'assignments' };
  }
  if (n === 'musicas' || n === 'repertorio' || n === 'louvores' || n === 'cancoes' || n === 'setlist') {
    return { type: 'songs' };
  }
  if (n === 'obs' || n === 'observacao' || n === 'observacoes' || n === 'notas' || n === 'avisos') {
    return { type: 'notes' };
  }

  const role = canonicalizeRoleName(header);
  if (role) return { type: 'role', role };

  return null;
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
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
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
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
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

function parseStatusValue(raw: string, fallback: ScheduleStatus): ScheduleStatus {
  const n = normalizeText(raw);
  if (!n) return fallback;
  if (n.includes('rascunho') || n.includes('pendente')) return 'Rascunho';
  if (n.includes('concluid') || n.includes('finaliz') || n.includes('realizada')) {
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
  if (!cell || cell === '-' || normalizeText(cell) === 'nenhum') return [];
  const names = cell
    .split(/[,/+&]+/)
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

  // Split segments like "Vocal: Maria, Pedro / Violão: Lucas | Bateria: Carlos"
  const segments = cell
    .split(/[|/\n]+/)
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
      // No role specified: try matching member's first primary role or default to Vocal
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
  if (!cell) return [];

  const parts = cell
    .split(/[,/|]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const results: ScheduleSongItem[] = [];

  for (const part of parts) {
    let rawTitle = part;
    let keyOverride = '';

    // Extract key in parentheses: "Bondade de Deus (G)" or "(C#m)"
    const parenMatch = /^(.*?)\s*\(\s*([A-Ga-g][#b]?m?)\s*\)\s*$/.exec(
      rawTitle
    );
    if (parenMatch) {
      rawTitle = parenMatch[1].trim();
      keyOverride = parenMatch[2].trim();
    } else {
      // Extract trailing "- G" or "tom G"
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

function detectDelimiter(lines: string[]): '\t' | ';' | '|' {
  const sample = lines.slice(0, 5);
  const tabScore = sample.reduce((acc, l) => acc + (l.split('\t').length - 1), 0);
  if (tabScore > 0) return '\t';
  const semiScore = sample.reduce((acc, l) => acc + (l.split(';').length - 1), 0);
  if (semiScore > 0) return ';';
  const pipeScore = sample.reduce((acc, l) => acc + (l.split('|').length - 1), 0);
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

  // Check whether line 0 is a header row
  const firstCols = rawLines[0].text.split(delimiter).map((c) => c.trim());
  const mappedHeader = firstCols.map(mapHeaderToColumnKind);
  const recognizedHeaders = mappedHeader.filter(Boolean).length;
  const hasHeaderRow =
    recognizedHeaders >= 2 &&
    !parseFlexibleDate(firstCols[0] || '') &&
    !parseFlexibleDate(firstCols[1] || '');

  const dataLines = hasHeaderRow ? rawLines.slice(1) : rawLines;
  const rows: ParsedBatchRow[] = [];

  for (const lineItem of dataLines) {
    const cols = lineItem.text.split(delimiter).map((c) => c.trim());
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

    if (hasHeaderRow) {
      cols.forEach((cell, cIdx) => {
        if (!cell) return;
        const kind = mappedHeader[cIdx];
        if (!kind) return;

        switch (kind.type) {
          case 'date': {
            const parsed = parseFlexibleDate(cell);
            if (parsed) date = parsed;
            const embeddedTime = parseFlexibleTime(cell);
            if (!time && embeddedTime) time = embeddedTime;
            break;
          }
          case 'time': {
            const parsed = parseFlexibleTime(cell);
            if (parsed) time = parsed;
            break;
          }
          case 'title':
            title = cell;
            break;
          case 'minister':
            ministerRaw = cell;
            break;
          case 'status':
            statusRaw = cell;
            break;
          case 'rehearsal': {
            const rDate = parseFlexibleDate(cell);
            const rTime = parseFlexibleTime(cell);
            if (rDate) rehearsalDate = rDate;
            if (rTime) rehearsalTime = rTime;
            break;
          }
          case 'rehearsalDate': {
            const rDate = parseFlexibleDate(cell);
            if (rDate) rehearsalDate = rDate;
            break;
          }
          case 'rehearsalTime': {
            const rTime = parseFlexibleTime(cell);
            if (rTime) rehearsalTime = rTime;
            break;
          }
          case 'assignments':
            assignments.push(...parseAssignmentsBlock(cell, members));
            break;
          case 'songs':
            songs.push(...parseSongsBlock(cell, repertoireSongs));
            break;
          case 'notes':
            notes = notes ? `${notes}\n${cell}` : cell;
            break;
          case 'role':
            assignments.push(...parseRoleColumnCell(kind.role, cell, members));
            break;
        }
      });
    } else {
      // Positional format:
      // Data ; Horário ; Culto ; Ministro ; Equipe ; Músicas ; Ensaio ; Observações
      // Smartly tolerates swapped Date/Title or omitted Horário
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
        // Fallback: try to find a date anywhere in the line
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

    // Deduplicate assignments within the same schedule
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

  return { rows, detectedHeaderColumns: hasHeaderRow };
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
  const [rawText, setRawText] = useState('');
  const [defaultStatus, setDefaultStatus] =
    useState<ScheduleStatus>('Publicada');
  const [excludedKeys, setExcludedKeys] = useState<Record<string, boolean>>({});
  const [isImporting, setIsImporting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [copiedHeader, setCopiedHeader] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setRawText('');
      setExcludedKeys({});
      setErrorText(null);
      setCopiedHeader(false);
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

  const parsed = useMemo(
    () =>
      parseBatchScheduleText(rawText, defaultStatus, members, repertoireSongs),
    [rawText, defaultStatus, members, repertoireSongs]
  );

  const visibleRows = useMemo(
    () => parsed.rows.filter((r) => !excludedKeys[r.rowKey]),
    [parsed.rows, excludedKeys]
  );

  const validRows = useMemo(
    () => visibleRows.filter((r) => Boolean(r.schedule) && !r.error),
    [visibleRows]
  );

  const errorRows = useMemo(
    () => visibleRows.filter((r) => Boolean(r.error)),
    [visibleRows]
  );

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
        className="w-full max-w-3xl my-auto bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4"
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <ListPlus className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold text-white truncate">
                Inclusão de Escalas em Lote
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Cole uma escala por linha ou direto de uma planilha (Excel / Google Sheets).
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

        {/* Guia de formato + ações rápidas */}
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

          <p className="text-[11px] text-slate-400 leading-snug flex items-start gap-1.5">
            <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
            <span>
              Também aceita colagem direta de planilhas com colunas separadas (ex:{' '}
              <strong className="text-slate-300">
                Data, Horário, Culto, Ministro, Vocal, Violão, Guitarra, Baixo, Teclado, Bateria, Músicas
              </strong>
              ). Integrantes e músicas cadastrados são vinculados automaticamente.
            </span>
          </p>
        </div>

        {/* Textarea + Status padrão */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-300">
              Cole as linhas das escalas abaixo:
            </label>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400 font-medium">
                Situação padrão:
              </span>
              <select
                value={defaultStatus}
                onChange={(e) =>
                  setDefaultStatus(e.target.value as ScheduleStatus)
                }
                className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                {SCHEDULE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <textarea
            rows={6}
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

        {/* Pré-visualização em tempo real */}
        {visibleRows.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Pré-visualização
                </span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-bold tabular-nums">
                  {validRows.length}{' '}
                  {validRows.length === 1 ? 'válida' : 'válidas'}
                </span>
                {errorRows.length > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[11px] font-bold tabular-nums">
                    {errorRows.length}{' '}
                    {errorRows.length === 1 ? 'com aviso' : 'com avisos'}
                  </span>
                )}
              </div>

              {parsed.detectedHeaderColumns && (
                <span className="text-[11px] text-cyan-400 font-medium">
                  Colunas da planilha detectadas automaticamente
                </span>
              )}
            </div>

            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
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
              setRawText('');
              setExcludedKeys({});
            }}
            disabled={!rawText || isImporting}
            className="px-3 py-2 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40"
          >
            Limpar texto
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
