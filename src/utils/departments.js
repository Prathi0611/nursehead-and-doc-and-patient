/**
 * Department recommendation from the patient's reason for visit.
 * The server asks an AI provider when one is configured. Otherwise, or if that fails,
 * a keyword match decides, so the patient always gets a suggestion they can change.
 */

// Keywords that point to each department. Matched against the lowercased reason.
const KEYWORDS = {
  Cardiology: ['chest pain', 'heart', 'palpitation', 'cardiac', 'ecg', 'blood pressure', 'bp ', 'breathless', 'shortness of breath'],
  'General Medicine': ['fever', 'cold', 'cough', 'flu', 'diabetes', 'sugar', 'thyroid', 'infection', 'vomit', 'diarrh', 'headache', 'body pain', 'weakness', 'general checkup', 'check up', 'checkup'],
  Oncology: ['cancer', 'tumour', 'tumor', 'lump', 'chemo', 'radiation', 'biopsy', 'oncology', 'malignan'],
  Gynaecology: ['pregnan', 'period', 'menstrua', 'gynae', 'gynec', 'vaginal', 'ovar', 'uterus', 'fertility', 'antenatal', 'miscarriage'],
  Dermatology: ['skin', 'rash', 'itch', 'acne', 'pimple', 'hair fall', 'hair loss', 'eczema', 'psoriasis', 'fungal', 'dermatitis', 'wart', 'mole'],
};

/** Keyword-based suggestion. Returns { department, source: 'keywords', matched } */
export function recommendDepartmentLocal(reason, departments) {
  const text = ` ${String(reason || '').toLowerCase()} `;
  let best = null;
  Object.entries(KEYWORDS).forEach(([department, words]) => {
    if (!departments.includes(department)) return;
    const hits = words.filter((w) => text.includes(w)).length;
    if (hits > 0 && (!best || hits > best.hits)) best = { department, hits };
  });
  if (best) return { department: best.department, source: 'keywords', matched: true };
  return { department: departments.includes('General Medicine') ? 'General Medicine' : departments[0], source: 'keywords', matched: false };
}

/** Asks the server's AI first. Falls back to keywords when the AI is unavailable or unsure. */
export async function recommendDepartment(reason, departments) {
  const text = String(reason || '').trim();
  if (!text) return null;
  try {
    const res = await fetch('/api/department', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: text, departments }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.department && departments.includes(data.department)) {
        return { department: data.department, source: 'ai', matched: true };
      }
    }
  } catch {
    // Server not reachable: use the keyword rules below.
  }
  return recommendDepartmentLocal(text, departments);
}
