import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import PADashboard from './pages/dashboards/PADashboard';
import { HMSProvider, useHMS } from './context/HMSContext';
import { ThemeProvider } from './context/ThemeContext';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import AdminDashboard from './pages/dashboards/AdminDashboard';
import DoctorDashboard from './pages/dashboards/DoctorDashboard';
import NurseHeadDashboard from './pages/dashboards/NurseHeadDashboard';
import PatientDashboard from './pages/dashboards/PatientDashboard';
import ReceptionistDashboard from './pages/dashboards/ReceptionistDashboard';

/**
 * Enforces role-based route protection; redirects unauthorized users cleanly.
 */
function RoleRoute({ allowedRole, children }) {
  const { currentUser } = useHMS();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (currentUser.role !== allowedRole) {
    return <Navigate to={`/dashboard/${currentUser.role}`} replace />;
  }
  return children;
}

function AppRoutes() {
  const location = useLocation();
  return (
    // Keyed on the path so every page change plays the screen transition
    <div key={location.pathname} className="screen-enter">
    <Routes location={location}>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/dashboard/admin"
        element={
          <RoleRoute allowedRole="admin">
            <AdminDashboard />
          </RoleRoute>
        }
      />
      <Route
        path="/dashboard/doctor"
        element={
          <RoleRoute allowedRole="doctor">
            <DoctorDashboard />
          </RoleRoute>
        }
      />
      <Route
        path="/dashboard/headnurse"
        element={
          <RoleRoute allowedRole="headnurse">
            <NurseHeadDashboard />
          </RoleRoute>
        }
      />
      <Route
        path="/dashboard/receptionist"
        element={
          <RoleRoute allowedRole="receptionist">
            <ReceptionistDashboard />
          </RoleRoute>
        }
      />
      <Route
        path="/dashboard/patient"
        element={
          <RoleRoute allowedRole="patient">
            <PatientDashboard />
          </RoleRoute>
        }
      />
      <Route
        path="/dashboard/pa"
        element={
          <RoleRoute allowedRole="pa">
            <PADashboard />
          </RoleRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <HMSProvider>
        <HashRouter>
          <AppRoutes />
        </HashRouter>
      </HMSProvider>
    </ThemeProvider>
  );
}

export default App;
