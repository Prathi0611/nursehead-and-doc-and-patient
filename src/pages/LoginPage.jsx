import { useState } from 'react';
import BrandLogo from '../components/ui/BrandLogo';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import FlowBackdrop from '../components/ui/FlowBackdrop';
import ThemeToggle from '../components/ui/ThemeToggle';
import { useHMS } from '../context/HMSContext';

const DEMO_ROLES = [
  { role: 'admin', label: 'Admin', desc: 'Hospital management' },
  { role: 'doctor', label: 'Doctor', desc: 'Consultations' },
  { role: 'pa', label: 'Physician Assistant', desc: 'Triage and scheduling' },
  // One nurse head per department. These demo cards open the portal directly, without the server.
  ...[
    ['Sunita Rao', 'Cardiology', 'sunita.head@hms.test'],
    ['Lakshmi Iyer', 'General Medicine', 'lakshmi.head@hms.test'],
    ['Mary Joseph', 'Oncology', 'mary.head@hms.test'],
    ['Geetha Menon', 'Gynaecology', 'geetha.head@hms.test'],
    ['Usha Devi', 'Dermatology', 'usha.head@hms.test'],
  ].map(([name, dept, email]) => ({
    role: 'headnurse',
    label: `Nurse Head · ${dept}`,
    desc: `${name}: beds, nurses, tasks and reports`,
    name,
    department: dept,
    email,
    demoHead: true,
  })),
  { role: 'patient', label: 'Patient', desc: 'Visits and bills' },
  {
    role: 'receptionist',
    label: 'Front Desk',
    desc: 'Check-in and registration',
  },
];

function LoginPage() {
  const { login, loginAsRole, loginDemoHead } = useHMS();
  const navigate = useNavigate();
  const location = useLocation();
  const registeredEmail = location.state?.registeredEmail;

  const [email, setEmail] = useState(registeredEmail || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const result = await login(email, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    navigate(`/dashboard/${result.user.role}`);
  };

  const handleDemoAccess = async (item) => {
    setError('');
    if (item.demoHead) {
      loginDemoHead(item);
      navigate('/dashboard/headnurse');
      return;
    }
    // Accounts that exist in the database sign in for real.
    if (item.email) {
      const result = await login(item.email, 'Password@123');
      if (!result.ok) {
        setError(result.error);
        return;
      }
      navigate(`/dashboard/${result.user.role}`);
      return;
    }
    const user = loginAsRole(item.role);
    if (user) navigate(`/dashboard/${user.role}`);
    else setError(`No ${item.label} account is set up on this computer.`);
  };

  return (
    <div className="auth-shell">
      <aside className="auth-panel">
        <FlowBackdrop />
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: 12 }}>
          <Link to="/" aria-label="BlueChip Healthcare home">
            <BrandLogo variant="onDark" />
          </Link>
        </div>

        <div className="auth-panel-content fade-down">
          <h2>One secure portal for patients and hospital staff.</h2>
          <p>
            Book and manage appointments, follow your prescriptions and reports, and keep every
            patient record in step from registration to discharge.
          </p>
        </div>

        <p className="auth-panel-foot">Role-based access keeps each person in the pages meant for them.</p>
      </aside>

      <main className="auth-main">
        <div style={{ width: '100%', maxWidth: 440 }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
            <ThemeToggle compact />
          </div>

          <div className="auth-card screen-enter">
            <h1>Sign in</h1>
            <p>Use your hospital email and password.</p>

            {registeredEmail && (
              <div className="auth-success">Account created. Sign in to continue.</div>
            )}
            {error && <div className="auth-error" role="alert">{error}</div>}

            <form onSubmit={handleSubmit}>
              <label className="auth-field">
                <span>Email</span>
                <input
                  className="pub-input"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
              <label className="auth-field">
                <span>Password</span>
                <input
                  className="pub-input"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
              <button type="submit" className="pub-btn pub-btn-primary" style={{ width: '100%' }}>
                Sign in
              </button>
            </form>

            <p className="auth-link">
              New patient? <Link to="/register">Create an account</Link>
            </p>

            <div className="auth-demo">
              <h2>Demo accounts</h2>
              <p>Open any portal directly to explore it.</p>
              <div className="auth-roles">
                {DEMO_ROLES.map((item) => (
                  <button
                    key={item.email || item.role}
                    type="button"
                    className="auth-role"
                    onClick={() => handleDemoAccess(item)}
                  >
                    <strong>{item.label}</strong>
                    <span>{item.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="auth-link" style={{ textAlign: 'center' }}>
            <Link to="/">Back to the hospital website</Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default LoginPage;