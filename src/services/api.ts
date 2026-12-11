import type {
  AttendanceRecord,
  BackupSnapshot,
  CheckInRequest,
  CheckInValidationResult,
  Classroom,
  Course,
  Credential,
  Enrollment,
  IncidentRecord,
  IncidentStatus,
  IncidentType,
  RejectionLog,
  Schedule,
  Student,
  SystemUserPublic,
  Teacher,
  UserRole,
} from '../types/sca';
import type { CourseReportSummary, ReportFilter } from '../lib/attendanceValidation';

const TOKEN_STORAGE_KEY = 'sca_session_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    const err = new Error((data as { error?: string }).error || `Error ${res.status}`) as Error & {
      payload?: T;
      status?: number;
    };
    err.payload = data;
    err.status = res.status;
    throw err;
  }
  return data;
}

export interface BootstrapState {
  students: Student[];
  credentials: Credential[];
  teachers: Teacher[];
  classrooms: Classroom[];
  courses: Course[];
  schedules: Schedule[];
  enrollments: Enrollment[];
  attendances: AttendanceRecord[];
  rejectionLogs: RejectionLog[];
  incidents: IncidentRecord[];
  backups: BackupSnapshot[];
  users: SystemUserPublic[];
}

export const api = {
  getDemoAccounts: () =>
    requestJson<{ accounts: SystemUserPublic[] }>('/api/auth/accounts'),

  login: (username: string, password: string) =>
    requestJson<{ token: string; user: SystemUserPublic }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  me: () => requestJson<{ user: SystemUserPublic }>('/api/auth/me'),

  getState: () => requestJson<BootstrapState>('/api/state'),

  checkIn: async (payload: CheckInRequest): Promise<CheckInValidationResult> => {
    const token = getStoredToken();
    const res = await fetch('/api/checkin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as CheckInValidationResult & { error?: string };
    if (res.status === 401 || res.status === 403) {
      throw new Error(data.error || 'No autorizado');
    }
    return data;
  },

  createIncident: (payload: {
    matricula: string;
    codigoAsignatura: string;
    fechaAusencia: string;
    tipo: IncidentType;
    motivo: string;
  }) =>
    requestJson<{ incident: IncidentRecord }>('/api/incidents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resolveIncident: (
    id: string,
    estado: Extract<IncidentStatus, 'Aprobada' | 'Rechazada'>,
    observacionAdmin?: string
  ) =>
    requestJson<{ incident: IncidentRecord; attendances: AttendanceRecord[] }>(
      `/api/incidents/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ estado, observacionAdmin }),
      }
    ),

  getReports: (filter: ReportFilter) => {
    const params = new URLSearchParams();
    if (filter.facultad) params.set('facultad', filter.facultad);
    if (filter.carrera) params.set('carrera', filter.carrera);
    if (filter.codigoAsignatura) params.set('codigoAsignatura', filter.codigoAsignatura);
    if (filter.fechaDesde) params.set('fechaDesde', filter.fechaDesde);
    if (filter.fechaHasta) params.set('fechaHasta', filter.fechaHasta);
    return requestJson<{
      porAsignatura: CourseReportSummary[];
      resumen: {
        totalEstudiantes: number;
        totalRegistros: number;
        presentes: number;
        tardanzas: number;
        justificadas: number;
        tasaGlobalPct: number;
      };
    }>(`/api/reports?${params.toString()}`);
  },

  createStudent: (payload: Student) =>
    requestJson<{ student: Student; credentials: Credential[] }>('/api/admin/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleCredential: (id: string) =>
    requestJson<{ credential: Credential }>(`/api/admin/credentials/${id}/toggle`, {
      method: 'PATCH',
    }),

  createCourse: (payload: Course) =>
    requestJson<{ course: Course }>('/api/admin/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createSchedule: (payload: Omit<Schedule, 'id'>) =>
    requestJson<{ schedule: Schedule }>('/api/admin/schedules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createEnrollment: (matricula: string, codigoAsignatura: string) =>
    requestJson<{ enrollment: Enrollment }>('/api/admin/enrollments', {
      method: 'POST',
      body: JSON.stringify({ matricula, codigoAsignatura }),
    }),

  createClassroom: (payload: Omit<Classroom, 'estaDisponible'>) =>
    requestJson<{ classroom: Classroom }>('/api/admin/classrooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createUser: (payload: {
    username: string;
    nombre: string;
    rol: UserRole;
    password: string;
    matricula?: string;
    idDocente?: string;
  }) =>
    requestJson<{ user: SystemUserPublic }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleUser: (id: string) =>
    requestJson<{ user: SystemUserPublic }>(`/api/admin/users/${id}/toggle`, {
      method: 'PATCH',
    }),

  createBackup: () =>
    requestJson<{ snapshot: BackupSnapshot; backups: BackupSnapshot[] }>('/api/admin/backups', {
      method: 'POST',
    }),
};
