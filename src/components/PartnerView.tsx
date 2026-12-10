import React, { useState, useMemo, useEffect } from 'react';
import { useRealtime } from '../context/RealtimeContext.tsx';
import { TimeSlot, Booking, ConstrutoraEmpreendimento } from '../types/index.ts';
import {
  DAYS_OF_WEEK,
  getMonday,
  addDays,
  formatDateToISO,
  formatNumericDate,
  formatPortugueseDate,
  formatFullPortugueseDate,
  downloadICS,
  canPartnerBookSlot,
} from '../utils/dateUtils.ts';
import { parseFidelizacaoValor } from '../utils/currencyUtils.ts';
import {
  BRAZILIAN_STATES,
  CITIES_BY_STATE_FALLBACK,
  fetchCitiesByState,
} from '../utils/brazilLocations.ts';
import { SlotCard } from './SlotCard.tsx';
import {
  CalendarDays,
  Clock,
  ShieldCheck,
  Video,
  MapPin,
  Filter,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  CheckCircle2,
  CalendarCheck,
  Download,
  AlertCircle,
  User,
  CreditCard,
  Home,
  Building,
  Building2,
  FileText,
  Edit3,
  ArrowLeft,
  Search,
  X,
  PlusCircle,
  Loader2,
  Trash2,
  BarChart3,
  XCircle,
  Banknote,
  RefreshCw,
  UserX,
  Users,
} from 'lucide-react';

type QuickStatusFilter =
  | 'Aprovado'
  | 'Reprovado'
  | 'Comitê'
  | 'Remarcar'
  | 'Não compareceu'
  | 'Pendentes'
  | null;

interface PartnerViewProps {
  onBookSlot?: (slot: TimeSlot, booking?: Booking) => void;
  isConstrutoraView?: boolean;
}

