export type SlotModality = 'online' | 'presencial' | 'hibrido';
export type SlotStatus = 'available' | 'locked' | 'booked';
export type BookingStatus = 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
export type UserRole = 'admin' | 'agency' | 'partner' | 'construtora';
export type PartnerBookingRule = 'same_day' | 'previous_day';

export interface Agency {
  id: string;
  name: string; // Nome da Agência
  legalName?: string; // Razão Social
  cnpj?: string;
  address?: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  managerName: string;
  description: string;
  badgeColor: string;
  status: 'active' | 'suspended';
  username?: string;
  password?: string;
  partnerBookingRule?: PartnerBookingRule;
  partnerBookingCutoffTime?: string; // HH:mm
  createdAt: string;
}

export type MinistryAccessRole = 'admin' | 'evaluator' | 'member';

export interface UserSession {
  role: UserRole;
  id: string;
  name: string;
  email: string;
  ministryRole?: MinistryAccessRole;
  memberId?: string;
  agencyId?: string;
  partnerId?: string;
  representative?: string;
  cnpj?: string;
  badgeColor?: string;
  isAgencyUser?: boolean;
}

export interface Consultant {
  id: string;
  agencyId: string;
  name: string;
  role: string;
  department: string;
  email: string;
  password?: string;
  avatarColor: string;
  specialties: string[];
}

export interface TimeSlot {
  id: string;
  agencyId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationMinutes: number;
  consultantId: string;
  consultantName: string;
  consultantRole: string;
  serviceCategory: string;
  modality: SlotModality;
  locationOrLink: string;
  status: SlotStatus;
  notes?: string;
  bookingId?: string;
  createdAt: string;
}

export type PropertyType = 'Imóvel Individual' | 'Empreendimento';
export type BookingOutcome = 'Aprovado' | 'Reprovado' | 'Comitê' | 'Remarcar' | 'Não compareceu';
export type BookingSegmento = 'Varejo' | 'Carteira';
export type FidelizacaoResponsavel = 'Cliente' | 'Parceiro' | 'Construtora';

export interface Booking {
  id: string;
  protocol: string;
  agencyId: string;
  slotId: string;
  slotDate: string;
  slotStartTime: string;
  slotEndTime: string;
  consultantName: string;
  serviceCategory: string;
  modality: SlotModality;
  locationOrLink: string;
  partnerId: string;
  partnerName: string;
  partnerRepresentative: string;
  partnerEmail: string;
  partnerPhone: string;
  partnerCnpj?: string;
  clientName?: string;
  clientCpf?: string;
  propertyType?: PropertyType;
  construtoraId?: string;
  construtoraName?: string;
  empreendimentoId?: string;
  empreendimentoName?: string;
  fidelizacaoValor?: string;
  fidelizacaoResponsavel?: FidelizacaoResponsavel;
  isConstrutora?: boolean;
  agendaTopic: string;
  dealEstimate?: string;
  additionalAttendees?: string;
  partnerNotes?: string;
  status: BookingStatus;
  outcome?: BookingOutcome;
  segmento?: BookingSegmento;
  autoConfirmedAt: string;
  securityCode: string;
  cancellationReason?: string;
  cancelledAt?: string;
}

export interface ConstrutoraEmpreendimento {
  id: string;
  name: string;
  state?: string;
  city?: string;
  address?: string;
  description?: string;
  allowedAgencyIds?: string[];
  createdAt?: string;
}

export interface PartnerProfile {
  id: string;
  name: string;
  segment: string;
  representative: string;
  email: string;
  phone: string;
  cnpj: string;
  badgeColor: string;
  username?: string;
  password?: string;
  logoUrl?: string;
  allowedAgencyIds?: string[];
  allowedConstrutoraIds?: string[];
  empreendimentos?: ConstrutoraEmpreendimento[];
  createdAt?: string;
}

export interface ActivityEvent {
  id: string;
  type:
    | 'slot_created'
    | 'slot_booked'
    | 'slot_deleted'
    | 'slot_toggled'
    | 'booking_confirmed'
    | 'booking_updated'
    | 'booking_cancelled'
    | 'slots_batch_opened'
    | 'partner_active'
    | 'partner_registered'
    | 'partner_updated'
    | 'partner_deleted'
    | 'agency_registered'
    | 'agency_updated'
    | 'agency_deleted'
    | 'consultant_registered'
    | 'consultant_updated'
    | 'consultant_deleted'
    | 'user_login';
  timestamp: string;
  actorName?: string;
  actionText?: string;
  title: string;
  description: string;
  partnerName?: string;
  agencyName?: string;
  slotTime?: string;
  protocol?: string;
}

export interface BatchGenerationParams {
  agencyId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  selectedDays: number[]; // 0=Dom, 1=Seg, 2=Ter, 3=Qua, 4=Qui, 5=Sex, 6=Sab
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationMinutes: number;
  lunchBreakStart?: string; // HH:mm
  lunchBreakEnd?: string; // HH:mm
  consultantId: string;
  serviceCategory: string;
  modality: SlotModality;
  locationOrLink: string;
}

