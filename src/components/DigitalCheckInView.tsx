import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Fingerprint,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import type {
  AttendanceRecord,
  CheckInValidationResult,
  Classroom,
  Course,
  CredentialType,
  DayOfWeek,
  RejectionLog,
  Schedule,
  Student,
  SystemUserPublic,
} from '../types/sca';
import { getSpanishDayOfWeek } from '../lib/attendanceValidation';
import { playFeedbackTone } from '../utils/sound';

interface DigitalCheckInViewProps {
  user: SystemUserPublic;
  students: Student[];
  courses: Course[];
  classrooms: Classroom[];
  schedules: Schedule[];
  attendances: AttendanceRecord[];
  rejectionLogs: RejectionLog[];
  onSubmitCheckIn: (payload: {
    identificador: string;
    metodo: CredentialType;
    codigoAula: string;
    dia: DayOfWeek;
    fecha: string;
    horaActual: string;
    horaConSegundos: string;
  }) => Promise<CheckInValidationResult>;
}

export function DigitalCheckInView({
  user,
  students,
  courses,
  classrooms,
  schedules,
  attendances,
  rejectionLogs,
  onSubmitCheckIn,
}: DigitalCheckInViewProps) {
  const defaultSchedule = schedules.find((s) => s.id === 'HOR-03') || schedules[0];

  const [selectedScheduleId, setSelectedScheduleId] = useState<string>(defaultSchedule?.id || '');
  const [customClockMode, setCustomClockMode] = useState<'session' | 'live' | 'late' | 'offhours'>(
    'session'
  );
  const [selectedAula, setSelectedAula] = useState<string>(defaultSchedule?.codigoAula || 'A-201');
  const [metodo, setMetodo] = useState<CredentialType>('carnet');
  const [identificador, setIdentificador] = useState<string>(
    user.matricula || 'LR-2024-02276'
  );
  const [selectedBioMatricula, setSelectedBioMatricula] = useState<string>(
    user.matricula || 'LR-2024-02276'
  );
  const [submitting, setSubmitting] = useState(false);
  const [biometricScanning, setBiometricScanning] = useState(false);
  const [muted, setMuted] = useState(false);
  const [lastResult, setLastResult] = useState<CheckInValidationResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const activeSchedule = useMemo(
    () => schedules.find((s) => s.id === selectedScheduleId) || schedules[0],
    [schedules, selectedScheduleId]
  );

  const activeCourse = useMemo(
    () => courses.find((c) => c.codigo === activeSchedule?.codigoAsignatura),
    [courses, activeSchedule]
  );

  const studentByMatricula = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((s) => map.set(s.matricula, s));
    return map;
  }, [students]);

  const courseByCode = useMemo(() => {
    const map = new Map<string, Course>();
    courses.forEach((c) => map.set(c.codigo, c));
    return map;
  }, [courses]);

  const handleScheduleChange = (scheduleId: string) => {
    setSelectedScheduleId(scheduleId);
    const found = schedules.find((s) => s.id === scheduleId);
    if (found) {
      setSelectedAula(found.codigoAula);
    }
  };

  const resolveClockContext = () => {
    const now = new Date();
    const fecha = now.toISOString().slice(0, 10);

    if (customClockMode === 'live') {
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const ss = String(now.getSeconds()).padStart(2, '0');
      return {
        dia: getSpanishDayOfWeek(now),
        fecha,
        horaActual: `${hh}:${mm}`,
        horaConSegundos: `${hh}:${mm}:${ss}`,
      };
    }

    if (customClockMode === 'offhours') {
      return {
        dia: activeSchedule?.dia || 'Jueves',
        fecha,
        horaActual: '23:45',
        horaConSegundos: '23:45:00',
      };
    }

    if (customClockMode === 'late' && activeSchedule) {
      const [hStr, mStr] = activeSchedule.horaInicio.split(':');
      const totalMin = Number(hStr) * 60 + Number(mStr) + activeSchedule.toleranciaMinutos + 8;
      const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
      const mm = String(totalMin % 60).padStart(2, '0');
      return {
        dia: activeSchedule.dia,
        fecha,
        horaActual: `${hh}:${mm}`,
        horaConSegundos: `${hh}:${mm}:18`,
      };
    }

    // Default 'session': within first 5 minutes of the selected scheduled session
    if (activeSchedule) {
      const [hStr, mStr] = activeSchedule.horaInicio.split(':');
      const totalMin = Number(hStr) * 60 + Number(mStr) + 5;
      const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
      const mm = String(totalMin % 60).padStart(2, '0');
      return {
        dia: activeSchedule.dia,
        fecha,
        horaActual: `${hh}:${mm}`,
        horaConSegundos: `${hh}:${mm}:05`,
      };
    }

    return {
      dia: getSpanishDayOfWeek(now),
      fecha,
      horaActual: '18:05',
      horaConSegundos: '18:05:00',
    };
  };

  const executeValidation = async (idToValidate: string, methodToUse: CredentialType) => {
    if (!idToValidate.trim()) {
      setFormError('Ingrese una matrícula o seleccione un perfil biométrico antes de validar.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const clock = resolveClockContext();
      const result = await onSubmitCheckIn({
        identificador: idToValidate.trim(),
        metodo: methodToUse,
        codigoAula: selectedAula,
        ...clock,
      });
      setLastResult(result);
      playFeedbackTone(result.ok, muted);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error de comunicación con el servidor.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCarnetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await executeValidation(identificador, 'carnet');
  };

  const handleBiometricVerify = async (bioIdOverride?: string) => {
    const target = bioIdOverride || selectedBioMatricula;
    setBiometricScanning(true);
    await new Promise((r) => setTimeout(r, 320));
    setBiometricScanning(false);
    await executeValidation(target, 'huella');
  };

  const clockContextPreview = resolveClockContext();

  return (
    <div className="space-y-8">
      {/* Header & Session Context Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
            Estación de Registro Digital
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Validación digital en tiempo real mediante carnet institucional o verificación biométrica
            sin hardware externo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMuted((prev) => !prev)}
          aria-label={muted ? 'Activar sonido de confirmación' : 'Silenciar sonido de confirmación'}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg self-start lg:self-auto whitespace-nowrap shrink-0 cursor-pointer"
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-slate-500" aria-hidden="true" />
          ) : (
            <Volume2 className="w-4 h-4 text-blue-700" aria-hidden="true" />
          )}
          <span>{muted ? 'Audio silenciado' : 'Audio activo'}</span>
        </button>
      </div>

      {/* Session & Classroom Selector Strip */}
      <section
        aria-label="Contexto de clase y aula"
        className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-4"
      >
        <div className="md:col-span-5">
          <label htmlFor="session-select" className="block text-xs font-medium text-slate-600 mb-1.5">
            Sesión de clase programada
          </label>
          <select
            id="session-select"
            value={selectedScheduleId}
            onChange={(e) => handleScheduleChange(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {schedules.map((sch) => {
              const c = courseByCode.get(sch.codigoAsignatura);
              return (
                <option key={sch.id} value={sch.id}>
                  {sch.codigoAsignatura} — {c?.nombre || 'Asignatura'} ({sch.dia} {sch.horaInicio}–
                  {sch.horaFin})
                </option>
              );
            })}
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="aula-select" className="block text-xs font-medium text-slate-600 mb-1.5">
            Aula de registro
          </label>
          <select
            id="aula-select"
            value={selectedAula}
            onChange={(e) => setSelectedAula(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {classrooms.map((a) => (
              <option key={a.codigo} value={a.codigo}>
                {a.codigo} — {a.edificio} (Cap. {a.capacidad})
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-4">
          <label htmlFor="clock-mode-select" className="block text-xs font-medium text-slate-600 mb-1.5">
            Modo de horario de validación
          </label>
          <select
            id="clock-mode-select"
            value={customClockMode}
            onChange={(e) =>
              setCustomClockMode(e.target.value as 'session' | 'live' | 'late' | 'offhours')
            }
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="session">
              En hora de clase ({activeSchedule?.dia} {activeSchedule?.horaInicio})
            </option>
            <option value="late">Con retraso (fuera de tolerancia → Tardanza)</option>
            <option value="offhours">Fuera de horario (23:45 → Rechazo automático)</option>
            <option value="live">Reloj real del sistema</option>
          </select>
        </div>
      </section>

      {/* Main 2-Column Interactive Check-in Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Digital Verification Input */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Método de identificación
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {clockContextPreview.dia} · {clockContextPreview.horaActual} · Aula {selectedAula}
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Modo de verificación"
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={metodo === 'carnet'}
                  onClick={() => setMetodo('carnet')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    metodo === 'carnet'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Carnet Digital</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={metodo === 'huella'}
                  onClick={() => setMetodo('huella')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    metodo === 'huella'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Fingerprint className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Huella Digital</span>
                </button>
              </div>
            </div>

            {metodo === 'carnet' ? (
              <form onSubmit={handleCarnetSubmit} className="mt-6 space-y-5">
                <div>
                  <label
                    htmlFor="carnet-input"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Matrícula o código de carnet digital
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      id="carnet-input"
                      type="text"
                      value={identificador}
                      onChange={(e) => setIdentificador(e.target.value)}
                      placeholder="Ej. LR-2024-02276 o CARNET-02276"
                      className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {submitting ? 'Validando...' : 'Validar y Registrar'}
                    </button>
                  </div>
                </div>

                {formError && (
                  <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {formError}
                  </p>
                )}

                <div className="pt-2">
                  <p className="text-xs font-medium text-slate-500 mb-2.5">
                    Selección rápida de carnet digital (estudiantes y casos de prueba):
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {students.slice(0, 6).map((st) => (
                      <button
                        key={st.matricula}
                        type="button"
                        onClick={() => setIdentificador(st.matricula)}
                        className={`text-left px-3 py-2 border rounded-lg transition-colors cursor-pointer ${
                          identificador.toUpperCase() === st.matricula
                            ? 'border-blue-600 bg-blue-50/50'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="text-xs font-mono font-medium text-slate-900">
                          {st.matricula}
                        </div>
                        <div className="text-xs text-slate-500 truncate">{st.nombre}</div>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setIdentificador('LR-2024-02781')}
                      className="text-left px-3 py-2 border border-slate-200 hover:border-amber-400 rounded-lg transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-mono font-medium text-amber-800">
                        LR-2024-02781
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        Camila Núñez (Credencial inactiva)
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIdentificador('XX-9999-0000')}
                      className="text-left px-3 py-2 border border-slate-200 hover:border-red-400 rounded-lg transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-mono font-medium text-red-700">
                        XX-9999-0000
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        Matrícula inexistente (Probar rechazo)
                      </div>
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <div className="mt-6 space-y-5">
                <div>
                  <label
                    htmlFor="bio-student-select"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Perfil biométrico digital del estudiante
                  </label>
                  <select
                    id="bio-student-select"
                    value={selectedBioMatricula}
                    onChange={(e) => setSelectedBioMatricula(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {students.map((s) => (
                      <option key={s.matricula} value={s.matricula}>
                        {s.nombre} ({s.matricula})
                      </option>
                    ))}
                    <option value="HUELLA-NO-REGISTRADA">
                      Huella no registrada (Prueba de rechazo)
                    </option>
                  </select>
                </div>

                {/* Interactive Digital Fingerprint Sensor Surface */}
                <div className="bg-slate-900 text-white rounded-xl p-6 flex flex-col items-center text-center">
                  <div className="relative w-24 h-24 rounded-full border border-slate-700 bg-slate-800/80 flex items-center justify-center overflow-hidden">
                    <Fingerprint
                      className={`w-12 h-12 transition-colors ${
                        biometricScanning ? 'text-blue-400' : 'text-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                    {biometricScanning && (
                      <div className="absolute inset-x-0 h-1 bg-blue-400/80 animate-scan-beam" />
                    )}
                  </div>

                  <p className="mt-4 text-sm font-medium text-white">
                    {biometricScanning
                      ? 'Verificando plantilla biométrica...'
                      : 'Verificación biométrica digital lista'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 font-mono">
                    {selectedBioMatricula === 'HUELLA-NO-REGISTRADA'
                      ? 'Plantilla sin coincidencia'
                      : `Token asociado · ${selectedBioMatricula}`}
                  </p>

                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      disabled={submitting || biometricScanning}
                      onClick={() => handleBiometricVerify()}
                      className="px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {biometricScanning || submitting
                        ? 'Validando...'
                        : 'Verificar Huella Digital'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Asignatura objetivo:{' '}
              <strong className="font-medium text-slate-700">
                {activeCourse ? `${activeCourse.codigo} · ${activeCourse.nombre}` : 'Sin asignar'}
              </strong>
            </span>
            <span className="tabular-nums">Tolerancia: {activeSchedule?.toleranciaMinutos ?? 15} min</span>
          </div>
        </section>

        {/* Right: 4-Step Validation Pipeline & Result Feedback */}
        <section
          aria-live="polite"
          className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Flujo de validación y respuesta
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Secuencia automática de verificación antes de guardar en la base de datos.
                </p>
              </div>
              {lastResult?.attendance && (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-emerald-700 font-medium whitespace-nowrap shrink-0">
                  <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{lastResult.attendance.tiempoRespuestaMs} ms</span>
                </span>
              )}
            </div>

            {!lastResult ? (
              <div className="mt-6 space-y-3">
                {[
                  { n: 1, title: 'Identificar credencial', desc: 'Verifica carnet (matrícula) o plantilla biométrica digital.' },
                  { n: 2, title: 'Validar asignatura, aula y horario', desc: 'Comprueba que exista clase activa en el aula seleccionada.' },
                  { n: 3, title: 'Comprobar inscripción y duplicados', desc: 'Garantiza un solo registro por estudiante en cada clase.' },
                  { n: 4, title: 'Registrar asistencia o rechazar', desc: 'Guarda fecha, hora, matrícula, asignatura y aula o registra rechazo.' },
                ].map((step) => (
                  <div
                    key={step.n}
                    className="flex items-start gap-3.5 p-3.5 rounded-lg border border-slate-200 bg-slate-50/70"
                  >
                    <span className="w-6 h-6 rounded-md bg-slate-200 text-slate-700 text-xs font-mono font-semibold flex items-center justify-center shrink-0">
                      {step.n}
                    </span>
                    <div>
                      <div className="text-sm font-medium text-slate-900">{step.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{step.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                {/* Outcome Banner */}
                <div
                  role="status"
                  className={`p-4 rounded-xl border ${
                    lastResult.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {lastResult.ok ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold">
                        {lastResult.ok
                          ? `Asistencia confirmada · ${lastResult.attendance?.estado}`
                          : `Registro rechazado · ${lastResult.codigoError}`}
                      </div>
                      <p className="text-sm mt-1 leading-relaxed">{lastResult.motivo}</p>

                      {lastResult.ok && lastResult.attendance && (
                        <dl className="mt-3 pt-3 border-t border-emerald-200/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                          <div>
                            <dt className="text-emerald-700">Matrícula</dt>
                            <dd className="font-mono font-semibold text-emerald-950 mt-0.5">
                              {lastResult.attendance.matricula}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-emerald-700">Asignatura</dt>
                            <dd className="font-mono font-semibold text-emerald-950 mt-0.5">
                              {lastResult.attendance.codigoAsignatura}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-emerald-700">Aula</dt>
                            <dd className="font-mono font-semibold text-emerald-950 mt-0.5">
                              {lastResult.attendance.codigoAula}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-emerald-700">Fecha y hora</dt>
                            <dd className="font-mono font-semibold text-emerald-950 mt-0.5">
                              {lastResult.attendance.hora}
                            </dd>
                          </div>
                        </dl>
                      )}
                    </div>
                  </div>
                </div>

                {/* Step-by-step Trace */}
                <div className="space-y-2.5">
                  {lastResult.pasos.map((step) => (
                    <div
                      key={step.paso}
                      className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 bg-white"
                    >
                      {step.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900">
                          Paso {step.paso}. {step.titulo}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">{step.detalle}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span>Regla: 1 registro por estudiante en cada clase</span>
            <span className="tabular-nums">Tiempo objetivo: respuesta ≤ 3 s</span>
          </div>
        </section>
      </div>

      {/* Live Feeds: Registered Attendances & Rejection Audit Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Registros recientes de asistencia
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              Total: {attendances.length}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Estudiante</th>
                  <th className="py-2.5 px-4">Asignatura</th>
                  <th className="py-2.5 px-4">Aula</th>
                  <th className="py-2.5 px-4">Hora</th>
                  <th className="py-2.5 px-4">Método</th>
                  <th className="py-2.5 px-4">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {attendances.slice(0, 7).map((row) => {
                  const st = studentByMatricula.get(row.matricula);
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{st?.nombre || row.matricula}</div>
                        <div className="text-xs font-mono text-slate-500">{row.matricula}</div>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-700">
                        {row.codigoAsignatura}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-700">
                        {row.codigoAula}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-700">
                        {row.fecha} · {row.hora}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 capitalize">
                        {row.metodo}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium">
                        <span
                          className={
                            row.estado === 'Presente'
                              ? 'text-emerald-700'
                              : row.estado === 'Tardanza'
                              ? 'text-amber-700'
                              : 'text-blue-700'
                          }
                        >
                          {row.estado}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {attendances.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                      Aún no hay registros de asistencia.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Bitácora de rechazos
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {rejectionLogs.length} eventos
            </span>
          </div>
          <div className="divide-y divide-slate-200 max-h-96 overflow-y-auto">
            {rejectionLogs.slice(0, 6).map((rej) => (
              <div key={rej.id} className="px-5 py-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-red-700">
                    {rej.codigoError}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {rej.fecha} · {rej.hora}
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{rej.motivo}</p>
                <p className="text-xs text-slate-500 font-mono">
                  Entrada: {rej.identificadorIngresado} · Aula {rej.codigoAula}
                </p>
              </div>
            ))}
            {rejectionLogs.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-500">
                Sin intentos rechazados registrados.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