export const PartnerView: React.FC<PartnerViewProps> = ({
  onBookSlot,
  isConstrutoraView = false,
}) => {
  const {
    agencies,
    slots,
    bookings,
    consultants,
    currentPartner,
    currentUser,
    adminPerspective,
    partnerActiveView,
    setPartnerActiveView,
    construtoraActiveView,
    setConstrutoraActiveView,
    togglePartnerConstrutoraAccess,
    partners,
    setCurrentAgency,
    setCurrentPartner,
    cancelBooking,
    openPartnerModal,
    updatePartner,
  } = useRealtime();

  const isConstrutora = Boolean(
    isConstrutoraView ||
      currentUser?.role === 'construtora' ||
      (currentUser?.role === 'admin' && adminPerspective === 'construtora_view')
  );

  const partnerId =
    currentUser?.role === 'partner' || currentUser?.role === 'construtora'
      ? currentUser.partnerId || currentUser.id
      : currentPartner?.id;

  const partnerFromList = partners.find((p) => p.id === partnerId);
  const regularPartnerFromList =
    partnerFromList && partnerFromList.segment?.toLowerCase() !== 'construtora'
      ? partnerFromList
      : partners.find((p) => p.segment?.toLowerCase() !== 'construtora');
  const construtoraFromList =
    partnerFromList && partnerFromList.segment?.toLowerCase() === 'construtora'
      ? partnerFromList
      : partners.find((p) => p.segment?.toLowerCase() === 'construtora');

  const activePartner = isConstrutora
    ? construtoraFromList ||
      (currentUser?.role === 'construtora'
        ? {
            id: currentUser.partnerId || currentUser.id,
            name: currentUser.name || 'Construtora',
            representative: currentUser.representative || currentUser.name || 'Construtora',
            email: currentUser.email || '',
            phone: '',
            cnpj: currentUser.cnpj || '',
            badgeColor: currentUser.badgeColor || 'bg-amber-500',
            segment: 'Construtora',
            password: 'construtora123',
          }
        : {
            id: 'construtora_default',
            name: 'Construtora',
            representative: 'Construtora',
            email: '',
            phone: '',
            cnpj: '',
            badgeColor: 'bg-amber-500',
            segment: 'Construtora',
            password: 'construtora123',
            allowedAgencyIds: [],
          })
    : regularPartnerFromList ||
      (currentUser?.role === 'partner'
        ? {
            id: currentUser.partnerId || currentUser.id,
            name: currentUser.name,
            representative: currentUser.representative || currentUser.name,
            email: currentUser.email,
            phone: '',
            cnpj: currentUser.cnpj || '',
            badgeColor: currentUser.badgeColor || 'bg-emerald-500',
            segment: 'Negócios Corporativos',
            password: 'parceiro123',
          }
        : {
            id: 'p1',
            name: 'Empresa Parceira',
            representative: 'Representante',
            email: '',
            phone: '',
            cnpj: '',
            badgeColor: 'bg-emerald-500',
            segment: 'Parceiro',
            password: 'parceiro123',
          });

  const [activeTab, setActiveTab] = useState<'all' | 'available_slots' | 'my_bookings'>(
    isConstrutora ? 'my_bookings' : 'all'
  );
  const [selectedAgencyId, setSelectedAgencyId] = useState<string>('');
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

  // Open Partner view showing both booked and available slots for the day ('all'), and Construtora view showing bookings of the day ('my_bookings')
  useEffect(() => {
    setActiveTab(isConstrutora ? 'my_bookings' : 'all');
    setIsTodayMode(true);
    setDayOffset(0);
    setWeekOffset(0);
    setSelectedDayFilter(null);
    setStatusFilter(null);
    if (isConstrutora) {
      setSelectedAgencyId('');
    }
  }, [isConstrutora, activePartner.id]);

  // Only agencies that have selected/authorized this partner or construtora can be accessed
  const allowedAgencies = useMemo(() => {
    const allowedIds = Array.isArray(activePartner.allowedAgencyIds)
      ? activePartner.allowedAgencyIds
      : [];
    return agencies
      .filter((ag) => allowedIds.includes(ag.id))
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pt-BR', { sensitivity: 'base' }));
  }, [agencies, activePartner.allowedAgencyIds]);

  useEffect(() => {
    if (!isConstrutora && allowedAgencies.length === 1) {
      const singleAgency = allowedAgencies[0];
      if (selectedAgencyId !== singleAgency.id) {
        setSelectedAgencyId(singleAgency.id);
        setCurrentAgency(singleAgency);
      }
      return;
    }
    if (selectedAgencyId && !allowedAgencies.some((a) => a.id === selectedAgencyId)) {
      setSelectedAgencyId('');
    }
  }, [allowedAgencies, selectedAgencyId, setCurrentAgency, isConstrutora]);

  const isSelectedAgencyAllowed = useMemo(() => {
    if (!selectedAgencyId) return false;
    return allowedAgencies.some((ag) => ag.id === selectedAgencyId);
  }, [allowedAgencies, selectedAgencyId]);

  // Cancel dialog
  const [cancellingBookingId, setCancellingBookingId] = useState<string | null>(null);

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

  // Calculate current displayed week dates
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

  // Filter slots for this week
  const weekDateSet = useMemo(() => new Set(weekDays.map((w) => w.dateStr)), [weekDays]);

  const todayIso = formatDateToISO(new Date());

  const activeConstrutoraNameLower = (activePartner.name || '').trim().toLowerCase();

  const doesBookingBelongToConstrutora = (b: Booking): boolean => {
    if (b.propertyType !== 'Empreendimento') return false;
    if (b.construtoraId && b.construtoraId === activePartner.id) return true;
    if (
      b.construtoraName &&
      activeConstrutoraNameLower &&
      b.construtoraName.trim().toLowerCase() === activeConstrutoraNameLower
    ) {
      return true;
    }
    return false;
  };

  // All available slots for this week (before day filter) for the selected agency (or all allowed agencies when no agency filter is selected)
  const weekVisibleSlots = useMemo(() => {
    if (selectedAgencyId && !isSelectedAgencyAllowed) return [];
    if (!selectedAgencyId && allowedAgencies.length === 0) return [];
    return slots.filter((slot) => {
      if (selectedAgencyId) {
        if (slot.agencyId !== selectedAgencyId) return false;
      } else {
        if (!allowedAgencies.some((ag) => ag.id === slot.agencyId)) return false;
      }
      if (!weekDateSet.has(slot.date)) return false;
      if (slot.status !== 'available') return false;
      const slotAgency = agencies.find((ag) => ag.id === slot.agencyId);
      if (!canPartnerBookSlot(slot, slotAgency).allowed) return false;
      return true;
    });
  }, [
    slots,
    agencies,
    weekDateSet,
    selectedAgencyId,
    isSelectedAgencyAllowed,
    allowedAgencies,
  ]);

  // Effective day filter (either from Hoje/daily mode or day chip click)
  const effectiveDayFilter = isTodayMode ? targetDayDate.dateStr : selectedDayFilter;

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

  // Only Comitê and Pendentes ignore the day/week date filter; all other filters respect the selected day or week
  const isAllDatesStatusFilter =
    statusFilter === 'Comitê' || statusFilter === 'Pendentes';

  // Filtered available slots for the Disponíveis tab
  const filteredSlots = useMemo(() => {
    return !effectiveDayFilter
      ? weekVisibleSlots
      : weekVisibleSlots.filter((slot) => slot.date === effectiveDayFilter);
  }, [weekVisibleSlots, effectiveDayFilter]);

  // Available slots count for the selected agency (or allowed agencies) and active day/week filter
  const availableThisWeekCount = useMemo(() => {
    if (selectedAgencyId && !isSelectedAgencyAllowed) return 0;
    if (!selectedAgencyId && allowedAgencies.length === 0) return 0;
    return filteredSlots.length;
  }, [filteredSlots, selectedAgencyId, isSelectedAgencyAllowed, allowedAgencies.length]);

  const hasSearchQuery = Boolean(searchTerm.trim());

  // Partner's / Construtora's bookings:
  // - When searchTerm is typed: search across all bookings belonging to the partner/construtora regardless of agency, date, or status filters below
  // - When Comitê or Pendentes is selected: show all matching bookings regardless of date
  // - Otherwise: respect the active day or week filter (effectiveDayFilter or weekDateSet), agency filter, and status filter
  const myBookings = useMemo(() => {
    return bookings
      .filter((b) => {
        if (b.status !== 'confirmed') return false;

        if (isConstrutora) {
          if (!doesBookingBelongToConstrutora(b)) return false;
        } else {
          if (b.partnerId !== activePartner.id) return false;
        }

        if (hasSearchQuery) {
          if (!allowedAgencies.some((ag) => ag.id === b.agencyId)) return false;
          return matchesBookingSearch(b, searchTerm);
        }

        if (selectedAgencyId) {
          if (b.agencyId !== selectedAgencyId) return false;
        } else {
          if (!allowedAgencies.some((ag) => ag.id === b.agencyId)) return false;
        }

        const slot = slots.find((sl) => sl.id === b.slotId);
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
    activePartner.id,
    activeConstrutoraNameLower,
    isConstrutora,
    hasSearchQuery,
    selectedAgencyId,
    allowedAgencies,
    effectiveDayFilter,
    weekDateSet,
    searchTerm,
    statusFilter,
    isAllDatesStatusFilter,
    todayIso,
  ]);

  // Count for the Meus Agendamentos button (when searching or when Comitê/Pendentes is active, keep showing the count for the selected day/week)
  const periodMyBookingsCount = useMemo(() => {
    if (!isAllDatesStatusFilter && !hasSearchQuery) {
      return myBookings.length;
    }
    return bookings.filter((b) => {
      if (b.status !== 'confirmed') return false;
      if (selectedAgencyId) {
        if (b.agencyId !== selectedAgencyId) return false;
      } else {
        if (!allowedAgencies.some((ag) => ag.id === b.agencyId)) return false;
      }
      const slot = slots.find((sl) => sl.id === b.slotId);
      const bookingDate = slot?.date || b.slotDate || '';
      if (effectiveDayFilter) {
        if (bookingDate !== effectiveDayFilter) return false;
      } else {
        if (!weekDateSet.has(bookingDate)) return false;
      }
      if (isConstrutora) {
        if (!doesBookingBelongToConstrutora(b)) return false;
      } else {
        if (b.partnerId !== activePartner.id) return false;
      }
      if (!hasSearchQuery && !matchesBookingStatusFilter(b, statusFilter, bookingDate)) {
        return false;
      }
      return true;
    }).length;
  }, [
    isAllDatesStatusFilter,
    hasSearchQuery,
    myBookings.length,
    bookings,
    slots,
    selectedAgencyId,
    allowedAgencies,
    effectiveDayFilter,
    weekDateSet,
    isConstrutora,
    activePartner.id,
    activeConstrutoraNameLower,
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
      if (selectedAgencyId) {
        if (b.agencyId !== selectedAgencyId) return;
      } else {
        if (!allowedAgencies.some((ag) => ag.id === b.agencyId)) return;
      }
      if (isConstrutora) {
        if (!doesBookingBelongToConstrutora(b)) return;
      } else {
        if (b.partnerId !== activePartner.id) return;
      }
      if (!matchesBookingSearch(b, searchTerm)) return;

      const slot = slots.find((sl) => sl.id === b.slotId);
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
    selectedAgencyId,
    allowedAgencies,
    isConstrutora,
    activePartner.id,
    activeConstrutoraNameLower,
    todayIso,
    effectiveDayFilter,
    weekDateSet,
    searchTerm,
  ]);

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

  // Combined schedule by date (partner's booked slots + available slots) when no filter tab is explicitly selected
  const combinedScheduleByDate = useMemo(() => {
    const map = new Map<string, { key: string; slot: TimeSlot; booking?: Booking }[]>();
    weekDays.forEach((wd) => {
      if (effectiveDayFilter && effectiveDayFilter !== wd.dateStr) {
        map.set(wd.dateStr, []);
        return;
      }

      const items: { key: string; slot: TimeSlot; booking?: Booking }[] = [];
      const addedSlotIds = new Set<string>();

      myBookings.forEach((b) => {
        const matchedSlot = slots.find((sl) => sl.id === b.slotId);
        const bDate = matchedSlot?.date || b.slotDate || '';
        if (bDate !== wd.dateStr) return;

        const slotObj: TimeSlot = matchedSlot
          ? { ...matchedSlot, status: 'booked' as const, bookingId: b.id }
          : {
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

        addedSlotIds.add(slotObj.id);
        items.push({ key: `booking_${b.id}`, slot: slotObj, booking: b });
      });

      const dayAvailableSlots = slotsByDate.get(wd.dateStr) || [];
      dayAvailableSlots.forEach((availSlot) => {
        if (addedSlotIds.has(availSlot.id)) return;
        addedSlotIds.add(availSlot.id);
        items.push({ key: availSlot.id, slot: availSlot });
      });

      items.sort((a, b) => {
        const timeCmp = (a.slot.startTime || '').localeCompare(b.slot.startTime || '');
        if (timeCmp !== 0) return timeCmp;
        if (a.booking && !b.booking) return -1;
        if (!a.booking && b.booking) return 1;
        return 0;
      });

      map.set(wd.dateStr, items);
    });
    return map;
  }, [weekDays, effectiveDayFilter, myBookings, slots, slotsByDate]);

  const combinedDisplayDays = useMemo(() => {
    return weekDays.filter((wd) => (combinedScheduleByDate.get(wd.dateStr) || []).length > 0);
  }, [weekDays, combinedScheduleByDate]);

  const sortedPartners = useMemo(() => {
    return [...partners]
      .filter((p) => p.segment?.toLowerCase() !== 'construtora')
      .sort((a, b) =>
        (a.name || '').localeCompare(b.name || '', 'pt-BR', { sensitivity: 'base' })
      );
  }, [partners]);

  const handleConfirmCancel = async () => {
    if (!cancellingBookingId) return;
    const targetBooking = bookings.find((b) => b.id === cancellingBookingId);
    const targetSlot = targetBooking
      ? slots.find((s) => s.id === targetBooking.slotId)
      : undefined;
    const bookingDateIso = targetSlot?.date || targetBooking?.slotDate || '';
    const bookingStartTime = targetSlot?.startTime || targetBooking?.slotStartTime || '';
    const slotAgency = agencies.find(
      (ag) => ag.id === (targetSlot?.agencyId || targetBooking?.agencyId)
    );
    if (
      bookingDateIso &&
      !canPartnerBookSlot({ date: bookingDateIso, startTime: bookingStartTime }, slotAgency).allowed
    ) {
      setCancellingBookingId(null);
      return;
    }
    await cancelBooking(cancellingBookingId, 'Cancelado pelo parceiro negocial');
    setCancellingBookingId(null);
  };

  const handlePartnerBookSlot = (slot: TimeSlot, booking?: Booking) => {
    if (isConstrutora) return;
    const slotDateIso = slot.date || booking?.slotDate || '';
    const slotStartTime = slot.startTime || booking?.slotStartTime || '';
    const slotAgency = agencies.find((ag) => ag.id === (slot.agencyId || booking?.agencyId));
    if (!canPartnerBookSlot({ date: slotDateIso, startTime: slotStartTime }, slotAgency).allowed) {
      return;
    }
    if (onBookSlot) onBookSlot(slot, booking);
  };

  // Empreendimentos state for Construtora view
  const [isEmpModalOpen, setIsEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<ConstrutoraEmpreendimento | null>(null);
  const [empName, setEmpName] = useState('');
  const [empState, setEmpState] = useState('SP');
  const [empCitiesList, setEmpCitiesList] = useState<string[]>(
    CITIES_BY_STATE_FALLBACK['SP'] || ['São Paulo']
  );
  const [empCity, setEmpCity] = useState('São Paulo');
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
    setEmpCitiesList(fallback);
    if (fallback.length > 0 && !fallback.includes(empCity)) {
      setEmpCity(fallback[0]);
    }

    fetchCitiesByState(empState).then((list) => {
      if (!active || list.length === 0) return;
      setEmpCitiesList(list);
      setEmpCity((prev) => (list.includes(prev) ? prev : list[0]));
    });

    return () => {
      active = false;
    };
  }, [empState, isEmpModalOpen]);

  const handleEmpStateChange = (newUf: string) => {
    setEmpState(newUf);
    const fallback = CITIES_BY_STATE_FALLBACK[newUf] || [];
    if (fallback.length > 0) {
      setEmpCity(fallback[0]);
    } else {
      setEmpCity('');
    }
  };

  const construtoraEmpreendimentos = useMemo(() => {
    const list = Array.isArray(activePartner.empreendimentos) ? activePartner.empreendimentos : [];
    return [...list].sort((a, b) =>
      (a.name || '').localeCompare(b.name || '', 'pt-BR', { sensitivity: 'base' })
    );
  }, [activePartner.empreendimentos]);

  const openNewEmpModal = () => {
    const defaultUf = 'SP';
    const defaultCities = CITIES_BY_STATE_FALLBACK[defaultUf] || ['São Paulo'];
    setEditingEmp(null);
    setEmpName('');
    setEmpState(defaultUf);
    setEmpCitiesList(defaultCities);
    setEmpCity(defaultCities[0] || '');
    setEmpAddress('');
    setEmpDescription('');
    setConfirmEmpDelete(false);
    setEmpError(null);
    setIsEmpModalOpen(true);
  };

  const openEditEmpModal = (emp: ConstrutoraEmpreendimento) => {
    const initialUf = emp.state || 'SP';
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
      const currentList = Array.isArray(activePartner.empreendimentos)
        ? activePartner.empreendimentos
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
          createdAt: new Date().toISOString(),
        };
        nextList = [...currentList, newEmp];
      }

      await updatePartner(activePartner.id, {
        ...activePartner,
        empreendimentos: nextList,
      });
      setIsEmpModalOpen(false);
    } catch (err: any) {
      setEmpError(err.message || 'Erro ao salvar empreendimento.');
    } finally {
      setEmpSubmitting(false);
    }
  };

  const handleDeleteEmp = async () => {
    if (!editingEmp) return;
    if (!confirmEmpDelete) {
      setConfirmEmpDelete(true);
      return;
    }

    setEmpDeleting(true);
    setEmpError(null);
    try {
      const currentList = Array.isArray(activePartner.empreendimentos)
        ? activePartner.empreendimentos
        : [];
      const nextList = currentList.filter((item) => item.id !== editingEmp.id);
      await updatePartner(activePartner.id, {
        ...activePartner,
        empreendimentos: nextList,
      });
      setIsEmpModalOpen(false);
    } catch (err: any) {
      setEmpError(err.message || 'Erro ao excluir empreendimento.');
    } finally {
      setEmpDeleting(false);
    }
  };

  // Construtora Dashboard state & metrics
  const [dashboardAgencyFilter, setDashboardAgencyFilter] = useState<string>('all');

  const construtoraDashboardData = useMemo(() => {
    // All confirmed Empreendimento bookings explicitly linked to this construtora
    const allConstrutoraBookings = bookings.filter((b) => {
      if (b.status === 'cancelled') return false;
      if (dashboardAgencyFilter !== 'all' && b.agencyId !== dashboardAgencyFilter) {
        return false;
      }
      return doesBookingBelongToConstrutora(b);
    });

    const totalEmpreendimentos = construtoraEmpreendimentos.length;
    const totalEntrevistas = allConstrutoraBookings.length;
    const totalAprovados = allConstrutoraBookings.filter(
      (b) => b.outcome === 'Aprovado'
    ).length;
    const totalNegados = allConstrutoraBookings.filter(
      (b) => b.outcome === 'Reprovado'
    ).length;

    const matchedBookingIds = new Set<string>();

    const perEmpreendimento = construtoraEmpreendimentos.map((emp) => {
      const empNameLower = (emp.name || '').trim().toLowerCase();
      const empBookings = allConstrutoraBookings.filter((b) => {
        const matchId = Boolean(b.empreendimentoId && b.empreendimentoId === emp.id);
        const matchName =
          Boolean(b.empreendimentoName && empNameLower) &&
          b.empreendimentoName!.trim().toLowerCase() === empNameLower;
        if (matchId || matchName) {
          matchedBookingIds.add(b.id);
          return true;
        }
        return false;
      });

      const entrevistas = empBookings.length;
      const aprovados = empBookings.filter((b) => b.outcome === 'Aprovado').length;
      const negados = empBookings.filter((b) => b.outcome === 'Reprovado').length;
      const pendentes = Math.max(0, entrevistas - aprovados - negados);

      return {
        emp,
        entrevistas,
        aprovados,
        negados,
        pendentes,
      };
    });

    const unmatchedBookings = allConstrutoraBookings.filter(
      (b) => !matchedBookingIds.has(b.id)
    );
    const unmatchedStats = {
      entrevistas: unmatchedBookings.length,
      aprovados: unmatchedBookings.filter((b) => b.outcome === 'Aprovado').length,
      negados: unmatchedBookings.filter((b) => b.outcome === 'Reprovado').length,
    };

    return {
      totalEmpreendimentos,
      totalEntrevistas,
      totalAprovados,
      totalNegados,
      perEmpreendimento,
      unmatchedStats,
    };
  }, [
    bookings,
    activePartner.id,
    activePartner.name,
    construtoraEmpreendimentos,
    dashboardAgencyFilter,
  ]);

  const partnerDashboardData = useMemo(() => {
    // All confirmed bookings made by this partner
    const allPartnerBookings = bookings.filter((b) => {
      if (b.status === 'cancelled') return false;
      if (b.partnerId !== activePartner.id) return false;
      if (dashboardAgencyFilter !== 'all' && b.agencyId !== dashboardAgencyFilter) {
        return false;
      }
      return true;
    });

    const totalEntrevistas = allPartnerBookings.length;
    const totalAprovados = allPartnerBookings.filter((b) => b.outcome === 'Aprovado').length;
    const totalNegados = allPartnerBookings.filter((b) => b.outcome === 'Reprovado').length;
    const totalRemarcar = allPartnerBookings.filter((b) => b.outcome === 'Remarcar').length;
    const totalNaoCompareceu = allPartnerBookings.filter((b) => b.outcome === 'Não compareceu').length;
    const totalPendentes = allPartnerBookings.filter((b) => !b.outcome).length;

    const totalFidelizacao = allPartnerBookings.reduce((acc, b) => {
      return acc + parseFidelizacaoValor(b.fidelizacaoValor);
    }, 0);

    // Group bookings by Construtora or "Imóvel Individual"
    const groupsMap = new Map<
      string,
      {
        name: string;
        logoUrl?: string;
        isIndividual: boolean;
        entrevistas: number;
        aprovados: number;
        negados: number;
        remarcar: number;
        naoCompareceu: number;
        pendentes: number;
        empreendimentos: Set<string>;
      }
    >();

    allPartnerBookings.forEach((b) => {
      const isIndividual = b.propertyType !== 'Empreendimento';
      const rawName = isIndividual
        ? 'Imóvel Individual'
        : b.construtoraName?.trim() || 'Outras Construtoras';
      const key = isIndividual ? '__individual__' : rawName.toLowerCase();

      const construtoraProfile = !isIndividual
        ? partners.find(
            (p) =>
              p.segment?.toLowerCase() === 'construtora' &&
              ((b.construtoraId && p.id === b.construtoraId) ||
                (b.construtoraName && p.name?.toLowerCase() === b.construtoraName.toLowerCase()))
          )
        : undefined;

      const current = groupsMap.get(key) || {
        name: rawName,
        logoUrl: construtoraProfile?.logoUrl?.trim(),
        isIndividual,
        entrevistas: 0,
        aprovados: 0,
        negados: 0,
        remarcar: 0,
        naoCompareceu: 0,
        pendentes: 0,
        empreendimentos: new Set<string>(),
      };

      current.entrevistas += 1;
      if (b.outcome === 'Aprovado') current.aprovados += 1;
      else if (b.outcome === 'Reprovado') current.negados += 1;
      else if (b.outcome === 'Remarcar') current.remarcar += 1;
      else if (b.outcome === 'Não compareceu') current.naoCompareceu += 1;
      else current.pendentes += 1;

      if (b.empreendimentoName?.trim()) {
        current.empreendimentos.add(b.empreendimentoName.trim());
      }

      groupsMap.set(key, current);
    });

    const perConstrutora = Array.from(groupsMap.values()).sort(
      (a, b) => b.entrevistas - a.entrevistas
    );

    return {
      totalEntrevistas,
      totalAprovados,
      totalNegados,
      totalRemarcar,
      totalNaoCompareceu,
      totalPendentes,
      totalFidelizacao,
      perConstrutora,
    };
  }, [bookings, activePartner.id, dashboardAgencyFilter, partners]);

  if (!isConstrutora && partnerActiveView === 'dashboard') {
    const {
      totalEntrevistas,
      totalAprovados,
      totalNegados,
      totalRemarcar,
      totalNaoCompareceu,
      totalPendentes,
      totalFidelizacao,
      perConstrutora,
    } = partnerDashboardData;

    const totalAvaliados = totalAprovados + totalNegados;
    const approvalRate =
      totalAvaliados > 0 ? Math.round((totalAprovados / totalAvaliados) * 100) : 0;
    const denialRate =
      totalAvaliados > 0 ? Math.round((totalNegados / totalAvaliados) * 100) : 0;

    return (
      <div className="space-y-6">
        {/* Top Header */}
        <div className="flex flex-col gap-3.5 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Dashboard —{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400">
                  {activePartner.name}
                </span>
              </h2>
              <p className="text-sm text-slate-400 mt-1 w-full leading-relaxed">
                Acompanhe o desempenho das suas entrevistas, aprovações, pareceres e volume de fidelização.
              </p>
            </div>

            {allowedAgencies.length > 1 && (
              <div className="flex items-center gap-2 shrink-0">
                <label className="text-xs font-semibold text-slate-300 shrink-0">
                  Agência:
                </label>
                <select
                  value={dashboardAgencyFilter}
                  onChange={(e) => setDashboardAgencyFilter(e.target.value)}
                  className="syncz-agency-select px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/45 text-xs font-semibold text-white focus:outline-none focus:border-cyan-400 transition-colors cursor-pointer"
                >
                  <option value="all">Todas as Agências ({allowedAgencies.length})</option>
                  {allowedAgencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setPartnerActiveView('schedule')}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs sm:text-sm transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar para Agenda
            </button>
          </div>
        </div>

        {/* 4 Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-md">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-400">
              <span>Total de Entrevistas</span>
              <span className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
                <CalendarCheck className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white mt-2">
              {totalEntrevistas}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Agendamentos realizados
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-md">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-400">
              <span>Aprovados</span>
              <span className="p-2 rounded-xl bg-[#00a8ff]/15 border border-[#00a8ff]/35 text-[#00a8ff]">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#00a8ff] mt-2">
              {totalAprovados}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {totalAvaliados > 0
                ? `${approvalRate}% dos avaliados`
                : 'Nenhuma entrevista avaliada'}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-md">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-400">
              <span>Negados</span>
              <span className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400">
                <XCircle className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-rose-400 mt-2">
              {totalNegados}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {totalAvaliados > 0
                ? `${denialRate}% dos avaliados`
                : 'Nenhuma entrevista avaliada'}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-md">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-400">
              <span>Fidelização Total</span>
              <span className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                <Banknote className="w-4 h-4" />
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-emerald-400 mt-2 truncate">
              R$ {totalFidelizacao.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {totalPendentes > 0 ? `${totalPendentes} aguardando parecer` : 'Volume total negociado'}
            </div>
          </div>
        </div>

        {/* Pareceres Breakdown Card */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-md space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-white">
                Distribuição de Pareceres
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Situação atual dos clientes encaminhados para entrevista na agência.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-950/70 border border-[#00a8ff]/30 text-center">
              <span className="text-[11px] font-semibold text-[#00a8ff]">Aprovados</span>
              <div className="text-xl font-extrabold text-[#00a8ff] mt-1">{totalAprovados}</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/70 border border-rose-500/30 text-center">
              <span className="text-[11px] font-semibold text-rose-400">Reprovados</span>
              <div className="text-xl font-extrabold text-rose-400 mt-1">{totalNegados}</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/70 border border-amber-500/30 text-center">
              <span className="text-[11px] font-semibold text-amber-400">Remarcar</span>
              <div className="text-xl font-extrabold text-amber-400 mt-1">{totalRemarcar}</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/70 border border-orange-500/30 text-center">
              <span className="text-[11px] font-semibold text-orange-400">Não Compareceu</span>
              <div className="text-xl font-extrabold text-orange-400 mt-1">{totalNaoCompareceu}</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-700 text-center col-span-2 sm:col-span-1">
              <span className="text-[11px] font-semibold text-slate-400">Aguardando Parecer</span>
              <div className="text-xl font-extrabold text-white mt-1">{totalPendentes}</div>
            </div>
          </div>
        </div>

        {/* Construtoras e Imóveis Breakdown Card */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-md space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-white">
                Entrevistas por Construtora & Tipo de Imóvel
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Acompanhe o volume e a taxa de aprovação por construtora parceira e imóveis individuais.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-300 self-start sm:self-auto">
              <Building2 className="w-3.5 h-3.5 text-amber-400" />
              {perConstrutora.length} {perConstrutora.length === 1 ? 'origem' : 'origens'}
            </span>
          </div>

          {perConstrutora.length === 0 ? (
            <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-8 text-center">
              <CalendarCheck className="w-9 h-9 text-cyan-400 mx-auto mb-2.5 opacity-80" />
              <h4 className="text-sm sm:text-base font-bold text-white">
                Nenhum agendamento registrado
              </h4>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                Assim que você realizar agendamentos de empreendimentos ou imóveis individuais, os dados detalhados aparecerão aqui.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {perConstrutora.map((item) => {
                const itemAvaliados = item.aprovados + item.negados;
                const aprovadosPct =
                  itemAvaliados > 0 ? Math.round((item.aprovados / itemAvaliados) * 100) : 0;
                const negadosPct =
                  itemAvaliados > 0 ? Math.round((item.negados / itemAvaliados) * 100) : 0;
                const empsCount = item.empreendimentos.size;

                return (
                  <div
                    key={item.name}
                    className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          {item.isIndividual ? (
                            <span className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
                              <Home className="w-4 h-4" />
                            </span>
                          ) : item.logoUrl ? (
                            <div className="w-8 h-8 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0 overflow-hidden">
                              <img
                                src={item.logoUrl}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                              <Building2 className="w-4 h-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <h4 className="font-bold text-white text-sm sm:text-base truncate">
                              {item.name}
                            </h4>
                            {!item.isIndividual && empsCount > 0 && (
                              <p className="text-xs text-slate-400 truncate">
                                {Array.from(item.empreendimentos).join(', ')}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Metrics Badges */}
                      <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-3 shrink-0">
                        <div className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-center min-w-[92px]">
                          <div className="text-[11px] font-semibold text-slate-400">
                            Entrevistas
                          </div>
                          <div className="text-base sm:text-lg font-extrabold text-white mt-0.5">
                            {item.entrevistas}
                          </div>
                        </div>

                        <div className="px-3 py-2 rounded-xl bg-slate-900 border border-[#00a8ff]/35 text-center min-w-[92px]">
                          <div className="text-[11px] font-semibold text-[#00a8ff]">
                            Aprovados
                          </div>
                          <div className="text-base sm:text-lg font-extrabold text-[#00a8ff] mt-0.5">
                            {item.aprovados}
                          </div>
                        </div>

                        <div className="px-3 py-2 rounded-xl bg-slate-900 border border-rose-500/35 text-center min-w-[92px]">
                          <div className="text-[11px] font-semibold text-rose-400">
                            Negados
                          </div>
                          <div className="text-base sm:text-lg font-extrabold text-rose-400 mt-0.5">
                            {item.negados}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Progress bar */}
                    {itemAvaliados > 0 && (
                      <div className="space-y-1">
                        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden flex">
                          {item.aprovados > 0 && (
                            <div
                              style={{ width: `${(item.aprovados / itemAvaliados) * 100}%` }}
                              className="h-full bg-[#00a8ff] transition-all"
                              title={`Aprovados: ${item.aprovados} (${aprovadosPct}% dos avaliados)`}
                            />
                          )}
                          {item.negados > 0 && (
                            <div
                              style={{ width: `${(item.negados / itemAvaliados) * 100}%` }}
                              className="h-full bg-rose-500 transition-all"
                              title={`Negados: ${item.negados} (${negadosPct}% dos avaliados)`}
                            />
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>Aprovação: {aprovadosPct}%</span>
                          <span>Negados: {negadosPct}%</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (isConstrutora && construtoraActiveView === 'dashboard') {
    const {
      totalEmpreendimentos,
      totalEntrevistas,
      totalAprovados,
      totalNegados,
      perEmpreendimento,
      unmatchedStats,
    } = construtoraDashboardData;

    const totalAvaliados = totalAprovados + totalNegados;
    const approvalRate =
      totalAvaliados > 0 ? Math.round((totalAprovados / totalAvaliados) * 100) : 0;
    const denialRate =
      totalAvaliados > 0 ? Math.round((totalNegados / totalAvaliados) * 100) : 0;

    return (
      <div className="space-y-6">
        {/* Top Header */}
        <div className="flex flex-col gap-3.5 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Dashboard —{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400">
                  {activePartner.name}
                </span>
              </h2>
              <p className="text-sm text-slate-400 mt-1 w-full leading-relaxed">
                Acompanhe a quantidade de empreendimentos, entrevistas por empreendimento, aprovados e negados.
              </p>
            </div>

            {allowedAgencies.length > 1 && (
              <div className="flex items-center gap-2 shrink-0">
                <label className="text-xs font-semibold text-slate-300 shrink-0">
                  Agência:
                </label>
                <select
                  value={dashboardAgencyFilter}
                  onChange={(e) => setDashboardAgencyFilter(e.target.value)}
                  className="syncz-agency-select px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/45 text-xs font-semibold text-white focus:outline-none focus:border-cyan-400 transition-colors cursor-pointer"
                >
                  <option value="all">Todas as Agências ({allowedAgencies.length})</option>
                  {allowedAgencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setConstrutoraActiveView('schedule')}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs sm:text-sm transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar para Agenda
            </button>

            <button
              type="button"
              onClick={() => setConstrutoraActiveView('empreendimentos')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-amber-600/25 transition-all cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              Gerenciar Empreendimentos
            </button>
          </div>
        </div>

        {/* 4 Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-md">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-400">
              <span>Empreendimentos</span>
              <span className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
                <Building2 className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white mt-2">
              {totalEmpreendimentos}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Cadastrados na construtora
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-md">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-400">
              <span>Total de Entrevistas</span>
              <span className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
                <CalendarCheck className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-cyan-400 mt-2">
              {totalEntrevistas}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Agendamentos vinculados
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-md">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-400">
              <span>Aprovados</span>
              <span className="p-2 rounded-xl bg-[#00a8ff]/15 border border-[#00a8ff]/35 text-[#00a8ff]">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#00a8ff] mt-2">
              {totalAprovados}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {totalAvaliados > 0
                ? `${approvalRate}% dos avaliados`
                : 'Nenhuma entrevista avaliada'}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-md">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-400">
              <span>Negados</span>
              <span className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400">
                <XCircle className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-rose-400 mt-2">
              {totalNegados}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {totalAvaliados > 0
                ? `${denialRate}% dos avaliados`
                : 'Nenhuma entrevista avaliada'}
            </div>
          </div>
        </div>

        {/* Breakdown per Empreendimento */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-md space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-white">
                Entrevistas por Empreendimento
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Detalhamento de entrevistas realizadas, aprovados e negados em cada empreendimento.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-300 self-start sm:self-auto">
              <Building2 className="w-3.5 h-3.5 text-amber-400" />
              {totalEmpreendimentos}{' '}
              {totalEmpreendimentos === 1 ? 'empreendimento' : 'empreendimentos'}
            </span>
          </div>

          {perEmpreendimento.length === 0 ? (
            <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-8 text-center">
              <Building2 className="w-9 h-9 text-amber-400 mx-auto mb-2.5 opacity-80" />
              <h4 className="text-sm sm:text-base font-bold text-white">
                Nenhum empreendimento cadastrado
              </h4>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                Cadastre os empreendimentos da construtora para acompanhar o número de entrevistas, aprovados e negados por empreendimento.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {perEmpreendimento.map(({ emp, entrevistas, aprovados, negados }) => {
                const locationLabel = emp.city
                  ? `${emp.city}${emp.state ? `/${emp.state}` : ''}`
                  : emp.state || '';
                const empAvaliados = aprovados + negados;
                const aprovadosPct =
                  empAvaliados > 0 ? Math.round((aprovados / empAvaliados) * 100) : 0;
                const negadosPct =
                  empAvaliados > 0 ? Math.round((negados / empAvaliados) * 100) : 0;

                return (
                  <div
                    key={emp.id}
                    className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <h4 className="font-bold text-white text-sm sm:text-base truncate">
                              {emp.name}
                            </h4>
                            {(locationLabel || emp.address) && (
                              <p className="text-xs text-slate-400 truncate">
                                {[locationLabel, emp.address].filter(Boolean).join(' • ')}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Metrics Badges for this Empreendimento */}
                      <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-3 shrink-0">
                        <div className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-center min-w-[92px]">
                          <div className="text-[11px] font-semibold text-slate-400">
                            Entrevistas
                          </div>
                          <div className="text-base sm:text-lg font-extrabold text-white mt-0.5">
                            {entrevistas}
                          </div>
                        </div>

                        <div className="px-3 py-2 rounded-xl bg-slate-900 border border-[#00a8ff]/35 text-center min-w-[92px]">
                          <div className="text-[11px] font-semibold text-[#00a8ff]">
                            Aprovados
                          </div>
                          <div className="text-base sm:text-lg font-extrabold text-[#00a8ff] mt-0.5">
                            {aprovados}
                          </div>
                        </div>

                        <div className="px-3 py-2 rounded-xl bg-slate-900 border border-rose-500/35 text-center min-w-[92px]">
                          <div className="text-[11px] font-semibold text-rose-400">
                            Negados
                          </div>
                          <div className="text-base sm:text-lg font-extrabold text-rose-400 mt-0.5">
                            {negados}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Progress bar when there is at least 1 evaluated interview */}
                    {empAvaliados > 0 && (
                      <div className="space-y-1">
                        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden flex">
                          {aprovados > 0 && (
                            <div
                              style={{ width: `${(aprovados / empAvaliados) * 100}%` }}
                              className="h-full bg-[#00a8ff] transition-all"
                              title={`Aprovados: ${aprovados} (${aprovadosPct}% dos avaliados)`}
                            />
                          )}
                          {negados > 0 && (
                            <div
                              style={{ width: `${(negados / empAvaliados) * 100}%` }}
                              className="h-full bg-rose-500 transition-all"
                              title={`Negados: ${negados} (${negadosPct}% dos avaliados)`}
                            />
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>Aprovação: {aprovadosPct}%</span>
                          <span>Negados: {negadosPct}%</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {unmatchedStats.entrevistas > 0 && (
                <div className="bg-slate-950/50 border border-slate-800/80 border-dashed rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="font-semibold text-slate-300 text-sm">
                      Sem empreendimento especificado
                    </h4>
                    <p className="text-xs text-slate-400">
                      Agendamentos vinculados à construtora sem empreendimento selecionado
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-3 shrink-0">
                    <div className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-center min-w-[92px]">
                      <div className="text-[11px] font-semibold text-slate-400">
                        Entrevistas
                      </div>
                      <div className="text-base sm:text-lg font-extrabold text-white mt-0.5">
                        {unmatchedStats.entrevistas}
                      </div>
                    </div>

                    <div className="px-3 py-2 rounded-xl bg-slate-900 border border-[#00a8ff]/35 text-center min-w-[92px]">
                      <div className="text-[11px] font-semibold text-[#00a8ff]">
                        Aprovados
                      </div>
                      <div className="text-base sm:text-lg font-extrabold text-[#00a8ff] mt-0.5">
                        {unmatchedStats.aprovados}
                      </div>
                    </div>

                    <div className="px-3 py-2 rounded-xl bg-slate-900 border border-rose-500/35 text-center min-w-[92px]">
                      <div className="text-[11px] font-semibold text-rose-400">
                        Negados
                      </div>
                      <div className="text-base sm:text-lg font-extrabold text-rose-400 mt-0.5">
                        {unmatchedStats.negados}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (isConstrutora && construtoraActiveView === 'empreendimentos') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3.5 pt-1">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Empreendimentos
            </h2>
            <p className="text-sm text-slate-400 mt-1 w-full leading-relaxed">
              Gerencie os empreendimentos cadastrados na construtora.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setConstrutoraActiveView('schedule')}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs sm:text-sm transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar para Agenda
            </button>

            <button
              type="button"
              onClick={openNewEmpModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-amber-600/25 transition-all cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              Novo Empreendimento
            </button>
          </div>
        </div>

        {construtoraEmpreendimentos.length === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center">
            <Building2 className="w-9 h-9 text-amber-400 mx-auto mb-2.5 opacity-80" />
            <h4 className="text-sm sm:text-base font-bold text-white">
              Nenhum empreendimento cadastrado
            </h4>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              Clique em &ldquo;Novo Empreendimento&rdquo; para cadastrar os empreendimentos da construtora.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {construtoraEmpreendimentos.map((emp) => {
              const locationLabel = emp.city
                ? `${emp.city}${emp.state ? `/${emp.state}` : ''}`
                : emp.state || '';
              return (
                <div
                  key={emp.id}
                  onClick={() => openEditEmpModal(emp)}
                  className="bg-slate-900/90 border border-slate-800 hover:border-amber-500/40 rounded-2xl px-5 py-4 flex items-center justify-between gap-3 shadow-md transition-all cursor-pointer group"
                >
                  <div className="min-w-0">
                    <h4 className="font-bold text-white text-base leading-snug truncate group-hover:text-amber-300 transition-colors">
                      {emp.name}
                    </h4>
                    {(locationLabel || emp.address) && (
                      <p className="text-xs text-slate-400 mt-0.5 truncate">
                        {[locationLabel, emp.address].filter(Boolean).join(' • ')}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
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
                    {editingEmp ? 'Editar Empreendimento' : 'Novo Empreendimento'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {editingEmp
                      ? 'Altere os dados cadastrais do empreendimento'
                      : 'Cadastre um novo empreendimento na construtora'}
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
      </div>
    );
  }

  if (isConstrutora && construtoraActiveView === 'partners') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3.5 pt-1">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Parceiros Negociais
            </h2>
            <p className="text-sm text-slate-400 mt-1 w-full leading-relaxed">
              Gerencie os parceiros cadastrados no ecossistema da construtora.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setConstrutoraActiveView('schedule')}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs sm:text-sm transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar para Agenda
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {sortedPartners.map((partner) => {
            const isAllowed =
              Array.isArray(partner.allowedConstrutoraIds) &&
              partner.allowedConstrutoraIds.includes(activePartner.id);

            return (
              <div
                key={partner.id}
                onClick={() => togglePartnerConstrutoraAccess(partner.id, activePartner.id)}
                className="bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 rounded-2xl px-5 py-4 flex items-center justify-between gap-3 shadow-md transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={isAllowed}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => togglePartnerConstrutoraAccess(partner.id, activePartner.id)}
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
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Partner / Construtora Header - Directly on background */}
      <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Olá, <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400">{activePartner.name}</span>
            </h2>
          </div>
          <p className="text-sm text-slate-400 mt-1.5 w-full leading-relaxed">
            {isConstrutora
              ? 'Visualize as agendas e os horários da semana.'
              : 'Gerencie os horários disponíveis para negociações da semana.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (isConstrutora) {
                setConstrutoraActiveView('dashboard');
              } else {
                setPartnerActiveView('dashboard');
              }
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 hover:from-cyan-400 hover:via-blue-400 hover:to-indigo-400 text-white font-semibold text-xs sm:text-sm shadow-md shadow-cyan-500/20 transition-all cursor-pointer"
          >
            <BarChart3 className="w-4 h-4" />
            <span>Dashboard</span>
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
              const val = e.target.value;
              setSearchTerm(val);
              if (val.trim() && activeTab === 'available_slots') {
                setActiveTab('my_bookings');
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

        {/* Agency Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <label
            htmlFor="partner-agency-selector"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 shrink-0"
          >
            <Building2 className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>Agência:</span>
          </label>
          <select
            id="partner-agency-selector"
            value={selectedAgencyId}
            onChange={(e) => {
              const newAgencyId = e.target.value;
              setSelectedAgencyId(newAgencyId);
              const found = agencies.find((ag) => ag.id === newAgencyId);
              if (found) {
                setCurrentAgency(found);
              }
            }}
            className="syncz-agency-select w-full sm:max-w-md px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500/45 text-xs font-semibold text-white focus:outline-none focus:border-cyan-400 transition-colors cursor-pointer"
          >
            {(isConstrutora || allowedAgencies.length !== 1) && (
              <option value="">Todas as agências...</option>
            )}
            {allowedAgencies.map((ag) => (
              <option key={ag.id} value={ag.id}>
                {ag.name}
                {ag.city ? ` — ${ag.city}${ag.state ? `/${ag.state}` : ''}` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Week Tag + Day Filter Chips (Side by side on desktop) */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2.5 flex-wrap">
          {/* Week Tag */}
          <div className="syncz-week-tag inline-flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-cyan-500/45 w-full sm:w-auto justify-between sm:justify-start shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!isConstrutora && (statusFilter === 'Pendentes' || statusFilter === 'Comitê')) {
                  setStatusFilter(null);
                }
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
                if (!isConstrutora && (statusFilter === 'Pendentes' || statusFilter === 'Comitê')) {
                  setStatusFilter(null);
                }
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
                if (!isConstrutora && (statusFilter === 'Pendentes' || statusFilter === 'Comitê')) {
                  setStatusFilter(null);
                }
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
                  if (!isConstrutora && (statusFilter === 'Pendentes' || statusFilter === 'Comitê')) {
                    setStatusFilter(null);
                  }
                  if (isTodayMode) {
                    setIsTodayMode(false);
                    setDayOffset(0);
                    setSelectedDayFilter(wd.dateStr === targetDayDate.dateStr ? null : wd.dateStr);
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

        {/* Buttons below the days: Disponíveis, Meus Agendamentos, Pendentes, Comitê & Status Filter */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              if (!isConstrutora && activeTab === 'available_slots' && !statusFilter) {
                setActiveTab('all');
              } else {
                setActiveTab('available_slots');
                if (statusFilter === 'Pendentes' || statusFilter === 'Comitê') {
                  setStatusFilter(null);
                }
              }
            }}
            className={`flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition-all cursor-pointer border shrink-0 ${
              activeTab === 'available_slots' &&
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
              if (!isConstrutora && activeTab === 'my_bookings' && !statusFilter) {
                setActiveTab('all');
              } else {
                setActiveTab('my_bookings');
                if (statusFilter === 'Pendentes' || statusFilter === 'Comitê') {
                  setStatusFilter(null);
                }
              }
            }}
            className={`flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition-all cursor-pointer border shrink-0 ${
              activeTab === 'my_bookings' &&
              statusFilter !== 'Pendentes' &&
              statusFilter !== 'Comitê'
                ? 'bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 text-white border-cyan-300/70 shadow-md shadow-indigo-500/25'
                : 'syncz-filter-chip bg-slate-950 border-cyan-500/45 text-slate-300 hover:text-white hover:border-cyan-400'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="truncate">Meus Agendamentos ({periodMyBookingsCount})</span>
          </button>

          <button
            type="button"
            disabled={statusFilterCounts.Pendentes === 0 && statusFilter !== 'Pendentes'}
            onClick={() => {
              if (statusFilter === 'Pendentes') {
                setStatusFilter(null);
                setActiveTab(isConstrutora ? 'my_bookings' : 'all');
              } else {
                setStatusFilter('Pendentes');
                setActiveTab('my_bookings');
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
                setActiveTab(isConstrutora ? 'my_bookings' : 'all');
              } else {
                setStatusFilter('Comitê');
                setActiveTab('my_bookings');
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
              htmlFor="partner-status-selector"
              className="flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-slate-300 shrink-0"
            >
              <Filter className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Status:</span>
            </label>
            <select
              id="partner-status-selector"
              value={statusFilter || ''}
              onChange={(e) => {
                const val = e.target.value as QuickStatusFilter | '';
                setStatusFilter(val ? val : null);
                if (val) {
                  setActiveTab('my_bookings');
                } else if (!isConstrutora) {
                  setActiveTab('all');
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

      {/* DEFAULT PARTNER VIEW: COMBINED DAILY/WEEKLY SCHEDULE (BOOKED + AVAILABLE) WHEN NO TAB/STATUS FILTER IS SELECTED */}
      {activeTab === 'all' && !statusFilter && !hasSearchQuery && (
        <div className="space-y-4">
          {combinedDisplayDays.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center text-slate-400 text-xs">
              {effectiveDayFilter
                ? 'Nenhum horário agendado ou disponível para este dia.'
                : 'Nenhum horário agendado ou disponível para esta semana.'}
            </div>
          ) : (
            <div className="space-y-4 w-full">
              {combinedDisplayDays.map((wd) => {
                const dayItems = combinedScheduleByDate.get(wd.dateStr) || [];
                if (dayItems.length === 0) return null;

                return (
                  <div key={wd.dateStr} className="space-y-2 w-full">
                    <div className="font-bold text-base text-white px-0.5">
                      {wd.label}, {formatNumericDate(wd.dateStr)}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 w-full">
                      {dayItems.map(({ key, slot, booking }) => (
                        <SlotCard
                          key={key}
                          slot={slot}
                          booking={booking}
                          onBookSlot={isConstrutora ? undefined : handlePartnerBookSlot}
                          isPartnerView={!isConstrutora}
                          isConstrutoraView={isConstrutora}
                          showAgencyTag={isConstrutora || !selectedAgencyId || Boolean(booking)}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: AVAILABLE SLOTS EXPLORER (WHEN DISPONÍVEIS FILTER IS SELECTED) */}
      {activeTab === 'available_slots' && !isAllDatesStatusFilter && !hasSearchQuery && (
        <div className="space-y-4">
          {displayDays.length === 0 || filteredSlots.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center text-slate-400 text-xs">
              {effectiveDayFilter
                ? 'Nenhum horário disponível para este dia.'
                : 'Nenhum horário disponível para esta semana.'}
            </div>
          ) : (
            /* Weekly Slots List Directly on Background */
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

                    {/* Day Slots Directly on Background */}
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
                            onBookSlot={isConstrutora ? undefined : handlePartnerBookSlot}
                            isPartnerView={!isConstrutora}
                            isConstrutoraView={isConstrutora}
                            showAgencyTag={isConstrutora || !selectedAgencyId}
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

      {/* TAB 2: MY BOOKINGS (WHEN MEUS AGENDAMENTOS, STATUS FILTER, OR SEARCH IS ACTIVE) */}
      {(activeTab === 'my_bookings' || Boolean(statusFilter) || hasSearchQuery) && (
        <div className="space-y-3">
          {myBookings.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
              <CalendarDays className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-white mb-1">
                {searchTerm.trim()
                  ? `Nenhum agendamento encontrado para "${searchTerm}"`
                  : statusFilter
                    ? `Nenhum agendamento encontrado com o filtro "${statusFilter === 'Aprovado' ? 'Aprovados' : statusFilter === 'Reprovado' ? 'Reprovados' : statusFilter}"`
                    : `Nenhum agendamento ativo para ${activePartner.name}`}
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto mb-4">
                {searchTerm.trim()
                  ? 'Verifique se o nome do cliente, parceiro, construtora ou CPF foram digitados corretamente.'
                  : statusFilter
                    ? 'Clique em outro filtro de status ou limpe o filtro para visualizar os demais agendamentos.'
                    : isConstrutora
                      ? 'Consulte a aba de disponíveis para visualizar os horários abertos.'
                      : 'Explore a aba de disponíveis e clique em um horário aberto para preencher os dados do agendamento com confirmação automática imediata.'}
              </p>
              {!searchTerm.trim() && !statusFilter && (
                <button
                  type="button"
                  onClick={() => setActiveTab('available_slots')}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 hover:from-cyan-400 hover:via-blue-400 hover:to-indigo-400 text-white font-semibold text-xs transition-all shadow-lg shadow-cyan-500/25 cursor-pointer"
                >
                  Ver Horários Disponíveis
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 w-full">
              {myBookings.map((b) => {
                const slot = slots.find((sl) => sl.id === b.slotId) || {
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
                    onBookSlot={isConstrutora ? undefined : handlePartnerBookSlot}
                    isPartnerView={!isConstrutora}
                    isConstrutoraView={isConstrutora}
                    showAgencyTag
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Cancel dialog */}
      {cancellingBookingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 text-white shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-400" /> Cancelar este Agendamento?
            </h3>
            <p className="text-xs text-slate-300 mb-5 leading-relaxed">
              Você tem certeza de que deseja cancelar este agendamento? O horário voltará a ficar disponível imediatamente na grade para outros parceiros negociais.
            </p>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setCancellingBookingId(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-lg shadow-rose-600/30 cursor-pointer"
              >
                Sim, Cancelar Agendamento
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
