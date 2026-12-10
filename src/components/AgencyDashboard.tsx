import React, { useState, useMemo, useEffect } from 'react';
import { useRealtime } from '../context/RealtimeContext.tsx';
import {
  TimeSlot,
  Booking,
  PartnerProfile,
  Consultant,
  ConstrutoraEmpreendimento,
  PartnerBookingRule,
} from '../types/index.ts';
import {
  DAYS_OF_WEEK,
  getMonday,
  addDays,
  formatDateToISO,
  formatNumericDate,
  formatPortugueseDate,
  getNextBusinessDayISO,
} from '../utils/dateUtils.ts';
import {
  BRAZILIAN_STATES,
  CITIES_BY_STATE_FALLBACK,
  fetchCitiesByState,
} from '../utils/brazilLocations.ts';
import { SlotCard } from './SlotCard.tsx';
import { PartnerRegisterModal } from './PartnerRegisterModal.tsx';
import { PartnerView } from './PartnerView.tsx';
import { AgencyAnalyticsDashboard } from './AgencyAnalyticsDashboard.tsx';
import {
  CalendarDays,
  CalendarCheck,
  Layers,
  PlusCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Users,
  UserCheck,
  Eye,
  ArrowLeft,
  X,
  Loader2,
  Trash2,
  Edit3,
  Search,
  Building2,
  BarChart3,
  MapPin,
  XCircle,
  RefreshCw,
  UserX,
  AlertCircle,
  Filter,
  Settings,
  Clock,
} from 'lucide-react';

type QuickStatusFilter =
  | 'Aprovado'
  | 'Reprovado'
  | 'Comitê'
  | 'Remarcar'
  | 'Não compareceu'
  | 'Pendentes'
  | null;

interface AgencyDashboardProps {
  onOpenBatchModal: () => void;
  onOpenSingleSlotModal: () => void;
  onBookSlot?: (slot: TimeSlot, booking?: Booking) => void;
}

