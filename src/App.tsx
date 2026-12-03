import React, { useMemo, useState } from 'react';
import { useApp } from './context/AppContext';
import { AuthGate } from './components/auth/AuthGate';
import { TopBar } from './components/layout/TopBar';
import { BottomNav } from './components/layout/BottomNav';
import { Sidebar } from './components/layout/Sidebar';
import { ToastContainer } from './components/ui/ToastContainer';
import { ConfirmModal } from './components/ui/ConfirmModal';
import { DashboardView } from './components/views/DashboardView';
import { StudentsView } from './components/views/StudentsView';
import {
  PaymentsView,
  type PaymentsSubTab,
  type TuitionFilterTab,
} from './components/views/PaymentsView';
import { EventsView } from './components/views/EventsView';
import { SettingsView } from './components/views/SettingsView';
import { StudentFormModal } from './components/modals/StudentFormModal';
import { StudentDetailModal } from './components/modals/StudentDetailModal';
import { PaymentFormModal } from './components/modals/PaymentFormModal';
import { RevertPaymentModal } from './components/modals/RevertPaymentModal';
import type { Payment, PaymentTargetType, Student } from './types';
import { formatUsd, getCurrentMonthStr } from './utils/billing';

export const AppShell: React.FC<{
  onSignOut: () => void;
  signOutPending: boolean;
}> = ({ onSignOut, signOutPending }) => {
  const {
    db,
    activeTab,
    setActiveTab,
    selectedBranchId,
    deleteStudent,
    rejectPayment,
    deletePaymentRecord,
    showToast,
  } = useApp();

  // Payments view state
  const [paymentsSubTab, setPaymentsSubTab] = useState<PaymentsSubTab>('tuition');
  const [tuitionFilter, setTuitionFilter] = useState<TuitionFilterTab>('all');
  const [settingsSectionKey, setSettingsSectionKey] = useState<
    'branding' | 'branches' | 'categories' | 'currency' | 'data'
  >('branding');

  // Modals State
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [paymentInitOpts, setPaymentInitOpts] = useState<{
    studentId?: string;
    targetType?: PaymentTargetType;
    billingMonth?: string;
    eventId?: string;
    costumeId?: string;
  }>({});

  const [paymentToRevert, setPaymentToRevert] = useState<Payment | null>(null);
  const [paymentToReject, setPaymentToReject] = useState<Payment | null>(null);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);

  const pendingVerificationCount = useMemo(() => {
    return db.payments.filter(
      (p) =>
        p.status === 'pending_verification' &&
        (selectedBranchId === 'all' ? true : p.branchId === selectedBranchId)
    ).length;
  }, [db.payments, selectedBranchId]);

  const selectedStudent = useMemo(
    () => db.students.find((s) => s.id === selectedStudentId) || null,
    [db.students, selectedStudentId]
  );

  const openNewPayment = (opts?: {
    studentId?: string;
    targetType?: PaymentTargetType;
    billingMonth?: string;
    eventId?: string;
    costumeId?: string;
  }) => {
    setEditingPayment(null);
    setPaymentInitOpts(opts || {});
    setPaymentModalOpen(true);
  };

  const openEditPayment = (payment: Payment) => {
    setEditingPayment(payment);
    setPaymentInitOpts({});
    setPaymentModalOpen(true);
  };

  const navigatePaymentsSubTab = (sub: PaymentsSubTab, filter?: 'blocked') => {
    setPaymentsSubTab(sub);
    if (filter === 'blocked') {
      setTuitionFilter('blocked');
    }
    setActiveTab('payments');
  };

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)] transition-colors duration-200 md:flex">
      <Sidebar pendingVerificationCount={pendingVerificationCount} />
      <div className="min-w-0 flex-1">
        <TopBar />

      <main className="mx-auto w-full max-w-[1200px] px-4 pb-nav-safe pt-5 sm:px-6 md:px-8 md:pb-10 md:pt-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            onOpenNewStudent={() => {
              setEditingStudent(null);
              setStudentModalOpen(true);
            }}
            onOpenNewPayment={openNewPayment}
            onNavigatePaymentsSubTab={navigatePaymentsSubTab}
            onSelectStudent={(s) => setSelectedStudentId(s.id)}
            onRejectPayment={(p) => setPaymentToReject(p)}
          />
        )}

        {activeTab === 'students' && (
          <StudentsView
            onOpenNewStudent={() => {
              setEditingStudent(null);
              setStudentModalOpen(true);
            }}
            onEditStudent={(s) => {
              setEditingStudent(s);
              setStudentModalOpen(true);
            }}
            onDeleteStudent={(s) => setStudentToDelete(s)}
            onSelectStudent={(s) => setSelectedStudentId(s.id)}
            onRegisterPayment={(s, month) =>
              openNewPayment({
                studentId: s.id,
                targetType: 'tuition',
                billingMonth: month || getCurrentMonthStr(),
              })
            }
          />
        )}

        {activeTab === 'payments' && (
          <PaymentsView
            subTab={paymentsSubTab}
            setSubTab={setPaymentsSubTab}
            tuitionFilter={tuitionFilter}
            setTuitionFilter={setTuitionFilter}
            onOpenNewPayment={openNewPayment}
            onEditPayment={openEditPayment}
            onRevertPayment={(p) => setPaymentToRevert(p)}
            onRejectPayment={(p) => setPaymentToReject(p)}
            onDeletePayment={(p) => setPaymentToDelete(p)}
            onSelectStudent={(s) => setSelectedStudentId(s.id)}
          />
        )}

        {activeTab === 'events' && (
          <EventsView
            onOpenCostumePayment={({ studentId, eventId, costumeId }) =>
              openNewPayment({
                studentId,
                targetType: 'costume',
                eventId,
                costumeId,
              })
            }
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            key={settingsSectionKey}
            initialSection={settingsSectionKey}
            onSignOut={onSignOut}
            signOutPending={signOutPending}
          />
        )}
      </main>

      <BottomNav
        pendingVerificationCount={pendingVerificationCount}
      />
      <ToastContainer />

      {/* Modals */}
      <StudentFormModal
        open={studentModalOpen}
        onClose={() => setStudentModalOpen(false)}
        editingStudent={editingStudent}
        onOpenCategories={() => {
          setSettingsSectionKey('categories');
          setActiveTab('settings');
        }}
      />

      <StudentDetailModal
        student={selectedStudent}
        onClose={() => setSelectedStudentId(null)}
        onEditStudent={(s) => {
          setEditingStudent(s);
          setStudentModalOpen(true);
        }}
        onDeleteStudent={(s) => setStudentToDelete(s)}
        onRegisterPayment={(opts) => openNewPayment(opts)}
        onEditPayment={openEditPayment}
        onRevertPayment={(p) => setPaymentToRevert(p)}
      />

      <PaymentFormModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        editingPayment={editingPayment}
        initialStudentId={paymentInitOpts.studentId}
        initialTargetType={paymentInitOpts.targetType}
        initialBillingMonth={paymentInitOpts.billingMonth}
        initialEventId={paymentInitOpts.eventId}
        initialCostumeId={paymentInitOpts.costumeId}
      />

      <RevertPaymentModal
        payment={paymentToRevert}
        onClose={() => setPaymentToRevert(null)}
      />

      {/* Delete Student Confirm */}
      <ConfirmModal
        open={Boolean(studentToDelete)}
        onClose={() => setStudentToDelete(null)}
        title="Eliminar Alumna"
        description={`¿Confirmas eliminar a "${studentToDelete?.firstName} ${studentToDelete?.lastName}"? Se eliminarán también sus pagos y asignaciones de vestuario.`}
        confirmLabel="Sí, eliminar alumna"
        onConfirm={() => {
          if (studentToDelete) {
            deleteStudent(studentToDelete.id);
            showToast('Alumna eliminada.', 'info');
          }
        }}
      />

      {/* Reject Pending Payment Confirm */}
      <ConfirmModal
        open={Boolean(paymentToReject)}
        onClose={() => setPaymentToReject(null)}
        title="Rechazar Pago en Revisión"
        description={`¿Rechazar este pago de ${paymentToReject ? formatUsd(paymentToReject.amountUsd) : ''} (Ref: ${paymentToReject?.reference || 'N/A'})? No se aplicará al saldo de la alumna.`}
        confirmLabel="Rechazar Pago"
        onConfirm={() => {
          if (paymentToReject) {
            rejectPayment(paymentToReject.id);
            showToast('Pago rechazado y marcado en el historial.', 'info');
          }
        }}
      />

      {/* Delete Payment Record Confirm */}
      <ConfirmModal
        open={Boolean(paymentToDelete)}
        onClose={() => setPaymentToDelete(null)}
        title="Eliminar Registro de Pago"
        description={`¿Eliminar definitivamente este registro no confirmado de ${paymentToDelete ? formatUsd(paymentToDelete.amountUsd) : ''}? Los pagos confirmados o revertidos deben conservarse en la auditoría.`}
        confirmLabel="Eliminar Registro"
        onConfirm={() => {
          if (paymentToDelete) {
            deletePaymentRecord(paymentToDelete.id);
            showToast('Registro de pago eliminado.', 'info');
          }
        }}
      />
      </div>
    </div>
  );
};

export function App() {
  return (
    <AuthGate>
      {({ onSignOut, signOutPending }) => (
        <AppShell onSignOut={onSignOut} signOutPending={signOutPending} />
      )}
    </AuthGate>
  );
}

export default App;
