import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  MinisterEvaluation,
  MemberMinisterEvaluationData,
  MinistryMember,
} from '../types/index.ts';
import { useRealtime } from '../context/RealtimeContext.tsx';
import { persistToFirestore } from '../lib/firebase.ts';
import {
  Award,
  Save,
  AlertCircle,
  Trash2,
  Star,
  UserCheck,
  X,
} from 'lucide-react';

export interface MinisterCriterionDefinition {
  id: number;
  title: string;
  description: string;
}

export const MINISTER_CRITERIA: MinisterCriterionDefinition[] = [
  {
    id: 1,
    title: '1. Condução e Autoridade Espiritual',
    description:
      'Lidera o momento de adoração com clareza, sensibilidade e segurança, ajudando a igreja a se engajar no culto.',
  },
  {
    id: 2,
    title: '2. Comunicação e Ministração da Palavra',
    description:
      'Fala com objetividade, coerência bíblica e naturalidade entre as músicas, evitando excessos ou falas confusas.',
  },
  {
    id: 3,
    title: '3. Sensibilidade e Fluidez no Culto',
    description:
      'Percebe o ambiente do culto e ajusta a intensidade, sabe conduzir transições entre canções, orações e momentos espontâneos sem quebrar o ritmo.',
  },
  {
    id: 4,
    title: '4. Gestão de Tempo',
    description:
      'Respeita o tempo reservado ao louvor na programação do culto, sabendo encurtar ou estender músicas com equilíbrio.',
  },
  {
    id: 5,
    title: '5. Repertório e Preparo Prévio',
    description:
      'Escolhe o repertório com antecedência, com coerência entre o tema do culto e as características da equipe, dividindo a ministração e não atuando de forma solo.',
  },
  {
    id: 6,
    title: '6. Liderança de Ensaio e Equipe',
    description:
      'Dá orientações claras e respeitosas durante os ensaios e cultos, sabendo ouvir e alinhar banda e vocais com unidade.',
  },
  {
    id: 7,
    title: '7. Domínio Vocal / Musical',
    description:
      'Mantém afinação, ritmo, dicção e projeção consistentes ao conduzir as melodias (e o instrumento, caso toque e cante).',
  },
  {
    id: 8,
    title: '8. Dinâmica e Engajamento Congregacional',
    description:
      'Conduz a dinâmica da banda e dos vocais com sinais claros, alternando momentos de intensidade da banda com momentos de canto da igreja, repetições e espontâneos.',
  },
  {
    id: 9,
    title: '9. Postura de palco e Vestimenta',
    description:
      'Mantém boa postura, linguagem corporal que transmite verdade e foco em Deus, não age performaticamente, e se veste com decência e bom senso.',
  },
  {
    id: 10,
    title: '10. Igreja e Alinhamento Pastoral',
    description:
      'Demonstra comprometimento com a visão da igreja e da liderança local, humildade e coerência no testemunho.',
  },
];

const EVALUATION_SCALE = [
  { score: 1, label: 'Precisa de acompanhamento inicial' },
  { score: 2, label: 'Básico / Em desenvolvimento' },
  { score: 3, label: 'Bom / Consistente' },
  { score: 4, label: 'Muito bom / Seguro' },
  { score: 5, label: 'Excelente / Referência' },
];

const buildEmptyScores = (): Record<number, number | null> => {
  const initial: Record<number, number | null> = {};
  MINISTER_CRITERIA.forEach((c) => {
    initial[c.id] = null;
  });
  return initial;
};

const buildEmptyNotes = (): Record<number, string> => {
  const initial: Record<number, string> = {};
  MINISTER_CRITERIA.forEach((c) => {
    initial[c.id] = '';
  });
  return initial;
};

interface MinisterEvaluationTabProps {
  members: MinistryMember[];
  savedMinisterEvaluations: MinisterEvaluation[];
  setSavedMinisterEvaluations: React.Dispatch<
    React.SetStateAction<MinisterEvaluation[]>
  >;
  setMembers: React.Dispatch<React.SetStateAction<MinistryMember[]>>;
  isMinistryAdmin: boolean;
  memberToEvaluate: MinistryMember | null;
  onClearMemberToEvaluate: () => void;
  onSavedForMember: (member: MinistryMember) => void;
  onRequestDeleteEvaluation: (evaluationId: string, label: string) => void;
  deletedEvaluationIdSignal: string | null;
  hideHeader?: boolean;
}

