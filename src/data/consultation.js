// Consultation details a doctor records for each visit. The same list is used on the
// Consult & Prescribe form, the Prescription Pad, and the printed prescription.
// Keys match the database columns on the consultations table.

/** Consult and prescribe: the history and findings that come before the medicines. */
export const CONSULT_HISTORY_FIELDS = [
  { key: 'chief_complaints', label: 'Chief complaints', placeholder: 'What the patient came in with' },
  { key: 'history', label: 'History', placeholder: 'History of the present complaint' },
  { key: 'past_medical_history', label: 'Past medical history', placeholder: 'Earlier illnesses, surgeries, allergies' },
  { key: 'examination', label: 'Examination', placeholder: 'Examination findings' },
  { key: 'lab_results', label: 'Lab results', placeholder: 'Relevant lab values' },
  { key: 'results', label: 'Results', placeholder: 'Other investigations and results' },
];

/** Diagnosis: the clinical conclusion the prescription is written for. */
export const CONSULT_DIAGNOSIS_FIELDS = [
  { key: 'diagnosis', label: 'Diagnosis', placeholder: 'Diagnosis *', required: true },
  { key: 'clinical_notes', label: 'Clinical notes', placeholder: 'Clinical notes & advice' },
  { key: 'recommendations', label: 'Recommendations', placeholder: 'Recommendations for the patient' },
];

export const CONSULT_FIELD_KEYS = [...CONSULT_HISTORY_FIELDS, ...CONSULT_DIAGNOSIS_FIELDS].map((f) => f.key);

/** A blank set of consultation details, one empty string per field. */
export const EMPTY_CONSULT = Object.fromEntries(CONSULT_FIELD_KEYS.map((k) => [k, '']));
