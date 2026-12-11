import type {
  AttendanceRecord,
  CheckInRequest,
  CheckInStepResult,
  CheckInValidationResult,
  Course,
  DatabaseState,
  DayOfWeek,
  Schedule,
} from '../types/sca';

export function timeToMinutes(hhmm: string): number {
  const parts = hhmm.trim().split(':');
  if (parts.length < 2) return -1;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return -1;
  }
  return h * 60 + m;
}

export function isScheduleActive(schedule: Schedule, dia: DayOfWeek, horaActual: string): boolean {
  if (schedule.dia !== dia) return false;
  const current = timeToMinutes(horaActual);
  const start = timeToMinutes(schedule.horaInicio);
  const end = timeToMinutes(schedule.horaFin);
  if (current < 0 || start < 0 || end < 0) return false;
  return current >= start && current <= end;
}

export function getSpanishDayOfWeek(date: Date): DayOfWeek {
  const map: DayOfWeek[] = [
    'Domingo',
    'Lunes',
    'Martes',
    'Miércoles',
    'Jueves',
    'Viernes',
    'Sábado',
  ];
  return map[date.getDay()] ?? 'Lunes';
}

export function validateAndPrepareCheckIn(
  state: Pick<
    DatabaseState,
    'students' | 'credentials' | 'classrooms' | 'courses' | 'schedules' | 'enrollments' | 'attendances'
  >,
  req: CheckInRequest,
  elapsedMs = 18
): CheckInValidationResult {
  const identificadorClean = req.identificador.trim().toUpperCase();
  const pasos: CheckInStepResult[] = [];
  const horaCompleta = req.horaConSegundos || `${req.horaActual}:00`;

  const makeRejection = (
    codigoError: NonNullable<CheckInValidationResult['codigoError']>,
    motivo: string
  ): CheckInValidationResult => ({
    ok: false,
    pasos,
    motivo,
    codigoError,
    rejection: {
      id: `REJ-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      identificadorIngresado: req.identificador.trim() || '(vacío)',
      metodo: req.metodo,
      codigoAula: req.codigoAula,
      fecha: req.fecha,
      hora: horaCompleta,
      motivo,
      codigoError,
    },
  });

  // Step 1: RF-01 - Identificar al estudiante por carnet (matrícula) o huella
  const matchedCred = state.credentials.find(
    (c) =>
      c.tipo === req.metodo &&
      (c.codigo.toUpperCase() === identificadorClean ||
        c.matricula.toUpperCase() === identificadorClean ||
        c.plantilla.toUpperCase() === identificadorClean)
  );

  const matchedStudent = matchedCred
    ? state.students.find((s) => s.matricula.toUpperCase() === matchedCred.matricula.toUpperCase())
    : state.students.find(
        (s) => req.metodo === 'carnet' && s.matricula.toUpperCase() === identificadorClean
      );

  if (!matchedStudent || (!matchedCred && req.metodo === 'huella')) {
    const motivo =
      req.metodo === 'huella'
        ? 'Plantilla biométrica digital no reconocida en la base de credenciales.'
        : 'Matrícula o código de carnet no registrado en el sistema.';
    pasos.push({
      paso: 1,
      titulo: 'Identificar credencial',
      ok: false,
      detalle: motivo,
    });
    return makeRejection('MATRICULA_INVALIDA', motivo);
  }

  if (matchedCred && !matchedCred.activa) {
    const motivo = `La credencial (${matchedCred.tipo}) de ${matchedStudent.nombre} se encuentra inactiva o bloqueada.`;
    pasos.push({
      paso: 1,
      titulo: 'Identificar credencial',
      ok: false,
      detalle: motivo,
    });
    return makeRejection('CREDENCIAL_INACTIVA', motivo);
  }

  pasos.push({
    paso: 1,
    titulo: 'Identificar credencial',
    ok: true,
    detalle: `${matchedStudent.nombre} (${matchedStudent.matricula}) verificado vía ${
      req.metodo === 'huella' ? 'huella digital' : 'carnet digital'
    }.`,
  });

  // Step 2: RF-02 - Validar aula y horario vigente
  const classroom = state.classrooms.find((a) => a.codigo === req.codigoAula);
  if (!classroom || !classroom.estaDisponible) {
    const motivo = `El aula ${req.codigoAula} no existe o no está habilitada para clases.`;
    pasos.push({
      paso: 2,
      titulo: 'Validar aula y horario',
      ok: false,
      detalle: motivo,
    });
    return makeRejection('AULA_NO_DISPONIBLE', motivo);
  }

  const activeSchedule = state.schedules.find(
    (h) => h.codigoAula === req.codigoAula && isScheduleActive(h, req.dia, req.horaActual)
  );

  if (!activeSchedule) {
    const motivo = `No existe asignatura programada en el aula ${req.codigoAula} para el ${req.dia} a las ${req.horaActual}.`;
    pasos.push({
      paso: 2,
      titulo: 'Validar aula y horario',
      ok: false,
      detalle: motivo,
    });
    return makeRejection('FUERA_DE_HORARIO', motivo);
  }

  const course = state.courses.find((c) => c.codigo === activeSchedule.codigoAsignatura);
  if (!course) {
    const motivo = `Asignatura ${activeSchedule.codigoAsignatura} no encontrada en el catálogo.`;
    pasos.push({
      paso: 2,
      titulo: 'Validar aula y horario',
      ok: false,
      detalle: motivo,
    });
    return makeRejection('FUERA_DE_HORARIO', motivo);
  }

  pasos.push({
    paso: 2,
    titulo: 'Validar aula y horario',
    ok: true,
    detalle: `${course.codigo} · ${course.nombre} (${activeSchedule.horaInicio}–${activeSchedule.horaFin}) en ${classroom.codigo}.`,
  });

  // Step 3: Validar inscripción y unicidad (1 registro por estudiante por clase)
  const isEnrolled = state.enrollments.some(
    (e) =>
      e.matricula.toUpperCase() === matchedStudent.matricula.toUpperCase() &&
      e.codigoAsignatura === course.codigo
  );

  if (!isEnrolled) {
    const motivo = `${matchedStudent.nombre} (${matchedStudent.matricula}) no está inscrito en ${course.codigo} — ${course.nombre}.`;
    pasos.push({
      paso: 3,
      titulo: 'Verificar inscripción y duplicados',
      ok: false,
      detalle: motivo,
    });
    return makeRejection('NO_INSCRITO', motivo);
  }

  const duplicate = state.attendances.find(
    (a) =>
      a.matricula.toUpperCase() === matchedStudent.matricula.toUpperCase() &&
      a.horarioId === activeSchedule.id &&
      a.fecha === req.fecha
  );

  if (duplicate) {
    const motivo = `Asistencia duplicada: ${matchedStudent.nombre} ya registró asistencia hoy (${duplicate.hora}) en ${course.codigo}.`;
    pasos.push({
      paso: 3,
      titulo: 'Verificar inscripción y duplicados',
      ok: false,
      detalle: motivo,
    });
    return makeRejection('REGISTRO_DUPLICADO', motivo);
  }

  pasos.push({
    paso: 3,
    titulo: 'Verificar inscripción y duplicados',
    ok: true,
    detalle: 'Inscripción activa confirmada y sin registro previo en esta sesión.',
  });

  // Step 4: RF-03 - Registrar automáticamente fecha, hora, matrícula, asignatura y aula
  const startMin = timeToMinutes(activeSchedule.horaInicio);
  const currentMin = timeToMinutes(req.horaActual);
  const estado: AttendanceRecord['estado'] =
    currentMin - startMin <= activeSchedule.toleranciaMinutos ? 'Presente' : 'Tardanza';

  const attendance: AttendanceRecord = {
    id: `ASI-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    matricula: matchedStudent.matricula,
    codigoAsignatura: course.codigo,
    codigoAula: classroom.codigo,
    horarioId: activeSchedule.id,
    fecha: req.fecha,
    hora: horaCompleta,
    metodo: req.metodo,
    estado,
    tiempoRespuestaMs: Math.max(4, Math.round(elapsedMs)),
  };

  pasos.push({
    paso: 4,
    titulo: 'Registrar asistencia',
    ok: true,
    detalle: `Asistencia guardada como ${estado} el ${req.fecha} a las ${horaCompleta}.`,
  });

  return {
    ok: true,
    pasos,
    attendance,
    student: matchedStudent,
    course,
    schedule: activeSchedule,
    motivo: `Asistencia registrada exitosamente (${estado}).`,
  };
}

export interface ReportFilter {
  facultad?: string;
  carrera?: string;
  codigoAsignatura?: string;
  fechaDesde?: string;
  fechaHasta?: string;
}

export interface CourseReportSummary {
  codigoAsignatura: string;
  nombreAsignatura: string;
  carrera: string;
  facultad: string;
  inscritos: number;
  presentes: number;
  tardanzas: number;
  justificadas: number;
  totalRegistros: number;
  tasaAsistenciaPct: number;
}

export function buildCourseReports(
  state: Pick<DatabaseState, 'courses' | 'enrollments' | 'attendances' | 'students'>,
  filter: ReportFilter = {}
): {
  porAsignatura: CourseReportSummary[];
  resumen: {
    totalEstudiantes: number;
    totalRegistros: number;
    presentes: number;
    tardanzas: number;
    justificadas: number;
    tasaGlobalPct: number;
  };
} {
  const filteredCourses: Course[] = state.courses.filter((c) => {
    if (filter.facultad && filter.facultad !== 'Todas' && c.facultad !== filter.facultad) {
      return false;
    }
    if (filter.carrera && filter.carrera !== 'Todas' && c.carrera !== filter.carrera) {
      return false;
    }
    if (
      filter.codigoAsignatura &&
      filter.codigoAsignatura !== 'Todas' &&
      c.codigo !== filter.codigoAsignatura
    ) {
      return false;
    }
    return true;
  });

  const courseSet = new Set(filteredCourses.map((c) => c.codigo));

  const filteredAttendances = state.attendances.filter((a) => {
    if (!courseSet.has(a.codigoAsignatura)) return false;
    if (filter.fechaDesde && a.fecha < filter.fechaDesde) return false;
    if (filter.fechaHasta && a.fecha > filter.fechaHasta) return false;
    return true;
  });

  const porAsignatura: CourseReportSummary[] = filteredCourses.map((c) => {
    const inscritos = state.enrollments.filter((e) => e.codigoAsignatura === c.codigo).length;
    const rows = filteredAttendances.filter((a) => a.codigoAsignatura === c.codigo);
    const presentes = rows.filter((a) => a.estado === 'Presente').length;
    const tardanzas = rows.filter((a) => a.estado === 'Tardanza').length;
    const justificadas = rows.filter((a) => a.estado === 'Justificada').length;
    const totalRegistros = rows.length;
    const tasaAsistenciaPct =
      inscritos > 0 ? Math.min(100, Math.round((totalRegistros / Math.max(inscritos, totalRegistros)) * 100)) : 0;

    return {
      codigoAsignatura: c.codigo,
      nombreAsignatura: c.nombre,
      carrera: c.carrera,
      facultad: c.facultad,
      inscritos,
      presentes,
      tardanzas,
      justificadas,
      totalRegistros,
      tasaAsistenciaPct,
    };
  });

  const presentes = filteredAttendances.filter((a) => a.estado === 'Presente').length;
  const tardanzas = filteredAttendances.filter((a) => a.estado === 'Tardanza').length;
  const justificadas = filteredAttendances.filter((a) => a.estado === 'Justificada').length;
  const totalInscritos = porAsignatura.reduce((acc, item) => acc + item.inscritos, 0);
  const totalRegistros = filteredAttendances.length;
  const tasaGlobalPct =
    totalInscritos > 0
      ? Math.min(100, Math.round((totalRegistros / Math.max(totalInscritos, totalRegistros)) * 100))
      : 0;

  return {
    porAsignatura,
    resumen: {
      totalEstudiantes: state.students.length,
      totalRegistros,
      presentes,
      tardanzas,
      justificadas,
      tasaGlobalPct,
    },
  };
}
