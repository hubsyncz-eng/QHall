import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  RepertoireSong,
  RepertoireCategory,
  RepertoireStatus,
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
  Music,
  Edit3,
  Trash2,
  Save,
  X,
  ChevronDown,
  ChevronUp,
  Tag,
  AlertCircle,
  FileText,
  ExternalLink,
  Gauge,
  Youtube,
  BookOpen,
  Plus,
} from 'lucide-react';

interface RepertoireTabProps {
  canManageRepertoire: boolean;
}

const REPERTOIRE_CATEGORIES: RepertoireCategory[] = [
  'Adoração',
  'Celebração',
  'Ministração',
  'Abertura',
  'Ceia',
  'Oferta',
  'Outro',
];

const REPERTOIRE_STATUSES: RepertoireStatus[] = [
  'Ativa',
  'Em ensaio',
  'Arquivada',
];

const MUSICAL_KEYS = [
  '',
  'C',
  'C#',
  'Db',
  'D',
  'D#',
  'Eb',
  'E',
  'F',
  'F#',
  'Gb',
  'G',
  'G#',
  'Ab',
  'A',
  'A#',
  'Bb',
  'B',
  'Cm',
  'C#m',
  'Dm',
  'D#m',
  'Ebm',
  'Em',
  'Fm',
  'F#m',
  'Gm',
  'G#m',
  'Am',
  'Bbm',
  'Bm',
];

const TIME_SIGNATURES = ['4/4', '6/8', '3/4', '12/8', '2/4'];

function sanitizeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function serializeSongSnapshot(data: {
  title: string;
  artist: string;
  musicalKey: string;
  bpm: string;
  timeSignature: string;
  category: RepertoireCategory;
  status: RepertoireStatus;
  youtubeUrl: string;
  chordUrl: string;
  notes: string;
}): string {
  return JSON.stringify({
    title: data.title.trim(),
    artist: data.artist.trim(),
    musicalKey: data.musicalKey.trim(),
    bpm: data.bpm.trim(),
    timeSignature: data.timeSignature.trim(),
    category: data.category,
    status: data.status,
    youtubeUrl: data.youtubeUrl.trim(),
    chordUrl: data.chordUrl.trim(),
    notes: data.notes.trim(),
  });
}

const EMPTY_SONG_SNAPSHOT = serializeSongSnapshot({
  title: '',
  artist: '',
  musicalKey: '',
  bpm: '',
  timeSignature: '4/4',
  category: 'Adoração',
  status: 'Ativa',
  youtubeUrl: '',
  chordUrl: '',
  notes: '',
});

