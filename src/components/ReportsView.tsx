import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { buildCourseReports } from '../lib/attendanceValidation';
import type { AttendanceRecord, Course, Enrollment, Student } from '../types/sca';

interface ReportsViewProps {
  courses: Course[];
  enrollments: Enrollment[];
  attendances: AttendanceRecord[];
  students: Student[];
}

export function ReportsView({
  courses,
  enrollments,
  attendances,
  students,
}: ReportsViewProps) {
  const [facultad, setFacultad] = useState<string>('Todas');
  const [carrera, setCarrera] = useState<string>('Todas');
  const [codigoAsignatura, setCodigoAsignatura] = useState<string>('Todas');
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');

  const faculties = useMemo(
    () => ['Todas', ...Array.from(new Set(courses.map((c) => c.facultad)))],
    [courses]
  );

  const careers = useMemo(
    () => [
      'Todas',
      ...Array.from(
        new Set(
          courses
            .filter((c) => facultad === 'Todas' || c.facultad === facultad)
            .map((c) => c.carrera)
        )
      ),
    ],
    [courses, facultad]
  );

  const report = useMemo(
    () =>
      buildCourseReports(
        { courses, enrollments, attendances, students },
        { facultad, carrera, codigoAsignatura, fechaDesde, fechaHasta }
      ),
    [courses, enrollments, attendances, students, facultad, carrera, codigoAsignatura, fechaDesde, fechaHasta]
  );

  const handleExportReport = () => {
    const headers = [
      'Código',
      'Asignatura',
      'Carrera',
      'Facultad',
      'Inscritos',
      'Presentes',
      'Tardanzas',
      'Justificadas',
      'Total Registros',
      '% Cobertura',
    ];
    const rows = report.porAsignatura.map((r) => [
      r.codigoAsignatura,
      `"${r.nombreAsignatura}"`,
      `"${r.carrera}"`,
      `"${r.facultad}"`,
      r.inscritos,
      r.presentes,
      r.tardanzas,
      r.justificadas,
      r.totalRegistros,
      `${r.tasaAsistenciaPct}%`,
    ]);
    const csv = [headers.join(','), ...rows.map((l) => l.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-asistencia-sca.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Reportes y Analítica Académica
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Estadísticas globales de asistencia, puntualidad y ausentismo por asignatura, carrera y
            facultad.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportReport}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Exportar reporte CSV</span>
        </button>
      </div>

      {/* Filters Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div>
          <label htmlFor="rep-facultad" className="block text-xs font-medium text-slate-600 mb-1">
            Facultad
          </label>
          <select
            id="rep-facultad"
            value={facultad}
            onChange={(e) => {
              setFacultad(e.target.value);
              setCarrera('Todas');
            }}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            {faculties.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="rep-carrera" className="block text-xs font-medium text-slate-600 mb-1">
            Carrera
          </label>
          <select
            id="rep-carrera"
            value={carrera}
            onChange={(e) => setCarrera(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            {careers.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="rep-course" className="block text-xs font-medium text-slate-600 mb-1">
            Asignatura
          </label>
          <select
            id="rep-course"
            value={codigoAsignatura}
            onChange={(e) => setCodigoAsignatura(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="Todas">Todas</option>
            {courses.map((c) => (
              <option key={c.codigo} value={c.codigo}>
                {c.codigo} — {c.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="rep-desde" className="block text-xs font-medium text-slate-600 mb-1">
            Desde
          </label>
          <input
            id="rep-desde"
            type="date"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          />
        </div>

        <div>
          <label htmlFor="rep-hasta" className="block text-xs font-medium text-slate-600 mb-1">
            Hasta
          </label>
          <input
            id="rep-hasta"
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          />
        </div>
      </section>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Estudiantes activos', value: report.resumen.totalEstudiantes, tone: 'text-slate-900' },
          { label: 'Registros filtrados', value: report.resumen.totalRegistros, tone: 'text-slate-900' },
          { label: 'Presentes', value: report.resumen.presentes, tone: 'text-emerald-700' },
          { label: 'Tardanzas', value: report.resumen.tardanzas, tone: 'text-amber-700' },
          { label: 'Cobertura global', value: `${report.resumen.tasaGlobalPct}%`, tone: 'text-blue-700' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">{kpi.label}</div>
            <div className={`text-2xl font-semibold tabular-nums mt-1 ${kpi.tone}`}>
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Visual Distribution Chart + Detailed Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Cobertura de asistencia por asignatura
          </h2>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
              Presentes
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
              Tardanzas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" aria-hidden="true" />
              Justificadas
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {report.porAsignatura.map((row) => {
            const denominator = Math.max(row.inscritos, row.totalRegistros, 1);
            const presW = (row.presentes / denominator) * 100;
            const tardW = (row.tardanzas / denominator) * 100;
            const justW = (row.justificadas / denominator) * 100;

            return (
              <div key={row.codigoAsignatura} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-900">
                    <span className="font-mono text-slate-600 mr-2">{row.codigoAsignatura}</span>
                    {row.nombreAsignatura}
                    <span className="text-slate-400 ml-2">· {row.carrera}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {row.totalRegistros}/{row.inscritos} ({row.tasaAsistenciaPct}%)
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-md overflow-hidden flex">
                  {presW > 0 && (
                    <div
                      style={{ width: `${presW}%` }}
                      className="h-full bg-emerald-600"
                      title={`Presentes: ${row.presentes}`}
                    />
                  )}
                  {tardW > 0 && (
                    <div
                      style={{ width: `${tardW}%` }}
                      className="h-full bg-amber-500"
                      title={`Tardanzas: ${row.tardanzas}`}
                    />
                  )}
                  {justW > 0 && (
                    <div
                      style={{ width: `${justW}%` }}
                      className="h-full bg-blue-600"
                      title={`Justificadas: ${row.justificadas}`}
                    />
                  )}
                </div>
              </div>
            );
          })}
          {report.porAsignatura.length === 0 && (
            <p className="text-sm text-slate-500 py-4 text-center">
              No hay asignaturas que coincidan con los filtros seleccionados.
            </p>
          )}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Código</th>
                <th className="py-2.5 px-4">Asignatura</th>
                <th className="py-2.5 px-4">Carrera / Facultad</th>
                <th className="py-2.5 px-4 text-right">Inscritos</th>
                <th className="py-2.5 px-4 text-right">Presentes</th>
                <th className="py-2.5 px-4 text-right">Tardanzas</th>
                <th className="py-2.5 px-4 text-right">Justificadas</th>
                <th className="py-2.5 px-4 text-right">Cobertura</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {report.porAsignatura.map((row) => (
                <tr key={row.codigoAsignatura} className="hover:bg-slate-50/80">
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-800">
                    {row.codigoAsignatura}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">
                    {row.nombreAsignatura}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">
                    {row.carrera} · {row.facultad}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                    {row.inscritos}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-emerald-700 font-medium">
                    {row.presentes}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-amber-700 font-medium">
                    {row.tardanzas}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-blue-700 font-medium">
                    {row.justificadas}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900">
                    {row.tasaAsistenciaPct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
