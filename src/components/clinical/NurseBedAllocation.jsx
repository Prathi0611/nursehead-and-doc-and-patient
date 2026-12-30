import { useEffect, useState } from 'react';
import StatusBadge from '../ui/StatusBadge';
import Modal from '../ui/Modal';
import BedSelectionMap from './BedSelectionMap';
import BedSummaryPanel from './BedSummaryPanel';
import { useHMS } from '../../context/HMSContext';
import { apiFetch } from '../../api/client';
import { cardClass, formatRate, ghostButton, inputClass, primaryButton, textareaClass, todayISO } from './shared';

/** One row of the bed board. Occupied beds have a View patient button that opens the summary window. */
function BedRow({ bed, onView, onDischarge, onReady }) {
  return (
    <li className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          {bed.room} <span className="font-normal text-slate-500 dark:text-slate-400">- {bed.ward}</span>
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
          {bed.patientName ? `${bed.patientName}${bed.admittedAt ? ` - admitted ${bed.admittedAt}` : ''}` : 'No patient'}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <StatusBadge label={bed.status} />
        {bed.status === 'Occupied' && (
          <>
            <button type="button" onClick={() => onView(bed)} className={ghostButton}>View patient</button>
            <button type="button" onClick={() => onDischarge(bed)} className={ghostButton}>Discharge</button>
          </>
        )}
        {bed.status === 'Cleaning' && (
          <button type="button" onClick={() => onReady(bed)} className={ghostButton}>Mark ready</button>
        )}
      </div>
    </li>
  );
}

