import { useState, type FormEvent } from 'react';
import { Database, Download, HardDriveDownload, Shield, UserPlus } from 'lucide-react';
import type {
  BackupSnapshot,
  Classroom,
  Course,
  Credential,
  DayOfWeek,
  Enrollment,
  Schedule,
  Student,
  SystemUserPublic,
  Teacher,
  UserRole,
} from '../types/sca';
import { getStoredToken } from '../services/api';

interface AdminViewProps {
  students: Student[];
  credentials: Credential[];
  teachers: Teacher[];
  classrooms: Classroom[];
  courses: Course[];
  schedules: Schedule[];
  enrollments: Enrollment[];
  users: SystemUserPublic[];
  backups: BackupSnapshot[];
  onCreateStudent: (payload: Student) => Promise<void>;
  onToggleCredential: (id: string) => Promise<void>;
  onCreateCourse: (payload: Course) => Promise<void>;
  onCreateSchedule: (payload: Omit<Schedule, 'id'>) => Promise<void>;
  onCreateEnrollment: (matricula: string, codigoAsignatura: string) => Promise<void>;
  onCreateUser: (payload: {
    username: string;
    nombre: string;
    rol: UserRole;
    password: string;
    matricula?: string;
  }) => Promise<void>;
  onToggleUser: (id: string) => Promise<void>;
  onCreateBackup: () => Promise<void>;
}

