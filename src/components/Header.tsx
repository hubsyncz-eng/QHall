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
} from 'lucide-react';
import { ClaveDeSolIcon } from './MinistryRoleIcons.tsx';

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
  const [isHeaderSearchOpen, setIsHeaderSearchOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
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
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isMenuOpen]);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [currentUser, adminPerspective]);

  const isPessoasTab =
    isMasterView &&
    (ministryActiveView === 'pessoas' ||
      ministryActiveView === 'historico' ||
      ministryActiveView === 'incluir_cadastro');

  useEffect(() => {
    if (!isPessoasTab) {
      setIsHeaderSearchOpen(false);
    }
  }, [isPessoasTab]);

  useEffect(() => {
    if (isHeaderSearchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isHeaderSearchOpen]);

  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 border-b border-slate-800 backdrop-blur-xl text-white shadow-lg transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-3">
          
          {/* Logo and Brand (with Agency/Partner/Master Options Menu on Left Icon click) */}
          <div className="relative flex items-center gap-3" ref={menuRef}>
            
            {/* Brand Calendar Icon (clickable in all authenticated views to open options menu) */}
            <button
              type="button"
              onClick={() => {
                if (hasSideMenu) {
                  setIsMenuOpen((prev) => !prev);
                }
              }}
              title={
                isMasterView
                  ? 'Abrir menu de opções'
                  : isAgencyView
                    ? 'Abrir menu de opções da agência'
                    : isPartnerView
                      ? 'Abrir menu de opções do parceiro'
                      : isConstrutoraView
                        ? 'Abrir menu de opções da construtora'
                        : 'QHall'
              }
              className={`syncz-header-logo-box w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-tr from-cyan-500/20 via-blue-500/20 to-indigo-500/20 border border-cyan-500/40 flex items-center justify-center shadow-lg shadow-cyan-500/15 transition-all ${
                hasSideMenu
                  ? 'cursor-pointer hover:border-cyan-400 hover:scale-105'
                  : 'cursor-default'
              }`}
            >
              <ClaveDeSolIcon className="w-6 h-6 text-cyan-400 drop-shadow-sm" />
            </button>

            {/* QHall Brand Title */}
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
              className={
                isMasterView || isAgencyView || isConstrutoraView || isPartnerView
                  ? 'cursor-pointer group'
                  : ''
              }
            >
              <h1 className="syncz-brand-title font-extrabold text-xl sm:text-2xl tracking-tight text-transparent bg-clip-text">
                Louvor QHall
              </h1>
            </div>

            {/* Agency / Partner View Left Options Bar */}
            {hasSideMenu && isMenuOpen && (
              <div className="syncz-agency-menu absolute left-0 top-full mt-2.5 w-56 rounded-2xl bg-slate-900 border border-slate-700/90 shadow-2xl py-2 z-50 overflow-hidden animate-in fade-in">
                {isAgencyView && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setAgencyActiveView(
                          agencyActiveView === 'dashboard' ? 'schedule' : 'dashboard'
                        );
                        setIsMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        agencyActiveView === 'dashboard'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <BarChart3 className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>Dashboard</span>
                    </button>

                    {!currentUser?.isAgencyUser && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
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
                          }}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
                        >
                          <Building2 className="w-4 h-4 text-blue-400 shrink-0" />
                          <span>Dados da Agência</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setAgencyActiveView(agencyActiveView === 'partners' ? 'schedule' : 'partners');
                            setIsMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                            agencyActiveView === 'partners'
                              ? 'bg-cyan-500/20 text-cyan-300'
                              : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <Users className="w-4 h-4 text-cyan-400 shrink-0" />
                          <span>Parceiros</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setAgencyActiveView(
                              agencyActiveView === 'construtoras' ? 'schedule' : 'construtoras'
                            );
                            setIsMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                            agencyActiveView === 'construtoras'
                              ? 'bg-cyan-500/20 text-cyan-300'
                              : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>Construtoras</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setAgencyActiveView(agencyActiveView === 'users' ? 'schedule' : 'users');
                            setIsMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                            agencyActiveView === 'users'
                              ? 'bg-cyan-500/20 text-cyan-300'
                              : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <UserCheck className="w-4 h-4 text-blue-400 shrink-0" />
                          <span>Usuários</span>
                        </button>
                      </>
                    )}
                  </>
                )}

                {isPartnerView && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setPartnerActiveView(
                          partnerActiveView === 'dashboard' ? 'schedule' : 'dashboard'
                        );
                        setIsMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        partnerActiveView === 'dashboard'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <BarChart3 className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>Dashboard</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const activePartnerId = currentUser?.role === 'partner' ? (currentUser.partnerId || currentUser.id) : currentPartner?.id;
                        const targetPartner = partners.find((p) => p.id === activePartnerId) || currentPartner || partners[0];
                        openPartnerModal(targetPartner);
                        setIsMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
                    >
                      <Building2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Dados Cadastrais</span>
                    </button>
                  </>
                )}

                {isConstrutoraView && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setConstrutoraActiveView(
                          construtoraActiveView === 'dashboard' ? 'schedule' : 'dashboard'
                        );
                        setIsMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        construtoraActiveView === 'dashboard'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <BarChart3 className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>Dashboard</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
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
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
                    >
                      <Building className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>Dados Cadastrais</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setConstrutoraActiveView(
                          construtoraActiveView === 'partners' ? 'schedule' : 'partners'
                        );
                        setIsMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        construtoraActiveView === 'partners'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Users className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>Parceiros</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setConstrutoraActiveView(
                          construtoraActiveView === 'empreendimentos'
                            ? 'schedule'
                            : 'empreendimentos'
                        );
                        setIsMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        construtoraActiveView === 'empreendimentos'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>Empreendimentos</span>
                    </button>
                  </>
                )}

                {isMasterView && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMinistryActiveView('home');
                        setIsMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        ministryActiveView === 'home'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <BarChart3 className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>Dashboard</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMinistryActiveView('pessoas');
                        setIsMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        ministryActiveView === 'pessoas' ||
                        ministryActiveView === 'historico' ||
                        ministryActiveView === 'incluir_cadastro'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Users className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>Pessoas</span>
                    </button>

                    {canEvaluateVocal && (
                      <button
                        type="button"
                        onClick={() => {
                          setMinistryActiveView('avaliacao');
                          setIsMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          ministryActiveView === 'avaliacao'
                            ? 'bg-cyan-500/20 text-cyan-300'
                            : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <Mic2 className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span>Avaliação Vocal</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setMinistryActiveView('equipamentos');
                        setIsMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        ministryActiveView === 'equipamentos'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Speaker className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>Equipamentos</span>
                    </button>

                    {isMinistryAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setMinistryActiveView('relatorios');
                          setIsMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          ministryActiveView === 'relatorios'
                            ? 'bg-cyan-500/20 text-cyan-300'
                            : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span>Relatórios</span>
                      </button>
                    )}

                    {isMinistryAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setMinistryActiveView('configuracoes');
                          setIsMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          ministryActiveView === 'configuracoes'
                            ? 'bg-cyan-500/20 text-cyan-300'
                            : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <Settings className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span>Configurações</span>
                      </button>
                    )}
                  </>
                )}

                {isAgencyView && (
                  <button
                    type="button"
                    onClick={() => {
                      setAgencyActiveView(
                        agencyActiveView === 'settings' ? 'schedule' : 'settings'
                      );
                      setIsMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      agencyActiveView === 'settings'
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Settings className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>Configurações</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
                >
                  {theme === 'light' ? (
                    <>
                      <Moon className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>Modo escuro</span>
                    </>
                  ) : (
                    <>
                      <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>Modo claro</span>
                    </>
                  )}
                </button>

                <div className="my-1 border-t border-slate-800" />

                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-rose-300 hover:bg-slate-800 hover:text-rose-200 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>Sair</span>
                </button>
              </div>
            )}
          </div>

          {/* Right Side: Pessoas Actions (Pessoas Icon, Cadastrar Pessoa Icon, Lupa Search Icon) or Theme Switcher */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {isPessoasTab && (
              <div className="flex items-center gap-2">
                {/* Ícone de Pessoas (lista integrantes ativos) */}
                <button
                  type="button"
                  onClick={() => setMinistryActiveView('pessoas')}
                  title="Pessoas cadastradas"
                  aria-label="Pessoas cadastradas"
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    ministryActiveView === 'pessoas'
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <Users className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>

                {/* Ícone de Histórico (integrantes que não fazem mais parte) */}
                <button
                  type="button"
                  onClick={() => setMinistryActiveView('historico')}
                  title="Histórico de integrantes"
                  aria-label="Histórico de integrantes"
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    ministryActiveView === 'historico'
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <History className="w-4 h-4 sm:w-5 sm:h-5" />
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
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                      ministryActiveView === 'incluir_cadastro'
                        ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                        : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    <UserPlus className="w-4 h-4 sm:w-5 sm:h-5" />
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
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                    isHeaderSearchOpen || ministryMemberSearch.trim().length > 0
                      ? 'bg-gradient-to-tr from-cyan-500/25 via-blue-500/25 to-indigo-500/25 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
                  }`}
                >
                  <Search className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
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
      </div>
    </header>
  );
};

