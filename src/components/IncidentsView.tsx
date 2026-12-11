import { useMemo, useState, type FormEvent } from 'react';
import { Check, Plus, X } from 'lucide-react';
import type {
  Course,
  IncidentRecord,
  IncidentStatus,
  IncidentType,
  RejectionLog,
  Student,
} from '../types/sca';

interface IncidentsViewProps {
  incidents: IncidentRecord[];
  rejectionLogs: RejectionLog[];
  students: Student[];
  courses: Course[];
  onResolveIncident: (
    id: string,
    estado: 'Aprobada' | 'Rechazada',
    observacionAdmin?: string
  ) => Promise<void>;
  onCreateIncident: (payload: {
    matricula: string;
    codigoAsignatura: string;
    fechaAusencia: string;
    tipo: IncidentType;
    motivo: string;
  }) => Promise<void>;
}

export function IncidentsView({
  incidents,
  rejectionLogs,
  students,
  courses,
  onResolveIncident,
  onCreateIncident,
}: IncidentsViewProps) {
  const [activeTab, setActiveTab] = useState<'incidents' | 'rejections'>('incidents');
  const [statusFilter, setStatusFilter] = useState<'Todas' | IncidentStatus>('Todas');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);

  // New incident form fields
  const [matricula, setMatricula] = useState(students[0]?.matricula || 'LR-2024-01438');
  const [codigoAsignatura, setCodigoAsignatura] = useState(courses[0]?.codigo || 'ADS-301');
  const [fechaAusencia, setFechaAusencia] = useState(new Date().toISOString().slice(0, 10));
  const [tipo, setTipo] = useState<IncidentType>('Excusa médica');
  const [motivo, setMotivo] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const studentMap = useMemo(() => {
    const m = new Map<string, Student>();
    students.forEach((s) => m.set(s.matricula, s));
    return m;
  }, [students]);

  const filteredIncidents = useMemo(
    () =>
      incidents.filter((item) => statusFilter === 'Todas' || item.estado === statusFilter),
    [incidents, statusFilter]
  );

  const handleResolve = async (id: string, estado: 'Aprobada' | 'Rechazada') => {
    setBusyId(id);
    setActionError(null);
    try {
      await onResolveIncident(id, estado, notesById[id]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo actualizar la incidencia.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!motivo.trim()) return;
    setActionError(null);
    try {
      await onCreateIncident({
        matricula,
        codigoAsignatura,
        fechaAusencia,
        tipo,
        motivo: motivo.trim(),
      });
      setMotivo('');
      setShowNewForm(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al registrar incidencia.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Gestión de Excusas e Incidencias
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Procesamiento de permisos, excusas médicas y auditoría de intentos rechazados.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((prev) => !prev)}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{showNewForm ? 'Cerrar formulario' : 'Registrar incidencia'}</span>
        </button>
      </div>

      {/* Optional New Incident Form */}
      {showNewForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">Nueva excusa o incidencia</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label htmlFor="adm-inc-student" className="block text-xs font-medium text-slate-700 mb-1">
                Estudiante
              </label>
              <select
                id="adm-inc-student"
                value={matricula}
                onChange={(e) => setMatricula(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {students.map((s) => (
                  <option key={s.matricula} value={s.matricula}>
                    {s.nombre} ({s.matricula})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="adm-inc-course" className="block text-xs font-medium text-slate-700 mb-1">
                Asignatura
              </label>
              <select
                id="adm-inc-course"
                value={codigoAsignatura}
                onChange={(e) => setCodigoAsignatura(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {courses.map((c) => (
                  <option key={c.codigo} value={c.codigo}>
                    {c.codigo} — {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="adm-inc-type" className="block text-xs font-medium text-slate-700 mb-1">
                Tipo
              </label>
              <select
                id="adm-inc-type"
                value={tipo}
                onChange={(e) => setTipo(e.target.value as IncidentType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="Excusa médica">Excusa médica</option>
                <option value="Permiso académico">Permiso académico</option>
                <option value="Falla de credencial">Falla de credencial</option>
                <option value="Incidencia general">Incidencia general</option>
              </select>
            </div>
            <div>
              <label htmlFor="adm-inc-date" className="block text-xs font-medium text-slate-700 mb-1">
                Fecha de ausencia
              </label>
              <input
                id="adm-inc-date"
                type="date"
                required
                value={fechaAusencia}
                onChange={(e) => setFechaAusencia(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="adm-inc-motivo" className="block text-xs font-medium text-slate-700 mb-1">
              Motivo
            </label>
            <input
              id="adm-inc-motivo"
              type="text"
              required
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Detalle de la excusa o permiso recibido..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
          >
            Guardar incidencia
          </button>
        </form>
      )}

      {actionError && (
        <div role="alert" className="px-4 py-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl">
          {actionError}
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div role="tablist" className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'incidents'}
            onClick={() => setActiveTab('incidents')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'incidents'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Excusas e Incidencias ({incidents.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rejections'}
            onClick={() => setActiveTab('rejections')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'rejections'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bitácora de Rechazos ({rejectionLogs.length})
          </button>
        </div>

        {activeTab === 'incidents' && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['Todas', 'Pendiente', 'Aprobada', 'Rechazada'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        )}
      </div>

      {activeTab === 'incidents' ? (
        <div className="space-y-3">
          {filteredIncidents.map((inc) => {
            const st = studentMap.get(inc.matricula);
            const isPending = inc.estado === 'Pendiente';
            return (
              <article
                key={inc.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-900 text-sm">
                      {st?.nombre || inc.matricula}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{inc.matricula}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{inc.codigoAsignatura}</span>
                    <span aria-hidden="true">·</span>
                    <span>{inc.tipo}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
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
                  <p className="text-sm text-slate-700">{inc.motivo}</p>
                  <div className="text-xs text-slate-500 tabular-nums">
                    Fecha de ausencia: {inc.fechaAusencia} · Solicitado por {inc.creadoPor}
                    {inc.resueltoPor ? ` · Resuelto por ${inc.resueltoPor}` : ''}
                  </div>
                  {inc.observacionAdmin && (
                    <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded px-3 py-1.5 inline-block mt-1">
                      Nota administrativa: {inc.observacionAdmin}
                    </div>
                  )}
                </div>

                {isPending && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 lg:w-96">
                    <input
                      type="text"
                      aria-label={`Observación para ${inc.id}`}
                      placeholder="Observación opcional..."
                      value={notesById[inc.id] || ''}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [inc.id]: e.target.value }))
                      }
                      className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={busyId === inc.id}
                      onClick={() => handleResolve(inc.id, 'Aprobada')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Aprobar</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === inc.id}
                      onClick={() => handleResolve(inc.id, 'Rechazada')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Rechazar</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}

          {filteredIncidents.length === 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No hay solicitudes con el filtro seleccionado.
            </div>
          )}
        </div>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Fecha y hora</th>
                  <th className="py-2.5 px-4">Identificador</th>
                  <th className="py-2.5 px-4">Método</th>
                  <th className="py-2.5 px-4">Aula</th>
                  <th className="py-2.5 px-4">Código</th>
                  <th className="py-2.5 px-4">Motivo del rechazo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {rejectionLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                      {log.fecha} · {log.hora}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-900">
                      {log.identificadorIngresado}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 capitalize">{log.metodo}</td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700">{log.codigoAula}</td>
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-red-700">
                      {log.codigoError}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700">{log.motivo}</td>
                  </tr>
                ))}
                {rejectionLogs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                      Sin registros en la bitácora de rechazos.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
