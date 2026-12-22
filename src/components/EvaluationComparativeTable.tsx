import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MinistryMember } from '../types/index.ts';

export interface ComparativeCriterion {
  id: number;
  title: string;
}

export interface ComparativeMemberRow {
  member: MinistryMember;
  subtitle?: string | null;
  isHistory: boolean;
  hasCompletedEval: boolean;
  scores?: Record<number, number | null>;
  notes?: Record<number, string>;
  averageScore: number | null;
}

interface EvaluationComparativeTableProps {
  title: string;
  icon: React.ReactNode;
  criteria: ComparativeCriterion[];
  shortLabels: Record<number, string>;
  rows: ComparativeMemberRow[];
  emptyMessage: string;
  onSelectMember: (member: MinistryMember) => void;
  onUpdateScore?: (
    member: MinistryMember,
    criterionId: number,
    newScore: number
  ) => void | Promise<void>;
}

const EVALUATION_SCALE = [
  { score: 1, label: 'Precisa de acompanhamento inicial' },
  { score: 2, label: 'Básico / Em desenvolvimento' },
  { score: 3, label: 'Bom / Consistente' },
  { score: 4, label: 'Muito bom / Seguro' },
  { score: 5, label: 'Excelente / Referência' },
];

export const EvaluationComparativeTable: React.FC<
  EvaluationComparativeTableProps