/** Nurse view: see today's duty and bed requests from doctors, allocate available beds, and release them. */
function NurseBedAllocation() {
  const { state, currentUser, allocateBed, releaseBed, updateBedStatus } = useHMS();
  const token = currentUser?.token || localStorage.getItem('hms_token');
  const today = todayISO();
  const availableBeds = state.beds.filter((b) => b.status === 'Available');
  const occupiedBeds = state.beds.filter((b) => b.status === 'Occupied');
  const unoccupiedBeds = state.beds.filter((b) => b.status !== 'Occupied');

  const [tasks, setTasks] = useState([]);
  const [rosters, setRosters] = useState([]);
  const [handledIds, setHandledIds] = useState([]);
  const [openBedId, setOpenBedId] = useState(null);
  const [form, setForm] = useState({ taskId: null, patientId: '', patientName: '', bedId: '', notes: '' });
  const [feedback, setFeedback] = useState({ tone: 'ok', text: '' });

  const openBed = state.beds.find((b) => b.id === openBedId);

  const show = (tone, text) => {
    setFeedback({ tone, text });
    setTimeout(() => setFeedback({ tone: 'ok', text: '' }), 4000);
  };

  // Bed requests and duty shifts come from the database
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [taskData, rosterData] = await Promise.all([
          apiFetch('/my-nursing-tasks', { token }),
          apiFetch('/my-rosters', { token }),
        ]);
        if (!cancelled) {
          setTasks(Array.isArray(taskData) ? taskData : []);
          setRosters(Array.isArray(rosterData) ? rosterData : []);
        }
      } catch (err) {
        if (!cancelled) setFeedback({ tone: 'error', text: err.message || 'Could not load your bed requests and duty.' });
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Today's shift from the database (shift_date is YYYY-MM-DD)
  const roster = rosters.find((r) => String(r.shift_date).slice(0, 10) === today);

  // Doctor's bed decision made, and not yet allocated in this session
  const bedRequests = tasks.filter(
    (t) =>
      t.status === 'DONE' &&
      t.bed_decision === 'Assign a bed' &&
      !handledIds.includes(t.task_id)
  );

  const chooseRequest = (task) => {
    setForm({
      taskId: task.task_id,
      patientId: String(task.patient_id),
      patientName: task.patient_name,
      bedId: '',
      notes: '',
    });
    setFeedback({ tone: 'ok', text: '' });
  };

  const handleAllocate = async (event) => {
    event.preventDefault();
    const bed = state.beds.find((b) => b.id === form.bedId);
    if (!form.patientId || !bed) {
      show('error', 'Choose a bed request and an available bed.');
      return;
    }
    try {
      // Keep the patient's own ID type: numbers from the database, text IDs in demo mode.
      const patient = (state.nursePatients || []).find((p) => String(p.patientId) === String(form.patientId));
      await allocateBed({ bedId: bed.id, patientId: patient?.patientId ?? form.patientId, notes: form.notes });
      show('ok', `${form.patientName} allocated to ${bed.room}.`);
      if (form.taskId) setHandledIds((ids) => [...ids, form.taskId]);
      setForm({ taskId: null, patientId: '', patientName: '', bedId: '', notes: '' });
    } catch (err) {
      show('error', err.message || 'That bed is no longer available. Choose another bed.');
    }
  };

  const handleRelease = async (bed) => {
    try {
      const bill = await releaseBed(bed.id);
      if (bill) {
        show('ok', `${bed.patientName} discharged from ${bed.room}. Bed charge of ${formatRate(bill.totalAmount)} added to the bill.`);
      }
    } catch (err) {
      show('error', err.message || 'The patient could not be discharged.');
    }
  };

  const handleReady = async (bed) => {
    try {
      await updateBedStatus(bed.id, 'Available');
      show('ok', `${bed.room} is ready for the next patient.`);
    } catch (err) {
      show('error', err.message || 'The bed could not be updated.');
    }
  };

  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]" aria-label="Bed allocation">
      <div className="space-y-6">
        <div className={cardClass}>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Your duty today</h2>
          {roster ? (
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Shift</dt>
                <dd className="font-medium tabular-nums">{String(roster.start_time).slice(0, 5)} - {String(roster.end_time).slice(0, 5)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Set by</dt>
                <dd className="font-medium">{roster.doctor_name || 'Not recorded'}</dd>
              </div>
              {roster.notes && (
                <p className="mt-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-slate-700 dark:text-slate-200">{roster.notes}</p>
              )}
            </dl>
          ) : (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              No duty roster has been set for today. The doctor on duty can assign your hours from the Nurse Duty screen.
            </p>
          )}
        </div>

        <div className={`${cardClass} space-y-3 border-cyan-600/40`}>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Bed requests from the doctor ({bedRequests.length})</h2>
          {bedRequests.length === 0 && (
            <p className="text-sm text-slate-500 dark:text-slate-400">No bed requests right now.</p>
          )}
          {bedRequests.map((t) => (
            <div key={t.task_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-cyan-50/60 dark:bg-cyan-500/10 p-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{t.patient_name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Doctor decision: Assign a bed - {t.task_name}
                  {t.doctor_name && <> - requested by {t.doctor_name}</>}
                </p>
              </div>
              <button type="button" onClick={() => chooseRequest(t)} className={ghostButton}>
                {form.taskId === t.task_id ? 'Selected' : 'Assign bed'}
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAllocate} className={`${cardClass} space-y-4`}>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Allocate a bed</h2>
          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Patient {form.taskId && <span className="font-normal text-slate-500">- from the doctor's bed request</span>}
            </span>
            <select
              className={inputClass}
              value={form.patientId}
              onChange={(e) => {
                const chosen = (state.nursePatients || []).find((p) => String(p.patientId) === e.target.value);
                setForm({ taskId: null, patientId: e.target.value, patientName: chosen?.name || '', bedId: form.bedId, notes: form.notes });
              }}
            >
              <option value="">Choose a patient</option>
              {(state.nursePatients || []).map((p) => (
                <option key={p.patientId} value={String(p.patientId)}>{p.name}</option>
              ))}
            </select>
          </label>
          <div>
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              Choose an available bed {form.bedId && <span className="font-normal text-slate-500">- selected {state.beds.find((b) => b.id === form.bedId)?.room}</span>}
            </span>
            {availableBeds.length === 0 && (
              <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">No beds are available right now.</p>
            )}
            <div>
              <BedSelectionMap
                beds={state.beds}
                selectedBedId={form.bedId}
                isInteractive={(bed) => bed.status === 'Available'}
                onSelect={(bed) => setForm({ ...form, bedId: bed.id })}
                emptyText="No wards have been set up yet."
              />
            </div>
          </div>
          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Admission note (optional)</span>
            <textarea className={textareaClass} rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </label>
          {feedback.text && (
            <p role="status" className={`rounded-xl px-4 py-2.5 text-sm ${feedback.tone === 'error' ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300'}`}>
              {feedback.text}
            </p>
          )}
          <button type="submit" className={primaryButton} disabled={!form.patientId || !availableBeds.length}>Allocate bed</button>
        </form>
      </div>

      <div className={`${cardClass} !p-0`}>
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Bed board</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Use View patient on an occupied bed to see its summary. Discharge occupied beds and mark cleaned beds as ready.</p>
        </div>

        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          Occupied ({occupiedBeds.length})
        </div>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {occupiedBeds.length === 0 && (
            <li className="px-5 py-3.5 text-sm text-slate-500 dark:text-slate-400">No occupied beds.</li>
          )}
          {occupiedBeds.map((bed) => (
            <BedRow key={bed.id} bed={bed} onView={(b) => setOpenBedId(b.id)} onDischarge={handleRelease} onReady={handleReady} />
          ))}
        </ul>

        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          Unoccupied ({unoccupiedBeds.length})
        </div>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {unoccupiedBeds.length === 0 && (
            <li className="px-5 py-3.5 text-sm text-slate-500 dark:text-slate-400">No unoccupied beds.</li>
          )}
          {unoccupiedBeds.map((bed) => (
            <BedRow key={bed.id} bed={bed} onView={(b) => setOpenBedId(b.id)} onDischarge={handleRelease} onReady={handleReady} />
          ))}
        </ul>
      </div>

      {openBed && (
        <Modal
          open
          onClose={() => setOpenBedId(null)}
          title={`Bed ${openBed.room}`}
          subtitle={`${openBed.ward} - ${openBed.patientName || 'No patient'}`}
          maxWidth="max-w-xl"
        >
          <BedSummaryPanel bedId={openBed.id} token={token} />
        </Modal>
      )}
    </section>
  );
}

export default NurseBedAllocation;