export function AdminView({
  students,
  credentials,
  teachers,
  classrooms,
  courses,
  schedules,
  enrollments,
  users,
  backups,
  onCreateStudent,
  onToggleCredential,
  onCreateCourse,
  onCreateSchedule,
  onCreateEnrollment,
  onCreateUser,
  onToggleUser,
  onCreateBackup,
}: AdminViewProps) {
  const [tab, setTab] = useState<'students' | 'academics' | 'users' | 'backups'>('students');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Student form state
  const [stMat, setStMat] = useState('');
  const [stName, setStName] = useState('');
  const [stCareer, setStCareer] = useState('Ingeniería en Sistemas');
  const [stFaculty, setStFaculty] = useState('Ingeniería y Tecnología');

  // Course / Schedule / Enrollment state
  const [cCode, setCCode] = useState('');
  const [cName, setCName] = useState('');
  const [cTeacher, setCTeacher] = useState(teachers[0]?.idDocente || 'DOC-101');
  const [schCourse, setSchCourse] = useState(courses[0]?.codigo || 'ADS-301');
  const [schAula, setSchAula] = useState(classrooms[0]?.codigo || 'A-201');
  const [schDay, setSchDay] = useState<DayOfWeek>('Viernes');
  const [schStart, setSchStart] = useState('14:00');
  const [schEnd, setSchEnd] = useState('16:00');
  const [enrMat, setEnrMat] = useState(students[0]?.matricula || '');
  const [enrCourse, setEnrCourse] = useState(courses[0]?.codigo || '');

  // User form state
  const [uUsername, setUUsername] = useState('');
  const [uName, setUName] = useState('');
  const [uRole, setURole] = useState<UserRole>('Docente');
  const [uPassword, setUPassword] = useState('');

  const notify = (ok: boolean, text: string) => {
    setFeedback({ ok, text });
  };

  const handleAddStudent = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await onCreateStudent({
        matricula: stMat.trim().toUpperCase(),
        nombre: stName.trim(),
        carrera: stCareer.trim(),
        facultad: stFaculty.trim(),
        email: `${stMat.trim().toLowerCase()}@sca.edu`,
      });
      setStMat('');
      setStName('');
      notify(true, 'Estudiante registrado con carnet digital y plantilla biométrica activa.');
    } catch (err) {
      notify(false, err instanceof Error ? err.message : 'Error al registrar estudiante.');
    }
  };

  const handleAddCourse = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await onCreateCourse({
        codigo: cCode.trim().toUpperCase(),
        nombre: cName.trim(),
        creditos: 4,
        idDocente: cTeacher,
        carrera: 'Ingeniería en Sistemas',
        facultad: 'Ingeniería y Tecnología',
      });
      setCCode('');
      setCName('');
      notify(true, 'Asignatura creada en el catálogo.');
    } catch (err) {
      notify(false, err instanceof Error ? err.message : 'Error al crear asignatura.');
    }
  };

  const handleAddSchedule = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await onCreateSchedule({
        codigoAsignatura: schCourse,
        codigoAula: schAula,
        dia: schDay,
        horaInicio: schStart,
        horaFin: schEnd,
        toleranciaMinutos: 15,
      });
      notify(true, 'Horario asignado correctamente.');
    } catch (err) {
      notify(false, err instanceof Error ? err.message : 'Error al crear horario.');
    }
  };

  const handleAddEnrollment = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await onCreateEnrollment(enrMat, enrCourse);
      notify(true, 'Inscripción registrada.');
    } catch (err) {
      notify(false, err instanceof Error ? err.message : 'Error al inscribir estudiante.');
    }
  };

  const handleAddUser = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await onCreateUser({
        username: uUsername.trim(),
        nombre: uName.trim(),
        rol: uRole,
        password: uPassword,
      });
      setUUsername('');
      setUName('');
      setUPassword('');
      notify(true, 'Usuario creado con contraseña cifrada (hash scrypt).');
    } catch (err) {
      notify(false, err instanceof Error ? err.message : 'Error al crear usuario.');
    }
  };

  const handleBackupNow = async () => {
    try {
      await onCreateBackup();
      notify(true, 'Copia de seguridad verificada y almacenada correctamente.');
    } catch (err) {
      notify(false, err instanceof Error ? err.message : 'Error al generar copia de seguridad.');
    }
  };

  const handleDownloadBackup = async (id: string) => {
    const token = getStoredToken();
    const res = await fetch(`/api/admin/backups/${id}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sca-backup-${id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Administración y Seguridad del Sistema
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Gestión de estudiantes, credenciales digitales, asignaturas, horarios, usuarios con hash y
          respaldos de base de datos.
        </p>
      </div>

      {/* Sub-navigation tabs */}
      <div role="tablist" className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        {[
          { id: 'students', label: 'Estudiantes y Credenciales' },
          { id: 'academics', label: 'Asignaturas y Horarios' },
          { id: 'users', label: 'Usuarios y Roles' },
          { id: 'backups', label: 'Copias de Seguridad' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === item.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 text-sm rounded-xl border ${
            feedback.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {tab === 'students' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddStudent}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold text-slate-900">
              Registrar nuevo estudiante y emitir credenciales digitales
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label htmlFor="st-mat" className="block text-xs font-medium text-slate-700 mb-1">
                  Matrícula
                </label>
                <input
                  id="st-mat"
                  type="text"
                  required
                  value={stMat}
                  onChange={(e) => setStMat(e.target.value)}
                  placeholder="LR-2026-00120"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="st-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Nombre completo
                </label>
                <input
                  id="st-name"
                  type="text"
                  required
                  value={stName}
                  onChange={(e) => setStName(e.target.value)}
                  placeholder="Ej. Valeria Morales"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="st-career" className="block text-xs font-medium text-slate-700 mb-1">
                  Carrera
                </label>
                <input
                  id="st-career"
                  type="text"
                  required
                  value={stCareer}
                  onChange={(e) => setStCareer(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="st-faculty" className="block text-xs font-medium text-slate-700 mb-1">
                  Facultad
                </label>
                <input
                  id="st-faculty"
                  type="text"
                  required
                  value={stFaculty}
                  onChange={(e) => setStFaculty(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              Crear estudiante y credenciales
            </button>
          </form>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Credenciales digitales emitidas ({credentials.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Matrícula</th>
                    <th className="py-2.5 px-4">Tipo</th>
                    <th className="py-2.5 px-4">Código</th>
                    <th className="py-2.5 px-4">Estado</th>
                    <th className="py-2.5 px-4 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {credentials.map((cred) => (
                    <tr key={cred.id}>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-900">
                        {cred.matricula}
                      </td>
                      <td className="py-2.5 px-4 text-xs capitalize text-slate-700">{cred.tipo}</td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{cred.codigo}</td>
                      <td className="py-2.5 px-4 text-xs font-medium">
                        <span className={cred.activa ? 'text-emerald-700' : 'text-red-700'}>
                          {cred.activa ? 'Activa' : 'Inactiva'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onToggleCredential(cred.id)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                        >
                          {cred.activa ? 'Desactivar' : 'Activar'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'academics' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-6">
            <form
              onSubmit={handleAddCourse}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5"
            >
              <h2 className="text-sm font-semibold text-slate-900">Nueva asignatura</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="c-code" className="block text-xs font-medium text-slate-700 mb-1">
                    Código
                  </label>
                  <input
                    id="c-code"
                    type="text"
                    required
                    value={cCode}
                    onChange={(e) => setCCode(e.target.value)}
                    placeholder="ARQ-305"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="c-teacher" className="block text-xs font-medium text-slate-700 mb-1">
                    Docente
                  </label>
                  <select
                    id="c-teacher"
                    value={cTeacher}
                    onChange={(e) => setCTeacher(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    {teachers.map((t) => (
                      <option key={t.idDocente} value={t.idDocente}>
                        {t.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="c-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Nombre de la asignatura
                </label>
                <input
                  id="c-name"
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="Arquitectura de Software"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                Agregar asignatura
              </button>
            </form>

            <form
              onSubmit={handleAddSchedule}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5"
            >
              <h2 className="text-sm font-semibold text-slate-900">Asignar horario y aula</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sch-c" className="block text-xs font-medium text-slate-700 mb-1">
                    Asignatura
                  </label>
                  <select
                    id="sch-c"
                    value={schCourse}
                    onChange={(e) => setSchCourse(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    {courses.map((c) => (
                      <option key={c.codigo} value={c.codigo}>
                        {c.codigo}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sch-a" className="block text-xs font-medium text-slate-700 mb-1">
                    Aula
                  </label>
                  <select
                    id="sch-a"
                    value={schAula}
                    onChange={(e) => setSchAula(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    {classrooms.map((a) => (
                      <option key={a.codigo} value={a.codigo}>
                        {a.codigo}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="sch-d" className="block text-xs font-medium text-slate-700 mb-1">
                    Día
                  </label>
                  <select
                    id="sch-d"
                    value={schDay}
                    onChange={(e) => setSchDay(e.target.value as DayOfWeek)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    {(['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as DayOfWeek[]).map(
                      (d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label htmlFor="sch-s" className="block text-xs font-medium text-slate-700 mb-1">
                    Inicio
                  </label>
                  <input
                    id="sch-s"
                    type="time"
                    value={schStart}
                    onChange={(e) => setSchStart(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="sch-e" className="block text-xs font-medium text-slate-700 mb-1">
                    Fin
                  </label>
                  <input
                    id="sch-e"
                    type="time"
                    value={schEnd}
                    onChange={(e) => setSchEnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                Guardar horario
              </button>
            </form>

            <form
              onSubmit={handleAddEnrollment}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5"
            >
              <h2 className="text-sm font-semibold text-slate-900">Inscribir estudiante</h2>
              <div className="grid grid-cols-2 gap-3">
                <select
                  aria-label="Estudiante a inscribir"
                  value={enrMat}
                  onChange={(e) => setEnrMat(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  {students.map((s) => (
                    <option key={s.matricula} value={s.matricula}>
                      {s.matricula} · {s.nombre}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Asignatura a inscribir"
                  value={enrCourse}
                  onChange={(e) => setEnrCourse(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  {courses.map((c) => (
                    <option key={c.codigo} value={c.codigo}>
                      {c.codigo} — {c.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                Confirmar inscripción ({enrollments.length} activas)
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Horarios y aulas configuradas ({schedules.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Asignatura</th>
                    <th className="py-2.5 px-4">Aula</th>
                    <th className="py-2.5 px-4">Día</th>
                    <th className="py-2.5 px-4">Horario</th>
                    <th className="py-2.5 px-4 text-right">Tolerancia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {schedules.map((sch) => (
                    <tr key={sch.id}>
                      <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-900">
                        {sch.codigoAsignatura}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-700">
                        {sch.codigoAula}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700">{sch.dia}</td>
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-700">
                        {sch.horaInicio} – {sch.horaFin}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-500">
                        {sch.toleranciaMinutos} min
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddUser}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">
                Crear usuario con contraseña cifrada (scrypt + salt)
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label htmlFor="u-user" className="block text-xs font-medium text-slate-700 mb-1">
                  Usuario
                </label>
                <input
                  id="u-user"
                  type="text"
                  required
                  value={uUsername}
                  onChange={(e) => setUUsername(e.target.value)}
                  placeholder="ej. laura.docente"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="u-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Nombre completo
                </label>
                <input
                  id="u-name"
                  type="text"
                  required
                  value={uName}
                  onChange={(e) => setUName(e.target.value)}
                  placeholder="Ing. Laura Jiménez"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="u-role" className="block text-xs font-medium text-slate-700 mb-1">
                  Rol
                </label>
                <select
                  id="u-role"
                  value={uRole}
                  onChange={(e) => setURole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="Estudiante">Estudiante</option>
                  <option value="Docente">Docente</option>
                  <option value="Administrativo">Administrativo</option>
                  <option value="Coordinador">Coordinador</option>
                  <option value="Administrador">Administrador</option>
                </select>
              </div>
              <div>
                <label htmlFor="u-pass" className="block text-xs font-medium text-slate-700 mb-1">
                  Contraseña inicial
                </label>
                <input
                  id="u-pass"
                  type="password"
                  required
                  minLength={4}
                  value={uPassword}
                  onChange={(e) => setUPassword(e.target.value)}
                  placeholder="Mín. 4 caracteres"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              Registrar usuario seguro
            </button>
          </form>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
              <Shield className="w-4 h-4 text-slate-600" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">
                Cuentas y permisos por rol ({users.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Usuario</th>
                    <th className="py-2.5 px-4">Nombre</th>
                    <th className="py-2.5 px-4">Rol asignado</th>
                    <th className="py-2.5 px-4">Estado</th>
                    <th className="py-2.5 px-4 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-900">{u.username}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{u.nombre}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-700">{u.rol}</td>
                      <td className="py-2.5 px-4 text-xs font-medium">
                        <span className={u.activo ? 'text-emerald-700' : 'text-red-700'}>
                          {u.activo ? 'Activo' : 'Suspendido'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onToggleUser(u.id)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                        >
                          {u.activo ? 'Suspender' : 'Reactivar'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'backups' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Database className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Copias de seguridad automáticas y manuales
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  El servidor genera respaldos periódicos de la base de datos cada 30 minutos y
                  permite exportarlos bajo demanda.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleBackupNow}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HardDriveDownload className="w-4 h-4" aria-hidden="true" />
              <span>Generar respaldo ahora</span>
            </button>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">ID Respaldo</th>
                    <th className="py-2.5 px-4">Fecha y hora</th>
                    <th className="py-2.5 px-4">Tipo</th>
                    <th className="py-2.5 px-4 text-right">Registros</th>
                    <th className="py-2.5 px-4 text-right">Tamaño</th>
                    <th className="py-2.5 px-4 text-right">Descarga</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {backups.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-900">{b.id}</td>
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600">
                        {b.fecha} · {b.hora}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700">{b.tipo}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                        {b.registrosTotales}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                        {b.tamanoKb} KB
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDownloadBackup(b.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>JSON</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
