import { useState } from 'react';
import Modal from '../ui/Modal';
import StatusBadge from '../ui/StatusBadge';
import { useHMS } from '../../context/HMSContext';
import { BED_STATUSES, formatRate, ghostButton, inputClass, primaryButton } from './shared';

function Row({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
      <dt className="text-sm text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="text-sm font-medium text-slate-900 dark:text-white text-right">{children}</dd>
    </div>
  );
}

/**
 * Full details for one bed: occupancy, allocation, status control and activity history.
 * Mount with a `key` per bed so its form state resets when another bed is opened.
 */
function BedDetailsModal({ bedId, onClose }) {
  const { state, updateBedStatus, releaseBed } = useHMS();
  const bed = state.beds.find((b) => b.id === bedId);
  const [status, setStatus] = useState(bed?.status || 'Available');
  const [message, setMessage] = useState({ tone: 'ok', text: '' });

  if (!bed) return null;

  const history = (state.bedLog || []).filter((entry) => entry.bedId === bed.id).slice(0, 8);

  const saveStatus = async () => {
    try {
      await updateBedStatus(bed.id, status);
      setMessage({ tone: 'ok', text: `Saved. ${bed.room} is now ${status}.` });
    } catch (err) {
      setMessage({ tone: 'error', text: err.message || 'The status could not be saved.' });
    }
  };

  const discharge = async () => {
    try {
      const bill = await releaseBed(bed.id);
      setStatus('Cleaning');
      setMessage({
        tone: 'ok',
        text: bill
          ? `${bed.room} is discharged. Bed charge of ${formatRate(bill.totalAmount)} added to the patient's bill.`
          : `${bed.room} is discharged and waiting for cleaning.`,
      });
    } catch (err) {
      setMessage({ tone: 'error', text: err.message || 'The patient could not be discharged.' });
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Bed ${bed.room}`}
      subtitle={`${bed.ward} · ${bed.type || 'General'} · ${formatRate(bed.dailyRate)} per day`}
      maxWidth="max-w-3xl"
    >
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <dl>
            <Row label="Status">
              <StatusBadge label={bed.status} />
            </Row>
            <Row label="Patient">{bed.patientName || 'No patient'}</Row>
            <Row label="Admitted">{bed.admittedAt || '—'}</Row>
            <Row label="Allocated by">{bed.allocatedBy || '—'}</Row>
            <Row label="Notes">{bed.notes || '—'}</Row>
          </dl>

          <div className="mt-6 space-y-3">
            <label className="block">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Change status</span>
              <select
                className={inputClass}
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                {BED_STATUSES.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={saveStatus} className={primaryButton}>Save status</button>
              {bed.status === 'Occupied' && (
                <button type="button" onClick={discharge} className={ghostButton}>Discharge patient</button>
              )}
            </div>
            {message.text && (
              <p role="status" className={`text-sm ${message.tone === 'error' ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                {message.text}
              </p>
            )}
          </div>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            Recent activity
          </h4>
          {history.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No activity recorded for this bed yet.</p>
          ) : (
            <ol className="space-y-3">
              {history.map((entry) => (
                <li key={entry.id} className="border-l-2 border-cyan-600 pl-3">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {entry.action}
                    {entry.detail ? ` · ${entry.detail}` : ''}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {entry.by} · {entry.time}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default BedDetailsModal;