import { useState } from 'react';
import BrandLogo from '../components/ui/BrandLogo';
import { Link, useNavigate } from 'react-router-dom';
import HelpAssistant from '../components/ui/HelpAssistant';
import ThemeToggle from '../components/ui/ThemeToggle';
import { useHMS } from '../context/HMSContext';

const ROLE_LABELS = {
  admin: 'Admin',
  doctor: 'Doctor',
  nurse: 'Nurse',
  headnurse: 'Nurse Head',
  receptionist: 'Front desk',
  pa: 'Physician Assistant',
  patient: 'Patient',
};

/** "Dr. Kavya Menon" -> "Kavya"; "Rohan Verma" -> "Rohan" */
function firstNameOf(fullName = '') {
  const parts = fullName.replace(/^(Dr\.|Nurse)\s+/, '').trim().split(/\s+/);
  return parts[0] || '';
}

/**
 * Portal shell: a light header with a centred pill navigation, and a greeting
 * above each screen. The `portal` class scopes the interior styling in index.css.
 */
function DashboardLayout({ navItems, activeTab, onTabChange, children }) {
  const { currentUser, logout, loginAsRole, resetDemoData } = useHMS();
  const [helpOpen, setHelpOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  if (!currentUser) return null;

  const activeNav = navItems.find((item) => item.id === activeTab) || navItems[0];
  const roleLabel = ROLE_LABELS[currentUser.role] || 'Portal';
  const firstName = firstNameOf(currentUser.name);

  const handleRoleSwitch = (nextRole) => {
    // Nurse heads are different people per department, so pick one from the sign-in page.
    if (nextRole === 'headnurse') {
      logout();
      navigate('/login');
      return;
    }
    const switched = loginAsRole(nextRole);
    if (switched) navigate(`/dashboard/${nextRole}`);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="portal min-h-screen bg-[var(--hms-bg)] text-[var(--hms-text)]">
      <a href="#main-content" className="skip-link">Skip to main content</a>

      <header className="md:sticky md:top-0 z-30 bg-[var(--hms-bg)]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <Link to="/" aria-label="BlueChip Healthcare home" className="shrink-0 flex items-center">
            <BrandLogo />
          </Link>

          <nav aria-label="Portal navigation" className="pill-nav hidden md:flex">
            {navItems.map((item) => {
              const isActive = item.id === activeTab;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`pill-item ${isActive ? 'is-active' : ''}`}
                >
                  {item.label}
                  {item.badge > 0 && <span className="pill-badge">{item.badge}</span>}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => setHelpOpen(true)} aria-haspopup="dialog" className="header-btn hidden sm:inline-flex items-center">
              Help
            </button>
            <div className="hidden sm:block">
              <ThemeToggle compact />
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-label={`Account menu for ${currentUser.name}, ${roleLabel}`}
              title={`${currentUser.name} (${roleLabel})`}
              className="h-10 pl-1 pr-4 rounded-full bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold flex items-center gap-2.5 whitespace-nowrap shadow-sm cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-white text-cyan-700 flex items-center justify-center text-xs font-bold">
                {currentUser.avatarInitials}
              </span>
              <span className="uppercase tracking-wide">{roleLabel}</span>
            </button>
          </div>
        </div>

        {/* Narrow screens: the same navigation as a scrollable row */}
        <nav aria-label="Portal navigation (compact)" className="md:hidden px-4 pb-3 overflow-x-auto">
          <div className="pill-nav inline-flex w-max">
            {navItems.map((item) => {
              const isActive = item.id === activeTab;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`pill-item ${isActive ? 'is-active' : ''}`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>

        {menuOpen && (
          <div className="absolute right-4 sm:right-8 lg:right-12 top-[84px] w-64 bg-white dark:bg-[var(--hms-surface)] rounded-2xl border border-slate-200 dark:border-[var(--hms-border)] shadow-lg p-4 space-y-3 screen-enter">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{currentUser.name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{roleLabel}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:hidden">
              <button type="button" onClick={() => { setHelpOpen(true); setMenuOpen(false); }} className="h-10 rounded-xl border border-slate-200 dark:border-[var(--hms-border)] text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                Help
              </button>
              <div className="[&>button]:w-full">
                <ThemeToggle />
              </div>
            </div>
            <label className="block">
              <span className="sr-only">Switch demo role</span>
              <select
                value={currentUser.role === 'headnurse' ? 'headnurse' : currentUser.role}
                onChange={(event) => handleRoleSwitch(event.target.value)}
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-[var(--hms-border)] bg-white dark:bg-[var(--hms-surface-alt)] px-3 text-sm text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="admin">Demo: Admin</option>
                <option value="doctor">Demo: Doctor</option>
                <option value="headnurse">Demo: Nurse Head</option>
                <option value="receptionist">Demo: Front desk</option>
                <option value="pa">Demo: Physician Assistant</option>
                <option value="patient">Demo: Patient</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={resetDemoData} className="h-10 rounded-xl border border-slate-200 dark:border-[var(--hms-border)] text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                Reset demo
              </button>
              <button type="button" onClick={handleLogout} className="h-10 rounded-xl bg-slate-900 dark:bg-white text-sm font-medium text-white dark:text-slate-900 cursor-pointer">
                Sign out
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 pt-4 focus:outline-none">
        <div key={activeTab} className="screen-enter space-y-6">
          <section className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">
                Hi{firstName ? `, ${firstName}` : ''}!
              </h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {roleLabel} · {activeNav?.label}
              </p>
            </div>
          </section>
          {children}
        </div>
      </main>

      <HelpAssistant open={helpOpen} onClose={() => setHelpOpen(false)} role={currentUser.role} />
    </div>
  );
}

export default DashboardLayout;