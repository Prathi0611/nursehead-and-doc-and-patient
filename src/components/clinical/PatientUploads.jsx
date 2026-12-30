import { useEffect, useState } from 'react';
import { useHMS } from '../../context/HMSContext';
import { compressImage } from '../../utils/images';
import { cardClass, primaryButton, textareaClass } from './shared';

/** Patient uploads photos of old medical records. They are saved on the hospital server, so doctors can see them. */
function PatientUploads() {
  const { currentUser } = useHMS();
  const [files, setFiles] = useState([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [mine, setMine] = useState([]);
  const [loadError, setLoadError] = useState('');

  const load = async () => {
    try {
      const res = await fetch(`/api/records?patientId=${encodeURIComponent(currentUser.id)}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setMine(data.records);
      setLoadError('');
    } catch {
      setLoadError('Could not load your records. Make sure the BlueChip Healthcare server is running.');
    }
  };

  useEffect(() => {
    load();
  }, [currentUser.id]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setDone('');
    if (files.length === 0) return setError('Choose at least one photo of the record.');
    if (!note.trim()) return setError('Describe the record, for example "Blood test report, March 2025".');
    setBusy(true);
    try {
      const images = [];
      for (const file of files) {
        if (!file.type.startsWith('image/')) throw new Error('Only photo files can be uploaded.');
        images.push(await compressImage(file));
      }
      const res = await fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientId: String(currentUser.id), patientName: currentUser.name, note: note.trim(), images }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'The record could not be uploaded.');
      setFiles([]);
      setNote('');
      event.target.reset();
      setDone('Uploaded. Your doctor can now see this record.');
      load();
    } catch (err) {
      setError(err.message.includes('fetch') || err.message.includes('Failed') ? 'Could not reach the BlueChip Healthcare server. Make sure it is running, then try again.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]" aria-label="Upload old records">
      <form onSubmit={submit} className={`${cardClass} space-y-4 h-fit`}>
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Upload old medical records</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Take clear photos of past reports, prescriptions or scans. Up to 6 photos at a time.</p>
        </div>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Photos</span>
          <input
            type="file"
            accept="image/*"
            multiple
            required
            aria-label="Record photos"
            onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 6))}
            className="block w-full text-sm text-slate-700 dark:text-slate-200 file:mr-3 file:rounded-xl file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold dark:file:bg-slate-800"
          />
          {files.length > 0 && <p className="mt-1 text-xs text-slate-500">{files.length} photo{files.length > 1 ? 's' : ''} selected</p>}
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">What is this record?</span>
          <textarea className={textareaClass} rows={3} required value={note} onChange={(e) => setNote(e.target.value)} placeholder='For example: "Blood test report, March 2025"' />
        </label>
        {error && <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
        {done && <p role="status" className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">{done}</p>}
        <button type="submit" disabled={busy} className={primaryButton}>{busy ? 'Uploading…' : 'Upload records'}</button>
      </form>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">My uploaded records ({mine.length})</h2>
          <button type="button" onClick={load} className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 cursor-pointer">Refresh</button>
        </div>
        {loadError && <p role="alert" className="rounded-xl bg-amber-50 dark:bg-amber-500/10 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-300">{loadError}</p>}
        {mine.length === 0 && !loadError && <div className={`${cardClass} text-sm text-slate-500 dark:text-slate-400`}>No records uploaded yet.</div>}
        {mine.map((u) => (
          <article key={u.id} className={`${cardClass} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{u.note}</p>
              <span className="text-xs text-slate-500">{new Date(u.uploadedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {u.images.map((src, i) => (
                <a key={src} href={src} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                  <img src={src} alt={`${u.note} page ${i + 1}`} className="h-28 w-full object-cover" />
                </a>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default PatientUploads;
