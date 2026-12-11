import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import type {
  AttendanceRecord,
  Course,
  Enrollment,
  Student,
  SystemUserPublic,
  Teacher,
} from '../types/sca';

interface TeacherPanelViewProps {
  user: SystemUserPublic;
  courses: Course[];
  teachers: Teacher[];
  students: Student[];
  enrollments: Enrollment[];
  attendances: AttendanceRecord[];
}

export function TeacherPanelView({
  user,
  courses,
  teachers,
  students,
  enrollments,
  attendances,
}: TeacherPanelViewProps) {
  const teacherCourses = useMemo(() => {
    if (user.rol === 'Docente' && user.idDocente) {
      const own = courses.filter((c) => c.idDocente === user.idDocente);
      return own.length > 0 ? own : courses;
    }
    return courses;
  }, [courses, user]);

  const [selectedCourseCode, setSelectedCourseCode] = useState<string>(
    teacherCourses[0]?.codigo || courses[0]?.codigo || ''
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [searchQuery, setSearchQuery] = useState<string>('');

  const selectedCourse = useMemo(
    () => courses.find((c) => c.codigo === selectedCourseCode) || teacherCourses[0],
    [courses, teacherCourses, selectedCourseCode]
  );

  const courseTeacher = useMemo(
    () => teachers.find((t) => t.idDocente === selectedCourse?.idDocente),
    [teachers, selectedCourse]
  );

  const rosterRows = useMemo(() => {
    if (!selectedCourse) return [];
    const enrolledStudents = enrollments
      .filter((e) => e.codigoAsignatura === selectedCourse.codigo)
      .map((e) => students.find((s) => s.matricula === e.matricula))
      .filter((s): s is Student => Boolean(s));

    const query = searchQuery.trim().toLowerCase();
    return enrolledStudents
      .filter(
        (s) =>
          !query ||
          s.nombre.toLowerCase().includes(query) ||
          s.matricula.toLowerCase().includes(query)
      )
      .map((student) => {
        const record = attendances.find(
          (a) =>
            a.matricula === student.matricula &&
            a.codigoAsignatura === selectedCourse.codigo &&
            (!selectedDate || a.fecha === selectedDate)
        );
        return {
          student,
          record,
          estado: record?.estado || ('Ausente' as const),
        };
      });
  }, [selectedCourse, enrollments, students, attendances, selectedDate, searchQuery]);

  const metrics = useMemo(() => {
    const total = rosterRows.length;
    const presentes = rosterRows.filter((r) => r.estado === 'Presente').length;
    const tardanzas = rosterRows.filter((r) => r.estado === 'Tardanza').length;
    const justificadas = rosterRows.filter((r) => r.estado === 'Justificada').length;
    const ausentes = rosterRows.filter((r) => r.estado === 'Ausente').length;
    const pct = total > 0 ? Math.round(((presentes + tardanzas + justificadas) / total) * 100) : 0;
    return { total, presentes, tardanzas, justificadas, ausentes, pct };
  }, [rosterRows]);

  const handleExportCsv = () => {
    if (!selectedCourse) return;
    const headers = ['Matrícula', 'Estudiante', 'Carrera', 'Asignatura', 'Fecha', 'Hora', 'Método', 'Estado'];
    const rows = rosterRows.map((r) => [
      r.student.matricula,
      `"${r.student.nombre}"`,
      `"${r.student.carrera}"`,
      selectedCourse.codigo,
      r.record?.fecha || selectedDate || '-',
      r.record?.hora || '-',
      r.record?.metodo || '-',
      r.estado,
    ]);
    const csv = [headers.join(','), ...rows.map((line) => line.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asistencia-${selectedCourse.codigo}-${selectedDate || 'todas'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Supervisión Docente en Tiempo Real
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Listado de asistencia por asignatura, control de puntualidad y exportación de nómina.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Exportar lista CSV</span>
        </button>
      </div>

      {/* Filters */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label htmlFor="teacher-course" className="block text-xs font-medium text-slate-600 mb-1.5">
            Asignatura
          </label>
          <select
            id="teacher-course"
            value={selectedCourseCode}
            onChange={(e) => setSelectedCourseCode(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
          >
            {teacherCourses.map((c) => (
              <option key={c.codigo} value={c.codigo}>
                {c.codigo} — {c.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="teacher-date" className="block text-xs font-medium text-slate-600 mb-1.5">
            Fecha (vacío para todas)
          </label>
          <div className="flex gap-2">
            <input
              id="teacher-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
            />
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate('')}
                className="px-2.5 py-2 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Todas
              </button>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="teacher-search" className="block text-xs font-medium text-slate-600 mb-1.5">
            Buscar estudiante
          </label>
          <input
            id="teacher-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Nombre o matrícula..."
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
          />
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Inscritos', value: metrics.total, tone: 'text-slate-900' },
          { label: 'Presentes', value: metrics.presentes, tone: 'text-emerald-700' },
          { label: 'Tardanzas', value: metrics.tardanzas, tone: 'text-amber-700' },
          { label: 'Justificadas', value: metrics.justificadas, tone: 'text-blue-700' },
          { label: 'Asistencia total', value: `${metrics.pct}%`, tone: 'text-slate-900' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">{kpi.label}</div>
            <div className={`text-2xl font-semibold tabular-nums mt-1 ${kpi.tone}`}>
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Roster Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {selectedCourse?.codigo} — {selectedCourse?.nombre}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Docente: {courseTeacher?.nombre || 'Asignado'} · {selectedCourse?.carrera}
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            Ausentes sin registro: {metrics.ausentes}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Matrícula</th>
                <th className="py-2.5 px-4">Estudiante</th>
                <th className="py-2.5 px-4">Carrera</th>
                <th className="py-2.5 px-4">Aula</th>
                <th className="py-2.5 px-4">Hora</th>
                <th className="py-2.5 px-4">Método</th>
                <th className="py-2.5 px-4">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {rosterRows.map(({ student, record, estado }) => (
                <tr key={student.matricula} className="hover:bg-slate-50/80">
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-700">
                    {student.matricula}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{student.nombre}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">{student.carrera}</td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                    {record?.codigoAula || '—'}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600">
                    {record ? `${record.fecha} · ${record.hora}` : '—'}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-600 capitalize">
                    {record?.metodo || '—'}
                  </td>
                  <td className="py-2.5 px-4 text-xs font-semibold">
                    <span
                      className={
                        estado === 'Presente'
                          ? 'text-emerald-700'
                          : estado === 'Tardanza'
                          ? 'text-amber-700'
                          : estado === 'Justificada'
                          ? 'text-blue-700'
                          : 'text-red-700'
                      }
                    >
                      {estado}
                    </span>
                  </td>
                </tr>
              ))}
              {rosterRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm text-slate-500">
                    No hay estudiantes inscritos que coincidan con el filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