export const MinisterEvaluationTab: React.FC<MinisterEvaluationTabProps> = ({
  members,
  savedMinisterEvaluations,
  setSavedMinisterEvaluations,
  setMembers,
  isMinistryAdmin,
  memberToEvaluate,
  onClearMemberToEvaluate,
  onSavedForMember,
  onRequestDeleteEvaluation,
  deletedEvaluationIdSignal,
  hideHeader = false,
}) => {
  const {
    ministryNewMinisterEvaluationTrigger,
    ministryMinisterEvaluationSubView,
    setMinistryMinisterEvaluationSubView,
  } = useRealtime();

  const isFormOpen = ministryMinisterEvaluationSubView === 'form';

  const [evaluatingMemberId, setEvaluatingMemberId] = useState<string | null>(
    null
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [scores, setScores] =
    useState<Record<number, number | null>>(buildEmptyScores);
  const [notes, setNotes] = useState<Record<number, string>>(buildEmptyNotes);
  const [isSaving, setIsSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showCriteriaValidationError, setShowCriteriaValidationError] =
    useState(false);

  const handleResetForm = () => {
    setEvaluatingMemberId(null);
    setEditingId(null);
    setName('');
    setScores(buildEmptyScores());
    setNotes(buildEmptyNotes());
    setFeedbackMsg(null);
    setShowCriteriaValidationError(false);
  };

  const prevNewTriggerRef = useRef(ministryNewMinisterEvaluationTrigger);

  useEffect(() => {
    if (
      ministryNewMinisterEvaluationTrigger > 0 &&
      ministryNewMinisterEvaluationTrigger !== prevNewTriggerRef.current
    ) {
      prevNewTriggerRef.current = ministryNewMinisterEvaluationTrigger;
      handleResetForm();
      setMinistryMinisterEvaluationSubView('form');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [
    ministryNewMinisterEvaluationTrigger,
    setMinistryMinisterEvaluationSubView,
  ]);

  useEffect(() => {
    if (!memberToEvaluate) return;
    setEvaluatingMemberId(memberToEvaluate.id);
    setName(memberToEvaluate.name || '');

    const matchedEval = savedMinisterEvaluations.find(
      (ev) =>
        (ev.memberId && ev.memberId === memberToEvaluate.id) ||
        ev.name.trim().toLowerCase() ===
          memberToEvaluate.name.trim().toLowerCase()
    );
    const embeddedEval = memberToEvaluate.ministerEvaluation;

    if (matchedEval) {
      setEditingId(matchedEval.id);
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
      setEditingId(`minister_${memberToEvaluate.id}`);
      setScores({ ...buildEmptyScores(), ...(embeddedEval.scores || {}) });
      setNotes({ ...buildEmptyNotes(), ...(embeddedEval.notes || {}) });
    } else {
      setEditingId(`minister_${memberToEvaluate.id}`);
      setScores(buildEmptyScores());
      setNotes(buildEmptyNotes());
    }

    setFeedbackMsg(null);
    setShowCriteriaValidationError(false);
    setMinistryMinisterEvaluationSubView('form');
    onClearMemberToEvaluate();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [
    memberToEvaluate,
    savedMinisterEvaluations,
    setMinistryMinisterEvaluationSubView,
    onClearMemberToEvaluate,
  ]);

  useEffect(() => {
    if (!deletedEvaluationIdSignal) return;
    const deletedId = deletedEvaluationIdSignal.split(':')[0];
    if (editingId === deletedId) {
      handleResetForm();
      setMinistryMinisterEvaluationSubView('list');
    }
  }, [
    deletedEvaluationIdSignal,
    editingId,
    setMinistryMinisterEvaluationSubView,
  ]);

  const evaluatedScoresList = useMemo(
    () =>
      Object.values(scores).filter(
        (v): v is number => typeof v === 'number' && v >= 1 && v <= 5
      ),
    [scores]
  );

  const averageScore = useMemo(() => {
    if (evaluatedScoresList.length === 0) return null;
    const sum = evaluatedScoresList.reduce((acc, val) => acc + val, 0);
    return Number((sum / evaluatedScoresList.length).toFixed(2));
  }, [evaluatedScoresList]);

  const averageLabel = useMemo(() => {
    if (averageScore === null) return '';
    const rounded = Math.round(averageScore);
    return EVALUATION_SCALE.find((s) => s.score === rounded)?.label || '';
  }, [averageScore]);

  const handleScoreSelect = (criterionId: number, score: number) => {
    setScores((prev) => ({
      ...prev,
      [criterionId]: prev[criterionId] === score ? null : score,
    }));
  };

  const handleNoteChange = (criterionId: number, value: string) => {
    setNotes((prev) => ({
      ...prev,
      [criterionId]: value,
    }));
  };

  const handleSelectMemberForEvaluation = (memberId: string) => {
    if (!memberId) {
      handleResetForm();
      return;
    }
    const member = members.find((m) => m.id === memberId);
    if (!member) return;

    setEvaluatingMemberId(member.id);
    setName(member.name || '');

    const matchedEval = savedMinisterEvaluations.find(
      (ev) =>
        (ev.memberId && ev.memberId === member.id) ||
        ev.name.trim().toLowerCase() === member.name.trim().toLowerCase()
    );
    const embeddedEval = member.ministerEvaluation;

    if (matchedEval) {
      setEditingId(matchedEval.id);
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
      setEditingId(`minister_${member.id}`);
      setScores({ ...buildEmptyScores(), ...(embeddedEval.scores || {}) });
      setNotes({ ...buildEmptyNotes(), ...(embeddedEval.notes || {}) });
    } else {
      setEditingId(`minister_${member.id}`);
      setScores(buildEmptyScores());
      setNotes(buildEmptyNotes());
    }

    setFeedbackMsg(null);
    setShowCriteriaValidationError(false);
  };

  const handleLoadEvaluation = (ev: MinisterEvaluation) => {
    const matchedMember =
      (ev.memberId ? members.find((m) => m.id === ev.memberId) : undefined) ||
      members.find(
        (m) =>
          m.name.trim().toLowerCase() === (ev.name || '').trim().toLowerCase()
      );
    setEvaluatingMemberId(matchedMember?.id || ev.memberId || null);
    setEditingId(ev.id);
    setName(matchedMember?.name || ev.name || '');
    setScores({ ...buildEmptyScores(), ...(ev.scores || {}) });
    setNotes({ ...buildEmptyNotes(), ...(ev.notes || {}) });
    setFeedbackMsg(null);
    setShowCriteriaValidationError(false);
    setMinistryMinisterEvaluationSubView('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

    const missingCriteria = MINISTER_CRITERIA.filter((c) => {
      const score = scores[c.id];
      return typeof score !== 'number' || score < 1 || score > 5;
    });

    if (missingCriteria.length > 0) {
      setShowCriteriaValidationError(true);
      setFeedbackMsg({
        type: 'error',
        text: `Preencha a nota de todos os ${MINISTER_CRITERIA.length} critérios antes de salvar (${missingCriteria.length} pendente${missingCriteria.length > 1 ? 's' : ''}).`,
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
          ? `minister_${targetMember.id}`
          : `minister_${Date.now()}_${Math.floor(Math.random() * 1000)}`);
      const existing = savedMinisterEvaluations.find((ev) => ev.id === id);

      const record: MinisterEvaluation = {
        id,
        ...(targetMember ? { memberId: targetMember.id } : {}),
        name: name.trim().slice(0, 200),
        scores,
        notes,
        averageScore,
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await persistToFirestore('minister_evaluations', id, record);
      setSavedMinisterEvaluations((prev) => [
        record,
        ...prev.filter((item) => item.id !== id),
      ]);
      setEditingId(id);

      if (targetMember) {
        const embeddedMinisterEvaluation: MemberMinisterEvaluationData = {
          scores,
          notes,
          averageScore,
          evaluatedAt: nowIso,
        };
        const updatedMember: MinistryMember = {
          ...targetMember,
          ministerEvaluation: embeddedMinisterEvaluation,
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

      setMinistryMinisterEvaluationSubView('list');

      if (targetMember) {
        setEvaluatingMemberId(null);
        onSavedForMember(targetMember);
      }
    } catch {
      setFeedbackMsg({
        type: 'error',
        text: 'Não foi possível salvar a ficha de ministro. Tente novamente.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {!hideHeader && (
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => {
              if (isFormOpen) {
                handleResetForm();
                setMinistryMinisterEvaluationSubView('none');
              } else {
                setMinistryMinisterEvaluationSubView(
                  ministryMinisterEvaluationSubView === 'list' ? 'none' : 'list'
                );
              }
            }}
            title="Avaliação de Ministros"
            aria-label="Avaliação de Ministros considerando critérios espirituais, de liderança e musicais"
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border flex items-center justify-center shrink-0 transition-all cursor-pointer active:scale-95 ${
              ministryMinisterEvaluationSubView !== 'none'
                ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                : 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-500/35 hover:border-cyan-400 text-cyan-400 shadow-sm'
            }`}
          >
            <Award className="w-6 h-6 sm:w-7 sm:h-7" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (isFormOpen) {
                handleResetForm();
                setMinistryMinisterEvaluationSubView('none');
              } else {
                setMinistryMinisterEvaluationSubView(
                  ministryMinisterEvaluationSubView === 'list' ? 'none' : 'list'
                );
              }
            }}
            className="text-left text-xs sm:text-sm text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
          >
            Avaliação de Ministros considerando critérios espirituais, de
            liderança e musicais
          </button>
        </div>
      )}

      {isFormOpen && (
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

          {/* 1. IDENTIFICAÇÃO */}
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-4">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-cyan-400 shrink-0" />
              <h4 className="font-extrabold text-white text-base sm:text-lg leading-snug">
                1. Identificação
              </h4>
            </div>

            <div className="space-y-4">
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
                  <option value="">Selecione uma pessoa cadastrada...</option>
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
            </div>
          </div>

          {/* 2. CRITÉRIOS MINISTERIAIS E MUSICAIS */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3">
              <Star className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
              <div>
                <h3 className="text-lg sm:text-xl font-extrabold text-white">
                  2. Critérios de Avaliação para Ministros (Notas de 1 a 5)
                </h3>
                <p className="text-xs text-slate-400">
                  Critérios avaliados:{' '}
                  <strong className="text-white">
                    {evaluatedScoresList.length}/{MINISTER_CRITERIA.length}
                  </strong>{' '}
                  • Média:{' '}
                  <strong className="text-cyan-400">
                    {averageScore !== null ? averageScore.toFixed(1) : '—'}
                  </strong>
                  {averageLabel ? ` (${averageLabel})` : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Escala de Avaliação */}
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

          {/* Cards dos 10 Critérios para Ministros */}
          <div className="space-y-4">
            {MINISTER_CRITERIA.map((criterion) => {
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

          {/* Botões de ação no fim do formulário */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-slate-400 tabular-nums">
              {evaluatedScoresList.length < MINISTER_CRITERIA.length
                ? `Preencha todos os critérios para salvar (${evaluatedScoresList.length}/${MINISTER_CRITERIA.length})`
                : `Todos os ${MINISTER_CRITERIA.length} critérios preenchidos`}
            </span>
            <div className="flex items-center gap-2">
              {editingId && isMinistryAdmin && (
                <button
                  type="button"
                  onClick={() =>
                    onRequestDeleteEvaluation(
                      editingId,
                      name.trim() || 'esta avaliação de ministro'
                    )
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
                  setMinistryMinisterEvaluationSubView(
                    wasEditing ? 'list' : 'none'
                  );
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

      {/* Lista compacta de Fichas de Avaliação de Ministros Salvas */}
      {ministryMinisterEvaluationSubView === 'list' &&
        (savedMinisterEvaluations.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-3 shadow-lg">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto">
              <Award className="w-6 h-6 text-cyan-400" />
            </div>
            <div className="space-y-1">
              <p className="text-sm sm:text-base font-bold text-white">
                Nenhuma avaliação de ministro registrada
              </p>
              <p className="text-xs sm:text-sm text-slate-400">
                Clique no ícone + no canto superior direito para iniciar uma
                nova avaliação.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            {savedMinisterEvaluations.map((ev) => {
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
                    Ministro
                  </span>
                </button>
              );
            })}
          </div>
        ))}
    </div>
  );
};
