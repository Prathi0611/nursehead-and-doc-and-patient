import { useState } from 'react';
import Modal from '../ui/Modal';
import StatCard from '../ui/StatCard';
import StatusBadge from '../ui/StatusBadge';
import { useHMS } from '../../context/HMSContext';
import BedDetailsModal from './BedDetailsModal';
import BedSelectionMap from './BedSelectionMap';
import {
  BED_STATUSES,
  BED_TYPES,
  cardClass,
  formatRate,
  ghostButton,
  inputClass,
  primaryButton,
} from './shared';

const EMPTY_FORM = {
  departmentId: '',
  ward: '',
  prefix: '',
  start: '1',
  count: '1',
  type: 'General',
  dailyRate: '',
};
const NEW_WARD = '__new__';

const labelClass = 'block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5';

/** Admin view of every bed: floor map, search, details, and bulk bed creation. */
function AdminBedManagement() {
  const { state, addBeds } = useHMS();
  const [query, setQuery] = useState('');
  const [wardFilter, setWardFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedBedId, setSelectedBedId] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [wardChoice, setWardChoice] = useState('');
  const [newWardName, setNewWardName] = useState('');
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  const beds = state.beds;
  const wards = [...new Set(beds.map((b) => b.ward))];
  const count = (status) => beds.filter((b) => b.status === status).length;
  const occupied = count('Occupied');
  const occupancy = beds.length ? Math.round((occupied / beds.length) * 100) : 0;

  const visible = beds.filter((bed) => {
    const matchesWard = wardFilter === 'all' || bed.ward === wardFilter;
    const matchesStatus = statusFilter === 'all' || bed.status === statusFilter;
    const haystack = `${bed.room} ${bed.ward} ${bed.patientName || ''}`.toLowerCase();
    return matchesWard && matchesStatus && haystack.includes(query.trim().toLowerCase());
  });

  const effectiveWard = wardChoice === NEW_WARD ? newWardName.trim() : wardChoice;
  const wardBedType = (ward) => beds.find((b) => b.ward === ward)?.type || 'General';

  const previewRooms = (() => {
    if (!form.prefix.trim()) return '';
    const n = Math.min(Math.max(Number(form.count) || 1, 1), 50);
    const first = Math.max(Number(form.start) || 1, 1);
    const firstRoom = `${form.prefix}${String(first).padStart(2, '0')}`;
    const lastRoom = `${form.prefix}${String(first + n - 1).padStart(2, '0')}`;
    return n === 1 ? firstRoom : `${firstRoom} to ${lastRoom}`;
  })();

  const handleAddBeds = async (event) => {
    event.preventDefault();
    if (!form.departmentId) {
      setFormError('Choose a department for these beds.');
      return;
    }
    setFormError('');
    setSaving(true);
    try {
      await addBeds({
        departmentId: form.departmentId,
        ward: effectiveWard,
        prefix: form.prefix,
        start: form.start,
        count: form.count,
        type: form.type,
        dailyRate: form.dailyRate,
      });
      setFeedback(`Added beds ${previewRooms} to ${effectiveWard}.`);
      setForm(EMPTY_FORM);
      setWardChoice('');
      setNewWardName('');
      setAddOpen(false);
    } catch (err) {
      setFormError(err.message || 'The beds could not be added.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6" aria-labelledby="bed-management-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="bed-management-heading" className="text-lg font-semibold text-slate-900 dark:text-white">Bed management</h2>
        <button type="button" onClick={() => setAddOpen(true)} className={primaryButton}>Add beds</button>
      </div>

      {feedback && (
        <p role="status" className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">
          {feedback}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total beds" value={beds.length} subtitle={`${wards.length} wards`} />
        <StatCard title="Available" value={count('Available')} subtitle="Ready to allocate" />
        <StatCard title="Occupied" value={occupied} subtitle={`${occupancy}% occupancy`} />
        <StatCard
          title="Being prepared"
          value={count('Cleaning') + count('Maintenance')}
          subtitle={`${count('Cleaning')} cleaning · ${count('Maintenance')} maintenance`}
        />
      </div>

      <div className={cardClass}>
        <div className="mb-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Floor view</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Select a bed to see its details and history.</p>
        </div>
        <BedSelectionMap beds={beds} onSelect={(bed) => setSelectedBedId(bed.id)} />
      </div>

      <div className={`${cardClass} !p-4 flex flex-col gap-3 md:flex-row md:items-center`}>
        <label className="flex-1">
          <span className="sr-only">Search beds</span>
          <input type="search" className={inputClass} placeholder="Search by bed, ward or patient" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label className="md:w-52">
          <span className="sr-only">Filter by ward</span>
          <select className={inputClass} value={wardFilter} onChange={(e) => setWardFilter(e.target.value)}>
            <option value="all">All wards</option>
            {wards.map((ward) => <option key={ward} value={ward}>{ward}</option>)}
          </select>
        </label>
        <label className="md:w-48">
          <span className="sr-only">Filter by status</span>
          <select className={inputClass} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            {BED_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </label>
      </div>

      <div className={`${cardClass} !p-0 overflow-x-auto`}>
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="text-left">
              <th className="px-5 py-3 font-medium">Bed</th>
              <th className="px-5 py-3 font-medium">Ward</th>
              <th className="px-5 py-3 font-medium">Type</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Patient</th>
              <th className="px-5 py-3 font-medium">Rate per day</th>
              <th className="px-5 py-3 font-medium"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.map((bed) => (
              <tr key={bed.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">{bed.room}</td>
                <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{bed.ward}</td>
                <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{bed.type || 'General'}</td>
                <td className="px-5 py-3"><StatusBadge label={bed.status} /></td>
                <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{bed.patientName || '—'}</td>
                <td className="px-5 py-3 tabular-nums text-slate-600 dark:text-slate-300">{formatRate(bed.dailyRate)}</td>
                <td className="px-5 py-3 text-right">
                  <button type="button" onClick={() => setSelectedBedId(bed.id)} className={ghostButton}>Details</button>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">No beds match these filters.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedBedId && <BedDetailsModal key={selectedBedId} bedId={selectedBedId} onClose={() => setSelectedBedId(null)} />}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add beds" subtitle="Beds are saved to the database. Add one bed or a whole block.">
        <form onSubmit={handleAddBeds} className="space-y-4">
          {formError && (
            <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">{formError}</p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={labelClass}>Department</span>
              <select
                className={inputClass}
                required
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              >
                <option value="">Choose a department</option>
                {state.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className={labelClass}>Ward</span>
              <select
                className={inputClass}
                required
                value={wardChoice}
                onChange={(e) => {
                  const value = e.target.value;
                  setWardChoice(value);
                  if (value && value !== NEW_WARD) setForm((f) => ({ ...f, type: wardBedType(value) }));
                }}
              >
                <option value="">Choose a ward</option>
                {wards.map((ward) => <option key={ward} value={ward}>{ward}</option>)}
                <option value={NEW_WARD}>+ Add a new ward</option>
              </select>
              {wardChoice === NEW_WARD && (
                <input
                  className={`${inputClass} mt-2`}
                  required
                  value={newWardName}
                  placeholder="Name of the new ward"
                  onChange={(e) => setNewWardName(e.target.value)}
                />
              )}
            </label>
            <label className="block">
              <span className={labelClass}>Bed type</span>
              <select className={inputClass} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {BED_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <label className="block">
              <span className={labelClass}>Bed number prefix</span>
              <input className={inputClass} required value={form.prefix} placeholder="e.g. GW-" onChange={(e) => setForm({ ...form, prefix: e.target.value })} />
            </label>
            <label className="block">
              <span className={labelClass}>First number</span>
              <input className={inputClass} type="number" min="1" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
            </label>
            <label className="block">
              <span className={labelClass}>How many beds</span>
              <input className={inputClass} type="number" min="1" max="50" value={form.count} onChange={(e) => setForm({ ...form, count: e.target.value })} />
            </label>
            <label className="block">
              <span className={labelClass}>Rate per day (₹)</span>
              <input className={inputClass} type="number" min="0" required value={form.dailyRate} onChange={(e) => setForm({ ...form, dailyRate: e.target.value })} />
            </label>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {previewRooms
              ? <>Will create: <span className="font-semibold text-slate-700 dark:text-slate-200">{previewRooms}</span></>
              : 'Enter a bed number prefix, for example GW-, to see the bed numbers.'}
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className={ghostButton}>Cancel</button>
            <button type="submit" disabled={saving} className={primaryButton}>{saving ? 'Saving...' : 'Add beds'}</button>
          </div>
        </form>
      </Modal>
    </section>
  );
}

export default AdminBedManagement;