export interface AppStatePayload {
  agencies: Agency[];
  slots: TimeSlot[];
  bookings: Booking[];
  consultants: Consultant[];
  partners: PartnerProfile[];
  activities: ActivityEvent[];
  onlineCount: number;
  agencyInfo: {
    name: string;
    description: string;
    autoConfirmEnabled: boolean;
    maxBookingsPerPartnerPerWeek: number;
  };
}

export type VocalClassification =
  | 'Baixo'
  | 'Barítono'
  | 'Tenor'
  | 'Contralto'
  | 'Mezzo-Soprano'
  | 'Soprano'
  | 'Não definida';

export interface VocalEvaluation {
  id: string;
  memberId?: string;
  name: string;
  classification: VocalClassification;
  scores: Record<number, number | null>;
  notes: Record<number, string>;
  averageScore: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface MemberVocalEvaluationData {
  classification: VocalClassification;
  scores: Record<number, number | null>;
  notes: Record<number, string>;
  averageScore: number | null;
  evaluatedAt: string;
}

export interface DrumEvaluation {
  id: string;
  memberId?: string;
  name: string;
  scores: Record<number, number | null>;
  notes: Record<number, string>;
  averageScore: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface MemberDrumEvaluationData {
  scores: Record<number, number | null>;
  notes: Record<number, string>;
  averageScore: number | null;
  evaluatedAt: string;
}

export interface InstrumentEvaluation {
  id: string;
  memberId?: string;
  name: string;
  instrument?: string;
  scores: Record<number, number | null>;
  notes: Record<number, string>;
  averageScore: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface MemberInstrumentEvaluationData {
  instrument?: string;
  scores: Record<number, number | null>;
  notes: Record<number, string>;
  averageScore: number | null;
  evaluatedAt: string;
}

export interface MinisterEvaluation {
  id: string;
  memberId?: string;
  name: string;
  scores: Record<number, number | null>;
  notes: Record<number, string>;
  averageScore: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface MemberMinisterEvaluationData {
  scores: Record<number, number | null>;
  notes: Record<number, string>;
  averageScore: number | null;
  evaluatedAt: string;
}

export interface MinistryMemberPeriod {
  joinedAt: string; // YYYY-MM
  exitDate?: string; // YYYY-MM
}

export interface MinistryMember {
  id: string;
  name: string;
  birthDate: string;
  phone: string;
  joinedAt: string;
  exitDate?: string;
  reentryPeriods?: MinistryMemberPeriod[];
  roles: string;
  isMinister?: boolean;
  primaryRoles?: string[];
  complementaryRoles?: string[];
  accessRole?: MinistryAccessRole;
  username?: string;
  password?: string;
  vocalEvaluation?: MemberVocalEvaluationData;
  drumEvaluation?: MemberDrumEvaluationData;
  instrumentEvaluation?: MemberInstrumentEvaluationData;
  ministerEvaluation?: MemberMinisterEvaluationData;
  createdAt: string;
  updatedAt: string;
}

export type EquipmentCategory =
  | 'Microfones'
  | 'Instrumentos'
  | 'Áudio / Mesa'
  | 'Cabos e Conectores'
  | 'Monitoramento'
  | 'Acessórios'
  | 'Outros';

export type EquipmentStatus =
  | 'Em uso'
  | 'Reserva'
  | 'Manutenção'
  | 'Inativo';

export interface MinistryEquipment {
  id: string;
  name: string;
  category: EquipmentCategory;
  brandModel?: string;
  quantity: number;
  status: EquipmentStatus;
  location?: string;
  serialNumber?: string;
  purchaseDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type RepertoireCategory =
  | 'Adoração'
  | 'Celebração'
  | 'Ministração'
  | 'Abertura'
  | 'Ceia'
  | 'Oferta'
  | 'Outro';

export type RepertoireStatus = 'Ativa' | 'Em ensaio' | 'Arquivada';

export interface RepertoireSong {
  id: string;
  title: string;
  artist?: string;
  musicalKey?: string;
  bpm?: number | null;
  timeSignature?: string;
  category: RepertoireCategory;
  status: RepertoireStatus;
  youtubeUrl?: string;
  chordUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type ScheduleStatus = 'Rascunho' | 'Publicada' | 'Concluída';

export interface ScheduleAssignment {
  role: string;
  memberId?: string;
  memberName: string;
}

export interface ScheduleSongItem {
  songId?: string;
  title: string;
  artist?: string;
  musicalKey?: string;
  bpm?: number | null;
}

export interface MinistrySchedule {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  rehearsalDate?: string; // YYYY-MM-DD
  rehearsalTime?: string; // HH:mm
  status: ScheduleStatus;
  ministerId?: string;
  ministerName?: string;
  assignments: ScheduleAssignment[];
  songs: ScheduleSongItem[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}



