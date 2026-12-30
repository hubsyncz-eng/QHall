import React, { useState, useRef, useEffect } from 'react';
import { useRealtime } from '../context/RealtimeContext.tsx';
import {
  Building,
  Building2,
  Users,
  UserCheck,
  Shield,
  LogOut,
  Sun,
  Moon,
  Eye,
  ArrowLeft,
  BarChart3,
  Settings,
  Mic2,
  UserPlus,
  Search,
  X,
  History,
  FileText,
  Speaker,
  Plus,
  CalendarDays,
  Music,
  ListPlus,
} from 'lucide-react';

interface HeaderMenuEntry {
  id: string;
  label: string;
  icon: React.ReactNode;
  isActive?: boolean;
  variant?: 'default' | 'danger';
  dividerBefore?: boolean;
  onClick: () => void;
}

interface HeaderProps {
  onOpenAgencyRegisterModal?: () => void;
}

export const Header: React.FC<HeaderProps> = () => {
  const {
    currentUser,
    logout,
    adminPerspective,
    setAdminPerspective,
    agencyActiveView,
    setAgencyActiveView,
    partnerActiveView,
    setPartnerActiveView,
    construtoraActiveView,
    setConstrutoraActiveView,
    ministryActiveView,
    setMinistryActiveView,
    ministryMemberSearch,
    setMinistryMemberSearch,
    triggerNewMinistryMember,
    ministryEquipmentSearch,
    setMinistryEquipmentSearch,
    triggerNewMinistryEquipment,
    ministryScheduleSearch,
    setMinistryScheduleSearch,
    triggerNewMinistrySchedule,
    triggerBatchMinistrySchedule,
    ministryRepertoireSearch,
    setMinistryRepertoireSearch,
    triggerNewMinistrySong,
    ministrySelectedEvaluationType,
    setMinistrySelectedEvaluationType,
    triggerNewMinistryEvaluation,
    ministryEvaluationSubView,
    setMinistryEvaluationSubView,
    triggerNewMinistryDrumEvaluation,
    ministryDrumEvaluationSubView,
    setMinistryDrumEvaluationSubView,
    triggerNewMinistryInstrumentEvaluation,
    ministryInstrumentEvaluationSubView,
    setMinistryInstrumentEvaluationSubView,
    triggerNewMinistryMinisterEvaluation,
    ministryMinisterEvaluationSubView,
    setMinistryMinisterEvaluationSubView,
    ministryReportStatusFilter,
    setMinistryReportStatusFilter,
    theme,
    toggleTheme,
    agencies,
    partners,
    currentAgency,
    currentPartner,
    openAgencyModal,
    openPartnerModal,
  } = useRealtime();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [hoveredMenuIndex, setHoveredMenuIndex] = useState<number | null>(null);
  const [isHeaderSearchOpen, setIsHeaderSearchOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isAgencyView =
    currentUser?.role === 'agency' ||
    (currentUser?.role === 'admin' && adminPerspective === 'agency_view');

  const isPartnerView =
    currentUser?.role === 'partner' ||
    (currentUser?.role === 'admin' && adminPerspective === 'partner_view');

  const isConstrutoraView =
    currentUser?.role === 'construtora' ||
    (currentUser?.role === 'admin' && adminPerspective === 'construtora_view');

  const isMasterView =
    currentUser?.role === 'admin' && adminPerspective === 'admin_master';

  const isMinistryAdmin =
    isMasterView &&
    (!currentUser?.ministryRole || currentUser?.ministryRole === 'admin');

  const isMinistryEvaluator =
    isMasterView && currentUser?.ministryRole === 'evaluator';

  const canEvaluateVocal = isMinistryAdmin || isMinistryEvaluator;

  const hasSideMenu = Boolean(currentUser);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [currentUser, adminPerspective]);

  useEffect(() => {
    if (!isMenuOpen) {
      setHoveredMenuIndex(null);
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        menuPanelRef.current &&
        !menuPanelRef.current.contains(target) &&
        menuTriggerRef.current &&
        !menuTriggerRef.current.contains(target)
      ) {
        setIsMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
        menuTriggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  const isPessoasTab =
    isMasterView &&
    (ministryActiveView === 'pessoas' ||
      ministryActiveView === 'historico' ||
      ministryActiveView === 'incluir_cadastro');

  const isEquipamentosTab =
    isMasterView && ministryActiveView === 'equipamentos';

  const isEscalasTab =
    isMasterView && ministryActiveView === 'escalas';

  const isRepertorioTab =
    isMasterView && ministryActiveView === 'repertorio';

  const isAvaliacaoTab =
    isMasterView && canEvaluateVocal && ministryActiveView === 'avaliacao';

  const isRelatoriosTab =
    isMasterView && isMinistryAdmin && ministryActiveView === 'relatorios';

  useEffect(() => {
    setIsHeaderSearchOpen(false);
  }, [isPessoasTab, isEquipamentosTab, isEscalasTab, isRepertorioTab]);

  useEffect(() => {
    if (isHeaderSearchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isHeaderSearchOpen]);

  const menuEntries: HeaderMenuEntry[] = [];

  if (isAgencyView) {
    menuEntries.push({
      id: 'agency-dashboard',
      label: 'Dashboard',
      icon: <BarChart3 className="w-4 h-4 text-cyan-400 shrink-0" />,
      isActive: agencyActiveView === 'dashboard',
      onClick: () => {
        setAgencyActiveView(agencyActiveView === 'dashboard' ? 'schedule' : 'dashboard');
        setIsMenuOpen(false);
      },
    });

    if (!currentUser?.isAgencyUser) {
      menuEntries.push(
        {
          id: 'agency-data',
          label: 'Dados da Agência',
          icon: <Building2 className="w-4 h-4 text-blue-400 shrink-0" />,
          onClick: () => {
            const targetAgencyId =
              currentUser?.role === 'agency'
                ? currentUser.agencyId || currentUser.id
                : currentAgency?.id || currentUser?.agencyId;
            const targetAgency =
              agencies.find((a) => a.id === targetAgencyId) ||
              currentAgency ||
              agencies[0];
            openAgencyModal(targetAgency);
            setIsMenuOpen(false);
          },
        },
        {
          id: 'agency-partners',
          label: 'Parceiros',
          icon: <Users className="w-4 h-4 text-cyan-400 shrink-0" />,
          isActive: agencyActiveView === 'partners',
          onClick: () => {
            setAgencyActiveView(agencyActiveView === 'partners' ? 'schedule' : 'partners');
            setIsMenuOpen(false);
          },
        },
        {
          id: 'agency-construtoras',
          label: 'Construtoras',
          icon: <Building2 className="w-4 h-4 text-amber-400 shrink-0" />,
          isActive: agencyActiveView === 'construtoras',
          onClick: () => {
            setAgencyActiveView(
              agencyActiveView === 'construtoras' ? 'schedule' : 'construtoras'
            );
            setIsMenuOpen(false);
          },
        },
        {
          id: 'agency-users',
          label: 'Usuários',
          icon: <UserCheck className="w-4 h-4 text-blue-400 shrink-0" />,
          isActive: agencyActiveView === 'users',
          onClick: () => {
            setAgencyActiveView(agencyActiveView === 'users' ? 'schedule' : 'users');
            setIsMenuOpen(false);
          },
        }
      );
    }
  }

  if (isPartnerView) {
    menuEntries.push(
      {
        id: 'partner-dashboard',
        label: 'Dashboard',
        icon: <BarChart3 className="w-4 h-4 text-cyan-400 shrink-0" />,
        isActive: partnerActiveView === 'dashboard',
        onClick: () => {
          setPartnerActiveView(partnerActiveView === 'dashboard' ? 'schedule' : 'dashboard');
          setIsMenuOpen(false);
        },
      },
      {
        id: 'partner-data',
        label: 'Dados Cadastrais',
        icon: <Building2 className="w-4 h-4 text-emerald-400 shrink-0" />,
        onClick: () => {
          const activePartnerId =
            currentUser?.role === 'partner'
              ? currentUser.partnerId || currentUser.id
              : currentPartner?.id;
          const targetPartner =
            partners.find((p) => p.id === activePartnerId) || currentPartner || partners[0];
          openPartnerModal(targetPartner);
          setIsMenuOpen(false);
        },
      }
    );
  }

  if (isConstrutoraView) {
    menuEntries.push(
      {
        id: 'construtora-dashboard',
        label: 'Dashboard',
        icon: <BarChart3 className="w-4 h-4 text-cyan-400 shrink-0" />,
        isActive: construtoraActiveView === 'dashboard',
        onClick: () => {
          setConstrutoraActiveView(
            construtoraActiveView === 'dashboard' ? 'schedule' : 'dashboard'
          );
          setIsMenuOpen(false);
        },
      },
      {
        id: 'construtora-data',
        label: 'Dados Cadastrais',
        icon: <Building className="w-4 h-4 text-amber-400 shrink-0" />,
        onClick: () => {
          const activeConstrutoraId =
            currentUser?.role === 'construtora'
              ? currentUser.partnerId || currentUser.id
              : currentPartner?.id;
          const construtoraList = partners.filter(
            (p) => p.segment?.toLowerCase() === 'construtora'
          );
          const targetConstrutora =
            partners.find((p) => p.id === activeConstrutoraId) ||
            (currentPartner?.segment?.toLowerCase() === 'construtora'
              ? currentPartner
              : construtoraList[0]);
          openPartnerModal(targetConstrutora);
          setIsMenuOpen(false);
        },
      },
      {
        id: 'construtora-partners',
        label: 'Parceiros',
        icon: <Users className="w-4 h-4 text-cyan-400 shrink-0" />,
        isActive: construtoraActiveView === 'partners',
        onClick: () => {
          setConstrutoraActiveView(
            construtoraActiveView === 'partners' ? 'schedule' : 'partners'
          );
          setIsMenuOpen(false);
        },
      },
      {
        id: 'construtora-empreendimentos',
        label: 'Empreendimentos',
        icon: <Building2 className="w-4 h-4 text-amber-400 shrink-0" />,
        isActive: construtoraActiveView === 'empreendimentos',
        onClick: () => {
          setConstrutoraActiveView(
            construtoraActiveView === 'empreendimentos' ? 'schedule' : 'empreendimentos'
          );
          setIsMenuOpen(false);
        },
      }
    );
  }

  if (isMasterView) {
    menuEntries.push(
      {
        id: 'ministry-home',
        label: 'Dashboard',
        icon: <BarChart3 className="w-4 h-4 text-cyan-400 shrink-0" />,
        isActive: ministryActiveView === 'home',
        onClick: () => {
          setMinistryActiveView('home');
          setIsMenuOpen(false);
        },
      },
      {
        id: 'ministry-pessoas',
        label: 'Pessoas',
        icon: <Users className="w-4 h-4 text-cyan-400 shrink-0" />,
        isActive:
          ministryActiveView === 'pessoas' ||
          ministryActiveView === 'historico' ||
          ministryActiveView === 'incluir_cadastro',
        onClick: () => {
          setMinistryActiveView('pessoas');
          setIsMenuOpen(false);
        },
      },
      {
        id: 'ministry-escalas',
        label: 'Escalas',
        icon: <CalendarDays className="w-4 h-4 text-cyan-400 shrink-0" />,
        isActive: ministryActiveView === 'escalas',
        onClick: () => {
          setMinistryActiveView('escalas');
          setIsMenuOpen(false);
        },
      },
      {
        id: 'ministry-repertorio',
        label: 'Repertório',
        icon: <Music className="w-4 h-4 text-cyan-400 shrink-0" />,
        isActive: ministryActiveView === 'repertorio',
        onClick: () => {
          setMinistryActiveView('repertorio');
          setIsMenuOpen(false);
        },
      }
    );

    if (canEvaluateVocal) {
      menuEntries.push({
        id: 'ministry-avaliacao',
        label: 'Avaliações',
        icon: <Mic2 className="w-4 h-4 text-cyan-400 shrink-0" />,
        isActive: ministryActiveView === 'avaliacao',
        onClick: () => {
          setMinistrySelectedEvaluationType('vocal');
          setMinistryEvaluationSubView('comparative');
          setMinistryDrumEvaluationSubView('none');
          setMinistryInstrumentEvaluationSubView('none');
          setMinistryMinisterEvaluationSubView('none');
          setMinistryActiveView('avaliacao');
          setIsMenuOpen(false);
        },
      });
    }

    menuEntries.push({
      id: 'ministry-equipamentos',
      label: 'Equipamentos',
      icon: <Speaker className="w-4 h-4 text-cyan-400 shrink-0" />,
      isActive: ministryActiveView === 'equipamentos',
      onClick: () => {
        setMinistryActiveView('equipamentos');
        setIsMenuOpen(false);
      },
    });

    if (isMinistryAdmin) {
      menuEntries.push(
        {
          id: 'ministry-relatorios',
          label: 'Relatórios',
          icon: <FileText className="w-4 h-4 text-cyan-400 shrink-0" />,
          isActive: ministryActiveView === 'relatorios',
          onClick: () => {
            setMinistryActiveView('relatorios');
            setIsMenuOpen(false);
          },
        },
        {
          id: 'ministry-configuracoes',
          label: 'Configurações',
          icon: <Settings className="w-4 h-4 text-cyan-400 shrink-0" />,
          isActive: ministryActiveView === 'configuracoes',
          onClick: () => {
            setMinistryActiveView('configuracoes');
            setIsMenuOpen(false);
          },
        }
      );
    }
  }

  if (isAgencyView) {
    menuEntries.push({
      id: 'agency-settings',
      label: 'Configurações',
      icon: <Settings className="w-4 h-4 text-cyan-400 shrink-0" />,
      isActive: agencyActiveView === 'settings',
      onClick: () => {
        setAgencyActiveView(agencyActiveView === 'settings' ? 'schedule' : 'settings');
        setIsMenuOpen(false);
      },
    });
  }

  if (hasSideMenu) {
    menuEntries.push(
      {
        id: 'toggle-theme',
        label: theme === 'light' ? 'Modo escuro' : 'Modo claro',
        icon:
          theme === 'light' ? (
            <Moon className="w-4 h-4 text-cyan-400 shrink-0" />
          ) : (
            <Sun className="w-4 h-4 text-amber-400 shrink-0" />
          ),
        onClick: () => {
          toggleTheme();
          setIsMenuOpen(false);
        },
      },
      {
        id: 'logout',
        label: 'Sair',
        icon: <LogOut className="w-4 h-4 text-rose-400 shrink-0" />,
        variant: 'danger',
        dividerBefore: true,
        onClick: () => {
          setIsMenuOpen(false);
          logout();
        },
      }
    );
  }

  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 border-b border-slate-800 backdrop-blur-xl text-white shadow-lg transition-colors duration-200">
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-3">
          
          {/* Left Side: Classic Dropdown Menu Trigger + Active Tab Title */}
          <div className="relative flex items-center gap-2 sm:gap-3 min-w-0">
            
            {/* Menu Trigger (opens Classic Dropdown Menu) */}
            {hasSideMenu && (
              <button
                ref={menuTriggerRef}
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                aria-expanded={isMenuOpen}
                aria-haspopup="menu"
                aria-label={isMenuOpen ? 'Fechar menu' : 'Abrir menu'}
                title={isMenuOpen ? 'Fechar menu' : 'Abrir menu'}
                className="qhall-menu-trigger w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center gap-[4.5px] cursor-pointer transition-colors shrink-0"
              >
                <span
                  className={`qhall-hamburger-line block h-[2px] rounded-full ${
                    isMenuOpen ? 'w-5 translate-y-[6.5px] rotate-45' : 'w-5 sm:w-[22px]'
                  }`}
                />
                <span
                  className={`qhall-hamburger-line block h-[2px] rounded-full ${
                    isMenuOpen ? 'w-0 opacity-0' : 'w-5 sm:w-[22px] opacity-100'
                  }`}
                />
                <span
                  className={`qhall-hamburger-line block h-[2px] rounded-full ${
                    isMenuOpen ? 'w-5 -translate-y-[6.5px] -rotate-45' : 'w-5 sm:w-[22px]'
                  }`}
                />
              </button>
            )}

            {/* Active Tab Title (or Louvor QHall when signed out) */}
            <div
              onClick={() => {
                if (isMasterView) {
                  setMinistryActiveView('home');
                  setIsMenuOpen(false);
                } else if (isAgencyView) {
                  setAgencyActiveView('schedule');
                  setIsMenuOpen(false);
                } else if (isConstrutoraView) {
                  setConstrutoraActiveView('schedule');
                  setIsMenuOpen(false);
                } else if (isPartnerView) {
                  setPartnerActiveView('schedule');
                  setIsMenuOpen(false);
                }
              }}
              className={`min-w-0 ${
                isMasterView || isAgencyView || isConstrutoraView || isPartnerView
                  ? 'cursor-pointer group'
                  : ''
              }`}
            >
              <h1 className="syncz-brand-title font-extrabold text-lg sm:text-2xl tracking-tight text-transparent bg-clip-text truncate">
                {isMasterView
                  ? ministryActiveView === 'home'
                    ? 'Dashboard'
                    : ministryActiveView === 'pessoas' ||
                        ministryActiveView === 'incluir_cadastro'
                      ? 'Pessoas'
                      : ministryActiveView === 'historico'
                        ? 'Histórico'
                        : ministryActiveView === 'escalas'
                          ? 'Escalas'
                          : ministryActiveView === 'repertorio'
                            ? 'Repertório'
                            : ministryActiveView === 'avaliacao'
                              ? 'Avaliações'
                              : ministryActiveView === 'equipamentos'
                                ? 'Equipamentos'
                                : ministryActiveView === 'relatorios'
                                  ? 'Relatórios'
                                  : ministryActiveView === 'configuracoes'
                                    ? 'Configurações'
                                    : 'Louvor QHall'
                  : 'Louvor QHall'}
              </h1>
            </div>

          </div>

          {/* Right Side: Pessoas Actions (Pessoas Icon, Cadastrar Pessoa Icon, Lupa Search Icon) or Theme Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {isPessoasTab && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* Ícone de Pessoas (lista integrantes ativos) */}
                <button
                  type="button"
                  onClick={() => setMinistryActiveView('pessoas')}
                  title="Pessoas cadastradas"
                  aria-label="Pessoas cadastradas"
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    ministryActiveView === 'pessoas'
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>

                {/* Ícone de Histórico (integrantes que não fazem mais parte) */}
                <button
                  type="button"
                  onClick={() => setMinistryActiveView('historico')}
                  title="Histórico de integrantes"
                  aria-label="Histórico de integrantes"
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    ministryActiveView === 'historico'
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <History className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>

                {/* Ícone de Cadastrar Pessoa (exclusivo para Administrador) */}
                {isMinistryAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsHeaderSearchOpen(false);
                      triggerNewMinistryMember();
                    }}
                    title="Incluir cadastro de pessoa"
                    aria-label="Incluir cadastro de pessoa"
                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                      ministryActiveView === 'incluir_cadastro'
                        ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                        : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                  </button>
                )}

                {/* Ícone de Lupa para buscar pelo nome */}
                <button
                  type="button"
                  onClick={() => {
                    if (ministryActiveView === 'incluir_cadastro') {
                      setMinistryActiveView('pessoas');
                    }
                    setIsHeaderSearchOpen((prev) => !prev);
                  }}
                  title="Buscar pelo nome"
                  aria-label="Buscar pelo nome"
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    isHeaderSearchOpen || ministryMemberSearch.trim().length > 0
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <Search className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>
              </div>
            )}

            {isEquipamentosTab && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* Ícone de Incluir Equipamento (exclusivo para Administrador) */}
                {isMinistryAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsHeaderSearchOpen(false);
                      triggerNewMinistryEquipment();
                    }}
                    title="Incluir equipamento"
                    aria-label="Incluir equipamento"
                    className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white"
                  >
                    <Plus className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                  </button>
                )}

                {/* Ícone de Lupa para buscar equipamentos */}
                <button
                  type="button"
                  onClick={() => setIsHeaderSearchOpen((prev) => !prev)}
                  title="Buscar equipamento"
                  aria-label="Buscar equipamento"
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    isHeaderSearchOpen || ministryEquipmentSearch.trim().length > 0
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <Search className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>
              </div>
            )}

            {isEscalasTab && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {isMinistryAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderSearchOpen(false);
                        triggerNewMinistrySchedule();
                      }}
                      title="Nova escala"
                      aria-label="Nova escala"
                      className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white"
                    >
                      <Plus className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderSearchOpen(false);
                        triggerBatchMinistrySchedule();
                      }}
                      title="Inclusão em lote de escalas"
                      aria-label="Inclusão em lote de escalas"
                      className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white"
                    >
                      <ListPlus className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setIsHeaderSearchOpen((prev) => !prev)}
                  title="Buscar escala"
                  aria-label="Buscar escala"
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    isHeaderSearchOpen || ministryScheduleSearch.trim().length > 0
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <Search className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>
              </div>
            )}

            {isRepertorioTab && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {canEvaluateVocal && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsHeaderSearchOpen(false);
                      triggerNewMinistrySong();
                    }}
                    title="Incluir música no repertório"
                    aria-label="Incluir música no repertório"
                    className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white"
                  >
                    <Plus className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsHeaderSearchOpen((prev) => !prev)}
                  title="Buscar música no repertório"
                  aria-label="Buscar música no repertório"
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    isHeaderSearchOpen || ministryRepertoireSearch.trim().length > 0
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <Search className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>
              </div>
            )}

            {isAvaliacaoTab && ministrySelectedEvaluationType === 'vocal' && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* Ícone de Comparativo de Avaliação Vocal por Critério */}
                <button
                  type="button"
                  onClick={() =>
                    setMinistryEvaluationSubView(
                      ministryEvaluationSubView === 'comparative'
                        ? 'none'
                        : 'comparative'
                    )
                  }
                  title="Comparativo de avaliação vocal"
                  aria-label="Comparativo de avaliação vocal"
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    ministryEvaluationSubView === 'comparative'
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>

                {/* Ícone de Fichas de Avaliação Vocal Salvas */}
                <button
                  type="button"
                  onClick={() =>
                    setMinistryEvaluationSubView(
                      ministryEvaluationSubView === 'list' ? 'none' : 'list'
                    )
                  }
                  title="Fichas de avaliação vocal"
                  aria-label="Fichas de avaliação vocal"
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    ministryEvaluationSubView === 'list'
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>

                {/* Ícone de Nova Avaliação Vocal */}
                <button
                  type="button"
                  onClick={() => triggerNewMinistryEvaluation()}
                  title="Nova avaliação vocal"
                  aria-label="Nova avaliação vocal"
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    ministryEvaluationSubView === 'form'
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>
              </div>
            )}

            {isAvaliacaoTab && ministrySelectedEvaluationType === 'bateria' && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* Ícone de Comparativo de Avaliação de Bateristas por Critério */}
                <button
                  type="button"
                  onClick={() =>
                    setMinistryDrumEvaluationSubView(
                      ministryDrumEvaluationSubView === 'comparative'
                        ? 'none'
                        : 'comparative'
                    )
                  }
                  title="Comparativo de avaliação de bateristas"
                  aria-label="Comparativo de avaliação de bateristas"
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    ministryDrumEvaluationSubView === 'comparative'
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>

                {/* Ícone de Fichas de Avaliação de Bateria Salvas */}
                <button
                  type="button"
                  onClick={() =>
                    setMinistryDrumEvaluationSubView(
                      ministryDrumEvaluationSubView === 'list' ? 'none' : 'list'
                    )
                  }
                  title="Fichas de avaliação de bateria"
                  aria-label="Fichas de avaliação de bateria"
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    ministryDrumEvaluationSubView === 'list'
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>

                {/* Ícone de Nova Avaliação de Bateria */}
                <button
                  type="button"
                  onClick={() => triggerNewMinistryDrumEvaluation()}
                  title="Nova avaliação de bateria"
                  aria-label="Nova avaliação de bateria"
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    ministryDrumEvaluationSubView === 'form'
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                </button>
              </div>
            )}

            {isAvaliacaoTab &&
              ministrySelectedEvaluationType === 'instrumentistas' && (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {/* Ícone de Comparativo de Avaliação de Instrumentistas por Critério */}
                  <button
                    type="button"
                    onClick={() =>
                      setMinistryInstrumentEvaluationSubView(
                        ministryInstrumentEvaluationSubView === 'comparative'
                          ? 'none'
                          : 'comparative'
                      )
                    }
                    title="Comparativo de avaliação de instrumentistas"
                    aria-label="Comparativo de avaliação de instrumentistas"
                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                      ministryInstrumentEvaluationSubView === 'comparative'
                        ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                        : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                  </button>

                  {/* Ícone de Fichas de Avaliação de Instrumentistas Salvas */}
                  <button
                    type="button"
                    onClick={() =>
                      setMinistryInstrumentEvaluationSubView(
                        ministryInstrumentEvaluationSubView === 'list'
                          ? 'none'
                          : 'list'
                      )
                    }
                    title="Fichas de avaliação de instrumentistas"
                    aria-label="Fichas de avaliação de instrumentistas"
                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                      ministryInstrumentEvaluationSubView === 'list'
                        ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                        : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                  </button>

                  {/* Ícone de Nova Avaliação de Instrumentistas */}
                  <button
                    type="button"
                    onClick={() => triggerNewMinistryInstrumentEvaluation()}
                    title="Nova avaliação de instrumentistas"
                    aria-label="Nova avaliação de instrumentistas"
                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                      ministryInstrumentEvaluationSubView === 'form'
                        ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                        : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                  </button>
                </div>
              )}

            {isAvaliacaoTab &&
              ministrySelectedEvaluationType === 'ministros' && (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {/* Ícone de Comparativo de Avaliação de Ministros por Critério */}
                  <button
                    type="button"
                    onClick={() =>
                      setMinistryMinisterEvaluationSubView(
                        ministryMinisterEvaluationSubView === 'comparative'
                          ? 'none'
                          : 'comparative'
                      )
                    }
                    title="Comparativo de avaliação de ministros"
                    aria-label="Comparativo de avaliação de ministros"
                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                      ministryMinisterEvaluationSubView === 'comparative'
                        ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                        : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                  </button>

                  {/* Ícone de Fichas de Avaliação de Ministros Salvas */}
                  <button
                    type="button"
                    onClick={() =>
                      setMinistryMinisterEvaluationSubView(
                        ministryMinisterEvaluationSubView === 'list'
                          ? 'none'
                          : 'list'
                      )
                    }
                    title="Fichas de avaliação de ministros"
                    aria-label="Fichas de avaliação de ministros"
                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                      ministryMinisterEvaluationSubView === 'list'
                        ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                        : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                  </button>

                  {/* Ícone de Nova Avaliação de Ministros */}
                  <button
                    type="button"
                    onClick={() => triggerNewMinistryMinisterEvaluation()}
                    title="Nova avaliação de ministros"
                    aria-label="Nova avaliação de ministros"
                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                      ministryMinisterEvaluationSubView === 'form'
                        ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                        : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                  </button>
                </div>
              )}

            {isRelatoriosTab && (
              <div className="inline-flex items-center gap-0.5 p-0.5 sm:p-1 rounded-xl bg-slate-950/80 border border-slate-700/80">
                {(
                  [
                    { id: 'active', label: 'Ativos' },
                    { id: 'history', label: 'Histórico' },
                    { id: 'all', label: 'Todos' },
                  ] as { id: 'active' | 'history' | 'all'; label: string }[]
                ).map((opt) => {
                  const isActive = ministryReportStatusFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMinistryReportStatusFilter(opt.id)}
                      className={`px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg text-[10.5px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap border ${
                        isActive
                          ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-sm'
                          : 'border-transparent text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {!currentUser && (
              <button
                type="button"
                onClick={toggleTheme}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-slate-300 text-xs font-semibold transition-all cursor-pointer shadow-sm"
                title={theme === 'light' ? 'Mudar para Modo Escuro' : 'Mudar para Modo Claro'}
              >
                {theme === 'light' ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="hidden sm:inline">Modo Escuro</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span className="hidden sm:inline">Modo Claro</span>
                  </>
                )}
              </button>
            )}
          </div>

        </div>

        {/* Barra de busca no cabeçalho superior (aberta ao clicar no ícone de lupa na aba Pessoas) */}
        {isPessoasTab && (isHeaderSearchOpen || ministryMemberSearch.trim().length > 0) && (
          <div className="pb-3 pt-1 animate-in fade-in">
            <div className="relative">
              <Search className="w-4 h-4 text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={ministryMemberSearch}
                onChange={(e) => {
                  if (ministryActiveView === 'incluir_cadastro') {
                    setMinistryActiveView('pessoas');
                  }
                  setMinistryMemberSearch(e.target.value);
                }}
                placeholder={
                  ministryActiveView === 'historico'
                    ? 'Buscar no histórico pelo nome...'
                    : 'Buscar integrante pelo nome...'
                }
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 transition-colors"
              />
              <button
                type="button"
                onClick={() => {
                  setMinistryMemberSearch('');
                  setIsHeaderSearchOpen(false);
                }}
                title="Fechar busca"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 absolute right-2 top-1/2 -translate-y-1/2 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Barra de busca no cabeçalho superior (aberta ao clicar no ícone de lupa na aba Equipamentos) */}
        {isEquipamentosTab && (isHeaderSearchOpen || ministryEquipmentSearch.trim().length > 0) && (
          <div className="pb-3 pt-1 animate-in fade-in">
            <div className="relative">
              <Search className="w-4 h-4 text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={ministryEquipmentSearch}
                onChange={(e) => setMinistryEquipmentSearch(e.target.value)}
                placeholder="Buscar equipamento, marca, categoria ou situação..."
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 transition-colors"
              />
              <button
                type="button"
                onClick={() => {
                  setMinistryEquipmentSearch('');
                  setIsHeaderSearchOpen(false);
                }}
                title="Fechar busca"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 absolute right-2 top-1/2 -translate-y-1/2 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Barra de busca no cabeçalho superior (aba Escalas) */}
        {isEscalasTab && (isHeaderSearchOpen || ministryScheduleSearch.trim().length > 0) && (
          <div className="pb-3 pt-1 animate-in fade-in">
            <div className="relative">
              <Search className="w-4 h-4 text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={ministryScheduleSearch}
                onChange={(e) => setMinistryScheduleSearch(e.target.value)}
                placeholder="Buscar escala por culto, ministro, integrante ou música..."
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 transition-colors"
              />
              <button
                type="button"
                onClick={() => {
                  setMinistryScheduleSearch('');
                  setIsHeaderSearchOpen(false);
                }}
                title="Fechar busca"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 absolute right-2 top-1/2 -translate-y-1/2 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Barra de busca no cabeçalho superior (aba Repertório) */}
        {isRepertorioTab && (isHeaderSearchOpen || ministryRepertoireSearch.trim().length > 0) && (
          <div className="pb-3 pt-1 animate-in fade-in">
            <div className="relative">
              <Search className="w-4 h-4 text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={ministryRepertoireSearch}
                onChange={(e) => setMinistryRepertoireSearch(e.target.value)}
                placeholder="Buscar música por título, artista, tom ou categoria..."
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 transition-colors"
              />
              <button
                type="button"
                onClick={() => {
                  setMinistryRepertoireSearch('');
                  setIsHeaderSearchOpen(false);
                }}
                title="Fechar busca"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 absolute right-2 top-1/2 -translate-y-1/2 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        {/* Menu Clássico Descendo em Linha com Efeito de Crescimento ao Passar por Cima */}
        {hasSideMenu && isMenuOpen && (
          <div
            ref={menuPanelRef}
            role="menu"
            aria-label="Menu de navegação"
            onMouseLeave={() => setHoveredMenuIndex(null)}
            className="qhall-header-menu-panel absolute top-full left-0 sm:left-6 lg:left-8 w-48 sm:w-52 z-50 px-2 py-2 flex flex-col gap-0.5 overflow-visible"
          >
            {menuEntries.map((entry, idx) => {
              const isDanger = entry.variant === 'danger';
              const isHovered = hoveredMenuIndex === idx;
              const isNeighbor =
                hoveredMenuIndex !== null && Math.abs(hoveredMenuIndex - idx) === 1;
              const shiftDir =
                hoveredMenuIndex === null || hoveredMenuIndex === idx
                  ? 0
                  : idx < hoveredMenuIndex
                    ? -2
                    : 2;

              const rowTransform = isHovered
                ? 'scale(1.04)'
                : isNeighbor
                  ? `translateY(${shiftDir}px) scale(1.015)`
                  : shiftDir !== 0
                    ? `translateY(${shiftDir}px)`
                    : 'none';

              const contentTransform = isHovered
                ? 'scale(1.07) translateX(3px)'
                : isNeighbor
                  ? 'scale(1.02) translateX(1px)'
                  : 'none';

              return (
                <React.Fragment key={entry.id}>
                  {entry.dividerBefore && (
                    <div
                      role="separator"
                      className="my-1.5 mx-2 h-px bg-slate-700/60"
                    />
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    aria-current={entry.isActive ? 'page' : undefined}
                    onClick={entry.onClick}
                    onPointerEnter={(e) => {
                      if (e.pointerType !== 'touch') {
                        setHoveredMenuIndex(idx);
                      }
                    }}
                    onFocus={() => setHoveredMenuIndex(idx)}
                    onBlur={() =>
                      setHoveredMenuIndex((prev) => (prev === idx ? null : prev))
                    }
                    style={{ transform: rowTransform }}
                    className={`qhall-header-menu-item relative w-full flex items-center rounded-lg px-2.5 py-2 text-left text-[13.5px] font-medium cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70 ${
                      isHovered ? 'z-10 qhall-header-menu-item-hovered' : 'z-0'
                    } ${
                      isDanger
                        ? 'qhall-header-menu-item-danger text-rose-400'
                        : entry.isActive
                          ? 'qhall-header-menu-item-active text-orange-400 font-semibold'
                          : 'text-slate-200'
                    }`}
                  >
                    <span
                      style={{ transform: contentTransform }}
                      className="qhall-header-menu-item-inner flex items-center gap-2.5 w-full origin-left"
                    >
                      <span className="inline-flex items-center justify-center shrink-0">
                        {entry.icon}
                      </span>
                      <span className="whitespace-nowrap leading-snug">
                        {entry.label}
                      </span>
                    </span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
};

