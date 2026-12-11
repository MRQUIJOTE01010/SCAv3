import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCourseReports,
  isScheduleActive,
  timeToMinutes,
  validateAndPrepareCheckIn,
} from './attendanceValidation';
import type { DatabaseState } from '../types/sca';

function createFixtureState(): DatabaseState {
  return {
    students: [
      {
        matricula: 'LR-2024-01438',
        nombre: 'Michael Valdemar',
        carrera: 'Ingeniería en Sistemas',
        facultad: 'Ingeniería y Tecnología',
        email: 'm.valdemar@uni.edu',
      },
      {
        matricula: 'LR-2024-02276',
        nombre: 'Ashliey Nicole Aguero',
        carrera: 'Ingeniería en Sistemas',
        facultad: 'Ingeniería y Tecnología',
        email: 'a.aguero@uni.edu',
      },
      {
        matricula: 'LR-2024-09999',
        nombre: 'Estudiante Inactivo',
        carrera: 'Derecho',
        facultad: 'Ciencias Jurídicas',
        email: 'inactivo@uni.edu',
      },
    ],
    credentials: [
      {
        id: 'CR-1',
        matricula: 'LR-2024-01438',
        tipo: 'carnet',
        codigo: 'RFID-01438',
        plantilla: 'CARNET-01438',
        activa: true,
      },
      {
        id: 'CR-2',
        matricula: 'LR-2024-01438',
        tipo: 'huella',
        codigo: 'BIO-01438',
        plantilla: 'FP-HASH-01438',
        activa: true,
      },
      {
        id: 'CR-3',
        matricula: 'LR-2024-02276',
        tipo: 'carnet',
        codigo: 'RFID-02276',
        plantilla: 'CARNET-02276',
        activa: true,
      },
      {
        id: 'CR-4',
        matricula: 'LR-2024-09999',
        tipo: 'carnet',
        codigo: 'RFID-09999',
        plantilla: 'CARNET-09999',
        activa: false,
      },
    ],
    teachers: [
      {
        idDocente: 'DOC-01',
        nombre: 'Prof. Carlos Mendoza',
        departamento: 'Sistemas',
        email: 'cmendoza@uni.edu',
      },
    ],
    classrooms: [
      { codigo: 'A-201', edificio: 'Edificio A', capacidad: 40, estaDisponible: true },
      { codigo: 'MANT-01', edificio: 'Edificio B', capacidad: 20, estaDisponible: false },
    ],
    courses: [
      {
        codigo: 'ADS-301',
        nombre: 'Análisis y Diseño de Sistemas',
        creditos: 4,
        idDocente: 'DOC-01',
        carrera: 'Ingeniería en Sistemas',
        facultad: 'Ingeniería y Tecnología',
      },
      {
        codigo: 'DER-101',
        nombre: 'Introducción al Derecho',
        creditos: 3,
        idDocente: 'DOC-01',
        carrera: 'Derecho',
        facultad: 'Ciencias Jurídicas',
      },
    ],
    schedules: [
      {
        id: 'HOR-1',
        codigoAsignatura: 'ADS-301',
        codigoAula: 'A-201',
        dia: 'Jueves',
        horaInicio: '18:00',
        horaFin: '20:00',
        toleranciaMinutos: 15,
      },
    ],
    enrollments: [
      { id: 'INS-1', matricula: 'LR-2024-01438', codigoAsignatura: 'ADS-301' },
      { id: 'INS-2', matricula: 'LR-2024-09999', codigoAsignatura: 'ADS-301' },
    ],
    attendances: [],
    rejectionLogs: [],
    incidents: [],
    backups: [],
  };
}

test('timeToMinutes parses valid times and rejects invalid times', () => {
  assert.equal(timeToMinutes('09:30'), 570);
  assert.equal(timeToMinutes('25:00'), -1);
  assert.equal(timeToMinutes('bad'), -1);
});

test('isScheduleActive checks day and time range', () => {
  const schedule = createFixtureState().schedules[0];
  assert.equal(isScheduleActive(schedule, 'Jueves', '18:05'), true);
  assert.equal(isScheduleActive(schedule, 'Viernes', '18:05'), false);
  assert.equal(isScheduleActive(schedule, 'Jueves', '21:00'), false);
});

test('RF-01/02/03: valid carnet check-in inside tolerance records Presente', () => {
  const state = createFixtureState();
  const res = validateAndPrepareCheckIn(state, {
    identificador: 'LR-2024-01438',
    metodo: 'carnet',
    codigoAula: 'A-201',
    dia: 'Jueves',
    fecha: '2026-12-10',
    horaActual: '18:10',
  });
  assert.equal(res.ok, true);
  assert.equal(res.attendance?.estado, 'Presente');
  assert.equal(res.attendance?.codigoAsignatura, 'ADS-301');
  assert.equal(res.attendance?.codigoAula, 'A-201');
});

