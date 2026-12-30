import { useEffect, useState } from 'react';
import { useHMS } from '../../context/HMSContext';
import { apiFetch } from '../../api/client';
import { cardClass, formatRate } from './shared';
import StatusBadge from '../ui/StatusBadge';

function formatDateTime(value) {
  if (!value) return '—';
  return new Date(String(value).replace(' ', 'T')).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

// Same rule as the server: minimum 1 day, then round up per 24 hours
function daysBetween(fromValue, toMs) {
  const from = new Date(String(fromValue).replace(' ', 'T')).getTime();
  const hours = Math.max(0, (toMs - from) / 36e5);
  return Math.max(1, Math.ceil(hours / 24));
}

/** Patient view of their bed: current admission, charges so far, and past stays. */
function PatientStay() {
  const { currentUser } = useHMS();
  const token = currentUser?.token || localStorage.getItem('hms_token');

  const [stays, setStays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await apiFetch('/my-stays', { token });
        if (!cancelled) setStays(Array.isArray(data) ? data : []);
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load your stays.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    // Refresh the "days so far" figure once a minute
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [token]);

  const current = stays.find((s) => !s.discharged_at);
  const past = stays.filter((s) => s.discharged_at);

  let currentDays = 0;
  let currentAmount = 0;
  if (current) {
    currentDays = daysBetween(current.admitted_at, nowMs);
    currentAmount = currentDays * Number(current.daily_rate || 0);
  }

  return (
    <section className="space-y-6" aria-label="My bed stay">
      <div className={cardClass}>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Current bed</h2>

        {loading && <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Loading your stay…</p>}
        {!loading && error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        {!loading && !error && current && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-slate-500 dark:text-slate-400">Bed</dt><dd className="font-semibold">{current.bed_number}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-slate-500 dark:text-slate-400">Ward</dt><dd className="font-medium">{current.ward}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-slate-500 dark:text-slate-400">Admitted</dt><dd className="font-medium">{formatDateTime(current.admitted_at)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-slate-500 dark:text-slate-400">Status</dt><dd><StatusBadge label="Occupied" /></dd></div>
            </dl>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2.5 text-sm self-start">
              <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Rate per day</span><span className="font-medium tabular-nums">{formatRate(Number(current.daily_rate || 0))}</span></div>
              <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Days so far</span><span className="font-medium tabular-nums">{currentDays}</span></div>
              <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-2.5"><span className="font-semibold">Bed charges so far</span><span className="font-semibold tabular-nums">{formatRate(currentAmount)}</span></div>
              <p className="pt-1 text-xs text-slate-500 dark:text-slate-400">The bed charge is added to your bill when you are discharged. Pay it from Bills & Receipts.</p>
            </div>
          </div>
        )}

        {!loading && !error && !current && (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">You are not admitted to a bed at the moment.</p>
        )}
      </div>

      <div className={`${cardClass} !p-0 overflow-x-auto`}>
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Past stays</h2>
        </div>
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="text-left">
              <th className="px-5 py-3 font-medium">Bed</th>
              <th className="px-5 py-3 font-medium">Admitted</th>
              <th className="px-5 py-3 font-medium">Discharged</th>
              <th className="px-5 py-3 font-medium">Bill amount</th>
              <th className="px-5 py-3 font-medium">Bill</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {past.map((stay) => (
              <tr key={stay.admission_id}>
                <td className="px-5 py-3 font-semibold">
                  {stay.bed_number} <span className="font-normal text-slate-500">· {stay.ward}</span>
                </td>
                <td className="px-5 py-3">{formatDateTime(stay.admitted_at)}</td>
                <td className="px-5 py-3">{formatDateTime(stay.discharged_at)}</td>
                <td className="px-5 py-3 tabular-nums">
                  {stay.total_amount != null ? formatRate(Number(stay.total_amount)) : '—'}
                </td>
                <td className="px-5 py-3">
                  {stay.invoice_status ? <StatusBadge label={stay.invoice_status} /> : '—'}
                </td>
              </tr>
            ))}
            {!loading && past.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-500 dark:text-slate-400">
                  No past stays yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default PatientStay;