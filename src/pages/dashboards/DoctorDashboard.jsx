import { useEffect, useState } from 'react';
import PatientUploadsView from '../../components/clinical/PatientUploadsView';
import DoctorMedicalRecords from '../../components/clinical/DoctorMedicalRecords';
import DoctorPrescriptionPad from '../../components/clinical/DoctorPrescriptionPad';
import DoctorServiceCharges from '../../components/clinical/DoctorServiceCharges';
import DoctorNurseHeadTasks from '../../components/clinical/DoctorNurseHeadTasks';
import { DoseSchedulePicker, EMPTY_SLOTS, scheduleToText } from '../../components/clinical/DoseSchedulePicker';
import Modal from '../../components/ui/Modal';
import DoctorLabRequests from '../../components/clinical/DoctorLabRequests';
import { notificationsFor } from '../../data/labCatalog';
import { CONSULT_DIAGNOSIS_FIELDS, CONSULT_HISTORY_FIELDS, EMPTY_CONSULT } from '../../data/consultation';
import { useHMS } from '../../context/HMSContext';
import StatusBadge from '../../components/ui/StatusBadge';
import DashboardLayout from '../../layouts/DashboardLayout';
import {
  addConsultationPrescription,
  completeDoctorAppointment,
  createConsultation,
  listDoctorAppointments,
  listPharmacy,
} from '../../api/client';

const STATUS_LABELS = { BOOKED: 'Scheduled', RESCHEDULED: 'Scheduled', COMPLETED: 'Completed', CANCELLED: 'Cancelled' };

const isOpen = (apt) => apt.status === 'BOOKED' || apt.status === 'RESCHEDULED';

/** Local calendar date as "YYYY-MM-DD". */
function localIso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "2026-12-22 11:00:00" -> { date: "2026-12-22", time: "11:00 AM" } */
function splitSlot(slot = '') {
  const text = String(slot).replace('T', ' ');
  const parsed = new Date(text.replace(' ', 'T'));
  return {
    date: text.slice(0, 10),
    time: Number.isNaN(parsed.getTime())
      ? text.slice(11, 16)
      : parsed.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
  };
}

