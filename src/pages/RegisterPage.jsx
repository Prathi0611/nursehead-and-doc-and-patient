import { useState } from 'react';
import BrandLogo from '../components/ui/BrandLogo';
import { Link, useNavigate } from 'react-router-dom';
import FlowBackdrop from '../components/ui/FlowBackdrop';
import ThemeToggle from '../components/ui/ThemeToggle';
import { useHMS } from '../context/HMSContext';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  username: '',
  password: '',
  confirmPassword: '',
};

function RegisterPage() {
  const { state, addUser } = useHMS();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');

  const update = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSubmit = (event) => {
    event.preventDefault();
    setError('');

    const email = form.email.trim().toLowerCase();
    if (!form.name.trim()) return setError('Please enter your full name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Please enter a valid email address.');
    if (state.users.some((user) => user.email.toLowerCase() === email)) {
      return setError('An account with this email already exists. Please sign in.');
    }
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    if (form.password !== form.confirmPassword) return setError('Passwords do not match.');

    addUser({
      name: form.name.trim(),
      email,
      phone: form.phone.trim(),
      username: form.username.trim() || email.split('@')[0],
      password: form.password,
      role: 'patient',
      status: 'Active',
      careType: 'OPD',
    });

    navigate('/login', { state: { registeredEmail: email } });
  };

  return (
    <div className="auth-shell">
      <aside className="auth-panel">
        <FlowBackdrop />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <Link to="/" aria-label="BlueChip Healthcare home">
              <BrandLogo variant="onDark" />
            </Link>
        </div>

        <div className="auth-panel-content fade-down">
          <h2>Register once, then book in a few clicks.</h2>
          <p>
            Your account keeps your appointments, prescriptions, lab reports and bills together.
            Registration takes about a minute.
          </p>
        </div>

        <p className="auth-panel-foot">Your details are used only for your care at BlueChip Healthcare.</p>
      </aside>

      <main className="auth-main">
        <div style={{ width: '100%', maxWidth: 520 }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
            <ThemeToggle compact />
          </div>

          <div className="auth-card screen-enter">
            <h1>Create patient account</h1>
            <p>Fill in your details to register with the hospital.</p>

            {error && <div className="auth-error" role="alert">{error}</div>}

            <form onSubmit={handleSubmit}>
              <label className="auth-field">
                <span>Full name</span>
                <input className="pub-input" required value={form.name} onChange={update('name')} />
              </label>

              <div className="auth-grid">
                <label className="auth-field">
                  <span>Email</span>
                  <input className="pub-input" type="email" required value={form.email} onChange={update('email')} />
                </label>
                <label className="auth-field">
                  <span>Phone</span>
                  <input className="pub-input" type="tel" value={form.phone} onChange={update('phone')} />
                </label>
              </div>

              <label className="auth-field">
                <span>Username</span>
                <input aria-label="Optional, defaults to the part of your email before @"
                  className="pub-input"
                  value={form.username}
                  onChange={update('username')}
                  placeholder="Optional, defaults to the part of your email before @"
                />
              </label>

              <div className="auth-grid">
                <label className="auth-field">
                  <span>Password</span>
                  <input
                    className="pub-input"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={update('password')}
                  />
                </label>
                <label className="auth-field">
                  <span>Confirm password</span>
                  <input
                    className="pub-input"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={update('confirmPassword')}
                  />
                </label>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button
                  type="button"
                  className="pub-btn pub-btn-ghost"
                  style={{ flex: 1 }}
                  onClick={() => {
                    setForm(EMPTY_FORM);
                    setError('');
                  }}
                >
                  Reset
                </button>
                <button type="submit" className="pub-btn pub-btn-primary" style={{ flex: 2 }}>
                  Register
                </button>
              </div>
            </form>

            <p className="auth-link">
              Already registered? <Link to="/login">Sign in</Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

export default RegisterPage;
