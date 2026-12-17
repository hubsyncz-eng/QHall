import React, { useState, useEffect, useMemo } from 'react';
import {
  MinistryEquipment,
  EquipmentCategory,
  EquipmentStatus,
} from '../types/index.ts';
import {
  db,
  collection,
  onSnapshot,
  persistToFirestore,
  removeFromFirestore,
} from '../lib/firebase.ts';
import {
  Speaker,
  Plus,
  Search,
  Edit3,
  Trash2,
  Save,
  X,
  ChevronDown,
  ChevronUp,
  Tag,
  Wrench,
  AlertCircle,
  FileText,
  Package,
} from 'lucide-react';

interface EquipmentTabProps {
  isMinistryAdmin: boolean;
}

const EQUIPMENT_CATEGORIES: EquipmentCategory[] = [
  'Microfones',
  'Instrumentos',
  'Áudio / Mesa',
  'Cabos e Conectores',
  'Monitoramento',
  'Acessórios',
  'Outros',
];

const EQUIPMENT_STATUSES: EquipmentStatus[] = [
  'Em uso',
  'Reserva',
  'Manutenção',
  'Inativo',
];

function serializeEquipmentSnapshot(data: {
  name: string;
  category: EquipmentCategory;
  brandModel: string;
  quantity: string;
  status: EquipmentStatus;
  notes: string;
}): string {
  return JSON.stringify({
    name: data.name.trim(),
    category: data.category,
    brandModel: data.brandModel.trim(),
    quantity: Math.max(1, parseInt(data.quantity, 10) || 1),
    status: data.status,
    notes: data.notes.trim(),
  });
}

const EMPTY_EQUIPMENT_SNAPSHOT = serializeEquipmentSnapshot({
  name: '',
  category: 'Microfones',
  brandModel: '',
  quantity: '1',
  status: 'Em uso',
  notes: '',
});