/** "2026-12-22" -> "Tue, 22 Dec 2026" */
function formatQueueDate(isoDate = '') {
  if (!isoDate) return 'No date';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function groupByDate(list) {
  return list.reduce((groups, apt) => {
    const date = splitSlot(apt.slot_start).date;
    const last = groups[groups.length - 1];
    if (last && last.date === date) {
      last.items.push(apt);
    } else {
      groups.push({ date, items: [apt] });
    }
    return groups;
  }, []);
}

const newRow = (medicine = '') => ({
  medicine,
  dosage: '1 tablet',
  duration: '7 days',
  slots: { ...EMPTY_SLOTS, breakfast: 'After food' },
});

function DoctorDashboard() {
  const [activeTab, setActiveTab] = useState('queue');
  const [appointments, setAppointments] = useState([]);
  const [pharmacy, setPharmacy] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const [feedback, setFeedback] = useState('');

  const [consultingApt, setConsultingApt] = useState(null);
  const [diagnosis, setDiagnosis] = useState('');
  const [consult, setConsult] = useState({ ...EMPTY_CONSULT });
  const [rxRows, setRxRows] = useState([]);
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  const todayIso = localIso(new Date());
  const sorted = [...appointments].sort((a, b) => String(a.slot_start).localeCompare(String(b.slot_start)));
  const todaysQueue = sorted.filter((a) => splitSlot(a.slot_start).date === todayIso);
  const upcoming = sorted.filter((a) => splitSlot(a.slot_start).date > todayIso);
  const upcomingGroups = groupByDate(upcoming);
  const historyAppointments = historyDate
    ? sorted.filter((a) => splitSlot(a.slot_start).date === historyDate)
    : [];

  const { state: labState, currentUser: labUser } = useHMS();
  const labUnread = notificationsFor(labState.notifications, labUser).filter((n) => !n.read).length;

  const navItems = [
    { id: 'queue', label: "Today's Queue", badge: todaysQueue.filter(isOpen).length },
    { id: 'records', label: 'Medical Records' },
    { id: 'prescription', label: 'Prescription Pad' },
    { id: 'labs', label: 'Lab Requests', badge: labUnread },
    { id: 'charges', label: 'My Service Charges' },
    { id: 'uploads', label: 'Patient Uploads' },
    { id: 'headnurse', label: 'Nurse Head Tasks & Reports' },
  ];

  const loadQueue = () =>
    listDoctorAppointments()
      .then((data) => {
        setAppointments(Array.isArray(data) ? data : []);
        setLoadError('');
      })
      .catch((err) => setLoadError(err.message || 'Could not load your appointments.'))
      .finally(() => setLoading(false));

  useEffect(() => {
    loadQueue();
    listPharmacy()
      .then((data) => setPharmacy(Array.isArray(data) ? data : data?.data || []))
      .catch(() => setPharmacy([]));
  }, []);

  const notify = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const setConsultField = (key, value) => setConsult((prev) => ({ ...prev, [key]: value }));

  const openConsult = (apt) => {
    setConsultingApt(apt);
    setDiagnosis('');
    setConsult({ ...EMPTY_CONSULT });
    setModalError('');
    setRxRows([newRow(pharmacy[0]?.name || '')]);
  };

  const updateRow = (idx, field, value) =>
    setRxRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));

  const removeRow = (idx) => setRxRows((prev) => prev.filter((_, i) => i !== idx));

  const handleSaveConsult = async (e) => {
    e.preventDefault();
    if (!consultingApt) return;
    if (!diagnosis.trim()) {
      setModalError('Enter a diagnosis.');
      return;
    }
    const rows = rxRows.filter((r) => r.medicine.trim());
    const incomplete = rows.some((r) => !r.dosage.trim() || !r.duration.trim() || !scheduleToText(r.slots));
    if (incomplete) {
      setModalError('Each medicine needs a dosage, a duration and at least one time to take it.');
      return;
    }

    setSaving(true);
    setModalError('');
    try {
      const details = Object.fromEntries(
        CONSULT_HISTORY_FIELDS.concat(CONSULT_DIAGNOSIS_FIELDS.filter((f) => f.key === 'recommendations'))
          .map((f) => [f.key, consult[f.key].trim() || null])
      );
      const consultation = await createConsultation({
        appointment_id: consultingApt.appointment_id,
        notes: consult.clinical_notes.trim() || 'No additional notes',
        diagnosis: diagnosis.trim(),
        ...details,
      });
      for (const r of rows) {
        await addConsultationPrescription(consultation.consultation_id, {
          medicine: r.medicine.trim(),
          dosage: r.dosage.trim(),
          frequency: scheduleToText(r.slots),
          duration: r.duration.trim(),
        });
      }
      await completeDoctorAppointment(consultingApt.appointment_id);
      notify(`Consultation saved for ${consultingApt.patient_name}.`);
      setConsultingApt(null);
      await loadQueue();
    } catch (err) {
      setModalError(err.message || 'The consultation could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  // One appointment row, shared by today's queue, upcoming and history.
  const renderRow = (apt) => {
    const when = splitSlot(apt.slot_start);
    const label = STATUS_LABELS[apt.status] || apt.status;
    return (
      <div key={apt.appointment_id} className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <p className="text-base font-bold text-slate-900 dark:text-white">{apt.patient_name}</p>
            <StatusBadge label={label} />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ID {apt.patient_id} • {when.time} • {apt.reason || 'OPD'}
          </p>
        </div>
        {isOpen(apt) && (
          <button
            type="button"
            onClick={() => openConsult(apt)}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
          >
            Consult & Prescribe
          </button>
        )}
      </div>
    );
  };

  return (
    <DashboardLayout navItems={navItems} activeTab={activeTab} onTabChange={setActiveTab}>
      {feedback && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
          {feedback}
        </div>
      )}

      {activeTab === 'prescription' && <DoctorPrescriptionPad />}
      {activeTab === 'labs' && <DoctorLabRequests />}
      {activeTab === 'charges' && <DoctorServiceCharges />}
      {activeTab === 'uploads' && <PatientUploadsView />}
      {activeTab === 'headnurse' && <DoctorNurseHeadTasks />}
      {activeTab === 'records' && <DoctorMedicalRecords />}

      {activeTab === 'queue' && (
        <div className="space-y-5">
          {loadError && (
            <p role="alert" className="rounded-xl bg-amber-50 dark:bg-amber-500/10 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-300">
              {loadError}
            </p>
          )}

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <header className="px-5 py-3 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Today • {formatQueueDate(todayIso)}</h3>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {todaysQueue.length} {todaysQueue.length === 1 ? 'patient' : 'patients'}
              </span>
            </header>
            {loading ? (
              <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">Loading…</p>
            ) : todaysQueue.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">No appointments today.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">{todaysQueue.map(renderRow)}</div>
            )}
          </section>

          <details className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <summary className="px-5 py-3 cursor-pointer text-sm font-bold text-slate-900 dark:text-white flex items-center justify-between">
              <span>Upcoming appointments</span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{upcoming.length}</span>
            </summary>
            {upcomingGroups.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800">
                No upcoming appointments.
              </p>
            ) : (
              <div className="border-t border-slate-200 dark:border-slate-800">
                {upcomingGroups.map((group) => (
                  <div key={group.date}>
                    <div className="px-5 py-2 bg-slate-50 dark:bg-slate-950/50 text-xs font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      {formatQueueDate(group.date)}
                    </div>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">{group.items.map(renderRow)}</div>
                  </div>
                ))}
              </div>
            )}
          </details>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <header className="px-5 py-3 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">History of appointments</h3>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  aria-label="Filter history by date"
                  value={historyDate}
                  onChange={(e) => setHistoryDate(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
                {historyDate && (
                  <button
                    type="button"
                    onClick={() => setHistoryDate('')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </header>
            {!historyDate && (
              <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">Choose a date to see that day's appointments.</p>
            )}
            {historyDate && historyAppointments.length === 0 && (
              <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No appointments on {formatQueueDate(historyDate)}.
              </p>
            )}
            {historyDate && historyAppointments.length > 0 && (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">{historyAppointments.map(renderRow)}</div>
            )}
          </section>
        </div>
      )}

      <Modal
        open={Boolean(consultingApt)}
        onClose={() => setConsultingApt(null)}
        title={`Consult: ${consultingApt?.patient_name || ''}`}
        maxWidth="max-w-2xl"
      >
        {consultingApt && (
          <form onSubmit={handleSaveConsult} className="space-y-4">
            {modalError && (
              <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {modalError}
              </p>
            )}
            <fieldset className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-3">
              <legend className="px-1 text-xs font-bold text-slate-600 dark:text-slate-300">Consult and prescribe</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CONSULT_HISTORY_FIELDS.map((f) => (
                  <label key={f.key} className="block">
                    <span className="block text-xs text-slate-500 mb-1">{f.label}</span>
                    <textarea
                      aria-label={f.label}
                      rows={2}
                      value={consult[f.key]}
                      onChange={(e) => setConsultField(f.key, e.target.value)}
                      placeholder={f.placeholder}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-3">
              <legend className="px-1 text-xs font-bold text-slate-600 dark:text-slate-300">Diagnosis</legend>
              <input
                aria-label="Diagnosis"
                type="text"
                required
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Diagnosis *"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
              {CONSULT_DIAGNOSIS_FIELDS.filter((f) => f.key !== 'diagnosis').map((f) => (
                <label key={f.key} className="block">
                  <span className="block text-xs text-slate-500 mb-1">{f.label}</span>
                  <textarea
                    aria-label={f.label}
                    rows={2}
                    value={consult[f.key]}
                    onChange={(e) => setConsultField(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                  />
                </label>
              ))}
            </fieldset>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Prescription</span>
                <button
                  type="button"
                  onClick={() => setRxRows((p) => [...p, newRow()])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 dark:text-cyan-400 cursor-pointer"
                >
                  Add medicine
                </button>
              </div>
              {rxRows.map((row, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      aria-label="Medicine"
                      type="text"
                      list="pharmacy-meds"
                      placeholder="Medicine"
                      value={row.medicine}
                      onChange={(e) => updateRow(idx, 'medicine', e.target.value)}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      aria-label="Dosage"
                      type="text"
                      placeholder="Dosage, for example 1 tablet or 2 tablets"
                      value={row.dosage}
                      onChange={(e) => updateRow(idx, 'dosage', e.target.value)}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      aria-label="Duration"
                      type="text"
                      placeholder="Duration, for example 7 days"
                      value={row.duration}
                      onChange={(e) => updateRow(idx, 'duration', e.target.value)}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <DoseSchedulePicker value={row.slots} onChange={(slots) => updateRow(idx, 'slots', slots)} />
                  {rxRows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      className="text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-pointer"
                    >
                      Remove this medicine
                    </button>
                  )}
                </div>
              ))}
              <datalist id="pharmacy-meds">
                {pharmacy.map((m) => (
                  <option key={m.medicine_id ?? m.name} value={m.name} />
                ))}
              </datalist>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConsultingApt(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl text-sm font-bold bg-teal-600 text-white cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save Consultation'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </DashboardLayout>
  );
}

export default DoctorDashboard;