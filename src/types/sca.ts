export type UserRole =
  | 'Estudiante'
  | 'Docente'
  | 'Administrativo'
  | 'Coordinador'
  | 'Administrador';

export type CredentialType = 'carnet' | 'huella';

export type AttendanceStatus = 'Presente' | 'Tardanza' | 'Justificada' | 'Ausente';

export type IncidentType =
  | 'Excusa médica'
  | 'Permiso académico'
  | 'Falla de credencial'
  | 'Incidencia general';

export type IncidentStatus = 'Pendiente' | 'Aprobada' | 'Rechazada';

export type RejectionErrorCode =
  | 'MATRICULA_INVALIDA'
  | 'CREDENCIAL_INACTIVA'
  | 'FUERA_DE_HORARIO'
  | 'AULA_NO_DISPONIBLE'
  | 'NO_INSCRITO'
  | 'REGISTRO_DUPLICADO';

export type DayOfWeek =
  | 'Lunes'
  | 'Martes'
  | 'Miércoles'
  | 'Jueves'
  | 'Viernes'
  | 'Sábado'
  | 'Domingo';

export interface Student {
  matricula: string;
  nombre: string;
  carrera: string;
  facultad: string;
  email: string;
}

export interface Credential {
  id: string;
  matricula: string;
  tipo: CredentialType;
  codigo: string;
  plantilla: string;
  activa: boolean;
}

export interface Teacher {
  idDocente: string;
  nombre: string;
  departamento: string;
  email: string;
}

export interface Classroom {
  codigo: string;
  edificio: string;
  capacidad: number;
  estaDisponible: boolean;
}

export interface Course {
  codigo: string;
  nombre: string;
  creditos: number;
  idDocente: string;
  carrera: string;
  facultad: string;
}

export interface Schedule {
  id: string;
  codigoAsignatura: string;
  codigoAula: string;
  dia: DayOfWeek;
  horaInicio: string; // HH:MM
  horaFin: string;    // HH:MM
  toleranciaMinutos: number;
}

export interface Enrollment {
  id: string;
  matricula: string;
  codigoAsignatura: string;
}

export interface AttendanceRecord {
  id: string;
  matricula: string;
  codigoAsignatura: string;
  codigoAula: string;
  horarioId: string;
  fecha: string; // YYYY-MM-DD
  hora: string;  // HH:MM:SS
  metodo: CredentialType;
  estado: Exclude<AttendanceStatus, 'Ausente'>;
  tiempoRespuestaMs: number;
}

export interface RejectionLog {
  id: string;
  identificadorIngresado: string;
  metodo: CredentialType;
  codigoAula: string;
  fecha: string;
  hora: string;
  motivo: string;
  codigoError: RejectionErrorCode;
}

export interface IncidentRecord {
  id: string;
  matricula: string;
  codigoAsignatura: string;
  fechaAusencia: string;
  tipo: IncidentType;
  motivo: string;
  estado: IncidentStatus;
  creadoPor: string;
  resueltoPor?: string;
  observacionAdmin?: string;
  fechaCreacion: string;
}

export interface SystemUserPublic {
  id: string;
  username: string;
  nombre: string;
  rol: UserRole;
  matricula?: string;
  idDocente?: string;
  activo: boolean;
  ultimoAcceso?: string;
}

export interface BackupSnapshot {
  id: string;
  fecha: string;
  hora: string;
  tipo: 'Automático' | 'Manual';
  registrosTotales: number;
  tamanoKb: number;
  estado: 'Verificado';
}

export interface DatabaseState {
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
}

export interface CheckInRequest {
  identificador: string;
  metodo: CredentialType;
  codigoAula: string;
  dia: DayOfWeek;
  fecha: string; // YYYY-MM-DD
  horaActual: string; // HH:MM
  horaConSegundos?: string; // HH:MM:SS
}

export interface CheckInStepResult {
  paso: number;
  titulo: string;
  ok: boolean;
  detalle: string;
}

export interface CheckInValidationResult {
  ok: boolean;
  pasos: CheckInStepResult[];
  attendance?: AttendanceRecord;
  rejection?: RejectionLog;
  student?: Student;
  course?: Course;
  schedule?: Schedule;
  motivo: string;
  codigoError?: RejectionErrorCode;
}
