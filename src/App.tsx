import { useCallback, useEffect, useState } from 'react';
import { AppShell, NAV_ITEMS, type NavSectionId } from './components/AppShell';
import { LoginScreen } from './components/LoginScreen';
import { DigitalCheckInView } from './components/DigitalCheckInView';
import { StudentPortalView } from './components/StudentPortalView';
import { TeacherPanelView } from './components/TeacherPanelView';
import { IncidentsView } from './components/IncidentsView';
import { ReportsView } from './components/ReportsView';
import { AdminView } from './components/AdminView';
import { api, getStoredToken, setStoredToken, type BootstrapState } from './services/api';
import type {
  CheckInRequest,
  Course,
  IncidentType,
  Schedule,
  Student,
  SystemUserPublic,
  UserRole,
} from './types/sca';

function defaultSectionForRole(role: UserRole): NavSectionId {
  switch (role) {
    case 'Estudiante':
      return 'checkin';
    case 'Docente':
      return 'teacher';
    case 'Administrativo':
      return 'incidents';
    case 'Coordinador':
      return 'reports';
    case 'Administrador':
      return 'checkin';
  }
}

export default function App() {
  const [accounts, setAccounts] = useState<SystemUserPublic[]>([]);
  const [user, setUser] = useState<SystemUserPublic | null>(null);
  const [appState, setAppState] = useState<BootstrapState | null>(null);
  const [activeSection, setActiveSection] = useState<NavSectionId>('checkin');
  const [initializing, setInitializing] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadFullState = useCallback(async () => {
    const data = await api.getState();
    setAppState(data);
  }, []);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const { accounts: demoList } = await api.getDemoAccounts();
        if (!active) return;
        setAccounts(demoList);

        const params = new URLSearchParams(window.location.search);
        const autostart = params.get('autostart') === '1';

        const token = getStoredToken();
        if (token) {
          try {
            const { user: me } = await api.me();
            if (!active) return;
            setUser(me);
            setActiveSection(defaultSectionForRole(me.rol));
            await loadFullState();
            return;
          } catch {
            setStoredToken(null);
          }
        }

        if (autostart) {
          const { token: autoToken, user: autoUser } = await api.login(
            'michael.valdemar',
            'sca2026'
          );
          if (!active) return;
          setStoredToken(autoToken);
          setUser(autoUser);
          setActiveSection(defaultSectionForRole(autoUser.rol));
          await loadFullState();
        }
      } catch (err) {
        console.error('Bootstrap error:', err);
      } finally {
        if (active) setInitializing(false);
      }
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, [loadFullState]);

  const handleLogin = async (username: string, password: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const { token, user: loggedUser } = await api.login(username, password);
      setStoredToken(token);
      setUser(loggedUser);
      setActiveSection(defaultSectionForRole(loggedUser.rol));
      await loadFullState();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setAppState(null);
    setAuthError(null);
  };

  const handleCheckIn = async (payload: CheckInRequest) => {
    const result = await api.checkIn(payload);
    await loadFullState();
    return result;
  };

  const handleCreateIncident = async (payload: {
    matricula: string;
    codigoAsignatura: string;
    fechaAusencia: string;
    tipo: IncidentType;
    motivo: string;
  }) => {
    await api.createIncident(payload);
    await loadFullState();
  };

  const handleResolveIncident = async (
    id: string,
    estado: 'Aprobada' | 'Rechazada',
    observacionAdmin?: string
  ) => {
    await api.resolveIncident(id, estado, observacionAdmin);
    await loadFullState();
  };

  const handleCreateStudent = async (payload: Student) => {
    await api.createStudent(payload);
    await loadFullState();
  };

  const handleToggleCredential = async (id: string) => {
    await api.toggleCredential(id);
    await loadFullState();
  };

  const handleCreateCourse = async (payload: Course) => {
    await api.createCourse(payload);
    await loadFullState();
  };

  const handleCreateSchedule = async (payload: Omit<Schedule, 'id'>) => {
    await api.createSchedule(payload);
    await loadFullState();
  };

  const handleCreateEnrollment = async (matricula: string, codigoAsignatura: string) => {
    await api.createEnrollment(matricula, codigoAsignatura);
    await loadFullState();
  };

  const handleCreateUser = async (payload: {
    username: string;
    nombre: string;
    rol: UserRole;
    password: string;
    matricula?: string;
  }) => {
    await api.createUser(payload);
    const { accounts: demoList } = await api.getDemoAccounts();
    setAccounts(demoList);
    await loadFullState();
  };

  const handleToggleUser = async (id: string) => {
    await api.toggleUser(id);
    await loadFullState();
  };

  const handleCreateBackup = async () => {
    await api.createBackup();
    await loadFullState();
  };

  if (initializing) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="h-5 w-48 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-2/3 bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (!user || !appState) {
    return (
      <LoginScreen
        accounts={accounts}
        onLogin={handleLogin}
        loading={authLoading}
        error={authError}
      />
    );
  }

  // Ensure activeSection is valid for user's role
  const allowedIds = NAV_ITEMS.filter((item) => item.roles.includes(user.rol)).map((i) => i.id);
  const currentSection = allowedIds.includes(activeSection)
    ? activeSection
    : defaultSectionForRole(user.rol);

  const pendingIncidentsCount = appState.incidents.filter((i) => i.estado === 'Pendiente').length;

  return (
    <AppShell
      user={user}
      activeSection={currentSection}
      onSelectSection={setActiveSection}
      onLogout={handleLogout}
      pendingIncidentsCount={pendingIncidentsCount}
    >
      {currentSection === 'checkin' && (
        <DigitalCheckInView
          user={user}
          students={appState.students}
          courses={appState.courses}
          classrooms={appState.classrooms}
          schedules={appState.schedules}
          attendances={appState.attendances}
          rejectionLogs={appState.rejectionLogs}
          onSubmitCheckIn={handleCheckIn}
        />
      )}

      {currentSection === 'student' && (
        <StudentPortalView
          user={user}
          students={appState.students}
          credentials={appState.credentials}
          courses={appState.courses}
          enrollments={appState.enrollments}
          attendances={appState.attendances}
          incidents={appState.incidents}
          onCreateIncident={handleCreateIncident}
        />
      )}

      {currentSection === 'teacher' && (
        <TeacherPanelView
          user={user}
          courses={appState.courses}
          teachers={appState.teachers}
          students={appState.students}
          enrollments={appState.enrollments}
          attendances={appState.attendances}
        />
      )}

      {currentSection === 'incidents' && (
        <IncidentsView
          incidents={appState.incidents}
          rejectionLogs={appState.rejectionLogs}
          students={appState.students}
          courses={appState.courses}
          onResolveIncident={handleResolveIncident}
          onCreateIncident={handleCreateIncident}
        />
      )}

      {currentSection === 'reports' && (
        <ReportsView
          courses={appState.courses}
          enrollments={appState.enrollments}
          attendances={appState.attendances}
          students={appState.students}
        />
      )}

      {currentSection === 'admin' && (
        <AdminView
          students={appState.students}
          credentials={appState.credentials}
          teachers={appState.teachers}
          classrooms={appState.classrooms}
          courses={appState.courses}
          schedules={appState.schedules}
          enrollments={appState.enrollments}
          users={appState.users}
          backups={appState.backups}
          onCreateStudent={handleCreateStudent}
          onToggleCredential={handleToggleCredential}
          onCreateCourse={handleCreateCourse}
          onCreateSchedule={handleCreateSchedule}
          onCreateEnrollment={handleCreateEnrollment}
          onCreateUser={handleCreateUser}
          onToggleUser={handleToggleUser}
          onCreateBackup={handleCreateBackup}
        />
      )}
    </AppShell>
  );
}
