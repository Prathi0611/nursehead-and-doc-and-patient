import { useState } from 'react';
import Modal from '../../components/ui/Modal';
import PrescriptionTemplate from '../../components/clinical/PrescriptionTemplate';
import BillTemplate, { BillModal } from '../../components/clinical/BillTemplate';
import StatusBadge from '../../components/ui/StatusBadge';
import PatientStay from '../../components/clinical/PatientStay';
import PatientAppointmentUpdates from '../../components/clinical/PatientAppointmentUpdates';
import PatientAppointments from '../../components/clinical/PatientAppointments';
import { useHMS } from '../../context/HMSContext';
import PatientUploads from '../../components/clinical/PatientUploads';
import DashboardLayout from '../../layouts/DashboardLayout';

function PatientDashboard() {
  const { state, currentUser, submitOnlineBillRef } = useHMS();

  const [activeTab, setActiveTab] = useState('appointments');
  const [receiptBill, setReceiptBill] = useState(null);
  const [onlinePayBill, setOnlinePayBill] = useState(null);
  const [payMethod, setPayMethod] = useState('UPI Transfer');
  const [utrRef, setUtrRef] = useState('');
  const [feedback, setFeedback] = useState('');

  const myRecords = state.medicalRecords.filter((r) => r.patientId === currentUser.id);
  // Prescriptions the doctor saved for this patient, newest first, printed like the doctor's copy.
  const myPrescriptions = (state.prescriptions || []).filter((rx) => String(rx.patientId) === String(currentUser.id));
  // The patient's own details from the account, used on bills.
  const me = (state.users || []).find((u) => String(u.id) === String(currentUser.id)) || currentUser;
  const patientForBill = { id: currentUser.id, name: currentUser.name, age: me.age, gender: me.gender, phone: me.phone, address: me.address };
  const [chargesOpen, setChargesOpen] = useState(false);
  // Doctor services and lab charges that are not yet on an invoice.
  const myCharges = (state.visitCharges || []).filter((c) => String(c.patientId) === String(currentUser.id));
  const chargeLines = myCharges.map((c) => ({
    description: c.description,
    group: c.group,
    qty: c.qty,
    unitPrice: c.unitPrice,
    priceMissing: c.priceMissing,
  }));
  // Bills are loaded from the database for this patient only.
  const myBills = state.bills;
  const openBills = myBills.filter((b) => b.status !== 'Paid');

  const navItems = [
    { id: 'appointments', label: 'Appointments' },
    { id: 'updates', label: 'Appointment Updates', badge: (state.appointments || []).filter((a) => a.patientId === currentUser.id && a.status === 'Awaiting Patient').length },
    { id: 'stay', label: 'My Stay' },
    { id: 'records', label: 'Prescriptions', badge: myPrescriptions.length || undefined },
    { id: 'uploads', label: 'Upload Old Records' },
    { id: 'bills', label: 'Bills & Receipts', badge: openBills.length },
  ];

  const notify = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const [payError, setPayError] = useState('');

  const handleSubmitOnlineRef = async (e) => {
    e.preventDefault();
    setPayError('');
    if (!onlinePayBill || !utrRef.trim()) return;
    try {
      await submitOnlineBillRef({
        invoiceId: onlinePayBill.invoiceId,
        paymentMethod: payMethod,
        transactionRef: utrRef.trim(),
      });
      notify(`Reference ${utrRef.trim()} sent to Reception for verification.`);
      setOnlinePayBill(null);
      setUtrRef('');
    } catch (err) {
      setPayError(err.message || 'The reference could not be sent. Please try again.');
    }
  };

  return (
    <DashboardLayout navItems={navItems} activeTab={activeTab} onTabChange={setActiveTab}>
      {feedback && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <span>{feedback}</span>
        </div>
      )}

      {activeTab === 'updates' && <PatientAppointmentUpdates />}

      {activeTab === 'stay' && <PatientStay />}

      {activeTab === 'uploads' && <PatientUploads />}

      {activeTab === 'appointments' && <PatientAppointments onOpenUpdates={() => setActiveTab('updates')} />}

      {activeTab === 'records' && (
        <div className="space-y-6">
          {myPrescriptions.length === 0 && myRecords.length === 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
              No prescriptions yet.
            </div>
          )}
          {myPrescriptions.map((rx) => (
            <div key={rx.id} className="space-y-2">
              <div className="flex items-center justify-between gap-2 no-print">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Rx No. {rx.prescriptionNo} • {new Date(rx.date).toLocaleDateString('en-IN')} • {rx.doctorName}
                </p>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Print
                </button>
              </div>
              <PrescriptionTemplate
                doctor={rx.doctor || { name: rx.doctorName }}
                patient={rx.patientSnapshot || { id: currentUser.id, name: currentUser.name }}
                vitals={rx.vitalsSnapshot}
                items={rx.items || []}
                rxNo={rx.prescriptionNo}
                date={new Date(rx.date).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                consult={rx.consult || {}}
                followUp={rx.followUp || ''}
              />
            </div>
          ))}
          {myRecords.map((rec) => (
            <div
              key={rec.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{rec.diagnosis}</h3>
                <span className="text-xs text-slate-500">{rec.date} • {rec.doctorName}</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">{rec.clinicalNotes}</p>
              <div className="flex flex-wrap gap-2">
                {rec.prescriptions.map((rx, idx) => (
                  <span key={idx} className="text-xs rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-slate-700 dark:text-slate-200">
                    <strong>{rx.medicine}</strong> ({rx.dosage}, {rx.frequency}, {rx.duration})
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'bills' && (
        <div className="space-y-4">
          {chargeLines.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Charges from your visits</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Doctor services and lab tests, {chargeLines.length} item(s).</p>
              </div>
              <button
                type="button"
                onClick={() => setChargesOpen(true)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                View statement
              </button>
            </div>
          )}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
          {myBills.length === 0 && (
            <p className="p-8 text-center text-sm text-slate-500">No bills yet.</p>
          )}
          {myBills.map((bill) => (
            <div key={bill.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <p className="text-base font-bold font-mono-tech text-slate-900 dark:text-white">
                    ₹{bill.totalAmount.toLocaleString()}
                  </p>
                  <StatusBadge label={bill.status} />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {bill.id} • {bill.date} • {bill.items.map((i) => i.description).join(', ')}
                </p>
                {bill.status === 'Pending Verification' && (
                  <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                    Waiting for the front desk to verify your reference.
                  </p>
                )}
                {bill.status === 'Paid' && bill.paymentChannel === 'Offline' && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">
                    Paid at the front desk. Receipt {bill.receiptNo}.
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {bill.status === 'Unpaid' && (
                  <button
                    type="button"
                    onClick={() => {
                      setPayError('');
                      setOnlinePayBill(bill);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-cyan-600 text-white cursor-pointer"
                  >
                    Pay Online Ref
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReceiptBill(bill)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Receipt
                </button>
              </div>
            </div>
          ))}
        </div>
        </div>
      )}

      <BillModal open={chargesOpen} onClose={() => setChargesOpen(false)} title="Statement of charges">
        <BillTemplate patient={patientForBill} date={new Date().toLocaleDateString('en-IN')} lines={chargeLines} payment={{ status: 'Not yet billed' }} />
      </BillModal>

      <Modal
        open={Boolean(onlinePayBill)}
        onClose={() => setOnlinePayBill(null)}
        title={`Submit Online Reference (${onlinePayBill?.id || ''})`}
      >
        <form onSubmit={handleSubmitOnlineRef} className="space-y-4">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs text-slate-600 dark:text-slate-300">
            Hospital UPI: <strong className="font-mono-tech">medcare.hms@icici</strong>
          </div>
          <select
            aria-label="Payment method"
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
          >
            <option value="UPI Transfer">UPI Transfer</option>
            <option value="NetBanking / NEFT">NetBanking / NEFT</option>
          </select>
          <input
            aria-label="Enter UTR / Transaction Reference"
            type="text"
            required
            placeholder="Enter UTR / Transaction Reference"
            value={utrRef}
            onChange={(e) => setUtrRef(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono-tech text-slate-900 dark:text-white"
          />
          {payError && (
            <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {payError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOnlinePayBill(null)}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-cyan-600 text-white cursor-pointer"
            >
              Submit to Reception
            </button>
          </div>
        </form>
      </Modal>

      <BillModal open={Boolean(receiptBill)} onClose={() => setReceiptBill(null)} title={`Receipt ${receiptBill?.id || ''}`}>
        {receiptBill && (
          <BillTemplate
            billNo={receiptBill.id}
            date={receiptBill.date}
            patient={patientForBill}
            lines={receiptBill.items.map((i) => ({ description: i.description, qty: i.qty, unitPrice: i.unitPrice }))}
            payment={{
              status: receiptBill.status,
              method: receiptBill.paymentMethod,
              channel: receiptBill.paymentChannel,
              ref: receiptBill.transactionRef,
              paidAt: receiptBill.paidAt || (receiptBill.status === 'Paid' ? receiptBill.date : ''),
            }}
          />
        )}
      </BillModal>
    </DashboardLayout>
  );
}

export default PatientDashboard;