export const EquipmentTab: React.FC<EquipmentTabProps> = ({
  isMinistryAdmin,
}) => {
  const [equipments, setEquipments] = useState<MinistryEquipment[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [eqName, setEqName] = useState('');
  const [eqCategory, setEqCategory] = useState<EquipmentCategory>('Microfones');
  const [eqBrandModel, setEqBrandModel] = useState('');
  const [eqQuantity, setEqQuantity] = useState('1');
  const [eqStatus, setEqStatus] = useState<EquipmentStatus>('Em uso');
  const [eqNotes, setEqNotes] = useState('');
  const [initialSnapshot, setInitialSnapshot] = useState<string>(
    EMPTY_EQUIPMENT_SNAPSHOT
  );
  const [isSaving, setIsSaving] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<MinistryEquipment | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  // Real-time Firestore listener
  useEffect(() => {
    if (!db) return;
    const unsub = onSnapshot(
      collection(db, 'ministry_equipments'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as MinistryEquipment)
          .sort((a, b) =>
            (a.name || '').localeCompare(b.name || '', 'pt-BR', {
              sensitivity: 'base',
            })
          );
        setEquipments(list);
      },
      () => {}
    );
    return () => unsub();
  }, []);

  const hasChanges = useMemo(() => {
    const currentSnapshot = serializeEquipmentSnapshot({
      name: eqName,
      category: eqCategory,
      brandModel: eqBrandModel,
      quantity: eqQuantity,
      status: eqStatus,
      notes: eqNotes,
    });
    return currentSnapshot !== initialSnapshot;
  }, [
    eqName,
    eqCategory,
    eqBrandModel,
    eqQuantity,
    eqStatus,
    eqNotes,
    initialSnapshot,
  ]);

  const resetForm = () => {
    setEditingId(null);
    setEqName('');
    setEqCategory('Microfones');
    setEqBrandModel('');
    setEqQuantity('1');
    setEqStatus('Em uso');
    setEqNotes('');
    setInitialSnapshot(EMPTY_EQUIPMENT_SNAPSHOT);
    setShowExitConfirm(false);
  };

  const openNewModal = () => {
    resetForm();
    setFeedback(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item: MinistryEquipment) => {
    const nextName = item.name || '';
    const nextCategory: EquipmentCategory = item.category || 'Outros';
    const nextBrandModel = item.brandModel || '';
    const nextQuantity = String(item.quantity ?? 1);
    const nextStatus: EquipmentStatus = item.status || 'Em uso';
    const nextNotes = item.notes || '';

    setEditingId(item.id);
    setEqName(nextName);
    setEqCategory(nextCategory);
    setEqBrandModel(nextBrandModel);
    setEqQuantity(nextQuantity);
    setEqStatus(nextStatus);
    setEqNotes(nextNotes);
    setInitialSnapshot(
      serializeEquipmentSnapshot({
        name: nextName,
        category: nextCategory,
        brandModel: nextBrandModel,
        quantity: nextQuantity,
        status: nextStatus,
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

  const saveEquipmentRecord = async (): Promise<boolean> => {
    if (!eqName.trim()) {
      setFeedback({
        type: 'error',
        text: 'Por favor, informe o nome do equipamento.',
      });
      return false;
    }

    setIsSaving(true);
    setFeedback(null);

    try {
      const nowIso = new Date().toISOString();
      const id =
        editingId || `equip_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const existing = equipments.find((e) => e.id === id);
      const parsedQty = Math.min(
        10000,
        Math.max(0, parseInt(eqQuantity, 10) || 1)
      );
      const trimmedBrand = eqBrandModel.trim().slice(0, 200);
      const trimmedNotes = eqNotes.trim().slice(0, 1000);

      const record: MinistryEquipment = {
        id,
        name: eqName.trim().slice(0, 200),
        category: eqCategory,
        quantity: parsedQty,
        status: eqStatus,
        ...(trimmedBrand ? { brandModel: trimmedBrand } : {}),
        ...(trimmedNotes ? { notes: trimmedNotes } : {}),
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await persistToFirestore('ministry_equipments', id, record);
      setEquipments((prev) =>
        [record, ...prev.filter((item) => item.id !== id)].sort((a, b) =>
          (a.name || '').localeCompare(b.name || '', 'pt-BR', {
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
        text: 'Não foi possível salvar o equipamento. Tente novamente.',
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
      await removeFromFirestore('ministry_equipments', pendingDelete.id);
      setEquipments((prev) => prev.filter((item) => item.id !== pendingDelete.id));
      if (editingId === pendingDelete.id) {
        closeModalDirectly();
      }
      setFeedback(null);
      setPendingDelete(null);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Não foi possível excluir o equipamento. Tente novamente.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredEquipments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return equipments.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.brandModel || '').toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [equipments, searchQuery, categoryFilter, statusFilter]);

  const stats = useMemo(() => {
    const totalUnits = equipments.reduce(
      (acc, item) => acc + (Number(item.quantity) || 0),
      0
    );
    const inUseCount = equipments.filter((i) => i.status === 'Em uso').length;
    const maintenanceCount = equipments.filter(
      (i) => i.status === 'Manutenção'
    ).length;
    return {
      totalItems: equipments.length,
      totalUnits,
      inUseCount,
      maintenanceCount,
    };
  }, [equipments]);

  const getStatusBadgeClasses = (status: EquipmentStatus) => {
    switch (status) {
      case 'Em uso':
        return 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300';
      case 'Reserva':
        return 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300';
      case 'Manutenção':
        return 'bg-amber-500/20 border-amber-400/50 text-amber-300';
      default:
        return 'bg-slate-800/60 border-slate-700 text-slate-400';
    }
  };

  const editingEquipment = editingId
    ? equipments.find((e) => e.id === editingId) || null
    : null;

  return (
    <div className="space-y-5">
      {/* Cabeçalho da aba Equipamentos */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-3">
          <Speaker className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-400 shrink-0" />
          <div>
            <h3 className="text-lg sm:text-xl font-extrabold text-white">
              Equipamentos
            </h3>
            <p className="text-xs text-slate-400">
              Inventário de áudio, instrumentos e acessórios do Ministério de Louvor
            </p>
          </div>
        </div>

        {isMinistryAdmin && (
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Equipamento</span>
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
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="qhall-kpi-card rounded-2xl p-3.5 sm:p-4 space-y-1">
          <span className="qhall-kpi-label text-[11px] sm:text-xs font-semibold block">
            Itens cadastrados
          </span>
          <div className="qhall-kpi-value text-xl sm:text-2xl font-extrabold tabular-nums">
            {stats.totalItems}
          </div>
          <span className="qhall-kpi-sub text-[10.5px] sm:text-xs tabular-nums block truncate">
            {stats.totalUnits} {stats.totalUnits === 1 ? 'unidade' : 'unidades'}
          </span>
        </div>

        <div className="qhall-kpi-card rounded-2xl p-3.5 sm:p-4 space-y-1">
          <span className="qhall-kpi-label text-[11px] sm:text-xs font-semibold block">
            Em uso
          </span>
          <div className="text-emerald-400 text-xl sm:text-2xl font-extrabold tabular-nums">
            {stats.inUseCount}
          </div>
          <span className="qhall-kpi-sub text-[10.5px] sm:text-xs block truncate">
            Operacionais
          </span>
        </div>

        <div className="qhall-kpi-card rounded-2xl p-3.5 sm:p-4 space-y-1">
          <span className="qhall-kpi-label text-[11px] sm:text-xs font-semibold block">
            Manutenção
          </span>
          <div className="qhall-kpi-value-accent text-xl sm:text-2xl font-extrabold tabular-nums">
            {stats.maintenanceCount}
          </div>
          <span className="qhall-kpi-sub text-[10.5px] sm:text-xs block truncate">
            Atenção técnica
          </span>
        </div>
      </div>

      {/* Busca e filtros */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar equipamento, marca ou categoria..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 text-xs sm:text-sm focus:outline-none focus:border-cyan-500"
            />
          </div>

          <select
            aria-label="Filtrar por categoria"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-500 cursor-pointer"
          >
            <option value="all">Todas as categorias</option>
            {EQUIPMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por situação"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-500 cursor-pointer"
          >
            <option value="all">Todas as situações</option>
            {EQUIPMENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lista de Equipamentos */}
      {filteredEquipments.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4 shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto">
            <Package className="w-6 h-6 text-cyan-400" />
          </div>
          <div className="space-y-1">
            <p className="text-sm sm:text-base font-bold text-white">
              {equipments.length === 0
                ? 'Nenhum equipamento cadastrado ainda'
                : 'Nenhum equipamento encontrado'}
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {equipments.length === 0
                ? 'Cadastre microfones, instrumentos, mesa de som, cabos e acessórios para acompanhar o inventário do ministério.'
                : 'Tente outro termo de busca ou altere os filtros selecionados.'}
            </p>
          </div>
          {isMinistryAdmin && equipments.length === 0 && (
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Primeiro Equipamento</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 items-start">
          {filteredEquipments.map((item) => {
            const isExpanded = Boolean(expandedIds[item.id]);
            return (
              <div
                key={item.id}
                className="min-w-0 px-3 sm:px-4 pt-2.5 pb-2.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 shadow-lg transition-all flex flex-col gap-1"
              >
                <div
                  onClick={() =>
                    setExpandedIds((prev) =>
                      prev[item.id] ? {} : { [item.id]: true }
                    )
                  }
                  className="flex items-center justify-between gap-2 cursor-pointer select-none min-w-0"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <h4 className="font-normal text-white text-[14.5px] sm:text-[16px] leading-tight truncate">
                      {item.name}
                    </h4>
                    <span className="text-[11px] font-semibold text-slate-400 tabular-nums shrink-0">
                      ×{item.quantity}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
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
                        title="Editar equipamento"
                        aria-label="Editar equipamento"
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

                {isExpanded && (
                  <div className="space-y-3 pt-3 pb-1 border-t border-slate-800/80 animate-in fade-in">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13.5px] sm:text-sm leading-relaxed text-slate-300">
                      <div className="flex items-center gap-2.5">
                        <Tag className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span>
                          <strong className="text-slate-400">Categoria:</strong>{' '}
                          {item.category}
                        </span>
                      </div>

                      {item.brandModel && (
                        <div className="flex items-center gap-2.5">
                          <Wrench className="w-4 h-4 text-cyan-400 shrink-0" />
                          <span>
                            <strong className="text-slate-400">
                              Marca / Modelo:
                            </strong>{' '}
                            {item.brandModel}
                          </span>
                        </div>
                      )}
                    </div>

                    {item.notes && (
                      <div className="flex items-start gap-2.5 text-[13.5px] sm:text-sm text-slate-300 pt-1">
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

      {/* Modal de Cadastro / Edição de Equipamento */}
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
            className="w-full max-w-2xl my-auto bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3"
          >
            {/* Cabeçalho do modal */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <Speaker className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-400 shrink-0" />
                <h3 className="text-base sm:text-lg font-extrabold text-white truncate">
                  {editingId ? 'Editar Equipamento' : 'Novo Equipamento'}
                </h3>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => saveEquipmentRecord()}
                  disabled={isSaving}
                  title="Salvar equipamento"
                  aria-label="Salvar equipamento"
                  className="p-1.5 rounded-lg text-cyan-400 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                </button>

                {editingEquipment && (
                  <button
                    type="button"
                    onClick={() => setPendingDelete(editingEquipment)}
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
                saveEquipmentRecord();
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                {/* Nome */}
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Nome do equipamento: *
                  </label>
                  <input
                    type="text"
                    required
                    value={eqName}
                    onChange={(e) => setEqName(e.target.value)}
                    placeholder="Ex: Microfone Shure SM58, Mesa Behringer X32..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm"
                  />
                </div>

                {/* Categoria */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Categoria:
                  </label>
                  <select
                    value={eqCategory}
                    onChange={(e) =>
                      setEqCategory(e.target.value as EquipmentCategory)
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm cursor-pointer"
                  >
                    {EQUIPMENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Situação */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Situação:
                  </label>
                  <select
                    value={eqStatus}
                    onChange={(e) =>
                      setEqStatus(e.target.value as EquipmentStatus)
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm cursor-pointer"
                  >
                    {EQUIPMENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Marca / Modelo */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Marca / Modelo:
                  </label>
                  <input
                    type="text"
                    value={eqBrandModel}
                    onChange={(e) => setEqBrandModel(e.target.value)}
                    placeholder="Ex: Shure SM58 / Roland XPS-30"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm"
                  />
                </div>

                {/* Quantidade */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Quantidade:
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={eqQuantity}
                    onChange={(e) => setEqQuantity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-cyan-500 text-xs sm:text-sm tabular-nums"
                  />
                </div>

                {/* Observações */}
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-400">
                    Observações:
                  </label>
                  <textarea
                    rows={3}
                    value={eqNotes}
                    onChange={(e) => setEqNotes(e.target.value)}
                    placeholder="Detalhes de estado, manutenção recente, acessórios inclusos..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-xs sm:text-sm resize-none"
                  />
                </div>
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
                Você fez alterações neste equipamento. Deseja salvar antes de sair?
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
                  const ok = await saveEquipmentRecord();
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

      {/* Confirmação de exclusão permanente (somente Admin) */}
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
                O equipamento <strong className="text-white">{pendingDelete.name}</strong> será removido definitivamente e esta ação não poderá ser desfeita.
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
