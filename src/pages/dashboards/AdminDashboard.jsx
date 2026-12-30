import { useEffect, useState } from 'react';
import Modal from '../../components/ui/Modal';
import AdminBedManagement from '../../components/clinical/AdminBedManagement';
import StaffMonitoring from '../../components/clinical/StaffMonitoring';
import PatientPaymentReport from '../../components/clinical/PatientPaymentReport';
import BedDetailsModal from '../../components/clinical/BedDetailsModal';
import StatCard from '../../components/ui/StatCard';
import StatusBadge from '../../components/ui/StatusBadge';
import { useHMS } from '../../context/HMSContext';
import DashboardLayout from '../../layouts/DashboardLayout';
import {
  createPrice,
  listPrices,
  updatePrice,
  listPharmacy,
  createPharmacyItem,
  updatePharmacyItem,
  restockPharmacyItem,
} from '../../api/client';

const PRICE_CATEGORIES = ['CONSULTATION', 'TEST', 'MEDICINE', 'OTHER'];
const EMPTY_PRICE = { id: null, name: '', category: 'OTHER', unitPrice: '', isActive: true };
const EMPTY_MED = {
  id: null,
  name: '',
  category: '',
  stock: '',
  reorderLevel: '',
  unitPrice: '',
  expiry: '',
};

// A medicine is in Warning when its stock is at or below its reorder level.
const isLowStock = (m) => Number(m.stock) <= Number(m.reorder_level);

