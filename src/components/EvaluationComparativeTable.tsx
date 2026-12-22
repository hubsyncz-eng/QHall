import React, { useMemo, useState } from 'react';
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
}) => {
  const [statusFilter, setStatusFilter] = useState<
    'active' | 'history' | 'all'
  >('active');
  const [sortState, setSortState] = useState<{
    key: 'name' | 'average' | number;
    direction: 'asc' | 'desc';
  }>({ key: 'name', direction: 'asc' });

  const handleToggleSort = (key: 'name' | 'average' | number) => {
    setSortState((prev) => {
      if (prev.key === key) {
        return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key, direction: key === 'name' ? 'asc' : 'desc' };
    });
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
        if (!row.hasCompletedEval) return null;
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

    const validAverages = evaluatedRows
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
      const vals = evaluatedRows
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

    return {
      evaluatedCount,
      totalCount,
      overallAverage,
      criteriaAverages,
    };
  }, [filteredRows, criteria]);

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
              Compare as notas de 1 a 5 de cada integrante item por item · clique
              no cabeçalho para ordenar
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
                    onClick={() => onSelectMember(row.member)}
                    className="hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <td className="sticky left-0 z-10 bg-slate-900 py-2.5 px-4 border-r border-slate-800/80 whitespace-nowrap">
                      <div className="font-bold text-white leading-tight">
                        {row.member.name}
                      </div>
                      {subItems.length > 0 && (
                        <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                          {subItems.join(' · ')}
                        </div>
                      )}
                    </td>

                    {criteria.map((criterion) => {
                      const rawScore = row.hasCompletedEval
                        ? row.scores?.[criterion.id]
                        : null;
                      const score =
                        typeof rawScore === 'number' &&
                        rawScore >= 1 &&
                        rawScore <= 5
                          ? rawScore
                          : null;
                      const note = row.hasCompletedEval
                        ? row.notes?.[criterion.id]?.trim()
                        : '';
                      const scaleLabel = score
                        ? EVALUATION_SCALE.find((s) => s.score === score)?.label
                        : null;
                      const tooltip = score
                        ? `${criterion.title}: Nota ${score}${scaleLabel ? ` (${scaleLabel})` : ''}${note ? ` — ${note}` : ''}`
                        : `${criterion.title}: Avaliação pendente`;

                      return (
                        <td
                          key={criterion.id}
                          title={tooltip}
                          className="py-2.5 px-2.5 text-center tabular-nums whitespace-nowrap"
                        >
                          {score !== null ? (
                            <span
                              className={
                                score >= 4
                                  ? 'text-emerald-400 font-extrabold'
                                  : score === 3
                                    ? 'text-amber-400 font-bold'
                                    : 'text-rose-400 font-bold'
                              }
                            >
                              {score}
                            </span>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                      );
                    })}

                    <td className="py-2.5 px-4 text-right tabular-nums whitespace-nowrap border-l border-slate-800/80">
                      {row.hasCompletedEval &&
                      row.averageScore !== null &&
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

            {stats.evaluatedCount > 0 && (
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
    </div>
  );
};