test('RF-01/03: valid biometric check-in after tolerance records Tardanza', () => {
  const state = createFixtureState();
  const res = validateAndPrepareCheckIn(state, {
    identificador: 'FP-HASH-01438',
    metodo: 'huella',
    codigoAula: 'A-201',
    dia: 'Jueves',
    fecha: '2026-12-10',
    horaActual: '18:25',
  });
  assert.equal(res.ok, true);
  assert.equal(res.attendance?.estado, 'Tardanza');
  assert.equal(res.attendance?.metodo, 'huella');
});

test('RF-04: invalid identifier is rejected with MATRICULA_INVALIDA', () => {
  const state = createFixtureState();
  const res = validateAndPrepareCheckIn(state, {
    identificador: 'XX-0000',
    metodo: 'carnet',
    codigoAula: 'A-201',
    dia: 'Jueves',
    fecha: '2026-12-10',
    horaActual: '18:05',
  });
  assert.equal(res.ok, false);
  assert.equal(res.codigoError, 'MATRICULA_INVALIDA');
  assert.ok(res.rejection);
});

test('RF-04: inactive credential is rejected with CREDENCIAL_INACTIVA', () => {
  const state = createFixtureState();
  const res = validateAndPrepareCheckIn(state, {
    identificador: 'LR-2024-09999',
    metodo: 'carnet',
    codigoAula: 'A-201',
    dia: 'Jueves',
    fecha: '2026-12-10',
    horaActual: '18:05',
  });
  assert.equal(res.ok, false);
  assert.equal(res.codigoError, 'CREDENCIAL_INACTIVA');
});

test('RF-04: out-of-schedule attempt is rejected with FUERA_DE_HORARIO', () => {
  const state = createFixtureState();
  const res = validateAndPrepareCheckIn(state, {
    identificador: 'LR-2024-01438',
    metodo: 'carnet',
    codigoAula: 'A-201',
    dia: 'Jueves',
    fecha: '2026-12-10',
    horaActual: '21:15',
  });
  assert.equal(res.ok, false);
  assert.equal(res.codigoError, 'FUERA_DE_HORARIO');
});

test('RF-04: unenrolled student is rejected with NO_INSCRITO', () => {
  const state = createFixtureState();
  const res = validateAndPrepareCheckIn(state, {
    identificador: 'LR-2024-02276',
    metodo: 'carnet',
    codigoAula: 'A-201',
    dia: 'Jueves',
    fecha: '2026-12-10',
    horaActual: '18:05',
  });
  assert.equal(res.ok, false);
  assert.equal(res.codigoError, 'NO_INSCRITO');
});

test('Business rule: duplicate check-in in same session is rejected with REGISTRO_DUPLICADO', () => {
  const state = createFixtureState();
  const first = validateAndPrepareCheckIn(state, {
    identificador: 'LR-2024-01438',
    metodo: 'carnet',
    codigoAula: 'A-201',
    dia: 'Jueves',
    fecha: '2026-12-10',
    horaActual: '18:05',
  });
  assert.equal(first.ok, true);
  if (first.attendance) state.attendances.push(first.attendance);

  const second = validateAndPrepareCheckIn(state, {
    identificador: 'LR-2024-01438',
    metodo: 'carnet',
    codigoAula: 'A-201',
    dia: 'Jueves',
    fecha: '2026-12-10',
    horaActual: '18:12',
  });
  assert.equal(second.ok, false);
  assert.equal(second.codigoError, 'REGISTRO_DUPLICADO');
});

test('RF-06: buildCourseReports filters by faculty and aggregates attendance', () => {
  const state = createFixtureState();
  state.attendances.push({
    id: 'A-1',
    matricula: 'LR-2024-01438',
    codigoAsignatura: 'ADS-301',
    codigoAula: 'A-201',
    horarioId: 'HOR-1',
    fecha: '2026-12-10',
    hora: '18:05:00',
    metodo: 'carnet',
    estado: 'Presente',
    tiempoRespuestaMs: 14,
  });

  const report = buildCourseReports(state, { facultad: 'Ingeniería y Tecnología' });
  assert.equal(report.porAsignatura.length, 1);
  assert.equal(report.resumen.presentes, 1);
  assert.equal(report.resumen.totalRegistros, 1);
});