export const AgencyDashboard: React.FC<AgencyDashboardProps> = ({
  onOpenBatchModal,
  onOpenSingleSlotModal,
  onBookSlot,
}) => {
  const {
    slots,
    bookings,
    partners,
    consultants,
    currentUser,
    currentAgency,
    agencies,
    openAgencyModal,
    setCurrentPartner,
    cancelBooking,
    agencyActiveView,
    setAgencyActiveView,
    registerConsultant,
    updateConsultant,
    deleteConsultant,
    togglePartnerAgencyAccess,
    togglePartnerConstrutoraAccess,
    updatePartner,
    updateAgency,
  } = useRealtime();

  const activeAgencyId = useMemo(() => {
    if (currentUser?.role === 'agency') {
      return currentUser.agencyId || currentUser.id;
    }
    return currentAgency?.id || currentUser?.agencyId || agencies[0]?.id || 'ag_1';
  }, [currentAgency, currentUser, agencies]);

  const activeAgency = useMemo(() => {
    return agencies.find((a) => a.id === activeAgencyId) || currentAgency;
  }, [agencies, activeAgencyId, currentAgency]);

  // Booking rule settings for the active agency
  const [bookingRuleMode, setBookingRuleMode] = useState<PartnerBookingRule>(
    activeAgency?.partnerBookingRule || 'previous_day'
  );
  const [bookingCutoffTime, setBookingCutoffTime] = useState<string>(
    activeAgency?.partnerBookingCutoffTime || '18:00'
  );
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setBookingRuleMode(activeAgency?.partnerBookingRule || 'previous_day');
    setBookingCutoffTime(activeAgency?.partnerBookingCutoffTime || '18:00');
  }, [activeAgency?.id, activeAgency?.partnerBookingRule, activeAgency?.partnerBookingCutoffTime]);

  const handleSaveBookingSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAgency) return;
    setSavingSettings(true);
    try {
      await updateAgency(activeAgency.id, {
        name: activeAgency.name,
        email: activeAgency.email,
        partnerBookingRule: bookingRuleMode,
        partnerBookingCutoffTime: bookingCutoffTime || '18:00',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const sortedPartners = useMemo(() => {
    return [...partners]
      .filter((p) => p.segment?.toLowerCase() !== 'construtora')
      .sort((a, b) =>
        (a.name || '').localeCompare(b.name || '', 'pt-BR', { sensitivity: 'base' })
      );
  }, [partners]);

  const sortedConstrutoras = useMemo(() => {
    return [...partners]
      .filter((p) => p.segment?.toLowerCase() === 'construtora')
      .sort((a, b) =>
        (a.name || '').localeCompare(b.name || '', 'pt-BR', { sensitivity: 'base' })
      );
  }, [partners]);

  // Agency display name matching partner greeting style
  const agencyDisplayName = useMemo(() => {
    const rawName = activeAgency?.name?.trim() || currentUser?.name?.trim() || 'Central';
    if (rawName.toLowerCase().startsWith('agência') || rawName.toLowerCase().startsWith('agencia')) {
      return rawName;
    }
    return `Agência ${rawName}`;
  }, [activeAgency, currentUser]);

  // Partner / Construtora creation / editing / preview state inside Agency View
  const [isNewPartnerModalOpen, setIsNewPartnerModalOpen] = useState(false);
  const [isNewConstrutoraModalOpen, setIsNewConstrutoraModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<PartnerProfile | null>(null);
  const [inspectingPartner, setInspectingPartner] = useState<PartnerProfile | null>(null);

  // Selected Construtora for viewing/adding Empreendimentos by city or linking Partners
  const [selectedConstrutoraForEmpId, setSelectedConstrutoraForEmpId] = useState<string | null>(
    null
  );
  const [construtoraDetailTab, setConstrutoraDetailTab] = useState<
    'empreendimentos' | 'parceiros'
  >('empreendimentos');

  const selectedConstrutoraForEmp = useMemo(() => {
    if (!selectedConstrutoraForEmpId) return null;
    return sortedConstrutoras.find((c) => c.id === selectedConstrutoraForEmpId) || null;
  }, [sortedConstrutoras, selectedConstrutoraForEmpId]);

  useEffect(() => {
    if (agencyActiveView !== 'construtoras') {
      setSelectedConstrutoraForEmpId(null);
      setConstrutoraDetailTab('empreendimentos');
    }
  }, [agencyActiveView]);

  // Empreendimento modal state inside Agency Construtoras view
  const [isEmpModalOpen, setIsEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<ConstrutoraEmpreendimento | null>(null);
  const [empName, setEmpName] = useState('');
  const [empState, setEmpState] = useState('SP');
  const [empCity, setEmpCity] = useState('');
  const [empCitiesList, setEmpCitiesList] = useState<string[]>(
    CITIES_BY_STATE_FALLBACK['SP'] || []
  );
  const [empAddress, setEmpAddress] = useState('');
  const [empDescription, setEmpDescription] = useState('');
  const [empSubmitting, setEmpSubmitting] = useState(false);
  const [empDeleting, setEmpDeleting] = useState(false);
  const [confirmEmpDelete, setConfirmEmpDelete] = useState(false);
  const [empError, setEmpError] = useState<string | null>(null);

  const formatTitleCaseWords = (value: string) => {
    return value
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map(
        (word) =>
          word.charAt(0).toLocaleUpperCase('pt-BR') +
          word.slice(1).toLocaleLowerCase('pt-BR')
      )
      .join(' ');
  };

  useEffect(() => {
    if (!isEmpModalOpen) return;
    let active = true;
    const fallback = CITIES_BY_STATE_FALLBACK[empState] || [];
    setEmpCitiesList((prev) => (prev.length > 0 ? prev : fallback));
    if (fallback.length > 0 && !empCity) {
      setEmpCity(fallback[0]);
    }

    fetchCitiesByState(empState).then((list) => {
      if (!active || list.length === 0) return;
      setEmpCitiesList(list);
      setEmpCity((prev) => (prev && list.includes(prev) ? prev : list[0]));
    });

    return () => {
      active = false;
    };
  }, [empState, isEmpModalOpen]);

  const handleEmpStateChange = (newUf: string) => {
    setEmpState(newUf);
    const fallback = CITIES_BY_STATE_FALLBACK[newUf] || [];
    setEmpCitiesList(fallback);
    if (fallback.length > 0) {
      setEmpCity(fallback[0]);
    } else {
      setEmpCity('');
    }
  };

  const openNewEmpModal = (presetCity?: string, presetState?: string) => {
    const defaultUf = presetState || activeAgency?.state || 'SP';
    const defaultCities = CITIES_BY_STATE_FALLBACK[defaultUf] || ['São Paulo'];
    const targetCity =
      presetCity ||
      (defaultUf === activeAgency?.state && activeAgency?.city
        ? activeAgency.city
        : defaultCities[0] || '');
    setEditingEmp(null);
    setEmpName('');
    setEmpState(defaultUf);
    setEmpCitiesList(
      targetCity && !defaultCities.includes(targetCity)
        ? [targetCity, ...defaultCities]
        : defaultCities
    );
    setEmpCity(targetCity);
    setEmpAddress('');
    setEmpDescription('');
    setConfirmEmpDelete(false);
    setEmpError(null);
    setIsEmpModalOpen(true);
  };

  const openEditEmpModal = (emp: ConstrutoraEmpreendimento) => {
    const initialUf = emp.state || activeAgency?.state || 'SP';
    const fallbackCities = CITIES_BY_STATE_FALLBACK[initialUf] || [];
    setEditingEmp(emp);
    setEmpName(emp.name || '');
    setEmpState(initialUf);
    setEmpCitiesList(
      emp.city && !fallbackCities.includes(emp.city)
        ? [emp.city, ...fallbackCities]
        : fallbackCities
    );
    setEmpCity(emp.city || fallbackCities[0] || '');
    setEmpAddress(emp.address || '');
    setEmpDescription(emp.description || '');
    setConfirmEmpDelete(false);
    setEmpError(null);
    setIsEmpModalOpen(true);
  };

  const handleSaveEmp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConstrutoraForEmp) return;
    if (!empName.trim()) {
      setEmpError('Por favor informe o nome do empreendimento.');
      return;
    }

    setEmpSubmitting(true);
    setEmpError(null);

    const formattedName = formatTitleCaseWords(empName);
    const formattedAddress = empAddress.trim() ? formatTitleCaseWords(empAddress) : '';
    const formattedDescription = empDescription.trim()
      ? formatTitleCaseWords(empDescription)
      : '';

    try {
      const currentList = Array.isArray(selectedConstrutoraForEmp.empreendimentos)
        ? selectedConstrutoraForEmp.empreendimentos
        : [];
      let nextList: ConstrutoraEmpreendimento[];

      if (editingEmp) {
        nextList = currentList.map((item) =>
          item.id === editingEmp.id
            ? {
                ...item,
                name: formattedName,
                state: empState,
                city: empCity,
                address: formattedAddress,
                description: formattedDescription,
              }
            : item
        );
      } else {
        const newEmp: ConstrutoraEmpreendimento = {
          id: `emp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          name: formattedName,
          state: empState,
          city: empCity,
          address: formattedAddress,
          description: formattedDescription,
          allowedAgencyIds: [activeAgencyId],
          createdAt: new Date().toISOString(),
        };
        nextList = [...currentList, newEmp];
      }

      await updatePartner(selectedConstrutoraForEmp.id, {
        ...selectedConstrutoraForEmp,
        empreendimentos: nextList,
      });
      setIsEmpModalOpen(false);
    } catch (err: any) {
      setEmpError(err.message || 'Erro ao salvar empreendimento.');
    } finally {
      setEmpSubmitting(false);
    }
  };

  const toggleEmpreendimentoAgencyAccess = async (empId: string) => {
    if (!selectedConstrutoraForEmp) return;
    const currentList = Array.isArray(selectedConstrutoraForEmp.empreendimentos)
      ? selectedConstrutoraForEmp.empreendimentos
      : [];
    const nextList = currentList.map((item) => {
      if (item.id !== empId) return item;
      const currentAllowed = Array.isArray(item.allowedAgencyIds)
        ? item.allowedAgencyIds
        : [];
      const isCurrentlyAllowed = currentAllowed.includes(activeAgencyId);
      const nextAllowed = isCurrentlyAllowed
        ? currentAllowed.filter((id) => id !== activeAgencyId)
        : [...currentAllowed, activeAgencyId];
      return {
        ...item,
        allowedAgencyIds: nextAllowed,
      };
    });

    await updatePartner(selectedConstrutoraForEmp.id, {
      ...selectedConstrutoraForEmp,
      empreendimentos: nextList,
    });
  };

  const handleDeleteEmp = async () => {
    if (!selectedConstrutoraForEmp || !editingEmp) return;
    if (!confirmEmpDelete) {
      setConfirmEmpDelete(true);
      return;
    }

    setEmpDeleting(true);
    setEmpError(null);
    try {
      const currentList = Array.isArray(selectedConstrutoraForEmp.empreendimentos)
        ? selectedConstrutoraForEmp.empreendimentos
        : [];
      const nextList = currentList.filter((item) => item.id !== editingEmp.id);
      await updatePartner(selectedConstrutoraForEmp.id, {
        ...selectedConstrutoraForEmp,
        empreendimentos: nextList,
      });
      setIsEmpModalOpen(false);
      setEditingEmp(null);
      setConfirmEmpDelete(false);
    } catch (err: any) {
      setEmpError(err.message || 'Erro ao excluir empreendimento.');
    } finally {
      setEmpDeleting(false);
    }
  };

  const selectedConstrutoraEmpByCity = useMemo(() => {
    if (!selectedConstrutoraForEmp) return [];
    const list = Array.isArray(selectedConstrutoraForEmp.empreendimentos)
      ? selectedConstrutoraForEmp.empreendimentos
      : [];
    const groups = new Map<
      string,
      {
        cityLabel: string;
        city: string;
        state: string;
        items: ConstrutoraEmpreendimento[];
      }
    >();

    list.forEach((emp) => {
      const cityClean = (emp.city || '').trim();
      const stateClean = (emp.state || '').trim();
      const cityLabel = cityClean
        ? `${cityClean}${stateClean ? ` - ${stateClean}` : ''}`
        : stateClean || 'Cidade não informada';
      const key = cityLabel.toLowerCase();
      const existing = groups.get(key) || {
        cityLabel,
        city: cityClean,
        state: stateClean,
        items: [],
      };
      existing.items.push(emp);
      groups.set(key, existing);
    });

    return Array.from(groups.values())
      .map((g) => ({
        ...g,
        items: [...g.items].sort((a, b) =>
          (a.name || '').localeCompare(b.name || '', 'pt-BR', { sensitivity: 'base' })
        ),
      }))
      .sort((a, b) =>
        a.cityLabel.localeCompare(b.cityLabel, 'pt-BR', { sensitivity: 'base' })
      );
  }, [selectedConstrutoraForEmp]);

  // User (Consultant) creation / editing modal state
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<Consultant | null>(null);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [userSubmitting, setUserSubmitting] = useState(false);
  const [userDeleting, setUserDeleting] = useState(false);
  const [confirmUserDelete, setConfirmUserDelete] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);

  const openNewUserModal = () => {
    setEditingUser(null);
    setUserName('');
    setUserEmail('');
    setUserPassword('');
    setUserSubmitting(false);
    setUserDeleting(false);
    setConfirmUserDelete(false);
    setUserError(null);
    setIsUserModalOpen(true);
  };

  const openEditUserModal = (c: Consultant) => {
    setEditingUser(c);
    setUserName(c.name || '');
    setUserEmail(c.email || '');
    setUserPassword(c.password || 'usuario123');
    setUserSubmitting(false);
    setUserDeleting(false);
    setConfirmUserDelete(false);
    setUserError(null);
    setIsUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserSubmitting(true);
    setUserError(null);
    try {
      if (editingUser) {
        await updateConsultant(editingUser.id, {
          name: userName,
          email: userEmail,
          password: userPassword,
        });
      } else {
        await registerConsultant({
          agencyId: activeAgencyId,
          name: userName,
          email: userEmail,
          password: userPassword,
        });
      }
      setIsUserModalOpen(false);
      setEditingUser(null);
    } catch (err: any) {
      setUserError(err.message || 'Erro ao salvar usuário.');
    } finally {
      setUserSubmitting(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!editingUser) return;
    if (!confirmUserDelete) {
      setConfirmUserDelete(true);
      return;
    }
    setUserDeleting(true);
    setUserError(null);
    try {
      await deleteConsultant(editingUser.id);
      setIsUserModalOpen(false);
      setEditingUser(null);
      setConfirmUserDelete(false);
    } catch (err: any) {
      setUserError(err.message || 'Erro ao excluir usuário.');
    } finally {
      setUserDeleting(false);
    }
  };

  // Active view tab (always opens showing the bookings of the day)
  const [activeTab, setActiveTab] = useState<'calendar' | 'bookings'>('bookings');

  // Week offset state (0 = current week, 1 = next week, -1 = last week)
  const [weekOffset, setWeekOffset] = useState(0);

  // Today / Day mode state ("Hoje", "Ontem", "Amanhã", etc.) - defaults to true (Hoje)
  const [isTodayMode, setIsTodayMode] = useState(true);
  const [dayOffset, setDayOffset] = useState(0);

  // Day filter (when in week mode)
  const [selectedDayFilter, setSelectedDayFilter] = useState<string | null>(null);

  // Search filter by partner, construtora, client name, or client CPF
  const [searchTerm, setSearchTerm] = useState('');

  // Status filter (Aprovados, Reprovados, Comitê, Remarcar, Não compareceu, Pendentes)
  const [statusFilter, setStatusFilter] = useState<QuickStatusFilter>(null);

  // Reset to day filter and day bookings whenever switching active agency
  useEffect(() => {
    setActiveTab('bookings');
    setIsTodayMode(true);
    setDayOffset(0);
    setWeekOffset(0);
    setSelectedDayFilter(null);
  }, [activeAgencyId]);

  // Cancel booking modal state
  const [cancellingBookingId, setCancellingBookingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const matchesBookingSearch = (b: Booking | undefined, queryStr: string): boolean => {
    const rawTerm = queryStr.trim().toLowerCase();
    if (!rawTerm) return true;
    if (!b) return false;
    const cleanCpfTerm = rawTerm.replace(/\D/g, '');
    const partnerMatch = (b.partnerName || '').toLowerCase().includes(rawTerm);
    const construtoraMatch = (b.construtoraName || '').toLowerCase().includes(rawTerm);
    const clientNameMatch = (b.clientName || '').toLowerCase().includes(rawTerm);
    const repMatch = (b.partnerRepresentative || '').toLowerCase().includes(rawTerm);
    const empMatch = (b.empreendimentoName || '').toLowerCase().includes(rawTerm);
    const clientCpfMatch =
      (b.clientCpf || '').toLowerCase().includes(rawTerm) ||
      (cleanCpfTerm.length > 0 && (b.clientCpf || '').replace(/\D/g, '').includes(cleanCpfTerm));
    return (
      partnerMatch ||
      construtoraMatch ||
      clientNameMatch ||
      repMatch ||
      empMatch ||
      clientCpfMatch
    );
  };

  // Calculate target date when in daily (Hoje) mode
  const targetDayDate = useMemo(() => {
    const d = addDays(new Date(), dayOffset);
    return {
      dateObj: d,
      dateStr: formatDateToISO(d),
    };
  }, [dayOffset]);

  // Calculate current displayed week dates (Monday to Sunday)
  const baseMonday = useMemo(() => {
    if (isTodayMode) {
      return getMonday(targetDayDate.dateObj);
    }
    const today = new Date();
    const monday = getMonday(today);
    monday.setDate(monday.getDate() + weekOffset * 7);
    return monday;
  }, [weekOffset, isTodayMode, targetDayDate]);

  const weekDays = useMemo(() => {
    return [0, 1, 2, 3, 4, 5, 6].map((offset) => {
      const d = addDays(baseMonday, offset);
      return {
        dateStr: formatDateToISO(d),
        dateObj: d,
        dayOfWeek: d.getDay(),
        label: DAYS_OF_WEEK.find((dw) => dw.id === d.getDay())?.name || '',
        short: DAYS_OF_WEEK.find((dw) => dw.id === d.getDay())?.short || '',
      };
    });
  }, [baseMonday]);

  const weekDateSet = useMemo(() => new Set(weekDays.map((w) => w.dateStr)), [weekDays]);

  const todayIso = formatDateToISO(new Date());

  const matchesBookingStatusFilter = (
    b: Booking | undefined,
    filter: QuickStatusFilter,
    slotDateFallback?: string
  ): boolean => {
    if (!filter) return true;
    if (!b) return false;
    if (filter === 'Pendentes') {
      const bookingDate = slotDateFallback || b.slotDate || '';
      return !b.outcome && Boolean(bookingDate) && bookingDate < todayIso;
    }
    return b.outcome === filter;
  };

  // Available slots for this week (before day filter)
  // Do not show available slots from past days, and strictly isolate by activeAgencyId
  const weekVisibleSlots = useMemo(() => {
    return slots.filter((slot) => {
      if (slot.agencyId !== activeAgencyId) return false;
      if (!weekDateSet.has(slot.date)) return false;
      if (slot.status !== 'available') return false;
      if (slot.date < todayIso) return false;
      return true;
    });
  }, [slots, weekDateSet, todayIso, activeAgencyId]);

  // Effective day filter (either from Hoje/daily mode or day chip click)
  const effectiveDayFilter = isTodayMode ? targetDayDate.dateStr : selectedDayFilter;

  // Only Comitê and Pendentes ignore the day/week date filter; all other filters respect the selected day or week
  const isAllDatesStatusFilter =
    statusFilter === 'Comitê' || statusFilter === 'Pendentes';

  // Filtered available slots for the Disponíveis tab
  const filteredSlots = useMemo(() => {
    return !effectiveDayFilter
      ? weekVisibleSlots
      : weekVisibleSlots.filter((slot) => slot.date === effectiveDayFilter);
  }, [weekVisibleSlots, effectiveDayFilter]);

  // Available slots count considering current week/day filter
  const availableThisWeekCount = useMemo(() => {
    return filteredSlots.length;
  }, [filteredSlots]);

  // Group all week visible slots by date (to filter out days with no schedule)
  const allWeekSlotsByDate = useMemo(() => {
    const map = new Map<string, TimeSlot[]>();
    weekDays.forEach((wd) => map.set(wd.dateStr, []));

    weekVisibleSlots.forEach((slot) => {
      const list = map.get(slot.date) || [];
      list.push(slot);
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
      map.set(slot.date, list);
    });

    return map;
  }, [weekVisibleSlots, weekDays]);

  // Days of the week that actually have at least one available schedule
  const activeWeekDays = useMemo(() => {
    return weekDays.filter((wd) => (allWeekSlotsByDate.get(wd.dateStr) || []).length > 0);
  }, [weekDays, allWeekSlotsByDate]);

  // Days to render in the Disponíveis tab
  const displayDays = activeWeekDays;

  // Group filtered slots by date
  const slotsByDate = useMemo(() => {
    const map = new Map<string, TimeSlot[]>();
    weekDays.forEach((wd) => map.set(wd.dateStr, []));

    filteredSlots.forEach((slot) => {
      const list = map.get(slot.date) || [];
      list.push(slot);
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
      map.set(slot.date, list);
    });

    return map;
  }, [filteredSlots, weekDays]);

  const hasSearchQuery = Boolean(searchTerm.trim());

  // Confirmed bookings list:
  // - When searchTerm is typed: search across all bookings of the agency regardless of date or status filters below
  // - When Comitê or Pendentes is selected: show all matching bookings regardless of date
  // - Otherwise: respect the active day or week filter (effectiveDayFilter or weekDateSet) as well as statusFilter
  const filteredBookings = useMemo(() => {
    return bookings
      .filter((b) => {
        if (b.status !== 'confirmed') return false;
        const slot = slots.find((sl) => sl.id === b.slotId);
        const bAgencyId = b.agencyId || slot?.agencyId;
        if (bAgencyId !== activeAgencyId) return false;
        if (slot?.agencyId && slot.agencyId !== activeAgencyId) return false;

        if (hasSearchQuery) {
          return matchesBookingSearch(b, searchTerm);
        }

        const bookingDate = slot?.date || b.slotDate || '';
        if (!isAllDatesStatusFilter) {
          if (effectiveDayFilter) {
            if (bookingDate !== effectiveDayFilter) return false;
          } else {
            if (!weekDateSet.has(bookingDate)) return false;
          }
        }

        if (!matchesBookingStatusFilter(b, statusFilter, bookingDate)) return false;
        return true;
      })
      .sort((a, b) => {
        const slotA = slots.find((sl) => sl.id === a.slotId);
        const slotB = slots.find((sl) => sl.id === b.slotId);
        const dateA = slotA?.date || a.slotDate || '';
        const dateB = slotB?.date || b.slotDate || '';
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        const timeA = slotA?.startTime || a.slotStartTime || '';
        const timeB = slotB?.startTime || b.slotStartTime || '';
        return timeA.localeCompare(timeB);
      });
  }, [
    bookings,
    slots,
    hasSearchQuery,
    isAllDatesStatusFilter,
    searchTerm,
    statusFilter,
    effectiveDayFilter,
    weekDateSet,
    activeAgencyId,
    todayIso,
  ]);

  // Confirmed bookings count for the Agendados button:
  // When searching or when Comitê/Pendentes is active, keep showing the count for the selected day/week on the Agendados button
  const periodBookingsCount = useMemo(() => {
    if (!isAllDatesStatusFilter && !hasSearchQuery) {
      return filteredBookings.length;
    }
    return bookings.filter((b) => {
      if (b.status !== 'confirmed') return false;
      const slot = slots.find((sl) => sl.id === b.slotId);
      const bAgencyId = b.agencyId || slot?.agencyId;
      if (bAgencyId !== activeAgencyId) return false;
      if (slot?.agencyId && slot.agencyId !== activeAgencyId) return false;

      const bookingDate = slot?.date || b.slotDate || '';
      if (effectiveDayFilter) {
        if (bookingDate !== effectiveDayFilter) return false;
      } else {
        if (!weekDateSet.has(bookingDate)) return false;
      }
      if (!hasSearchQuery && !matchesBookingStatusFilter(b, statusFilter, bookingDate)) {
        return false;
      }
      return true;
    }).length;
  }, [
    isAllDatesStatusFilter,
    hasSearchQuery,
    filteredBookings.length,
    bookings,
    slots,
    activeAgencyId,
    effectiveDayFilter,
    weekDateSet,
    statusFilter,
    todayIso,
  ]);

  // Quick status counts:
  // - Comitê and Pendentes are counted across all dates (indifferent to date)
  // - Other status filters (Aprovado, Reprovado, Remarcar, Não compareceu) respect the selected day/week filter
  const statusFilterCounts = useMemo(() => {
    const counts = {
      Aprovado: 0,
      Reprovado: 0,
      Comitê: 0,
      Remarcar: 0,
      'Não compareceu': 0,
      Pendentes: 0,
    };
    bookings.forEach((b) => {
      if (b.status !== 'confirmed') return;
      const slot = slots.find((sl) => sl.id === b.slotId);
      const bAgencyId = b.agencyId || slot?.agencyId;
      if (bAgencyId !== activeAgencyId) return;
      if (slot?.agencyId && slot.agencyId !== activeAgencyId) return;
      if (!matchesBookingSearch(b, searchTerm)) return;

      const bookingDate = slot?.date || b.slotDate || '';

      if (b.outcome === 'Comitê') {
        counts.Comitê += 1;
      }
      if (!b.outcome && Boolean(bookingDate) && bookingDate < todayIso) {
        counts.Pendentes += 1;
      }

      const isInSelectedPeriod = effectiveDayFilter
        ? bookingDate === effectiveDayFilter
        : weekDateSet.has(bookingDate);

      if (isInSelectedPeriod) {
        if (b.outcome === 'Aprovado') counts.Aprovado += 1;
        else if (b.outcome === 'Reprovado') counts.Reprovado += 1;
        else if (b.outcome === 'Remarcar') counts.Remarcar += 1;
        else if (b.outcome === 'Não compareceu') counts['Não compareceu'] += 1;
      }
    });
    return counts;
  }, [
    bookings,
    slots,
    activeAgencyId,
    todayIso,
    effectiveDayFilter,
    weekDateSet,
    searchTerm,
  ]);

  const handleConfirmCancel = async () => {
    if (!cancellingBookingId) return;
    await cancelBooking(cancellingBookingId, cancelReason || 'Cancelado pela Agência Centralizadora');
    setCancellingBookingId(null);
    setCancelReason('');
  };

  if (inspectingPartner) {
    return (
      <div className="space-y-6">
        <div className="bg-emerald-950/60 border border-emerald-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 block">
                Visualização de Parceiro Negocial
              </span>
              <p className="text-xs text-slate-300">
                Visualizando a agenda como <strong className="text-white">{inspectingPartner.name}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setInspectingPartner(null)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white border border-slate-700 text-xs font-semibold transition-colors self-start sm:self-auto cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar para Parceiros
          </button>
        </div>

        <PartnerView onBookSlot={onBookSlot || (() => {})} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {agencyActiveView === 'dashboard' ? (
        <AgencyAnalyticsDashboard onBackToSchedule={() => setAgencyActiveView('schedule')} />
      ) : !currentUser?.isAgencyUser && agencyActiveView === 'partners' ? (
        <div className="space-y-6">
          <div className="flex flex-col gap-3.5 pt-1">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Parceiros Negociais
              </h2>
              <p className="text-sm text-slate-400 mt-1 w-full leading-relaxed">
                Selecione os parceiros do ecossistema que terão acesso à sua agenda
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setAgencyActiveView('schedule')}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs sm:text-sm transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar para Agenda
              </button>

              <button
                type="button"
                onClick={() => setIsNewPartnerModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-emerald-600/25 transition-all cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Novo Parceiro Negocial
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {sortedPartners.map((partner) => {
              const isAllowed =
                Array.isArray(partner.allowedAgencyIds) &&
                partner.allowedAgencyIds.includes(activeAgencyId);

              return (
                <div
                  key={partner.id}
                  onClick={() => setEditingPartner(partner)}
                  className="bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 rounded-2xl px-5 py-4 flex items-center justify-between gap-3 shadow-md transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={isAllowed}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => togglePartnerAgencyAccess(partner.id, activeAgencyId)}
                      title={
                        isAllowed
                          ? 'Parceiro habilitado para agendar nesta agência'
                          : 'Marque para permitir que este parceiro faça agendamentos nesta agência'
                      }
                      className="w-4 h-4 sm:w-5 sm:h-5 rounded border-slate-600 bg-slate-950 text-cyan-500 focus:ring-cyan-500 focus:ring-offset-0 cursor-pointer accent-cyan-500 shrink-0"
                    />
                    <h4 className="font-bold text-white text-base leading-snug truncate group-hover:text-emerald-300 transition-colors">
                      {partner.name}
                    </h4>
                  </div>
                </div>
              );
            })}
          </div>

          {isNewPartnerModalOpen && (
            <PartnerRegisterModal onClose={() => setIsNewPartnerModalOpen(false)} />
          )}

          {editingPartner && (
            <PartnerRegisterModal
              partnerToEdit={editingPartner}
              onClose={() => setEditingPartner(null)}
            />
          )}
        </div>
      ) : !currentUser?.isAgencyUser && agencyActiveView === 'construtoras' ? (
        <div className="space-y-6">
          {selectedConstrutoraForEmp ? (
            <>
              <div className="flex flex-col gap-3.5 pt-1">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                    {selectedConstrutoraForEmp.logoUrl?.trim() ? (
                      <img
                        src={selectedConstrutoraForEmp.logoUrl.trim()}
                        alt={selectedConstrutoraForEmp.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <Building2 className="w-5 h-5 text-amber-400" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                      {selectedConstrutoraForEmp.name}
                    </h2>
                    <p className="text-sm text-slate-400 mt-0.5 w-full leading-relaxed">
                      {construtoraDetailTab === 'parceiros'
                        ? 'Gerencie os parceiros vinculados a esta construtora dentre os parceiros cadastrados.'
                        : 'Lista de empreendimentos da construtora organizados por cidade.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedConstrutoraForEmpId(null)}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs sm:text-sm transition-all cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Voltar para Construtoras
                  </button>

                  <button
                    type="button"
                    onClick={() => setConstrutoraDetailTab('empreendimentos')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm border transition-all cursor-pointer ${
                      construtoraDetailTab === 'empreendimentos'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
                    }`}
                  >
                    <Building2 className="w-4 h-4 text-amber-400" />
                    Empreendimentos (
                    {Array.isArray(selectedConstrutoraForEmp.empreendimentos)
                      ? selectedConstrutoraForEmp.empreendimentos.length
                      : 0}
                    )
                  </button>

                  <button
                    type="button"
                    onClick={() => setConstrutoraDetailTab('parceiros')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm border transition-all cursor-pointer ${
                      construtoraDetailTab === 'parceiros'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
                    }`}
                  >
                    <Users className="w-4 h-4 text-emerald-400" />
                    Parceiros Vinculados (
                    {
                      sortedPartners.filter(
                        (p) =>
                          Array.isArray(p.allowedConstrutoraIds) &&
                          p.allowedConstrutoraIds.includes(selectedConstrutoraForEmp.id)
                      ).length
                    }
                    )
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setConstrutoraDetailTab('empreendimentos');
                      openNewEmpModal();
                    }}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-amber-600/25 transition-all cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Incluir Empreendimento
                  </button>
                </div>
              </div>

              {construtoraDetailTab === 'parceiros' ? (
                <div className="flex flex-col gap-2.5">
                  {sortedPartners.length === 0 ? (
                    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center">
                      <Users className="w-9 h-9 text-emerald-400 mx-auto mb-2.5 opacity-80" />
                      <h4 className="text-sm sm:text-base font-bold text-white">
                        Nenhum parceiro negocial cadastrado
                      </h4>
                      <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                        Cadastre parceiros na aba de Parceiros para vinculá-los a esta construtora.
                      </p>
                    </div>
                  ) : (
                    sortedPartners.map((partner) => {
                      const isAllowed =
                        Array.isArray(partner.allowedConstrutoraIds) &&
                        partner.allowedConstrutoraIds.includes(selectedConstrutoraForEmp.id);

                      return (
                        <div
                          key={partner.id}
                          onClick={() =>
                            togglePartnerConstrutoraAccess(
                              partner.id,
                              selectedConstrutoraForEmp.id
                            )
                          }
                          className="bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 rounded-2xl px-5 py-4 flex items-center justify-between gap-3 shadow-md transition-all cursor-pointer group"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isAllowed}
                              onClick={(e) => e.stopPropagation()}
                              onChange={() =>
                                togglePartnerConstrutoraAccess(
                                  partner.id,
                                  selectedConstrutoraForEmp.id
                                )
                              }
                              title={
                                isAllowed
                                  ? 'Parceiro habilitado para esta construtora'
                                  : 'Marque para permitir que este parceiro selecione esta construtora nos agendamentos'
                              }
                              className="w-4 h-4 sm:w-5 sm:h-5 rounded border-slate-600 bg-slate-950 text-cyan-500 focus:ring-cyan-500 focus:ring-offset-0 cursor-pointer accent-cyan-500 shrink-0"
                            />
                            <h4 className="font-bold text-white text-base leading-snug truncate group-hover:text-emerald-300 transition-colors">
                              {partner.name}
                            </h4>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : selectedConstrutoraEmpByCity.length === 0 ? (
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center">
                  <Building2 className="w-9 h-9 text-amber-400 mx-auto mb-2.5 opacity-80" />
                  <h4 className="text-sm sm:text-base font-bold text-white">
                    Nenhum empreendimento cadastrado
                  </h4>
                  <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                    Clique em &ldquo;Incluir Empreendimento&rdquo; para cadastrar os empreendimentos desta construtora por cidade.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {selectedConstrutoraEmpByCity.map((cityGroup) => (
                    <div
                      key={cityGroup.cityLabel}
                      className="bg-slate-900/50 border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                            <MapPin className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                              {cityGroup.cityLabel}
                            </h3>
                            <span className="text-[11px] text-slate-400">
                              {cityGroup.items.length}{' '}
                              {cityGroup.items.length === 1
                                ? 'empreendimento cadastrado'
                                : 'empreendimentos cadastrados'}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => openNewEmpModal(cityGroup.city, cityGroup.state)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          Incluir nesta cidade
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {cityGroup.items.map((emp) => {
                          const isEmpAllowed =
                            Array.isArray(emp.allowedAgencyIds) &&
                            emp.allowedAgencyIds.includes(activeAgencyId);

                          return (
                            <div
                              key={emp.id}
                              onClick={() => openEditEmpModal(emp)}
                              className="bg-slate-950/80 border border-slate-800 hover:border-amber-500/40 rounded-xl px-4 py-3.5 flex items-center justify-between gap-3 transition-all cursor-pointer group"
                            >
                              <div className="flex items-center gap-3.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isEmpAllowed}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={() => toggleEmpreendimentoAgencyAccess(emp.id)}
                                  title={
                                    isEmpAllowed
                                      ? 'Empreendimento vinculado à agenda desta agência'
                                      : 'Marque para vincular este empreendimento à agenda desta agência'
                                  }
                                  className="w-4 h-4 sm:w-5 sm:h-5 rounded border-slate-600 bg-slate-950 text-cyan-500 focus:ring-cyan-500 focus:ring-offset-0 cursor-pointer accent-cyan-500 shrink-0"
                                />
                                <div className="min-w-0">
                                  <h4 className="font-bold text-white text-sm sm:text-base leading-snug truncate group-hover:text-amber-300 transition-colors">
                                    {emp.name}
                                  </h4>
                                  {(emp.address || emp.description) && (
                                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                                      {[emp.address, emp.description].filter(Boolean).join(' • ')}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <Edit3 className="w-4 h-4 text-slate-500 group-hover:text-amber-400 shrink-0 transition-colors" />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {isEmpModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-in fade-in">
                  <div className="bg-slate-900 border border-slate-700/80 rounded-3xl max-w-lg w-full p-6 sm:p-7 text-white shadow-2xl relative my-auto">
                    <button
                      type="button"
                      onClick={() => setIsEmpModalOpen(false)}
                      disabled={empSubmitting || empDeleting}
                      className="absolute top-5 right-5 p-2 rounded-full bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>

                    <div className="flex items-center gap-3 pr-8 pb-4 border-b border-slate-800">
                      <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                        <Building2 className="w-6 h-6" />
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-white tracking-tight">
                          {editingEmp ? 'Editar Empreendimento' : 'Incluir Empreendimento'}
                        </h2>
                        <p className="text-xs text-slate-400">
                          {selectedConstrutoraForEmp.name}
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleSaveEmp} className="mt-4 space-y-3.5 text-xs sm:text-sm">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Nome do Empreendimento *
                        </label>
                        <input
                          type="text"
                          required
                          value={empName}
                          onChange={(e) => setEmpName(e.target.value)}
                          placeholder="Ex: Residencial Parque Das Águas"
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-amber-500 text-xs sm:text-sm"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-300 mb-1">
                            Estado (UF)
                          </label>
                          <select
                            value={empState}
                            onChange={(e) => handleEmpStateChange(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-amber-500 text-xs sm:text-sm"
                          >
                            {BRAZILIAN_STATES.map((st) => (
                              <option key={st.uf} value={st.uf}>
                                {st.uf} - {st.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-300 mb-1">
                            Cidade
                          </label>
                          <select
                            value={empCity}
                            onChange={(e) => setEmpCity(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-amber-500 text-xs sm:text-sm"
                          >
                            {empCitiesList.map((cityName) => (
                              <option key={cityName} value={cityName}>
                                {cityName}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Endereço / Localização
                        </label>
                        <input
                          type="text"
                          value={empAddress}
                          onChange={(e) => setEmpAddress(e.target.value)}
                          placeholder="Ex: Setor Noroeste, Quadra 10"
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-amber-500 text-xs sm:text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Observações / Descrição
                        </label>
                        <textarea
                          rows={2}
                          value={empDescription}
                          onChange={(e) => setEmpDescription(e.target.value)}
                          placeholder="Informações adicionais sobre o empreendimento..."
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-amber-500 text-xs sm:text-sm resize-none"
                        />
                      </div>

                      {empError && (
                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                          {empError}
                        </div>
                      )}

                      <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
                        <button
                          type="button"
                          disabled={empSubmitting || empDeleting}
                          onClick={() => setIsEmpModalOpen(false)}
                          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm font-medium cursor-pointer"
                        >
                          Cancelar
                        </button>

                        <button
                          type="submit"
                          disabled={empSubmitting || empDeleting}
                          className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-amber-600/30 cursor-pointer disabled:opacity-50"
                        >
                          {empSubmitting ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Salvando...
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-4 h-4" />
                              {editingEmp ? 'Salvar Alterações' : 'Cadastrar Empreendimento'}
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex flex-col gap-3.5 pt-1">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    Construtoras
                  </h2>
                  <p className="text-sm text-slate-400 mt-1 w-full leading-relaxed">
                    Clique em uma construtora para visualizar e incluir seus empreendimentos por cidade.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAgencyActiveView('schedule')}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs sm:text-sm transition-all cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Voltar para Agenda
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsNewConstrutoraModalOpen(true)}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-amber-600/25 transition-all cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Nova Construtora
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                {sortedConstrutoras.map((construtora) => {
                  const isAllowed =
                    Array.isArray(construtora.allowedAgencyIds) &&
                    construtora.allowedAgencyIds.includes(activeAgencyId);
                  const empCount = Array.isArray(construtora.empreendimentos)
                    ? construtora.empreendimentos.length
                    : 0;
                  const linkedPartnersCount = sortedPartners.filter(
                    (p) =>
                      Array.isArray(p.allowedConstrutoraIds) &&
                      p.allowedConstrutoraIds.includes(construtora.id)
                  ).length;

                  return (
                    <div
                      key={construtora.id}
                      onClick={() => {
                        setSelectedConstrutoraForEmpId(construtora.id);
                        setConstrutoraDetailTab('empreendimentos');
                      }}
                      className="bg-slate-900/90 border border-slate-800 hover:border-amber-500/40 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isAllowed}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => togglePartnerAgencyAccess(construtora.id, activeAgencyId)}
                          title={
                            isAllowed
                              ? 'Construtora habilitada para visualizar a agenda desta agência'
                              : 'Marque para permitir que esta construtora visualize a agenda desta agência'
                          }
                          className="w-4 h-4 sm:w-5 sm:h-5 rounded border-slate-600 bg-slate-950 text-cyan-500 focus:ring-cyan-500 focus:ring-offset-0 cursor-pointer accent-cyan-500 shrink-0"
                        />
                        <div className="w-9 h-9 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                          {construtora.logoUrl?.trim() ? (
                            <img
                              src={construtora.logoUrl.trim()}
                              alt={construtora.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <Building2 className="w-4 h-4 text-amber-400" />
                          )}
                        </div>
                        <h4 className="font-bold text-white text-base leading-snug truncate group-hover:text-amber-300 transition-colors">
                          {construtora.name}
                        </h4>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedConstrutoraForEmpId(construtora.id);
                            setConstrutoraDetailTab('parceiros');
                          }}
                          title="Vincular parceiros cadastrados a esta construtora"
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950 hover:bg-emerald-500/15 border border-slate-800 hover:border-emerald-500/40 text-xs font-semibold text-slate-300 hover:text-emerald-300 transition-colors cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5 text-emerald-400" />
                          <span>
                            {linkedPartnersCount}{' '}
                            {linkedPartnersCount === 1 ? 'parceiro' : 'parceiros'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedConstrutoraForEmpId(construtora.id);
                            setConstrutoraDetailTab('empreendimentos');
                          }}
                          title="Visualizar e incluir empreendimentos desta construtora"
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950 hover:bg-amber-500/15 border border-slate-800 hover:border-amber-500/40 text-xs font-semibold text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
                        >
                          <Building2 className="w-3.5 h-3.5 text-amber-400" />
                          <span>
                            {empCount} {empCount === 1 ? 'empreendimento' : 'empreendimentos'}
                          </span>
                        </button>

                        <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors hidden sm:block" />
                      </div>
                    </div>
                  );
                })}
              </div>

              {isNewConstrutoraModalOpen && (
                <PartnerRegisterModal
                  initialSegment="Construtora"
                  onClose={() => setIsNewConstrutoraModalOpen(false)}
                />
              )}

              {editingPartner && (
                <PartnerRegisterModal
                  partnerToEdit={editingPartner}
                  onClose={() => setEditingPartner(null)}
                />
              )}
            </>
          )}
        </div>
      ) : !currentUser?.isAgencyUser && agencyActiveView === 'users' ? (
        <div className="space-y-6">
          <div className="flex flex-col gap-3.5 pt-1">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Usuários da Agência
              </h2>
              <p className="text-sm text-slate-400 mt-1 w-full leading-relaxed">
                Gerencie os colaboradores e consultores vinculados à agência.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setAgencyActiveView('schedule')}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs sm:text-sm transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar para Agenda
              </button>

              <button
                type="button"
                onClick={openNewUserModal}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Novo Usuário
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {consultants
              .filter((c) => c.agencyId === activeAgencyId)
              .map((c) => (
              <div
                key={c.id}
                onClick={() => openEditUserModal(c)}
                className="bg-slate-900/90 border border-slate-800 hover:border-blue-500/40 rounded-3xl p-5 flex flex-col justify-between shadow-lg transition-all cursor-pointer group"
              >
                <div>
                  <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
                    <span className={`w-3 h-3 rounded-full shrink-0 ${c.avatarColor || 'bg-blue-500'}`} />
                    <h4 className="font-bold text-white text-base sm:text-lg leading-snug truncate group-hover:text-blue-300 transition-colors">
                      {c.name}
                    </h4>
                  </div>

                  <div className="pt-3.5 space-y-2 text-xs text-slate-400">
                    <div className="flex justify-between items-center gap-2">
                      <span>E-mail Corporativo:</span>
                      <span className="text-slate-300 truncate">{c.email || '-'}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {isUserModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-in fade-in">
              <div className="bg-slate-900 border border-slate-700/80 rounded-3xl max-w-lg w-full p-6 sm:p-7 text-white shadow-2xl relative my-auto">
                <button
                  onClick={() => setIsUserModalOpen(false)}
                  disabled={userSubmitting || userDeleting}
                  className="absolute top-5 right-5 p-2 rounded-full bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-3 pr-8 pb-4 border-b border-slate-800">
                  <div className="w-11 h-11 rounded-2xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                    <UserCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white tracking-tight">
                      {editingUser ? 'Editar Usuário' : 'Novo Usuário'}
                    </h2>
                    <p className="text-xs text-slate-400">
                      {editingUser
                        ? 'Altere os dados do usuário ou exclua o cadastro'
                        : 'Cadastre um novo colaborador na agência'}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSaveUser} className="mt-4 space-y-3.5 text-xs sm:text-sm">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Nome Completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      placeholder="Ex: Rodrigo Vasconcelos"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500 text-xs sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      E-mail Corporativo *
                    </label>
                    <input
                      type="email"
                      required
                      value={userEmail}
                      onChange={(e) => setUserEmail(e.target.value)}
                      placeholder="nome@agencia.com.br"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500 text-xs sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Senha*
                    </label>
                    <input
                      type="text"
                      required
                      value={userPassword}
                      onChange={(e) => setUserPassword(e.target.value)}
                      placeholder="Defina a senha de acesso"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500 text-xs sm:text-sm"
                    />
                  </div>

                  {userError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                      {userError}
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
                    {editingUser ? (
                      <button
                        type="button"
                        disabled={userSubmitting || userDeleting}
                        onClick={handleDeleteUser}
                        className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                          confirmUserDelete
                            ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30'
                            : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {userDeleting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Excluindo...
                          </>
                        ) : (
                          <>
                            <Trash2 className="w-4 h-4" />
                            {confirmUserDelete ? 'Confirmar Exclusão' : 'Excluir Cadastro'}
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={userSubmitting || userDeleting}
                        onClick={() => setIsUserModalOpen(false)}
                        className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm font-medium cursor-pointer"
                      >
                        Cancelar
                      </button>
                    )}

                    <button
                      type="submit"
                      disabled={userSubmitting || userDeleting}
                      className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-blue-600/30 cursor-pointer disabled:opacity-50"
                    >
                      {userSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Salvando...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          {editingUser ? 'Salvar Alterações' : 'Cadastrar Usuário'}
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      ) : agencyActiveView === 'settings' ? (
        <div className="space-y-6">
          <div className="flex flex-col gap-3.5 pt-1">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  Configurações
                </h2>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 text-xs font-bold">
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{agencyDisplayName}</span>
                </span>
              </div>
              <p className="text-sm text-slate-400 mt-1.5 w-full leading-relaxed">
                Defina como os parceiros negociais podem incluir agendamentos nesta agência. Esta configuração é aplicada individualmente para a <strong className="text-slate-200">{agencyDisplayName}</strong>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setAgencyActiveView('schedule')}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs sm:text-sm transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar para Agenda
              </button>
            </div>
          </div>

          <form
            onSubmit={handleSaveBookingSettings}
            className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-7 space-y-6 shadow-xl max-w-3xl"
          >
            <div className="flex items-start gap-3.5 pb-4 border-b border-slate-800">
              <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 border border-cyan-500/35 text-cyan-400 flex items-center justify-center shrink-0">
                <Settings className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                  Configuração de Agendamentos
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                  Regra individual de antecedência e horário limite para inclusão de agendamentos pelos parceiros desta agência.
                </p>
              </div>
            </div>

            {/* 1. Como os parceiros podem incluir agendamentos: No mesmo dia ou Dia anterior */}
            <div className="space-y-3">
              <label className="block text-xs sm:text-sm font-bold text-white">
                1. Quando os parceiros podem incluir agendamentos?
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setBookingRuleMode('same_day')}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    bookingRuleMode === 'same_day'
                      ? 'bg-cyan-500/15 border-cyan-400 text-white shadow-md shadow-cyan-500/15'
                      : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm sm:text-base text-white">
                      No mesmo dia
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        bookingRuleMode === 'same_day'
                          ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                          : 'border-slate-600 bg-slate-900'
                      }`}
                    >
                      {bookingRuleMode === 'same_day' && (
                        <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Os parceiros podem incluir agendamentos para horários disponíveis no próprio dia (desde que o horário ainda não tenha iniciado) e para os próximos dias.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setBookingRuleMode('previous_day')}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    bookingRuleMode === 'previous_day'
                      ? 'bg-cyan-500/15 border-cyan-400 text-white shadow-md shadow-cyan-500/15'
                      : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm sm:text-base text-white">
                      Dia anterior
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        bookingRuleMode === 'previous_day'
                          ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                          : 'border-slate-600 bg-slate-900'
                      }`}
                    >
                      {bookingRuleMode === 'previous_day' && (
                        <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Os parceiros não podem agendar para o mesmo dia e só conseguem incluir para o próximo dia útil até o horário limite configurado abaixo.
                  </p>
                </button>
              </div>
            </div>

            {/* 2. Até que horário do dia consegue incluir para o próximo dia útil */}
            <div className="space-y-3 pt-2 border-t border-slate-800/80">
              <label
                htmlFor="agency-cutoff-time"
                className="block text-xs sm:text-sm font-bold text-white"
              >
                2. Até que horário do dia o parceiro consegue incluir para o próximo dia útil?
              </label>
              <p className="text-xs text-slate-400 leading-relaxed">
                {bookingRuleMode === 'previous_day'
                  ? `Após este horário, os agendamentos para o próximo dia útil (${formatPortugueseDate(getNextBusinessDayISO())}) são bloqueados para inclusão pelos parceiros, ficando liberados apenas os dias subsequentes.`
                  : 'Este horário limite fica salvo na agência e entra em vigor automaticamente sempre que a opção "Dia anterior" estiver selecionada.'}
              </p>

              <div className="relative w-full sm:w-56">
                <Clock className="w-4 h-4 text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="agency-cutoff-time"
                  value={
                    /^\d{2}:00$/.test(bookingCutoffTime)
                      ? bookingCutoffTime
                      : `${(bookingCutoffTime || '18:00').slice(0, 2).padStart(2, '0')}:00`
                  }
                  onChange={(e) => setBookingCutoffTime(e.target.value)}
                  className="syncz-agency-select w-full pl-10 pr-8 py-2.5 rounded-xl bg-slate-950 border border-cyan-500/45 text-sm font-bold text-white focus:outline-none focus:border-cyan-400 transition-colors cursor-pointer"
                >
                  {Array.from({ length: 24 }, (_, h) => {
                    const hourStr = `${String(h).padStart(2, '0')}:00`;
                    return (
                      <option key={hourStr} value={hourStr}>
                        Até às {hourStr}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Resumo da Regra Individual da Agência */}
            <div className="p-4 rounded-2xl bg-slate-950/90 border border-cyan-500/30 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Resumo da regra para {agencyDisplayName}:</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {bookingRuleMode === 'same_day' ? (
                  <>
                    Parceiros vinculados à <strong className="text-white">{agencyDisplayName}</strong> podem incluir agendamentos <strong className="text-cyan-300">no mesmo dia</strong> (para horários ainda não iniciados) e em qualquer data futura disponível.
                  </>
                ) : (
                  <>
                    Parceiros vinculados à <strong className="text-white">{agencyDisplayName}</strong> só podem incluir agendamentos a partir do <strong className="text-cyan-300">dia anterior</strong>, sendo permitido agendar para o próximo dia útil (<strong className="text-white">{formatPortugueseDate(getNextBusinessDayISO())}</strong>) somente até as <strong className="text-cyan-300">{bookingCutoffTime || '18:00'}</strong> de hoje.
                  </>
                )}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setAgencyActiveView('schedule')}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Voltar
              </button>

              <button
                type="submit"
                disabled={savingSettings}
                className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 hover:from-cyan-400 hover:via-blue-400 hover:to-indigo-400 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-cyan-500/25 transition-all cursor-pointer disabled:opacity-50"
              >
                {savingSettings ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Salvando...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Salvar Configuração</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
      {/* Agency Header - Directly on background */}
      <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Olá, <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400">{agencyDisplayName}</span>
            </h2>
          </div>
          <p className="text-sm text-slate-400 mt-1.5 w-full leading-relaxed">
            Gerencie os horários disponíveis. Os parceiros negociais reservam seus horários em tempo real.
          </p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={onOpenBatchModal}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-sm font-semibold transition-all cursor-pointer border border-cyan-300/70 bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 hover:from-cyan-400 hover:via-blue-400 hover:to-indigo-400 text-white shadow-md shadow-cyan-500/20 min-w-0"
          >
            <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="truncate">Horários em Lote</span>
          </button>

          <button
            type="button"
            onClick={onOpenSingleSlotModal}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-sm font-semibold transition-all cursor-pointer syncz-filter-chip bg-slate-950 border border-cyan-500/45 text-slate-300 hover:text-white hover:border-cyan-400 min-w-0"
          >
            <PlusCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-cyan-400" />
            <span className="truncate">Horário Avulso</span>
          </button>

          <button
            type="button"
            onClick={() => setAgencyActiveView('dashboard')}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 hover:from-cyan-400 hover:via-blue-400 hover:to-indigo-400 text-white font-semibold text-[11px] sm:text-sm shadow-md shadow-cyan-500/20 transition-all cursor-pointer min-w-0"
          >
            <BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="truncate">Dashboard</span>
          </button>
        </div>
      </div>

      {/* Week Tag + Day Filter Chips + View Buttons Card */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-2.5 sm:p-3.5 space-y-2.5 text-xs">
        {/* Search Bar */}
        <div className="relative w-full">
          <Search className="w-4 h-4 text-cyan-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              if (e.target.value.trim() && activeTab === 'calendar') {
                setActiveTab('bookings');
              }
            }}
            placeholder="Buscar agendamento por parceiro, construtora, nome ou CPF do cliente..."
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-950 border border-cyan-500/45 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 transition-colors"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              title="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Week Tag + Day Filter Chips (Side by side on desktop) */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2.5 flex-wrap">
          {/* Week Tag */}
          <div className="syncz-week-tag inline-flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-cyan-500/45 w-full sm:w-auto justify-between sm:justify-start shrink-0">
            <button
              type="button"
              onClick={() => {
                if (isTodayMode) {
                  setDayOffset((p) => p - 1);
                } else {
                  setWeekOffset((p) => p - 1);
                  setSelectedDayFilter(null);
                }
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (isTodayMode) {
                  setIsTodayMode(false);
                  setDayOffset(0);
                  setWeekOffset(0);
                  setSelectedDayFilter(null);
                } else {
                  setIsTodayMode(true);
                  setDayOffset(0);
                  setWeekOffset(0);
                  setSelectedDayFilter(null);
                }
              }}
              className="px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Alternar entre Hoje e Semanas"
            >
              {isTodayMode
                ? dayOffset === 0
                  ? 'Hoje'
                  : dayOffset === -1
                    ? 'Ontem'
                    : dayOffset === 1
                      ? 'Amanhã'
                      : `Dia (${dayOffset > 0 ? `+${dayOffset}` : dayOffset}) · ${formatNumericDate(targetDayDate.dateStr)}`
                : weekOffset === 0
                  ? 'Semana Atual'
                  : weekOffset === 1
                    ? 'Próxima Semana'
                    : weekOffset === -1
                      ? 'Semana Passada'
                      : `Semana (${weekOffset > 0 ? `+${weekOffset}` : weekOffset})`}
            </button>
            <button
              type="button"
              onClick={() => {
                if (isTodayMode) {
                  setDayOffset((p) => p + 1);
                } else {
                  setWeekOffset((p) => p + 1);
                  setSelectedDayFilter(null);
                }
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Avançar"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Day Filter Chips (Seg, Ter, Qua, Qui, Sex, Sáb, Dom) */}
          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
            {weekDays.map((wd) => (
              <button
                key={wd.dateStr}
                type="button"
                onClick={() => {
                  if (isTodayMode) {
                    setIsTodayMode(false);
                    setDayOffset(0);
                    setSelectedDayFilter(
                      wd.dateStr === targetDayDate.dateStr ? null : wd.dateStr
                    );
                  } else {
                    setSelectedDayFilter((prev) => (prev === wd.dateStr ? null : wd.dateStr));
                  }
                }}
                className={`px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold text-center transition-all cursor-pointer border ${
                  effectiveDayFilter === wd.dateStr
                    ? 'bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 text-white border-cyan-300/70 shadow-sm'
                    : 'syncz-filter-chip bg-slate-950 border-cyan-500/45 text-slate-300 hover:text-white hover:border-cyan-400'
                }`}
              >
                {wd.short}
              </button>
            ))}
          </div>
        </div>

        {/* Buttons below the days: Disponíveis, Agendados, Pendentes, Comitê & Status Filter */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('calendar');
              if (statusFilter === 'Pendentes' || statusFilter === 'Comitê') {
                setStatusFilter(null);
              }
            }}
            className={`flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition-all cursor-pointer border shrink-0 ${
              activeTab === 'calendar' &&
              statusFilter !== 'Pendentes' &&
              statusFilter !== 'Comitê'
                ? 'bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 text-white border-cyan-300/70 shadow-md shadow-cyan-500/25'
                : 'syncz-filter-chip bg-slate-950 border-cyan-500/45 text-slate-300 hover:text-white hover:border-cyan-400'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="truncate">Disponíveis ({availableThisWeekCount})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('bookings');
              if (statusFilter === 'Pendentes' || statusFilter === 'Comitê') {
                setStatusFilter(null);
              }
            }}
            className={`flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition-all cursor-pointer border shrink-0 ${
              activeTab === 'bookings' &&
              statusFilter !== 'Pendentes' &&
              statusFilter !== 'Comitê'
                ? 'bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 text-white border-cyan-300/70 shadow-md shadow-indigo-500/25'
                : 'syncz-filter-chip bg-slate-950 border-cyan-500/45 text-slate-300 hover:text-white hover:border-cyan-400'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="truncate">Agendados ({periodBookingsCount})</span>
          </button>

          <button
            type="button"
            disabled={statusFilterCounts.Pendentes === 0 && statusFilter !== 'Pendentes'}
            onClick={() => {
              if (statusFilter === 'Pendentes') {
                setStatusFilter(null);
              } else {
                setStatusFilter('Pendentes');
                setActiveTab('bookings');
              }
            }}
            title={
              statusFilterCounts.Pendentes > 0
                ? 'Visualizar agendas passadas que ainda não tiveram seleção de status'
                : 'Não há agendas pendentes no momento'
            }
            className={`flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition-all border shrink-0 ${
              statusFilter === 'Pendentes'
                ? 'bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 text-white border-cyan-300/70 shadow-md shadow-indigo-500/25 cursor-pointer'
                : statusFilterCounts.Pendentes > 0
                  ? 'syncz-filter-chip bg-slate-950 border-cyan-500/45 text-slate-300 hover:text-white hover:border-cyan-400 cursor-pointer'
                  : 'bg-slate-950/50 border-slate-800 text-slate-500 opacity-50 cursor-not-allowed'
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="truncate">Pendentes ({statusFilterCounts.Pendentes})</span>
          </button>

          <button
            type="button"
            disabled={statusFilterCounts.Comitê === 0 && statusFilter !== 'Comitê'}
            onClick={() => {
              if (statusFilter === 'Comitê') {
                setStatusFilter(null);
              } else {
                setStatusFilter('Comitê');
                setActiveTab('bookings');
              }
            }}
            title={
              statusFilterCounts.Comitê > 0
                ? 'Visualizar agendamentos com status Comitê'
                : 'Não há agendamentos em Comitê no momento'
            }
            className={`flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition-all border shrink-0 ${
              statusFilter === 'Comitê'
                ? 'bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 text-white border-cyan-300/70 shadow-md shadow-indigo-500/25 cursor-pointer'
                : statusFilterCounts.Comitê > 0
                  ? 'syncz-filter-chip bg-slate-950 border-cyan-500/45 text-slate-300 hover:text-white hover:border-cyan-400 cursor-pointer'
                  : 'bg-slate-950/50 border-slate-800 text-slate-500 opacity-50 cursor-not-allowed'
            }`}
          >
            <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="truncate">Comitê ({statusFilterCounts.Comitê})</span>
          </button>

          {/* Status Filter Dropdown List */}
          <div className="col-span-2 sm:col-span-1 flex items-center gap-1.5 min-w-0">
            <label
              htmlFor="agency-status-selector"
              className="flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-slate-300 shrink-0"
            >
              <Filter className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Status:</span>
            </label>
            <select
              id="agency-status-selector"
              value={statusFilter || ''}
              onChange={(e) => {
                const val = e.target.value as QuickStatusFilter | '';
                setStatusFilter(val ? val : null);
                if (val) {
                  setActiveTab('bookings');
                }
              }}
              className="syncz-agency-select w-full sm:w-40 md:w-44 px-2.5 py-2 rounded-xl bg-slate-950 border border-cyan-500/45 text-[11px] sm:text-xs font-semibold text-white focus:outline-none focus:border-cyan-400 transition-colors cursor-pointer"
            >
              <option value="">Todos os status...</option>
              <option value="Aprovado">Aprovados ({statusFilterCounts.Aprovado})</option>
              <option value="Reprovado">Reprovados ({statusFilterCounts.Reprovado})</option>
              <option value="Comitê">Comitê ({statusFilterCounts.Comitê})</option>
              <option value="Remarcar">Remarcar ({statusFilterCounts.Remarcar})</option>
              <option value="Não compareceu">
                Não compareceu ({statusFilterCounts['Não compareceu']})
              </option>
              <option value="Pendentes">Pendentes ({statusFilterCounts.Pendentes})</option>
            </select>
          </div>
        </div>
      </div>

      {/* TAB 1: AVAILABLE SLOTS */}
      {activeTab === 'calendar' && !hasSearchQuery && (
        <div className="space-y-4">
          {displayDays.length === 0 || filteredSlots.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center text-slate-400 text-xs">
              {effectiveDayFilter
                ? 'Nenhum horário disponível aberto para este dia.'
                : 'Nenhum horário disponível aberto para esta semana.'}
            </div>
          ) : (
            <div className="space-y-4 w-full">
              {displayDays.map((wd) => {
                if (effectiveDayFilter && effectiveDayFilter !== wd.dateStr) {
                  return null;
                }

                const daySlots = slotsByDate.get(wd.dateStr) || [];
                if (daySlots.length === 0) return null;

                return (
                  <div key={wd.dateStr} className="space-y-2 w-full">
                    {/* Day Header Directly on Background */}
                    <div className="font-bold text-base text-white px-0.5">
                      {wd.label}, {formatNumericDate(wd.dateStr)}
                    </div>

                    {/* Day Slots List Directly on Background */}
                    <div className="grid grid-cols-1 gap-2.5 w-full">
                      {daySlots.map((slot) => {
                        const booking = slot.bookingId
                          ? bookings.find((b) => b.id === slot.bookingId)
                          : undefined;

                        return (
                          <SlotCard
                            key={slot.id}
                            slot={slot}
                            booking={booking}
                            onBookSlot={onBookSlot}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CONFIRMED BOOKINGS */}
      {(activeTab === 'bookings' || hasSearchQuery) && (
        <div className="space-y-3">
          {/* Bookings Table / Cards */}
          {filteredBookings.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
              <CheckCircle2 className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-white mb-1">
                {searchTerm.trim()
                  ? `Nenhum agendamento encontrado para "${searchTerm}"`
                  : 'Nenhum agendamento encontrado'}
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {searchTerm.trim()
                  ? 'Verifique se o nome, parceiro, construtora ou CPF foram digitados corretamente.'
                  : 'Assim que os parceiros negociais escolherem seus horários, eles aparecerão aqui com status de confirmação automática imediata.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 w-full">
              {filteredBookings.map((b) => {
                const slot = slots.find((s) => s.id === b.slotId) || {
                  id: b.slotId,
                  agencyId: b.agencyId,
                  date: b.slotDate,
                  startTime: b.slotStartTime,
                  endTime: b.slotEndTime,
                  durationMinutes: 60,
                  consultantId: 'c1',
                  consultantName: b.consultantName,
                  consultantRole: 'Consultor',
                  serviceCategory: b.serviceCategory,
                  modality: b.modality,
                  locationOrLink: b.locationOrLink,
                  status: 'booked' as const,
                  bookingId: b.id,
                  createdAt: new Date().toISOString(),
                };

                return (
                  <SlotCard
                    key={b.id}
                    slot={slot}
                    booking={b}
                    onBookSlot={onBookSlot}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
        </>
      )}

      {/* Cancellation confirmation dialog */}
      {cancellingBookingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 text-white shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-2">
              Cancelar Agendamento?
            </h3>
            <p className="text-xs text-slate-300 mb-4 leading-relaxed">
              Ao cancelar este agendamento, o horário correspondente voltará a ficar{' '}
              <strong className="text-emerald-400">disponível imediatamente</strong> na grade semanal para outros parceiros negociais.
            </p>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-400 mb-1">
                Motivo do cancelamento (opcional):
              </label>
              <textarea
                rows={2}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex: Reagendamento solicitado pela agência..."
                className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-cyan-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setCancellingBookingId(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-lg shadow-rose-600/30"
              >
                Confirmar Cancelamento & Liberar Horário
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