function AdminDashboard() {
  const {
    state,
    addUser,
    addDepartment,
    toggleUserStatus,
    updateBedStatus,
  } = useHMS();

  const [activeTab, setActiveTab] = useState('overview');
  const [overviewBedId, setOverviewBedId] = useState(null);
  const [roleFilter, setRoleFilter] = useState('all');
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [formError, setFormError] = useState('');

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'doctor',
    department: 'Cardiology',
    phone: '',
    specialization: '',
  });
  const [newDeptName, setNewDeptName] = useState('');
  const [deptError, setDeptError] = useState('');

  // --- Price list ---
  const [priceRows, setPriceRows] = useState([]);
  const [priceLoading, setPriceLoading] = useState(false);
  const [priceModalOpen, setPriceModalOpen] = useState(false);
  const [priceForm, setPriceForm] = useState(EMPTY_PRICE);
  const [priceError, setPriceError] = useState('');

  // --- Pharmacy (database) ---
  const [medRows, setMedRows] = useState([]);
  const [medLoading, setMedLoading] = useState(false);
  const [medModalOpen, setMedModalOpen] = useState(false);
  const [medForm, setMedForm] = useState(EMPTY_MED);
  const [medError, setMedError] = useState('');

  const notify = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const loadPrices = async () => {
    setPriceLoading(true);
    try {
      const res = await listPrices();
      setPriceRows(Array.isArray(res) ? res : res?.data || []);
    } catch (err) {
      notify(err.message || 'Could not load the price list.');
    } finally {
      setPriceLoading(false);
    }
  };

  const loadMedicines = async () => {
    setMedLoading(true);
    try {
      const res = await listPharmacy();
      setMedRows(Array.isArray(res) ? res : []);
    } catch (err) {
      notify(err.message || 'Could not load the pharmacy.');
    } finally {
      setMedLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'prices') loadPrices();
    // Reload medicines on every tab change so the Pharmacy badge stays current.
    loadMedicines();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const openNewPrice = () => {
    setPriceForm(EMPTY_PRICE);
    setPriceError('');
    setPriceModalOpen(true);
  };

  const openEditPrice = (row) => {
    setPriceForm({
      id: row.service_price_id,
      name: row.name,
      category: row.category,
      unitPrice: String(row.unit_price),
      isActive: Boolean(row.is_active),
    });
    setPriceError('');
    setPriceModalOpen(true);
  };

  const savePrice = async (e) => {
    e.preventDefault();
    setPriceError('');
    const unit = Number(priceForm.unitPrice);
    const name = priceForm.name.trim();
    if (!name) return setPriceError('Enter the service name.');
    if (!(unit > 0)) return setPriceError('Enter a price greater than zero.');

    const payload = {
      name,
      category: priceForm.category,
      unit_price: unit,
      is_active: priceForm.isActive,
    };

    try {
      if (priceForm.id) {
        await updatePrice(priceForm.id, payload);
      } else {
        await createPrice(payload);
      }
      setPriceModalOpen(false);
      notify(`Saved ${name}.`);
      await loadPrices();
    } catch (err) {
      setPriceError(err.message || 'Could not save the price.');
    }
  };

  // --- Pharmacy actions ---
  const openNewMed = () => {
    setMedForm(EMPTY_MED);
    setMedError('');
    setMedModalOpen(true);
  };

  const openEditMed = (row) => {
    setMedForm({
      id: row.medicine_id,
      name: row.name,
      category: row.category || '',
      stock: String(row.stock),
      reorderLevel: String(row.reorder_level),
      unitPrice: String(row.unit_price),
      expiry: row.expiry || '',
    });
    setMedError('');
    setMedModalOpen(true);
  };

  const saveMedicine = async (e) => {
    e.preventDefault();
    setMedError('');
    const name = medForm.name.trim();
    const unit = Number(medForm.unitPrice);
    if (!name) return setMedError('Enter the medicine name.');
    if (!(unit > 0)) return setMedError('Enter a price greater than zero.');

    const payload = {
      name,
      category: medForm.category.trim() || 'General',
      reorder_level: Number(medForm.reorderLevel || 0),
      unit_price: unit,
      expiry: medForm.expiry.trim() || null,
    };

    try {
      if (medForm.id) {
        // Stock is changed only through Restock, so it is not sent on edit.
        await updatePharmacyItem(medForm.id, payload);
      } else {
        await createPharmacyItem({ ...payload, stock: Number(medForm.stock || 0) });
      }
      setMedModalOpen(false);
      notify(`Saved ${name}.`);
      await loadMedicines();
    } catch (err) {
      setMedError(err.message || 'Could not save the medicine.');
    }
  };

  const restockItem = async (med) => {
    try {
      await restockPharmacyItem(med.medicine_id, 50);
      notify(`Restocked ${med.name} (+50).`);
      await loadMedicines();
    } catch (err) {
      notify(err.message || 'Could not restock the medicine.');
    }
  };

  const addNewDepartment = async () => {
    const name = newDeptName.trim();
    if (!name) return setDeptError('Type the department name.');
    const exists = state.departments.find((d) => d.name.toLowerCase() === name.toLowerCase());
    try {
      if (!exists) await addDepartment({ name });
      setNewUser((p) => ({ ...p, department: exists ? exists.name : name }));
      setNewDeptName('');
      setDeptError('');
    } catch (err) {
      setDeptError(err.message || 'Could not add the department.');
    }
  };

  const totalCollected = state.bills
    .filter((b) => b.status === 'Paid')
    .reduce((s, b) => s + b.totalAmount, 0);
  const lowStockMeds = medRows.filter(isLowStock);

  const navItems = [
    { id: 'overview', label: 'Overview' },
    { id: 'staff', label: 'Users & Staff' },
    { id: 'beds', label: 'Bed Management' },
    { id: 'pharmacy', label: 'Pharmacy', badge: lowStockMeds.length },
    { id: 'prices', label: 'Price List' },
    { id: 'monitor', label: 'Staff Monitoring' },
    { id: 'billing', label: 'Billing Reports' },
  ];

  const filteredUsers = state.users.filter((u) =>
    roleFilter === 'all' ? true : u.role === roleFilter
  );

  const resetNewUser = () =>
    setNewUser({
      name: '',
      email: '',
      password: '',
      role: roleFilter !== 'all' ? roleFilter : 'doctor',
      department: state.departments[0]?.name || 'Cardiology',
      phone: '',
      specialization: '',
    });

  const handleExportReport = () => {
    const rows = [
      ['Invoice ID', 'Patient', 'Date', 'Type', 'Channel', 'Method', 'Amount', 'Status'],
      ...state.bills.map((b) => [
        b.id,
        b.patientName,
        b.date,
        b.visitType,
        b.paymentChannel || 'N/A',
        b.paymentMethod || 'N/A',
        b.totalAmount,
        b.status,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'bluechip-billing-report.csv');
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify('Billing CSV exported.');
  };

  return (
    <DashboardLayout navItems={navItems} activeTab={activeTab} onTabChange={setActiveTab}>
      {feedback && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <span>{feedback}</span>
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              title="Total Users"
              value={state.users.length}
              subtitle="Staff & patients"
              accent="indigo"
            />
            <StatCard
              title="Appointments"
              value={state.appointments.length}
              subtitle="OPD & IPD schedule"
              accent="cyan"
            />
            <StatCard
              title="Revenue Collected"
              value={`₹${totalCollected.toLocaleString()}`}
              subtitle="Online + Offline"
              accent="emerald"
            />
          </div>

          <div className="grid grid-cols-1 gap-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">IPD Bed Status</h2>
              {state.beds.map((bed) => (
                <div
                  key={bed.id}
                  className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {bed.room} ({bed.ward})
                    </p>
                    {bed.patientName && (
                      <p className="text-xs text-slate-500">{bed.patientName}</p>
                    )}
                  </div>
                  <select
                    aria-label={`Status of bed ${bed.room}`}
                    value={bed.status}
                    onChange={async (e) => {
                      try {
                        await updateBedStatus(bed.id, e.target.value);
                        notify(`Bed ${bed.room} marked ${e.target.value}.`);
                      } catch (err) {
                        notify(err.message || 'Could not update the bed.');
                      }
                    }}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="Available">Available</option>
                    <option value="Occupied">Occupied</option>
                    <option value="Maintenance">Maintenance</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setOverviewBedId(bed.id)}
                    className="ml-2 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Details
                  </button>
                </div>
              ))}
              {overviewBedId && (
                <BedDetailsModal key={overviewBedId} bedId={overviewBedId} onClose={() => setOverviewBedId(null)} />
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'beds' && <AdminBedManagement />}

      {activeTab === 'monitor' && <StaffMonitoring />}

      {activeTab === 'staff' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {['all', 'doctor', 'nurse', 'receptionist', 'patient', 'admin'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                    roleFilter === r
                      ? 'bg-slate-900 text-white dark:bg-cyan-500 dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                resetNewUser();
                setFormError('');
                setAddUserOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-cyan-600 text-white cursor-pointer"
            >
              Add Account
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950/50 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3 font-semibold">Name</th>
                  <th className="px-5 py-3 font-semibold">Role</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900 dark:text-white">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                      <p className="mt-0.5 text-[11px] font-mono-tech text-slate-400">ID {u.id}</p>
                    </td>
                    <td className="px-5 py-3.5 capitalize text-slate-700 dark:text-slate-300">
                      {u.role}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge label={u.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await toggleUserStatus(u.id);
                          } catch (err) {
                            notify(err.message || 'Could not update the account.');
                          }
                        }}
                        className="px-3 py-1 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                      >
                        {u.status === 'Active' ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'pharmacy' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Warning shows when stock is at or below the reorder level. Prices here are used for pharmacy billing.
            </p>
            <button
              type="button"
              onClick={openNewMed}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-cyan-600 text-white cursor-pointer"
            >
              Add Medicine
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950/50 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Medicine</th>
                    <th className="px-5 py-3 font-semibold">Category</th>
                    <th className="px-5 py-3 font-semibold">Stock</th>
                    <th className="px-5 py-3 font-semibold">Reorder at</th>
                    <th className="px-5 py-3 font-semibold">Price / unit</th>
                    <th className="px-5 py-3 font-semibold">Expiry</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {medLoading && (
                    <tr>
                      <td colSpan={8} className="px-5 py-8 text-center text-sm text-slate-500">
                        Loading medicines...
                      </td>
                    </tr>
                  )}
                  {!medLoading && medRows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-5 py-8 text-center text-sm text-slate-500">
                        No medicines yet. Click Add Medicine to create one.
                      </td>
                    </tr>
                  )}
                  {!medLoading &&
                    medRows.map((row) => (
                      <tr key={row.medicine_id}>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900 dark:text-white">{row.name}</p>
                          <p className="text-[11px] font-mono-tech text-slate-400">{row.code}</p>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">{row.category}</td>
                        <td className="px-5 py-3.5 font-mono-tech font-bold text-slate-900 dark:text-white">
                          {row.stock}
                        </td>
                        <td className="px-5 py-3.5 font-mono-tech text-slate-600 dark:text-slate-300">
                          {row.reorder_level}
                        </td>
                        <td className="px-5 py-3.5 font-mono-tech font-bold text-slate-900 dark:text-white">
                          ₹{Number(row.unit_price).toLocaleString()}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                          {row.expiry || '—'}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge label={isLowStock(row) ? 'Warning' : 'Normal'} />
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditMed(row)}
                            className="px-3 py-1 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => restockItem(row)}
                            className="ml-2 px-3 py-1 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:border-cyan-500 cursor-pointer"
                          >
                            + Restock 50
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'prices' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              These prices are used when the front desk creates invoices. Only active services are listed here.
            </p>
            <button
              type="button"
              onClick={openNewPrice}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-cyan-600 text-white cursor-pointer"
            >
              Add Service
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950/50 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Service</th>
                    <th className="px-5 py-3 font-semibold">Category</th>
                    <th className="px-5 py-3 font-semibold">Price</th>
                    <th className="px-5 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {priceLoading && (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-sm text-slate-500">
                        Loading prices...
                      </td>
                    </tr>
                  )}
                  {!priceLoading && priceRows.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-sm text-slate-500">
                        No active services yet. Click Add Service to create one.
                      </td>
                    </tr>
                  )}
                  {!priceLoading &&
                    priceRows.map((row) => (
                      <tr key={row.service_price_id}>
                        <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">{row.name}</td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">{row.category}</td>
                        <td className="px-5 py-3.5 font-mono-tech font-bold text-slate-900 dark:text-white">
                          ₹{Number(row.unit_price).toLocaleString()}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openEditPrice(row)}
                            className="px-3 py-1 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'monitor' && null}

      {activeTab === 'billing' && <PatientPaymentReport onExport={handleExportReport} />}

      <Modal
        open={addUserOpen}
        onClose={() => setAddUserOpen(false)}
        title="New Account"
        subtitle={roleFilter !== 'all' ? `This account will be a ${roleFilter} account.` : 'Choose the role for this account.'}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setFormError('');
            try {
              await addUser(newUser);
              notify(`Added ${newUser.name} as ${newUser.role}.`);
              setAddUserOpen(false);
              resetNewUser();
            } catch (err) {
              setFormError(err.message || 'Could not save the account.');
            }
          }}
          className="space-y-4"
        >
          <input
            aria-label="Full Name"
            type="text"
            required
            placeholder="Full Name"
            value={newUser.name}
            onChange={(e) => setNewUser((p) => ({ ...p, name: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
          />
          <input
            aria-label="Email"
            type="email"
            required
            placeholder="Email"
            value={newUser.email}
            onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
          />
          <input
            aria-label="Password"
            type="password"
            required
            minLength={8}
            placeholder="Temporary password (8+ characters)"
            value={newUser.password}
            onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
          />
          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Role {roleFilter !== 'all' && <span className="font-normal text-slate-500">(set by the {roleFilter} tab)</span>}
            </span>
            <select
              aria-label="Role"
              disabled={roleFilter !== 'all'}
              value={newUser.role}
              onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white disabled:opacity-70"
            >
              <option value="doctor">Doctor</option>
              <option value="nurse">Nurse</option>
              <option value="receptionist">Receptionist</option>
              <option value="admin">Admin</option>
              <option value="patient">Patient</option>
            </select>
          </label>

          {newUser.role !== 'patient' && (
            <div>
              <p className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Department</p>
              <div
                role="listbox"
                aria-label="Department"
                className="max-h-44 overflow-y-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {state.departments.map((d) => {
                  const selected = newUser.department === d.name;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => setNewUser((p) => ({ ...p, department: d.name }))}
                      className={`w-full text-left px-3.5 py-2.5 text-sm border-b border-slate-200 dark:border-slate-800 last:border-0 cursor-pointer ${
                        selected ? 'bg-cyan-600 text-white font-semibold' : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {d.name}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  aria-label="New department name"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="Add a new department"
                  className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={addNewDepartment}
                  className="px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Add department
                </button>
              </div>
              {deptError && <p className="mt-1 text-xs text-rose-600">{deptError}</p>}
              <p className="mt-2 text-xs text-slate-500">
                Selected: <span className="font-semibold text-slate-800 dark:text-slate-200">{newUser.department}</span>
              </p>
            </div>
          )}

          {formError && <p className="text-xs text-rose-600">{formError}</p>}

          <button type="submit" className="w-full py-2.5 rounded-xl text-sm font-bold bg-cyan-600 text-white cursor-pointer">
            Save Account
          </button>
        </form>
      </Modal>

      <Modal
        open={priceModalOpen}
        onClose={() => setPriceModalOpen(false)}
        title={priceForm.id ? 'Edit Service' : 'New Service'}
        subtitle="The front desk uses this price when creating invoices."
      >
        <form onSubmit={savePrice} className="space-y-4">
          <input
            aria-label="Service name"
            type="text"
            required
            placeholder="Service name (e.g. General Consultation)"
            value={priceForm.name}
            onChange={(e) => setPriceForm((p) => ({ ...p, name: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
          />
          <select
            aria-label="Category"
            value={priceForm.category}
            onChange={(e) => setPriceForm((p) => ({ ...p, category: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
          >
            {PRICE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            aria-label="Price"
            type="number"
            required
            min="1"
            step="0.01"
            placeholder="Price (₹)"
            value={priceForm.unitPrice}
            onChange={(e) => setPriceForm((p) => ({ ...p, unitPrice: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono-tech text-slate-900 dark:text-white"
          />
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={priceForm.isActive}
              onChange={(e) => setPriceForm((p) => ({ ...p, isActive: e.target.checked }))}
            />
            Active (can be added to invoices)
          </label>

          {priceError && (
            <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {priceError}
            </p>
          )}

          <button type="submit" className="w-full py-2.5 rounded-xl text-sm font-bold bg-cyan-600 text-white cursor-pointer">
            Save Service
          </button>
        </form>
      </Modal>

      <Modal
        open={medModalOpen}
        onClose={() => setMedModalOpen(false)}
        title={medForm.id ? 'Edit Medicine' : 'New Medicine'}
        subtitle={
          medForm.id
            ? 'Change the price, reorder level or expiry. Use Restock to add stock.'
            : 'Stock, reorder level and price are saved to the pharmacy.'
        }
      >
                <form onSubmit={saveMedicine} className="space-y-4">
          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Medicine name</span>
            <input
              aria-label="Medicine name"
              type="text"
              required
              placeholder="e.g. Paracetamol 650mg"
              value={medForm.name}
              onChange={(e) => setMedForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Category</span>
            <input
              aria-label="Category"
              type="text"
              placeholder="e.g. Analgesic"
              value={medForm.category}
              onChange={(e) => setMedForm((p) => ({ ...p, category: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            {!medForm.id && (
              <label className="block">
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Opening stock</span>
                <input
                  aria-label="Opening stock"
                  type="number"
                  min="0"
                  placeholder="e.g. 100"
                  value={medForm.stock}
                  onChange={(e) => setMedForm((p) => ({ ...p, stock: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono-tech text-slate-900 dark:text-white"
                />
              </label>
            )}
            <label className="block">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Reorder level (Warning at or below)</span>
              <input
                aria-label="Reorder level"
                type="number"
                min="0"
                placeholder="e.g. 50"
                value={medForm.reorderLevel}
                onChange={(e) => setMedForm((p) => ({ ...p, reorderLevel: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono-tech text-slate-900 dark:text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Price per unit (₹)</span>
              <input
                aria-label="Price per unit"
                type="number"
                required
                min="0.01"
                step="0.01"
                placeholder="e.g. 8.00"
                value={medForm.unitPrice}
                onChange={(e) => setMedForm((p) => ({ ...p, unitPrice: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono-tech text-slate-900 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Expiry month</span>
              <input
                aria-label="Expiry month"
                type="month"
                value={medForm.expiry}
                onChange={(e) => setMedForm((p) => ({ ...p, expiry: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </label>
          </div>

          {medError && (
            <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {medError}
            </p>
          )}

          <button type="submit" className="w-full py-2.5 rounded-xl text-sm font-bold bg-cyan-600 text-white cursor-pointer">
            Save Medicine
          </button>
        </form>      </Modal>
    </DashboardLayout>
  );
}

export default AdminDashboard;