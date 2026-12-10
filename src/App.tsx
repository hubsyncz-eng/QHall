import React, { useState } from 'react';
import { RealtimeProvider, useRealtime } from './context/RealtimeContext.tsx';
import { Header } from './components/Header.tsx';
import { LoginPortal } from './components/LoginPortal.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AgencyDashboard } from './components/AgencyDashboard.tsx';
import { PartnerView } from './components/PartnerView.tsx';
import { AgencyRegisterModal } from './components/AgencyRegisterModal.tsx';
import { PartnerRegisterModal } from './components/PartnerRegisterModal.tsx';
import { BatchScheduleModal } from './components/BatchScheduleModal.tsx';
import { SingleSlotModal } from './components/SingleSlotModal.tsx';
import { BookingModal } from './components/BookingModal.tsx';
import { ToastContainer } from './components/ToastContainer.tsx';
import { TimeSlot, Booking } from './types/index.ts';

const MainLayout: React.FC = () => {
  const {
    currentUser,
    editingAgencyModal,
    closeAgencyModal,
    editingPartnerModal,
    closePartnerModal,
  } = useRealtime();

  // Modals state
  const [isAgencyRegisterModalOpen, setIsAgencyRegisterModalOpen] = useState(false);
  const [isPartnerRegisterModalOpen, setIsPartnerRegisterModalOpen] = useState(false);
  const [partnerRegisterSegment, setPartnerRegisterSegment] = useState<'Parceiro Negocial' | 'Construtora'>('Parceiro Negocial');
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [isSingleSlotModalOpen, setIsSingleSlotModalOpen] = useState(false);
  const [bookingModalData, setBookingModalData] = useState<{ slot: TimeSlot; booking?: Booking } | null>(null);

  const handleBookingSuccess = () => {
    setBookingModalData(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-slate-950">
      {/* Top Header */}
      <Header />

      {/* Main Container - Conditional by Role / Session */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {!currentUser ? (
          <LoginPortal />
        ) : currentUser.role === 'admin' ? (
          <AdminDashboard
            onOpenAgencyRegisterModal={() => setIsAgencyRegisterModalOpen(true)}
            onOpenPartnerRegisterModal={() => {
              setPartnerRegisterSegment('Parceiro Negocial');
              setIsPartnerRegisterModalOpen(true);
            }}
            onOpenConstrutoraRegisterModal={() => {
              setPartnerRegisterSegment('Construtora');
              setIsPartnerRegisterModalOpen(true);
            }}
            onOpenBatchModal={() => setIsBatchModalOpen(true)}
            onOpenSingleSlotModal={() => setIsSingleSlotModalOpen(true)}
            onBookSlot={(slot, booking) => setBookingModalData({ slot, booking })}
          />
        ) : currentUser.role === 'agency' ? (
          <AgencyDashboard
            onOpenBatchModal={() => setIsBatchModalOpen(true)}
            onOpenSingleSlotModal={() => setIsSingleSlotModalOpen(true)}
            onBookSlot={(slot, booking) => setBookingModalData({ slot, booking })}
          />
        ) : currentUser.role === 'construtora' ? (
          <PartnerView isConstrutoraView />
        ) : (
          <PartnerView
            onBookSlot={(slot, booking) => setBookingModalData({ slot, booking })}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950/80 backdrop-blur-md py-6 mt-12 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="syncz-brand-title font-extrabold text-transparent bg-clip-text tracking-tight text-base">
              Louvor QHall
            </span>
            <span>• Gestão do Ministério de Louvor</span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {(isAgencyRegisterModalOpen || editingAgencyModal.isOpen) && (
        <AgencyRegisterModal
          agencyToEdit={editingAgencyModal.agency || null}
          onClose={() => {
            setIsAgencyRegisterModalOpen(false);
            closeAgencyModal();
          }}
        />
      )}

      {(isPartnerRegisterModalOpen || editingPartnerModal.isOpen) && (
        <PartnerRegisterModal
          partnerToEdit={editingPartnerModal.partner || null}
          initialSegment={partnerRegisterSegment}
          onClose={() => {
            setIsPartnerRegisterModalOpen(false);
            closePartnerModal();
          }}
        />
      )}

      {isBatchModalOpen && (
        <BatchScheduleModal onClose={() => setIsBatchModalOpen(false)} />
      )}

      {isSingleSlotModalOpen && (
        <SingleSlotModal onClose={() => setIsSingleSlotModalOpen(false)} />
      )}

      {bookingModalData && (
        <BookingModal
          key={bookingModalData.booking?.id || bookingModalData.slot.id}
          slot={bookingModalData.slot}
          existingBooking={bookingModalData.booking}
          onClose={() => setBookingModalData(null)}
          onBookingSuccess={handleBookingSuccess}
        />
      )}

      {/* Floating Notifications */}
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <RealtimeProvider>
      <MainLayout />
    </RealtimeProvider>
  );
}