export const RepertoireTab: React.FC<RepertoireTabProps> = ({
  canManageRepertoire,
}) => {
  const { ministryRepertoireSearch, ministryNewSongTrigger } = useRealtime();
  const [songs, setSongs] = useState<RepertoireSong[]>([]);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [categoryFilter, setCategoryFilter] = useState<
    'Todas' | RepertoireCategory
  >('Todas');
  const lastHandledTriggerRef = useRef<number>(ministryNewSongTrigger);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [musicalKey, setMusicalKey] = useState('');
  const [bpm, setBpm] = useState('');
  const [timeSignature, setTimeSignature] = useState('4/4');
  const [category, setCategory] = useState<RepertoireCategory>('Adoração');
  const [status, setStatus] = useState<RepertoireStatus>('Ativa');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [chordUrl, setChordUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [initialSnapshot, setInitialSnapshot] =
    useState<string>(EMPTY_SONG_SNAPSHOT);
  const [isSaving, setIsSaving] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<RepertoireSong | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  // Real-time Firestore listener
  useEffect(() => {
    if (!db) return;
    const unsub = onSnapshot(
      collection(db, 'ministry_repertoire'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as RepertoireSong)
          .sort((a, b) =>
            (a.title || '').localeCompare(b.title || '', 'pt-BR', {
              sensitivity: 'base',
            })
          );
        setSongs(list);
      },
      () => {}
    );
    return () => unsub();
  }, []);

  const hasChanges = useMemo(() => {
    const currentSnapshot = serializeSongSnapshot({
      title,
      artist,
      musicalKey,
      bpm,
      timeSignature,
      category,
      status,
      youtubeUrl,
      chordUrl,
      notes,
    });
    return currentSnapshot !== initialSnapshot;
  }, [
    title,
    artist,
    musicalKey,
    bpm,
    timeSignature,
    category,
    status,
    youtubeUrl,
    chordUrl,
    notes,
    initialSnapshot,
  ]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setArtist('');
    setMusicalKey('');
    setBpm('');
    setTimeSignature('4/4');
    setCategory('Adoração');
    setStatus('Ativa');
    setYoutubeUrl('');
    setChordUrl('');
    setNotes('');
    setInitialSnapshot(EMPTY_SONG_SNAPSHOT);
    setShowExitConfirm(false);
  };

  const openNewModal = () => {
    resetForm();
    setFeedback(null);
    setIsModalOpen(true);
  };

  useEffect(() => {
    if (
      canManageRepertoire &&
      ministryNewSongTrigger !== lastHandledTriggerRef.current
    ) {
      lastHandledTriggerRef.current = ministryNewSongTrigger;
      openNewModal();
    }
  }, [ministryNewSongTrigger, canManageRepertoire]);

  const openEditModal = (song: RepertoireSong) => {
    const nextTitle = song.title || '';
    const nextArtist = song.artist || '';
    const nextKey = song.musicalKey || '';
    const nextBpm =
      song.bpm !== undefined && song.bpm !== null ? String(song.bpm) : '';
    const nextTimeSig = song.timeSignature || '4/4';
    const nextCat: RepertoireCategory = song.category || 'Adoração';
    const nextStatus: RepertoireStatus = song.status || 'Ativa';
    const nextYoutube = song.youtubeUrl || '';
    const nextChord = song.chordUrl || '';
    const nextNotes = song.notes || '';

    setEditingId(song.id);
    setTitle(nextTitle);
    setArtist(nextArtist);
    setMusicalKey(nextKey);
    setBpm(nextBpm);
    setTimeSignature(nextTimeSig);
    setCategory(nextCat);
    setStatus(nextStatus);
    setYoutubeUrl(nextYoutube);
    setChordUrl(nextChord);
    setNotes(nextNotes);
    setInitialSnapshot(
      serializeSongSnapshot({
        title: nextTitle,
        artist: nextArtist,
        musicalKey: nextKey,
        bpm: nextBpm,
        timeSignature: nextTimeSig,
        category: nextCat,
        status: nextStatus,
        youtubeUrl: nextYoutube,
        chordUrl: nextChord,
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

  const saveSongRecord = async (): Promise<boolean> => {
    if (!title.trim()) {
      setFeedback({
        type: 'error',
        text: 'Por favor, informe o nome da música.',
      });
      return false;
    }

    setIsSaving(true);
    setFeedback(null);

    try {
      const nowIso = new Date().toISOString();
      const id =
        editingId || `song_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const existing = songs.find((s) => s.id === id);

      const parsedBpmNum = bpm.trim() ? parseInt(bpm.trim(), 10) : null;
      const validBpm =
        parsedBpmNum !== null && !Number.isNaN(parsedBpmNum)
          ? Math.min(300, Math.max(0, parsedBpmNum))
          : null;

      const trimmedArtist = artist.trim().slice(0, 150);
      const trimmedKey = musicalKey.trim().slice(0, 20);
      const trimmedTimeSig = timeSignature.trim().slice(0, 15);
      const cleanYoutube = sanitizeExternalUrl(youtubeUrl)?.slice(0, 400);
      const cleanChord = sanitizeExternalUrl(chordUrl)?.slice(0, 400);
      const trimmedNotes = notes.trim().slice(0, 1500);

      const record: RepertoireSong = {
        id,
        title: title.trim().slice(0, 200),
        ...(trimmedArtist ? { artist: trimmedArtist } : {}),
        ...(trimmedKey ? { musicalKey: trimmedKey } : {}),
        ...(validBpm !== null ? { bpm: validBpm } : {}),
        ...(trimmedTimeSig ? { timeSignature: trimmedTimeSig } : {}),
        category,
        status,
        ...(cleanYoutube ? { youtubeUrl: cleanYoutube } : {}),
        ...(cleanChord ? { chordUrl: cleanChord } : {}),
        ...(trimmedNotes ? { notes: trimmedNotes } : {}),
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await persistToFirestore('ministry_repertoire', id, record);
      setSongs((prev) =>
        [record, ...prev.filter((item) => item.id !== id)].sort((a, b) =>
          (a.title || '').localeCompare(b.title || '', 'pt-BR', {
            sensitivity: 'base',
          })
        )
      );
      closeModalDirectly();
      setFeedback(null);
      return true;
    } catch {
      setFeedback({
        type: 'error',
        text: 'Não foi possível salvar a música. Tente novamente.',
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || !canManageRepertoire) return;
    setIsDeleting(true);
    try {
      await removeFromFirestore('ministry_repertoire', pendingDelete.id);
      setSongs((prev) => prev.filter((item) => item.id !== pendingDelete.id));
      if (editingId === pendingDelete.id) {
        closeModalDirectly();
      }
      setFeedback(null);
      setPendingDelete(null);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Não foi possível excluir a música. Tente novamente.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredSongs = useMemo(() => {
    const q = ministryRepertoireSearch.trim().toLowerCase();
    return songs.filter((song) => {
      if (categoryFilter !== 'Todas' && song.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        song.title.toLowerCase().includes(q) ||
        (song.artist || '').toLowerCase().includes(q) ||
        (song.musicalKey || '').toLowerCase().includes(q) ||
        song.category.toLowerCase().includes(q) ||
        song.status.toLowerCase().includes(q) ||
        (song.notes || '').toLowerCase().includes(q)
      );
    });
  }, [songs, categoryFilter, ministryRepertoireSearch]);

  const stats = useMemo(() => {
    const activeCount = songs.filter((s) => s.status === 'Ativa').length;
    const rehearsalCount = songs.filter((s) => s.status === 'Em ensaio').length;
    return {
      total: songs.length,
      activeCount,
      rehearsalCount,
    };
  }, [songs]);

  const getStatusBadgeClasses = (st: RepertoireStatus) => {
    switch (st) {
      case 'Ativa':
        return 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300';
      case 'Em ensaio':
        return 'bg-amber-500/20 border-amber-400/50 text-amber-300';
      default:
        return 'bg-slate-800/60 border-slate-700 text-slate-400';
    }
  };

  const editingSong = editingId
    ? songs.find((s) => s.id === editingId) || null
    : null;

  return (
    <div className="space-y-5">
      {/* Descrição do Repertório */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Music className="w-5 h-5 text-cyan-400 shrink-0" />
          <p className="text-xs sm:text-sm text-slate-400">
            Banco de músicas, tons, andamento e referências do ministério.
          </p>
        </div>

        {canManageRepertoire && (
          <button
            type="button"
            onClick={openNewModal}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-colors cursor-pointer shrink-0 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Nova música
          </button>
        )}
      </div>

      {/* Alerta de Erro */}
      {feedback?.type === 'error' && !isModalOpen && (
        <div className="p-3.5 rounded-2xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2.5 bg-rose-500/10 border-rose-500/35 text-rose-300">
          <div className="flex items-center gap-2.5 min-w-0">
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

      {/* Resumo compacto */}
      <div className="grid grid-cols-3 gap-2">
        <div className="qhall-kpi-card rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5">
          <span className="qhall-kpi-label text-[10px] sm:text-[11px] font-semibold block truncate">
            Músicas
          </span>
          <div className="qhall-kpi-value text-base sm:text-lg font-extrabold tabular-nums leading-tight mt-0.5">
            {stats.total}
          </div>
          <span className="qhall-kpi-sub text-[9.5px] sm:text-[10.5px] block truncate">
            No repertório
          </span>
        </div>

        <div className="qhall-kpi-card rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5">
          <span className="qhall-kpi-label text-[10px] sm:text-[11px] font-semibold block truncate">
            Ativas
          </span>
          <div className="text-emerald-400 text-base sm:text-lg font-extrabold tabular-nums leading-tight mt-0.5">
            {stats.activeCount}
          </div>
          <span className="qhall-kpi-sub text-[9.5px] sm:text-[10.5px] block truncate">
            Prontas p/ culto
          </span>
        </div>

        <div className="qhall-kpi-card rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5">
          <span className="qhall-kpi-label text-[10px] sm:text-[11px] font-semibold block truncate">
            Em ensaio
          </span>
          <div className="qhall-kpi-value-accent text-base sm:text-lg font-extrabold tabular-nums leading-tight mt-0.5">
            {stats.rehearsalCount}
          </div>
          <span className="qhall-kpi-sub text-[9.5px] sm:text-[10.5px] block truncate">
            Em preparação
          </span>
        </div>
      </div>

      {/* Filtro rápido por categoria */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['Todas', ...REPERTOIRE_CATEGORIES] as const).map((cat) => {
          const isSelected = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Lista de Músicas */}
      {filteredSongs.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4 shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto">
            <Music className="w-6 h-6 text-cyan-400" />
          </div>
          <div className="space-y-1">
            <p className="text-sm sm:text-base font-bold text-white">
              {songs.length === 0
                ? 'Nenhuma música cadastrada no repertório'
                : 'Nenhuma música encontrada'}
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {songs.length === 0
                ? 'Use o ícone + no cabeçalho para incluir músicas com tom, BPM, links de áudio e cifra.'
                : 'Tente outro filtro ou termo de pesquisa.'}
            </p>
          </div>
          {songs.length === 0 && canManageRepertoire && (
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Cadastrar primeira música
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 items-start">
          {filteredSongs.map((song) => {
            const isExpanded = Boolean(expandedIds[song.id]);
            const safeYoutube = sanitizeExternalUrl(song.youtubeUrl);
            const safeChord = sanitizeExternalUrl(song.chordUrl);

            return (
              <div
                key={song.id}
                className="min-w-0 px-3 sm:px-4 pt-2.5 pb-2.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 shadow-lg transition-all flex flex-col gap-1"
              >
                <div
                  onClick={() =>
                    setExpandedIds((prev) =>
                      prev[song.id] ? {} : { [song.id]: true }
                    )
                  }
                  className="flex items-center justify-between gap-2 cursor-pointer select-none min-w-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <h4 className="font-medium text-white text-[14.5px] sm:text-[16px] leading-tight truncate">
                        {song.title}
                      </h4>
                      {song.musicalKey && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-orange-500/15 border border-orange-500/35 text-orange-300 text-[10.5px] font-bold tabular-nums shrink-0">
                          {song.musicalKey}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] sm:text-xs text-slate-400 leading-tight mt-0.5 min-w-0">
                      <span className="truncate">
                        {song.artist || song.category}
                      </span>
                      {song.artist && (
                        <>
                          <span className="text-slate-600">•</span>
                          <span className="shrink-0">{song.category}</span>
                        </>
                      )}
                      {song.bpm ? (
                        <>
                          <span className="text-slate-600">•</span>
                          <span className="tabular-nums shrink-0">
                            {song.bpm} BPM
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap ${getStatusBadgeClasses(
                        song.status
                      )}`}
                    >
                      {song.status}
                    </span>

                    {isExpanded && canManageRepertoire && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(song);
                        }}
                        title="Editar música"
                        aria-label="Editar música"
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
                          prev[song.id] ? {} : { [song.id]: true }
                        );
                      }}
                      title={isExpanded ? 'Recolher card' : 'Expandir card'}
                      aria-label={
                        isExpanded ? 'Recolher card' : 'Expandir card'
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
                  <div className="space-y-3 pt-3 pb-1 border-t border-slate-800/80 animate-in fade-in">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13px] sm:text-sm text-slate-300">
                      <div className="flex items-center gap-2.5">
                        <Tag className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span>
                          <strong className="text-slate-400">Momento:</strong>{' '}
                          {song.category}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <Gauge className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span>
                          <strong className="text-slate-400">
                            Tom / Andamento:
                          </strong>{' '}
                          {song.musicalKey || 'Não definido'}
                          {song.bpm ? ` • ${song.bpm} BPM` : ''}
                          {song.timeSignature ? ` (${song.timeSignature})` : ''}
                        </span>
                      </div>
                    </div>

                    {(safeYoutube || safeChord) && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {safeYoutube && (
                          <a
                            href={safeYoutube}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-xs font-semibold transition-colors"
                          >
                            <Youtube className="w-3.5 h-3.5 shrink-0" />
                            Ouvir / Vídeo
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        )}
                        {safeChord && (
                          <a
                            href={safeChord}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300 text-xs font-semibold transition-colors"
                          >
                            <BookOpen className="w-3.5 h-3.5 shrink-0" />
                            Cifra / Letra
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        )}
                      </div>
                    )}

                    {song.notes && (
                      <div className="flex items-start gap-2.5 text-[13px] sm:text-sm text-slate-300 pt-0.5">
                        <FileText className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                        <span className="whitespace-pre-wrap">
                          <strong className="text-slate-400">
                            Observações:
                          </strong>{' '}
                          {song.notes}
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

      {/* Modal de Cadastro / Edição de Música */}
      {isModalOpen && canManageRepertoire && (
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
            className="w-full max-w-2xl my-auto bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3"
          >
            {/* Cabeçalho do modal */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <Music className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-400 shrink-0" />
                <h3 className="text-base sm:text-lg font-extrabold text-white truncate">
                  {editingId ? 'Editar Música' : 'Nova Música no Repertório'}
                </h3>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => saveSongRecord()}
                  disabled={isSaving}
                  title="Salvar música"
                  aria-label="Salvar música"
                  className="p-1.5 rounded-lg text-cyan-400 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                </button>

                {editingSong && (
                  <button
                    type="button"
                    onClick={() => setPendingDelete(editingSong)}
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
                saveSongRecord();
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                {/* Título */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Nome da música: *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex: Bondade de Deus, Santo Pra Sempre..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm"
                  />
                </div>

                {/* Artista / Banda */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Cantor / Ministério:
                  </label>
                  <input
                    type="text"
                    value={artist}
                    onChange={(e) => setArtist(e.target.value)}
                    placeholder="Ex: Isaías Saad, Morada, Gabriel Guedes..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm"
                  />
                </div>

                {/* Tom, BPM e Compasso */}
                <div className="sm:col-span-2 grid grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-400">
                      Tom padrão:
                    </label>
                    <select
                      value={musicalKey}
                      onChange={(e) => setMusicalKey(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm cursor-pointer"
                    >
                      <option value="">Não definido</option>
                      {MUSICAL_KEYS.filter(Boolean).map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-400">
                      BPM:
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={300}
                      value={bpm}
                      onChange={(e) => setBpm(e.target.value)}
                      placeholder="Ex: 72"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm tabular-nums"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-400">
                      Compasso:
                    </label>
                    <select
                      value={timeSignature}
                      onChange={(e) => setTimeSignature(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm cursor-pointer"
                    >
                      {TIME_SIGNATURES.map((ts) => (
                        <option key={ts} value={ts}>
                          {ts}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Categoria e Situação */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Momento / Categoria:
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as RepertoireCategory)
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm cursor-pointer"
                  >
                    {REPERTOIRE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Situação:
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as RepertoireStatus)
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm cursor-pointer"
                  >
                    {REPERTOIRE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Links */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Link do YouTube / Áudio:
                  </label>
                  <input
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://youtube.com/..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Link da Cifra / Letra:
                  </label>
                  <input
                    type="url"
                    value={chordUrl}
                    onChange={(e) => setChordUrl(e.target.value)}
                    placeholder="https://cifraclub.com.br/..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm"
                  />
                </div>

                {/* Observações */}
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Observações de arranjo / ministração:
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex: Entrar no refrão após o solo, versão ao vivo, modulação no final..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm resize-none"
                  />
                </div>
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
                  {isSaving ? 'Salvando...' : 'Salvar música'}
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
                Você fez alterações nesta música. Deseja salvar antes de sair?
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
                  const ok = await saveSongRecord();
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
      {pendingDelete && canManageRepertoire && (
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
                A música{' '}
                <strong className="text-white">{pendingDelete.title}</strong>{' '}
                será removida do repertório e esta ação não poderá ser desfeita.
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
    </div>
  );
};
