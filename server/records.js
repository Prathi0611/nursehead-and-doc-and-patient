/**
 * Stores patient-uploaded old medical records on the server, so any doctor can see them
 * from their own computer. Each photo is saved as a JPEG file in data/record-files.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const FILE_DIR = path.join(DATA_DIR, 'record-files');
const INDEX = path.join(DATA_DIR, 'records.json');

const MAX_IMAGES = 6;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

async function readIndex() {
  try {
    return JSON.parse(await readFile(INDEX, 'utf8'));
  } catch {
    return [];
  }
}

export function withUrls(record) {
  return { ...record, images: record.files.map((f) => `/api/records/file/${f}`) };
}

export async function listRecords(patientId) {
  const all = await readIndex();
  return all.filter((r) => !patientId || r.patientId === patientId);
}

export async function addRecord({ patientId, patientName, note, images }) {
  if (typeof patientId !== 'string' || !patientId) throw new Error('Choose the patient.');
  if (typeof note !== 'string' || !note.trim()) throw new Error('Describe the record.');
  if (!Array.isArray(images) || images.length === 0) throw new Error('Add at least one photo.');
  if (images.length > MAX_IMAGES) throw new Error(`Upload up to ${MAX_IMAGES} photos at a time.`);

  const prefix = 'data:image/jpeg;base64,';
  const buffers = images.map((src) => {
    if (typeof src !== 'string' || !src.startsWith(prefix)) throw new Error('Photos must be JPEG images.');
    const buf = Buffer.from(src.slice(prefix.length), 'base64');
    if (buf.length === 0 || buf.length > MAX_IMAGE_BYTES) throw new Error('A photo is too large. Use a smaller photo.');
    return buf;
  });

  await mkdir(FILE_DIR, { recursive: true });
  const id = `REC-${Date.now()}-${randomBytes(3).toString('hex')}`;
  const files = [];
  for (let i = 0; i < buffers.length; i += 1) {
    const name = `${id}-${i + 1}.jpg`;
    await writeFile(path.join(FILE_DIR, name), buffers[i]);
    files.push(name);
  }

  const record = {
    id,
    patientId,
    patientName: String(patientName || '').slice(0, 120),
    note: note.trim().slice(0, 300),
    uploadedAt: new Date().toISOString(),
    files,
  };
  const index = await readIndex();
  index.unshift(record);
  await writeFile(INDEX, JSON.stringify(index, null, 2));
  return record;
}

export function isRecordFileName(name) {
  return /^REC-[A-Za-z0-9-]+\.jpg$/.test(name);
}

export async function readRecordFile(name) {
  return readFile(path.join(FILE_DIR, name));
}
