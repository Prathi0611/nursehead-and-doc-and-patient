// Services a doctor can pick from, by department. The doctor picks only the services they gave.
// Prices are starting amounts in rupees. The hospital should confirm them against the price list.
const COMMON_SERVICES = [
  { name: 'Consultation', group: 'Consultation & doctor services', price: 500 },
  { name: 'Dressing', group: 'Consultation & doctor services', price: 300 },
  { name: 'Injection', group: 'Consultation & doctor services', price: 200 },
  { name: 'Nebulisation', group: 'Consultation & doctor services', price: 250 },
  { name: 'IV cannulation', group: 'Consultation & doctor services', price: 300 },
  { name: 'Minor procedure', group: 'Consultation & doctor services', price: 800 },
];

const DEPARTMENT_SERVICES = {
  Cardiology: [
    { name: 'ECG', group: 'Consultation & doctor services', price: 300 },
    { name: '2D Echo', group: 'Consultation & doctor services', price: 1500 },
    { name: 'Stress test (TMT)', group: 'Consultation & doctor services', price: 1200 },
    { name: 'Cardiac review visit', group: 'Consultation & doctor services', price: 400 },
  ],
  'General Medicine': [
    { name: 'Glucometer blood sugar check', group: 'Consultation & doctor services', price: 100 },
    { name: 'Fever management visit', group: 'Consultation & doctor services', price: 400 },
    { name: 'ECG', group: 'Consultation & doctor services', price: 300 },
  ],
  Oncology: [
    { name: 'Chemotherapy administration', group: 'Consultation & doctor services', price: 1500 },
    { name: 'Port flushing', group: 'Consultation & doctor services', price: 500 },
    { name: 'Oncology review visit', group: 'Consultation & doctor services', price: 700 },
  ],
  Gynaecology: [
    { name: 'Antenatal check-up', group: 'Consultation & doctor services', price: 600 },
    { name: 'Speculum examination', group: 'Consultation & doctor services', price: 400 },
    { name: 'USG (ultrasound) scan', group: 'Consultation & doctor services', price: 800 },
  ],
  Dermatology: [
    { name: 'Cryotherapy', group: 'Consultation & doctor services', price: 600 },
    { name: 'Skin biopsy', group: 'Consultation & doctor services', price: 1200 },
    { name: 'Advanced wound dressing', group: 'Consultation & doctor services', price: 500 },
  ],
};

/** Predefined services for one department: the common list plus that department's own services. */
export function servicesFor(department) {
  return [...COMMON_SERVICES, ...(DEPARTMENT_SERVICES[department] || [])];
}

/** Price of a lab test from the hospital's TEST price list. Returns null when no price is set. */
export function labPriceFor(testName, prices = []) {
  const wanted = String(testName || '').trim().toLowerCase();
  const match = (prices || []).find(
    (p) => String(p.category || '').toUpperCase() === 'TEST' && String(p.name || '').trim().toLowerCase() === wanted
  );
  if (!match) return null;
  const amount = Number(match.unit_price ?? match.unitPrice ?? match.price);
  return Number.isFinite(amount) ? amount : null;
}

export const LAB_GROUP = 'Investigations (lab)';
