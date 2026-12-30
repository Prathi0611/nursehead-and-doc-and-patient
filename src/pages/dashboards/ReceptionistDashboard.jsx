import { useEffect, useState } from 'react';
import { APPOINTMENT_SLOTS, bookingProblem, freeSlotsFor, isValidPhone, todayISO } from '../../utils/booking';
import Modal from '../../components/ui/Modal';
import ReceiptModal from '../../components/ui/ReceiptModal';
import StatCard from '../../components/ui/StatCard';
import StatusBadge from '../../components/ui/StatusBadge';
import { useHMS } from '../../context/HMSContext';
import DashboardLayout from '../../layouts/DashboardLayout';

const EMPTY_REGISTRATION = {
  name: '',
  email: '',
  password: '',
  phone: '',
  dateOfBirth: '',
  gender: 'Male',
  address: '',
};

const EMPTY_INVOICE_LINE = { servicePriceId: '', quantity: 1 };

const money = (n) => `₹${Number(n || 0).toLocaleString()}`;

function ReceptionistDashboard() {
  const {
    state,
    currentUser,
    bookWalkIn,
    checkInPatient,
    registerPatient,
    createBill,
    collectCash,
    verifyOnlinePayment,
    rejectOnlinePayment,
  } = useHMS();

  const receptionPatients = state.receptionPatients || [];
  const doctors = state.doctors || [];
  const prices = state.prices || [];
  const today = todayISO();

  const [activeTab, setActiveTab] = useState('billing');
  const [billFilter, setBillFilter] = useState('All');
  const [receiptBill, setReceiptBill] = useState(null);

  const [settlingBill, setSettlingBill] = useState(null);
  const [cashTendered, setCashTendered] = useState('');
  const [billError, setBillError] = useState('');

  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [invPatientId, setInvPatientId] = useState('');
  const [invItems, setInvItems] = useState([EMPTY_INVOICE_LINE]);
  const [invError, setInvError] = useState('');

  const [walkError, setWalkError] = useState('');
  const [deskError, setDeskError] = useState('');
  const [regError, setRegError] = useState('');
  const [walkInForm, setWalkInForm] = useState({
    patientId: '',
    doctorId: '',
    date: today,
    time: '',
    reason: '',
  });
  const [patientForm, setPatientForm] = useState(EMPTY_REGISTRATION);
  const [feedback, setFeedback] = useState('');

  // Fill in the patient, doctor and a free time once the lists arrive from the database.
  useEffect(() => {
    const patients = state.receptionPatients || [];
    const docs = state.doctors || [];
    setWalkInForm((prev) => {
      const patientId = prev.patientId || String(patients[0]?.patientId ?? '');
      const doctorId = prev.doctorId || docs[0]?.id || '';
      const free = freeSlotsFor(state.appointments, doctorId, prev.date);
      const time = free.includes(prev.time) ? prev.time : free[0] || '';
      return { ...prev, patientId, doctorId, time };
    });
  }, [state.receptionPatients, state.doctors, state.appointments]);

  const freeSlots = freeSlotsFor(state.appointments, walkInForm.doctorId, walkInForm.date);

  // Changing the doctor moves the visit time to the first free slot for that doctor.
  const changeWalkInDoctor = (doctorId) =>
    setWalkInForm((prev) => {
      const free = freeSlotsFor(state.appointments, doctorId, prev.date);
      return { ...prev, doctorId, time: free[0] || '' };
    });

  const bills = state.bills || [];
  const pendingVerifyBills = bills.filter((b) => b.status === 'Pending Verification');
  const unpaidBills = bills.filter((b) => b.status === 'Unpaid');
  const paidOnline = bills
    .filter((b) => b.status === 'Paid' && b.paymentChannel === 'Online')
    .reduce((sum, b) => sum + b.totalAmount, 0);
  const paidOffline = bills
    .filter((b) => b.status === 'Paid' && b.paymentChannel === 'Offline')
    .reduce((sum, b) => sum + b.totalAmount, 0);

  const filteredBills = bills.filter((b) => (billFilter === 'All' ? true : b.status === billFilter));

  const scheduledCount = state.appointments.filter((a) => a.status === 'Scheduled').length;

  const navItems = [
    {
      id: 'billing',
      label: 'Billing & Payments',
      badge: pendingVerifyBills.length + unpaidBills.length,
    },
    {
      id: 'desk',
      label: 'Check-In Queue',
      badge: scheduledCount,
    },
    { id: 'register', label: 'New Patient' },
  ];

  const notify = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  // --- Billing ---
  const openInvoiceModal = () => {
    setInvPatientId(String(receptionPatients[0]?.patientId ?? ''));
    setInvItems([EMPTY_INVOICE_LINE]);
    setInvError('');
    setInvoiceModalOpen(true);
  };

  const invoiceTotal = invItems.reduce((sum, line) => {
    const price = prices.find((p) => String(p.service_price_id) === String(line.servicePriceId));
    return sum + (price ? Number(price.unit_price) * Number(line.quantity || 0) : 0);
  }, 0);

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    setInvError('');
    const lines = invItems.filter((line) => line.servicePriceId && Number(line.quantity) > 0);
    if (!invPatientId || lines.length === 0) {
      return setInvError('Choose a patient and at least one service.');
    }
    try {
      await createBill({ patientId: invPatientId, items: lines });
      const name = receptionPatients.find((p) => String(p.patientId) === String(invPatientId))?.name || 'patient';
      notify(`Invoice created for ${name} (${money(invoiceTotal)}).`);
      setInvoiceModalOpen(false);
      setInvItems([EMPTY_INVOICE_LINE]);
    } catch (err) {
      setInvError(err.message || 'The invoice could not be created.');
    }
  };

  const openCollectModal = (bill) => {
    setSettlingBill(bill);
    setCashTendered(String(bill.totalAmount));
    setBillError('');
  };

  const handleCollectCash = async (e) => {
    e.preventDefault();
    if (!settlingBill) return;
    setBillError('');
    try {
      const updated = await collectCash(settlingBill.invoiceId, cashTendered);
      notify(`Payment recorded for ${settlingBill.patientName}. Receipt ${updated.receipt_no}.`);
      setSettlingBill(null);
    } catch (err) {
      setBillError(err.message || 'The payment could not be recorded.');
    }
  };

  const handleVerify = async (bill) => {
    setBillError('');
    try {
      const updated = await verifyOnlinePayment(bill);
      notify(`Online payment verified. Receipt ${updated.receipt_no}.`);
    } catch (err) {
      setBillError(err.message || 'The reference could not be verified.');
    }
  };

  const handleReject = async (bill) => {
    if (!window.confirm(`Reject reference ${bill.transactionRef}? The bill goes back to unpaid.`)) return;
    setBillError('');
    try {
      await rejectOnlinePayment(bill);
      notify(`Reference for ${bill.patientName} rejected. The bill is unpaid again.`);
    } catch (err) {
      setBillError(err.message || 'The reference could not be rejected.');
    }
  };

  // --- Check-in and walk-in ---
  const handleCheckIn = async (apt) => {
    setDeskError('');
    try {
      await checkInPatient(apt.id);
      notify(`${apt.patientName} checked in.`);
    } catch (err) {
      setDeskError(err.message || 'Could not check in this patient.');
    }
  };

  const handleWalkInBook = async (e) => {
    e.preventDefault();
    setWalkError('');
    if (!walkInForm.patientId || !walkInForm.doctorId || !walkInForm.time || !walkInForm.reason.trim()) {
      return setWalkError('Choose a patient, a doctor, a free time slot, and write the reason for the visit.');
    }
    const problem = bookingProblem(state.appointments, walkInForm.doctorId, walkInForm.date, walkInForm.time);
    if (problem) return setWalkError(problem);
    try {
      await bookWalkIn(walkInForm);
      const name =
        receptionPatients.find((p) => String(p.patientId) === String(walkInForm.patientId))?.name || 'Patient';
      notify(`${name} booked and checked in at ${walkInForm.time}.`);
      setWalkInForm((prev) => ({ ...prev, reason: '' }));
    } catch (err) {
      setWalkError(err.message || 'The visit could not be booked. Please choose another time slot.');
    }
  };

  // --- New patient ---
  const handleRegisterPatient = async (e) => {
    e.preventDefault();
    setRegError('');
    const f = patientForm;
    if (!f.name.trim()) return setRegError('Enter the full name.');
    if (!f.email.trim()) return setRegError('Enter an email address.');
    if (!isValidPhone(f.phone)) return setRegError('Phone number must be exactly 10 digits.');
    if (!f.dateOfBirth) return setRegError('Enter the date of birth.');
    if (f.password.length < 8) return setRegError('The password must be at least 8 characters.');
    try {
      const created = await registerPatient(f);
      notify(`Registered patient ${created.full_name}.`);
      setPatientForm(EMPTY_REGISTRATION);
    } catch (err) {
      setRegError(err.message || 'Could not register this patient.');
    }
  };

  return (
    <DashboardLayout navItems={navItems} activeTab={activeTab} onTabChange={setActiveTab}>
      {feedback && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <span>{feedback}</span>
        </div>
      )}

      {/* TAB 1: BILLING (database) */}
      {activeTab === 'billing' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              title="Online Collected"
              value={money(paidOnline)}
              subtitle="UPI & NetBanking"
              accent="cyan"
            />
            <StatCard
              title="Cash Collected"
              value={money(paidOffline)}
              subtitle="Paid at the desk"
              accent="emerald"
            />
            <StatCard
              title="Action Needed"
              value={pendingVerifyBills.length + unpaidBills.length}
              subtitle={`${pendingVerifyBills.length} online to verify • ${unpaidBills.length} unpaid`}
              accent="amber"
            />
          </div>

          {billError && (
            <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
              {billError}
            </p>
          )}

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {['All', 'Pending Verification', 'Unpaid', 'Paid'].map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setBillFilter(status)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      billFilter === status
                        ? 'bg-slate-900 text-white dark:bg-cyan-500 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {status === 'Pending Verification' ? 'Verify Online' : status}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={openInvoiceModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-700 text-white cursor-pointer"
              >
                New Invoice
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Patient</th>
                    <th className="px-5 py-3 font-semibold">Amount</th>
                    <th className="px-5 py-3 font-semibold">Payment</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredBills.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                        No bills to show.
                      </td>
                    </tr>
                  )}
                  {filteredBills.map((bill) => (
                    <tr key={bill.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900 dark:text-white">{bill.patientName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {bill.id} • {bill.date} • {bill.visitType}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 font-mono-tech font-bold text-slate-900 dark:text-white">
                        {money(bill.totalAmount)}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {bill.paymentChannel ? (
                          <span>
                            <strong>{bill.paymentChannel}</strong> ({bill.paymentMethod})
                            {bill.transactionRef && <span className="block text-slate-500">Ref {bill.transactionRef}</span>}
                          </span>
                        ) : (
                          <span className="text-slate-400">Not paid</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge label={bill.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                        {bill.status === 'Unpaid' && (
                          <button
                            type="button"
                            onClick={() => openCollectModal(bill)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-700 text-white cursor-pointer"
                          >
                            Collect Cash
                          </button>
                        )}
                        {bill.status === 'Pending Verification' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleVerify(bill)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                            >
                              Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReject(bill)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {bill.status === 'Paid' && bill.receiptNo && (
                          <span className="text-xs text-slate-500">{bill.receiptNo}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptBill(bill)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CHECK-IN QUEUE (database) */}
      {activeTab === 'desk' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Appointment Check-In</h2>
            </div>
            {deskError && (
              <p role="alert" className="m-4 rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {deskError}
              </p>
            )}
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {state.appointments.length === 0 && (
                <p className="p-5 text-sm text-slate-500 dark:text-slate-400">No appointments yet.</p>
              )}
              {state.appointments.map((apt) => (
                <div key={apt.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{apt.patientName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {apt.doctorName} • {apt.date} at {apt.time}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <StatusBadge label={apt.status} />
                    {apt.status === 'Scheduled' && (
                      <button
                        type="button"
                        onClick={() => handleCheckIn(apt)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-700 text-white cursor-pointer"
                      >
                        Check-In
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 h-fit">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Quick Walk-In Booking</h2>
            <form onSubmit={handleWalkInBook} className="space-y-3">
              <select
                aria-label="Patient"
                value={walkInForm.patientId}
                onChange={(e) => setWalkInForm((p) => ({ ...p, patientId: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                {receptionPatients.map((p) => (
                  <option key={p.patientId} value={p.patientId}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Doctor"
                value={walkInForm.doctorId}
                onChange={(e) => changeWalkInDoctor(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.department})
                  </option>
                ))}
              </select>
              <select
                aria-label="Visit time"
                required
                value={walkInForm.time}
                onChange={(e) => setWalkInForm((p) => ({ ...p, time: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                {APPOINTMENT_SLOTS.map((slot) => {
                  const free = freeSlots.includes(slot);
                  return (
                    <option key={slot} value={slot} disabled={!free}>
                      {slot}
                      {free ? '' : ' (booked)'}
                    </option>
                  );
                })}
              </select>
              {walkError && (
                <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {walkError}
                </p>
              )}
              <input
                aria-label="Reason for visit"
                type="text"
                required
                placeholder="Reason for visit"
                value={walkInForm.reason}
                onChange={(e) => setWalkInForm((p) => ({ ...p, reason: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl text-sm font-bold bg-slate-900 text-white dark:bg-cyan-500 dark:text-slate-950 cursor-pointer"
              >
                Book & Check-In
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: NEW PATIENT REGISTRATION (creates login and patient record) */}
      {activeTab === 'register' && (
        <div className="max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">Register New Patient</h2>
          <form onSubmit={handleRegisterPatient} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              aria-label="Full Name"
              type="text"
              required
              placeholder="Full Name *"
              value={patientForm.name}
              onChange={(e) => setPatientForm((p) => ({ ...p, name: e.target.value }))}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            <input
              aria-label="Email Address"
              type="email"
              required
              placeholder="Email Address *"
              value={patientForm.email}
              onChange={(e) => setPatientForm((p) => ({ ...p, email: e.target.value }))}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            <input
              aria-label="Temporary password"
              type="password"
              required
              minLength={8}
              placeholder="Temporary password (min 8) *"
              value={patientForm.password}
              onChange={(e) => setPatientForm((p) => ({ ...p, password: e.target.value }))}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            <input
              aria-label="Phone Number"
              type="tel"
              required
              inputMode="numeric"
              pattern="[0-9]{10}"
              maxLength={10}
              title="Enter exactly 10 digits"
              placeholder="Phone Number (10 digits) *"
              value={patientForm.phone}
              onChange={(e) => setPatientForm((p) => ({ ...p, phone: e.target.value }))}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            <input
              aria-label="Date of birth"
              type="date"
              required
              max={today}
              value={patientForm.dateOfBirth}
              onChange={(e) => setPatientForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            <select
              aria-label="Gender"
              value={patientForm.gender}
              onChange={(e) => setPatientForm((p) => ({ ...p, gender: e.target.value }))}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
            >
              <option>Male</option>
              <option>Female</option>
              <option>Other</option>
            </select>
            <input
              aria-label="Address"
              type="text"
              placeholder="Address (optional)"
              value={patientForm.address}
              onChange={(e) => setPatientForm((p) => ({ ...p, address: e.target.value }))}
              className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            {regError && (
              <p role="alert" className="sm:col-span-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">
                {regError}
              </p>
            )}
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl text-sm font-bold bg-cyan-600 hover:bg-cyan-700 text-white cursor-pointer"
              >
                Save Patient
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CASH COLLECTION MODAL */}
      <Modal
        open={Boolean(settlingBill)}
        onClose={() => setSettlingBill(null)}
        title={`Collect cash · ${settlingBill?.id || ''}`}
        subtitle={`${settlingBill?.patientName || ''} • ${money(settlingBill?.totalAmount)}`}
      >
        {settlingBill && (
          <form onSubmit={handleCollectCash} className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Cash received (₹)
                </label>
                <input
                  aria-label="Cash received"
                  type="number"
                  required
                  min={settlingBill.totalAmount}
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono-tech"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Change to return</p>
                <p className="text-base font-bold font-mono-tech text-emerald-600 dark:text-emerald-400 pt-1">
                  {money(Math.max(0, Number(cashTendered || 0) - settlingBill.totalAmount))}
                </p>
              </div>
            </div>

            {billError && (
              <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {billError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSettlingBill(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
              >
                Record Cash Payment
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* CREATE INVOICE MODAL (services from the price list) */}
      <Modal open={invoiceModalOpen} onClose={() => setInvoiceModalOpen(false)} title="New Patient Invoice">
        <form onSubmit={handleCreateInvoice} className="space-y-4">
          <select
            aria-label="Patient"
            value={invPatientId}
            onChange={(e) => setInvPatientId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
          >
            {receptionPatients.map((p) => (
              <option key={p.patientId} value={p.patientId}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="space-y-2">
            {invItems.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <select
                  aria-label="Service"
                  value={line.servicePriceId}
                  onChange={(e) =>
                    setInvItems((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, servicePriceId: e.target.value } : row))
                    )
                  }
                  className="col-span-7 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">Choose a service</option>
                  {prices.map((p) => (
                    <option key={p.service_price_id} value={p.service_price_id}>
                      {p.name} — {money(p.unit_price)}
                    </option>
                  ))}
                </select>
                <input
                  aria-label="Quantity"
                  type="number"
                  min="1"
                  value={line.quantity}
                  onChange={(e) =>
                    setInvItems((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, quantity: e.target.value } : row))
                    )
                  }
                  className="col-span-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-mono-tech"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => setInvItems((p) => [...p, EMPTY_INVOICE_LINE])}
              className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              + Add service
            </button>
          </div>

          {invError && (
            <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {invError}
            </p>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-sm font-bold">Total: {money(invoiceTotal)}</span>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-bold bg-cyan-600 text-white cursor-pointer"
            >
              Create Invoice
            </button>
          </div>
        </form>
      </Modal>

      <ReceiptModal bill={receiptBill} onClose={() => setReceiptBill(null)} />
    </DashboardLayout>
  );
}

export default ReceptionistDashboard;