import { useMemo, useState, type FormEvent } from 'react';
import { CreditCard, Fingerprint, Send } from 'lucide-react';
import type {
  AttendanceRecord,
  Course,
  Credential,
  Enrollment,
  IncidentRecord,
  IncidentType,
  Student,
  SystemUserPublic,
} from '../types/sca';

interface StudentPortalViewProps {
  user: SystemUserPublic;
  students: Student[];
  credentials: Credential[];
  courses: Course[];
  enrollments: Enrollment[];
  attendances: AttendanceRecord[];
  incidents: IncidentRecord[];
  onCreateIncident: (payload: {
    matricula: string;
    codigoAsignatura: string;
    fechaAusencia: string;
    tipo: IncidentType;
    motivo: string;
  }) => Promise<void>;
}

export function StudentPortalView({
  user,
  students,
  credentials,
  courses,
  enrollments,
  attendances,
  incidents,
  onCreateIncident,
}: StudentPortalViewProps) {
  const [selectedMatricula, setSelectedMatricula] = useState<string>(
    user.matricula || students[0]?.matricula || 'LR-2024-01438'
  );

  const student = useMemo(
    () => students.find((s) => s.matricula === selectedMatricula) || students[0],
    [students, selectedMatricula]
  );

  const studentCourses = useMemo(() => {
    const enrolledCodes = new Set(
      enrollments.filter((e) => e.matricula === student?.matricula).map((e) => e.codigoAsignatura)
    );
    return courses.filter((c) => enrolledCodes.has(c.codigo));
  }, [enrollments, courses, student]);

  const studentCreds = useMemo(
    () => credentials.filter((c) => c.matricula === student?.matricula),
    [credentials, student]
  );

  const studentAttendances = useMemo(
    () => attendances.filter((a) => a.matricula === student?.matricula),
    [attendances, student]
  );

  const studentIncidents = useMemo(
    () => incidents.filter((i) => i.matricula === student?.matricula),
    [incidents, student]
  );

  const [codigoAsignatura, setCodigoAsignatura] = useState<string>(
    studentCourses[0]?.codigo || courses[0]?.codigo || 'ADS-301'
  );
  const [fechaAusencia, setFechaAusencia] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [tipo, setTipo] = useState<IncidentType>('Excusa médica');
  const [motivo, setMotivo] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleIncidentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!student || !motivo.trim()) {
      setFeedback({ ok: false, text: 'Describa el motivo de la excusa o incidencia.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await onCreateIncident({
        matricula: student.matricula,
        codigoAsignatura: codigoAsignatura || studentCourses[0]?.codigo || 'ADS-301',
        fechaAusencia,
        tipo,
        motivo: motivo.trim(),
      });
      setMotivo('');
      setFeedback({
        ok: true,
        text: 'Solicitud enviada a secretaría administrativa para su validación.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'No se pudo enviar la solicitud.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!student) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        No hay perfiles de estudiante configurados.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Mi Portal Estudiantil
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Carnet universitario digital, historial de asistencia y envío de excusas médicas o permisos.
          </p>
        </div>

        {user.rol === 'Administrador' && (
          <div className="w-full sm:w-72">
            <label
              htmlFor="portal-student-select"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Ver perfil del estudiante
            </label>
            <select
              id="portal-student-select"
              value={student.matricula}
              onChange={(e) => setSelectedMatricula(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
            >
              {students.map((s) => (
                <option key={s.matricula} value={s.matricula}>
                  {s.nombre} ({s.matricula})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Digital Student ID Card + Excuse Submission Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Digital University ID Card */}
        <section className="lg:col-span-5 bg-slate-900 text-white rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Carnet Universitario Digital</span>
              <span className="font-mono">{student.matricula}</span>
            </div>

            <div className="mt-6">
              <h2 className="text-xl font-semibold text-white">{student.nombre}</h2>
              <p className="text-sm text-blue-300 mt-1">{student.carrera}</p>
              <p className="text-xs text-slate-400 mt-0.5">{student.facultad}</p>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-800 space-y-2.5">
              {studentCreds.map((cred) => (
                <div
                  key={cred.id}
                  className="flex items-center justify-between text-xs py-1.5"
                >
                  <span className="inline-flex items-center gap-2 text-slate-300">
                    {cred.tipo === 'carnet' ? (
                      <CreditCard className="w-4 h-4 text-blue-400" aria-hidden="true" />
                    ) : (
                      <Fingerprint className="w-4 h-4 text-blue-400" aria-hidden="true" />
                    )}
                    <span className="font-mono">{cred.codigo}</span>
                  </span>
                  <span className={cred.activa ? 'text-emerald-400 font-medium' : 'text-red-400 font-medium'}>
                    {cred.activa ? 'Activa' : 'Inactiva'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>Asignaturas inscritas: {studentCourses.length}</span>
            <span className="tabular-nums">Asistencias: {studentAttendances.length}</span>
          </div>
        </section>

        {/* Submit Excuse / Incident (RF-05) */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Reportar excusa médica o permiso
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Las solicitudes aprobadas por el área administrativa justifican automáticamente la sesión
            correspondiente.
          </p>

          <form onSubmit={handleIncidentSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label
                  htmlFor="inc-course"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Asignatura
                </label>
                <select
                  id="inc-course"
                  value={codigoAsignatura}
                  onChange={(e) => setCodigoAsignatura(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
                >
                  {(studentCourses.length > 0 ? studentCourses : courses).map((c) => (
                    <option key={c.codigo} value={c.codigo}>
                      {c.codigo} — {c.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="inc-type"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Tipo de solicitud
                </label>
                <select
                  id="inc-type"
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as IncidentType)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
                >
                  <option value="Excusa médica">Excusa médica</option>
                  <option value="Permiso académico">Permiso académico</option>
                  <option value="Falla de credencial">Falla de credencial</option>
                  <option value="Incidencia general">Incidencia general</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="inc-date"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Fecha de ausencia
                </label>
                <input
                  id="inc-date"
                  type="date"
                  required
                  value={fechaAusencia}
                  onChange={(e) => setFechaAusencia(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="inc-reason"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Motivo y detalle de respaldo
              </label>
              <textarea
                id="inc-reason"
                rows={3}
                required
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Describe el motivo de la ausencia o incidencia..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {feedback && (
              <div
                role="status"
                className={`px-3.5 py-2.5 text-sm rounded-lg border ${
                  feedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>{submitting ? 'Enviando...' : 'Enviar solicitud'}</span>
            </button>
          </form>
        </section>
      </div>

      {/* Personal History & Submitted Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Mi historial de asistencia</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {studentAttendances.length} registros
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Fecha</th>
                  <th className="py-2.5 px-4">Hora</th>
                  <th className="py-2.5 px-4">Asignatura</th>
                  <th className="py-2.5 px-4">Aula</th>
                  <th className="py-2.5 px-4">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {studentAttendances.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums">{a.fecha}</td>
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums">{a.hora}</td>
                    <td className="py-2.5 px-4 font-mono text-xs">{a.codigoAsignatura}</td>
                    <td className="py-2.5 px-4 font-mono text-xs">{a.codigoAula}</td>
                    <td className="py-2.5 px-4 text-xs font-medium">
                      <span
                        className={
                          a.estado === 'Presente'
                            ? 'text-emerald-700'
                            : a.estado === 'Tardanza'
                            ? 'text-amber-700'
                            : 'text-blue-700'
                        }
                      >
                        {a.estado}
                      </span>
                    </td>
                  </tr>
                ))}
                {studentAttendances.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                      No tiene registros de asistencia todavía.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Mis solicitudes y excusas</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {studentIncidents.length}
            </span>
          </div>
          <div className="divide-y divide-slate-200">
            {studentIncidents.map((inc) => (
              <div key={inc.id} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-900">
                    {inc.tipo} · <span className="font-mono">{inc.codigoAsignatura}</span>
                  </span>
                  <span
                    className={`font-medium ${
                      inc.estado === 'Aprobada'
                        ? 'text-emerald-700'
                        : inc.estado === 'Rechazada'
                        ? 'text-red-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {inc.estado}
                  </span>
                </div>
                <p className="text-xs text-slate-600">{inc.motivo}</p>
                <div className="text-xs text-slate-400 font-mono tabular-nums">
                  Fecha ausencia: {inc.fechaAusencia}
                </div>
                {inc.observacionAdmin && (
                  <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 mt-1">
                    Resolución: {inc.observacionAdmin}
                  </div>
                )}
              </div>
            ))}
            {studentIncidents.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-500">
                No ha enviado excusas ni incidencias.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