> = ({
  title,
  icon,
  criteria,
  shortLabels,
  rows,
  emptyMessage,
  onSelectMember,
  onUpdateScore,
}) => {
  const [statusFilter, setStatusFilter] = useState<
    'active' | 'history' | 'all'
  >('active');
  const [sortState, setSortState] = useState<{
    key: 'name' | 'average' | number;
    direction: 'asc' | 'desc';
  }>({ key: 'name', direction: 'asc' });

  const [activeEditor, setActiveEditor] = useState<{
    member: MinistryMember;
    criterionId: number;
    criterionLabel: string;
    currentScore: number | null;
    top: number;
    left: number;
    placeAbove: boolean;
  } | null>(null);
  const [hoveredScore, setHoveredScore] = useState<number | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!activeEditor) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setActiveEditor(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveEditor(null);
      }
    };

    const handleScroll = () => {
      setActiveEditor(null);
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [activeEditor]);

  const handleToggleSort = (key: 'name' | 'average' | number) => {
    setSortState((prev) => {
      if (prev.key === key) {
        return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key, direction: key === 'name' ? 'asc' : 'desc' };
    });
  };

  const handleOpenScorePicker = (
    event: React.MouseEvent<HTMLButtonElement>,
    row: ComparativeMemberRow,
    criterion: ComparativeCriterion,
    currentScore: number | null
  ) => {
    event.stopPropagation();
    if (!onUpdateScore) return;

    if (
      activeEditor &&
      activeEditor.member.id === row.member.id &&
      activeEditor.criterionId === criterion.id
    ) {
      setActiveEditor(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const popoverWidth = 236;
    const rawLeft = rect.left + rect.width / 2 - popoverWidth / 2;
    const clampedLeft = Math.max(
      12,
      Math.min(rawLeft, window.innerWidth - popoverWidth - 12)
    );
    const placeAbove = rect.bottom + 118 > window.innerHeight && rect.top > 130;
    const top = placeAbove ? rect.top - 6 : rect.bottom + 6;

    setHoveredScore(null);
    setActiveEditor({
      member: row.member,
      criterionId: criterion.id,
      criterionLabel: shortLabels[criterion.id] || criterion.title,
      currentScore,
      top,
      left: clampedLeft,
      placeAbove,
    });
  };

  const handlePickScore = (newScore: number) => {
    if (!activeEditor || !onUpdateScore) return;
    const { member, criterionId, currentScore } = activeEditor;
    setActiveEditor(null);
    setHoveredScore(null);
    if (currentScore === newScore) return;
    void onUpdateScore(member, criterionId, newScore);
  };

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      if (statusFilter === 'active') return !row.isHistory;
      if (statusFilter === 'history') return row.isHistory;
      return true;
    });
  }, [rows, statusFilter]);

  const sortedRows = useMemo(() => {
    const copy = [...filteredRows];
    const { key, direction } = sortState;
    const dir = direction === 'asc' ? 1 : -1;

    return copy.sort((a, b) => {
      if (key === 'name') {
        return (
          (a.member.name || '').localeCompare(b.member.name || '', 'pt-BR', {
            sensitivity: 'base',
          }) * dir
        );
      }

      const getVal = (row: ComparativeMemberRow): number | null => {
        if (key === 'average') {
          return typeof row.averageScore === 'number' ? row.averageScore : null;
        }
        const sc = row.scores?.[key];
        return typeof sc === 'number' && sc >= 1 && sc <= 5 ? sc : null;
      };

      const va = getVal(a);
      const vb = getVal(b);
      if (va === null && vb === null) {
        return (a.member.name || '').localeCompare(
          b.member.name || '',
          'pt-BR',
          { sensitivity: 'base' }
        );
      }
      if (va === null) return 1;
      if (vb === null) return -1;
      if (va !== vb) return (va - vb) * dir;
      return (a.member.name || '').localeCompare(b.member.name || '', 'pt-BR', {
        sensitivity: 'base',
      });
    });
  }, [filteredRows, sortState]);

  const stats = useMemo(() => {
    const evaluatedRows = filteredRows.filter((r) => r.hasCompletedEval);
    const evaluatedCount = evaluatedRows.length;
    const totalCount = filteredRows.length;

    const validAverages = filteredRows
      .map((r) => r.averageScore)
      .filter((v): v is number => typeof v === 'number' && !isNaN(v));

    const overallAverage =
      validAverages.length > 0
        ? Number(
            (
              validAverages.reduce((acc, n) => acc + n, 0) /
              validAverages.length
            ).toFixed(1)
          )
        : null;

    const criteriaAverages = criteria.map((criterion) => {
      const vals = filteredRows
        .map((r) => r.scores?.[criterion.id])
        .filter(
          (v): v is number => typeof v === 'number' && v >= 1 && v <= 5
        );
      const avg =
        vals.length > 0
          ? Number(
              (vals.reduce((acc, n) => acc + n, 0) / vals.length).toFixed(1)
            )
          : null;
      return {
        id: criterion.id,
        average: avg,
      };
    });

    const hasAnyScore = validAverages.length > 0;

    return {
      evaluatedCount,
      totalCount,
      overallAverage,
      criteriaAverages,
      hasAnyScore,
    };
  }, [filteredRows, criteria]);

  const activeScaleScore = hoveredScore ?? activeEditor?.currentScore ?? null;
  const activeScaleLabel = activeScaleScore
    ? EVALUATION_SCALE.find((s) => s.score === activeScaleScore)?.label || ''
    : 'Selecione uma nota de 1 a 5';

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 shadow-lg overflow-hidden animate-in fade-in">
      <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          {icon}
          <div className="min-w-0">
            <h4 className="font-extrabold text-white text-sm sm:text-base leading-tight">
              {title}
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {onUpdateScore
                ? 'Clique na nota para alterar diretamente · clique no cabeçalho para ordenar · clique no nome para abrir a ficha'
                : 'Compare as notas de 1 a 5 de cada integrante item por item · clique no cabeçalho para ordenar'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-slate-950/80 border border-slate-700/80">
            {(
              [
                { id: 'active', label: 'Ativos' },
                { id: 'history', label: 'Histórico' },
                { id: 'all', label: 'Todos' },
              ] as { id: 'active' | 'history' | 'all'; label: string }[]
            ).map((opt) => {
              const isActive = statusFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border border-cyan-400/60 text-cyan-300'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
            {stats.evaluatedCount} de {stats.totalCount} avaliados
          </span>
        </div>
      </div>

      {sortedRows.length === 0 ? (
        <div className="p-8 text-center text-xs sm:text-sm text-slate-400">
          {emptyMessage}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="sticky left-0 z-10 bg-slate-900 py-3 px-4 font-semibold whitespace-nowrap border-r border-slate-800/80 min-w-[170px]">
                  <button
                    type="button"
                    onClick={() => handleToggleSort('name')}
                    className={`inline-flex items-center gap-1 cursor-pointer hover:text-white transition-colors ${
                      sortState.key === 'name' ? 'text-cyan-400' : ''
                    }`}
                  >
                    <span>Integrante</span>
                    {sortState.key === 'name' && (
                      <span aria-hidden="true">
                        {sortState.direction === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </button>
                </th>

                {criteria.map((criterion) => {
                  const isSorted = sortState.key === criterion.id;
                  return (
                    <th
                      key={criterion.id}
                      title={criterion.title}
                      className="py-3 px-2.5 font-semibold whitespace-nowrap text-center"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort(criterion.id)}
                        className={`inline-flex items-center justify-center gap-1 cursor-pointer hover:text-white transition-colors ${
                          isSorted ? 'text-cyan-400' : ''
                        }`}
                      >
                        <span>
                          {shortLabels[criterion.id] || criterion.title}
                        </span>
                        {isSorted && (
                          <span aria-hidden="true">
                            {sortState.direction === 'asc' ? '↑' : '↓'}
                          </span>
                        )}
                      </button>
                    </th>
                  );
                })}

                <th className="py-3 px-4 font-semibold whitespace-nowrap text-right border-l border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => handleToggleSort('average')}
                    className={`inline-flex items-center justify-end gap-1 cursor-pointer hover:text-white transition-colors ${
                      sortState.key === 'average' ? 'text-cyan-400' : ''
                    }`}
                  >
                    <span>Média</span>
                    {sortState.key === 'average' && (
                      <span aria-hidden="true">
                        {sortState.direction === 'asc' ? '↑' : '↓'}
                      </span>
                    )}
                  </button>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/80">
              {sortedRows.map((row) => {
                const subItems = [
                  row.subtitle,
                  row.isHistory ? 'Histórico' : null,
                ].filter(Boolean);

                return (
                  <tr
                    key={row.member.id}
                    className="hover:bg-slate-800/40 transition-colors"
                  >
                    <td
                      onClick={() => onSelectMember(row.member)}
                      title={`Abrir ficha completa de ${row.member.name}`}
                      className="sticky left-0 z-10 bg-slate-900 py-2.5 px-4 border-r border-slate-800/80 whitespace-nowrap cursor-pointer group"
                    >
                      <div className="font-bold text-white group-hover:text-cyan-300 transition-colors leading-tight">
                        {row.member.name}
                      </div>
                      {subItems.length > 0 && (
                        <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                          {subItems.join(' · ')}
                        </div>
                      )}
                    </td>

                    {criteria.map((criterion) => {
                      const rawScore = row.scores?.[criterion.id];
                      const score =
                        typeof rawScore === 'number' &&
                        rawScore >= 1 &&
                        rawScore <= 5
                          ? rawScore
                          : null;
                      const note = row.notes?.[criterion.id]?.trim() || '';
                      const scaleLabel = score
                        ? EVALUATION_SCALE.find((s) => s.score === score)?.label
                        : null;
                      const tooltip = score
                        ? `${criterion.title}: Nota ${score}${scaleLabel ? ` (${scaleLabel})` : ''}${note ? ` — ${note}` : ''}${onUpdateScore ? ' · Clique para alterar' : ''}`
                        : `${criterion.title}: Avaliação pendente${onUpdateScore ? ' · Clique para atribuir nota' : ''}`;
                      const isEditingThisCell =
                        activeEditor?.member.id === row.member.id &&
                        activeEditor?.criterionId === criterion.id;

                      const scoreColorClass =
                        score !== null
                          ? score >= 4
                            ? 'text-emerald-400 font-extrabold'
                            : score === 3
                              ? 'text-amber-400 font-bold'
                              : 'text-rose-400 font-bold'
                          : 'text-slate-500';

                      return (
                        <td
                          key={criterion.id}
                          className="py-1.5 px-1.5 text-center tabular-nums whitespace-nowrap"
                        >
                          {onUpdateScore ? (
                            <button
                              type="button"
                              onClick={(e) =>
                                handleOpenScorePicker(e, row, criterion, score)
                              }
                              title={tooltip}
                              aria-label={`Alterar nota de ${row.member.name} em ${criterion.title}`}
                              aria-expanded={isEditingThisCell}
                              className={`w-8 h-7 rounded-lg inline-flex items-center justify-center transition-all cursor-pointer ${
                                isEditingThisCell
                                  ? 'bg-cyan-500/20 ring-1 ring-cyan-400 scale-105'
                                  : 'hover:bg-slate-800 hover:ring-1 hover:ring-cyan-400/50'
                              }`}
                            >
                              <span className={scoreColorClass}>
                                {score !== null ? score : '—'}
                              </span>
                            </button>
                          ) : (
                            <span title={tooltip} className={scoreColorClass}>
                              {score !== null ? score : '—'}
                            </span>
                          )}
                        </td>
                      );
                    })}

                    <td className="py-2.5 px-4 text-right tabular-nums whitespace-nowrap border-l border-slate-800/80">
                      {row.averageScore !== null &&
                      row.averageScore !== undefined ? (
                        <span className="font-extrabold text-amber-400">
                          {Number(row.averageScore).toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {stats.hasAnyScore && (
              <tfoot>
                <tr className="border-t border-slate-700/80 bg-slate-950 font-bold">
                  <td className="sticky left-0 z-10 bg-slate-950 py-3 px-4 text-slate-300 whitespace-nowrap border-r border-slate-800/80">
                    Média da Equipe
                  </td>
                  {stats.criteriaAverages.map((crit) => (
                    <td
                      key={crit.id}
                      className="py-3 px-2.5 text-center tabular-nums text-amber-400 whitespace-nowrap"
                    >
                      {crit.average !== null ? crit.average.toFixed(1) : '—'}
                    </td>
                  ))}
                  <td className="py-3 px-4 text-right tabular-nums text-amber-400 font-extrabold whitespace-nowrap border-l border-slate-800/80">
                    {stats.overallAverage !== null
                      ? stats.overallAverage.toFixed(1)
                      : '—'}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {/* Seletor rápido flutuante de nota (1 a 5) */}
      {activeEditor && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={`Escolher nota para ${activeEditor.member.name}`}
          style={{
            top: `${activeEditor.top}px`,
            left: `${activeEditor.left}px`,
          }}
          className={`fixed z-50 w-[236px] p-2.5 rounded-2xl bg-slate-950 border border-cyan-500/40 shadow-2xl shadow-black/60 backdrop-blur-xl animate-in fade-in ${
            activeEditor.placeAbove ? '-translate-y-full' : ''
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
            <span className="text-[11px] font-bold text-white truncate">
              {activeEditor.member.name}
            </span>
            <span className="text-[10px] font-semibold text-cyan-300 whitespace-nowrap shrink-0">
              {activeEditor.criterionLabel}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {EVALUATION_SCALE.map((item) => {
              const isCurrent = activeEditor.currentScore === item.score;
              const scoreAccent =
                item.score >= 4
                  ? isCurrent
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300 ring-1 ring-emerald-400/60'
                    : 'bg-slate-900 border-slate-700/80 text-emerald-400 hover:bg-emerald-500/15 hover:border-emerald-400/70'
                  : item.score === 3
                    ? isCurrent
                      ? 'bg-amber-500/25 border-amber-400 text-amber-300 ring-1 ring-amber-400/60'
                      : 'bg-slate-900 border-slate-700/80 text-amber-400 hover:bg-amber-500/15 hover:border-amber-400/70'
                    : isCurrent
                      ? 'bg-rose-500/25 border-rose-400 text-rose-300 ring-1 ring-rose-400/60'
                      : 'bg-slate-900 border-slate-700/80 text-rose-400 hover:bg-rose-500/15 hover:border-rose-400/70';

              return (
                <button
                  key={item.score}
                  type="button"
                  onClick={() => handlePickScore(item.score)}
                  onMouseEnter={() => setHoveredScore(item.score)}
                  onMouseLeave={() => setHoveredScore(null)}
                  title={`${item.score} — ${item.label}`}
                  className={`h-9 rounded-xl border text-sm font-extrabold tabular-nums transition-all cursor-pointer active:scale-95 ${scoreAccent}`}
                >
                  {item.score}
                </button>
              );
            })}
          </div>

          <p className="mt-2 px-0.5 text-[10px] text-slate-400 text-center truncate">
            {activeScaleScore
              ? `${activeScaleScore} — ${activeScaleLabel}`
              : activeScaleLabel}
          </p>
        </div>
      )}
    </div>
  );
};
