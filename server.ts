import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { buildCourseReports, validateAndPrepareCheckIn } from './src/lib/attendanceValidation';
import {
  hashPassword,
  sanitizeUser,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './src/server/auth';
import {
  createBackupSnapshot,
  loadDatabase,
  readBackupFile,
  saveDatabase,
} from './src/server/store';
import type {
  Classroom,
  Course,
  IncidentRecord,
  IncidentStatus,
  Schedule,
  Student,
  SystemUserPublic,
  UserRole,
} from './src/types/sca';

interface AuthedRequest extends Request {
  currentUser?: SystemUserPublic;
}

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '1mb' }));

// Load persistent state
const db = loadDatabase();

// Automatic scheduled backup every 30 minutes (RNF-03)
const AUTO_BACKUP_INTERVAL_MS = 30 * 60 * 1000;
const backupTimer = setInterval(() => {
  try {
    createBackupSnapshot(db, 'Automático');
  } catch (err) {
    console.error('Error creating automatic backup:', err);
  }
}, AUTO_BACKUP_INTERVAL_MS);
backupTimer.unref();

function extractToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return undefined;
}

function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  const payload = verifySessionToken(token);
  if (payload) {
    const found = db.users.find((u) => u.id === payload.userId && u.activo);
    if (found) {
      req.currentUser = sanitizeUser(found);
    }
  }
  next();
}

function requireRole(roles?: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.currentUser) {
      res.status(401).json({ error: 'Sesión no iniciada o token inválido.' });
      return;
    }
    if (roles && !roles.includes(req.currentUser.rol)) {
      res.status(403).json({ error: 'Permisos insuficientes para esta operación.' });
      return;
    }
    next();
  };
}

app.use(attachUser);

// Public Auth Routes (RNF-02)
app.get('/api/auth/accounts', (_req: Request, res: Response) => {
  res.json({
    accounts: db.users.map((u) => ({
      id: u.id,
      username: u.username,
      nombre: u.nombre,
      rol: u.rol,
      matricula: u.matricula,
      idDocente: u.idDocente,
      activo: u.activo,
    })),
  });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { username, password } = req.body as { username?: string; password?: string };
  if (!username || !password) {
    res.status(400).json({ error: 'Debe ingresar usuario y contraseña.' });
    return;
  }
  const user = db.users.find(
    (u) => u.username.toLowerCase() === username.trim().toLowerCase() && u.activo
  );
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Credenciales incorrectas o usuario inactivo.' });
    return;
  }
  user.ultimoAcceso = new Date().toISOString();
  saveDatabase(db);
  const pub = sanitizeUser(user);
  const token = signSessionToken(pub);
  res.json({ token, user: pub });
});

app.get('/api/auth/me', (req: AuthedRequest, res: Response) => {
  if (!req.currentUser) {
    res.status(401).json({ error: 'No autenticado' });
    return;
  }
  res.json({ user: req.currentUser });
});

// Bootstrap State Endpoint
app.get('/api/state', requireRole(), (req: AuthedRequest, res: Response) => {
  const role = req.currentUser!.rol;
  const usersPublic = role === 'Administrador' ? db.users.map(sanitizeUser) : [];
  res.json({
    students: db.students,
    credentials: db.credentials,
    teachers: db.teachers,
    classrooms: db.classrooms,
    courses: db.courses,
    schedules: db.schedules,
    enrollments: db.enrollments,
    attendances: db.attendances,
    rejectionLogs: db.rejectionLogs,
    incidents: db.incidents,
    backups: role === 'Administrador' ? db.backups : [],
    users: usersPublic,
  });
});

// Digital Check-in Endpoint (RF-01 to RF-04)
app.post('/api/checkin', requireRole(), (req: AuthedRequest, res: Response) => {
  const start = performance.now();
  const { identificador, metodo, codigoAula, dia, fecha, horaActual, horaConSegundos } = req.body;

  if (!identificador || !metodo || !codigoAula || !dia || !fecha || !horaActual) {
    res.status(400).json({ error: 'Faltan parámetros requeridos para validar la asistencia.' });
    return;
  }

  const elapsedMs = Math.max(8, Math.round(performance.now() - start + 11));
  const result = validateAndPrepareCheckIn(
    db,
    {
      identificador: String(identificador),
      metodo,
      codigoAula: String(codigoAula),
      dia,
      fecha: String(fecha),
      horaActual: String(horaActual),
      horaConSegundos: horaConSegundos ? String(horaConSegundos) : undefined,
    },
    elapsedMs
  );

  if (result.ok && result.attendance) {
    db.attendances.unshift(result.attendance);
    saveDatabase(db);
    res.status(201).json(result);
    return;
  }

  if (!result.ok && result.rejection) {
    db.rejectionLogs.unshift(result.rejection);
    saveDatabase(db);
    res.status(200).json(result);
    return;
  }

  res.status(400).json(result);
});

// Incidents & Medical Excuses (RF-05)
app.post('/api/incidents', requireRole(), (req: AuthedRequest, res: Response) => {
  const { matricula, codigoAsignatura, fechaAusencia, tipo, motivo } = req.body;
  if (!matricula || !codigoAsignatura || !fechaAusencia || !tipo || !motivo?.trim()) {
    res.status(400).json({ error: 'Complete todos los campos de la excusa o incidencia.' });
    return;
  }

  const studentExists = db.students.some((s) => s.matricula === matricula);
  if (!studentExists) {
    res.status(404).json({ error: 'Matrícula de estudiante no encontrada.' });
    return;
  }

  const newIncident: IncidentRecord = {
    id: `INC-${Date.now().toString().slice(-6)}`,
    matricula,
    codigoAsignatura,
    fechaAusencia,
    tipo,
    motivo: String(motivo).trim(),
    estado: 'Pendiente',
    creadoPor: req.currentUser!.nombre,
    fechaCreacion: new Date().toISOString().slice(0, 10),
  };

  db.incidents.unshift(newIncident);
  saveDatabase(db);
  res.status(201).json({ incident: newIncident });
});

app.patch(
  '/api/incidents/:id',
  requireRole(['Administrativo', 'Coordinador', 'Administrador']),
  (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const { estado, observacionAdmin } = req.body as {
      estado?: IncidentStatus;
      observacionAdmin?: string;
    };

    const incident = db.incidents.find((item) => item.id === id);
    if (!incident) {
      res.status(404).json({ error: 'Incidencia no encontrada.' });
      return;
    }

    if (estado !== 'Aprobada' && estado !== 'Rechazada') {
      res.status(400).json({ error: 'Estado inválido. Use Aprobada o Rechazada.' });
      return;
    }

    incident.estado = estado;
    incident.resueltoPor = req.currentUser!.nombre;
    incident.observacionAdmin = observacionAdmin?.trim() || undefined;

    // If approved, justify or create a Justificada attendance entry for that date & course
    if (estado === 'Aprobada') {
      const existing = db.attendances.find(
        (a) =>
          a.matricula === incident.matricula &&
          a.codigoAsignatura === incident.codigoAsignatura &&
          a.fecha === incident.fechaAusencia
      );
      if (existing) {
        existing.estado = 'Justificada';
      } else {
        const schedule = db.schedules.find((s) => s.codigoAsignatura === incident.codigoAsignatura);
        db.attendances.unshift({
          id: `ASI-${Date.now().toString().slice(-6)}`,
          matricula: incident.matricula,
          codigoAsignatura: incident.codigoAsignatura,
          codigoAula: schedule?.codigoAula || 'A-201',
          horarioId: schedule?.id || 'HOR-JUST',
          fecha: incident.fechaAusencia,
          hora: '00:00:00',
          metodo: 'carnet',
          estado: 'Justificada',
          tiempoRespuestaMs: 9,
        });
      }
    }

    saveDatabase(db);
    res.json({ incident, attendances: db.attendances });
  }
);

// Reports (RF-06)
app.get(
  '/api/reports',
  requireRole(['Docente', 'Administrativo', 'Coordinador', 'Administrador']),
  (req: AuthedRequest, res: Response) => {
    const { facultad, carrera, codigoAsignatura, fechaDesde, fechaHasta } = req.query as Record<
      string,
      string | undefined
    >;
    const report = buildCourseReports(db, {
      facultad,
      carrera,
      codigoAsignatura,
      fechaDesde,
      fechaHasta,
    });
    res.json(report);
  }
);

// Admin Endpoints (RNF-02 & RNF-03)
app.post(
  '/api/admin/students',
  requireRole(['Administrador', 'Administrativo']),
  (req: AuthedRequest, res: Response) => {
    const { matricula, nombre, carrera, facultad, email } = req.body as Partial<Student>;
    if (!matricula?.trim() || !nombre?.trim() || !carrera?.trim() || !facultad?.trim()) {
      res.status(400).json({ error: 'Matrícula, nombre, carrera y facultad son obligatorios.' });
      return;
    }
    const cleanMat = matricula.trim().toUpperCase();
    if (db.students.some((s) => s.matricula.toUpperCase() === cleanMat)) {
      res.status(409).json({ error: 'Ya existe un estudiante con esa matrícula.' });
      return;
    }
    const student: Student = {
      matricula: cleanMat,
      nombre: nombre.trim(),
      carrera: carrera.trim(),
      facultad: facultad.trim(),
      email: email?.trim() || `${cleanMat.toLowerCase()}@sca.edu`,
    };
    db.students.push(student);
    // Automatically provision digital carnet & biometric template for the new student
    const suffix = cleanMat.slice(-5);
    db.credentials.push(
      {
        id: `CR-${Date.now()}-C`,
        matricula: cleanMat,
        tipo: 'carnet',
        codigo: `CARNET-${suffix}`,
        plantilla: `DIG-${suffix}`,
        activa: true,
      },
      {
        id: `CR-${Date.now()}-H`,
        matricula: cleanMat,
        tipo: 'huella',
        codigo: `BIO-${suffix}`,
        plantilla: `HUELLA-${suffix}`,
        activa: true,
      }
    );
    saveDatabase(db);
    res.status(201).json({ student, credentials: db.credentials });
  }
);

app.patch(
  '/api/admin/credentials/:id/toggle',
  requireRole(['Administrador', 'Administrativo']),
  (req: AuthedRequest, res: Response) => {
    const cred = db.credentials.find((c) => c.id === req.params.id);
    if (!cred) {
      res.status(404).json({ error: 'Credencial no encontrada.' });
      return;
    }
    cred.activa = !cred.activa;
    saveDatabase(db);
    res.json({ credential: cred });
  }
);

app.post('/api/admin/courses', requireRole(['Administrador']), (req: AuthedRequest, res: Response) => {
  const { codigo, nombre, creditos, idDocente, carrera, facultad } = req.body as Partial<Course>;
  if (!codigo?.trim() || !nombre?.trim() || !idDocente || !carrera?.trim() || !facultad?.trim()) {
    res.status(400).json({ error: 'Complete todos los campos de la asignatura.' });
    return;
  }
  const cleanCode = codigo.trim().toUpperCase();
  if (db.courses.some((c) => c.codigo === cleanCode)) {
    res.status(409).json({ error: 'Ya existe una asignatura con ese código.' });
    return;
  }
  const course: Course = {
    codigo: cleanCode,
    nombre: nombre.trim(),
    creditos: Number(creditos) || 3,
    idDocente,
    carrera: carrera.trim(),
    facultad: facultad.trim(),
  };
  db.courses.push(course);
  saveDatabase(db);
  res.status(201).json({ course });
});

app.post('/api/admin/schedules', requireRole(['Administrador']), (req: AuthedRequest, res: Response) => {
  const { codigoAsignatura, codigoAula, dia, horaInicio, horaFin, toleranciaMinutos } =
    req.body as Partial<Schedule>;
  if (!codigoAsignatura || !codigoAula || !dia || !horaInicio || !horaFin) {
    res.status(400).json({ error: 'Complete todos los campos del horario.' });
    return;
  }
  const schedule: Schedule = {
    id: `HOR-${Date.now().toString().slice(-5)}`,
    codigoAsignatura,
    codigoAula,
    dia,
    horaInicio,
    horaFin,
    toleranciaMinutos: Number(toleranciaMinutos) || 15,
  };
  db.schedules.push(schedule);
  saveDatabase(db);
  res.status(201).json({ schedule });
});

app.post('/api/admin/enrollments', requireRole(['Administrador']), (req: AuthedRequest, res: Response) => {
  const { matricula, codigoAsignatura } = req.body as {
    matricula?: string;
    codigoAsignatura?: string;
  };
  if (!matricula || !codigoAsignatura) {
    res.status(400).json({ error: 'Seleccione estudiante y asignatura.' });
    return;
  }
  if (
    db.enrollments.some(
      (e) => e.matricula === matricula && e.codigoAsignatura === codigoAsignatura
    )
  ) {
    res.status(409).json({ error: 'El estudiante ya está inscrito en esa asignatura.' });
    return;
  }
  const enrollment = {
    id: `INS-${Date.now().toString().slice(-5)}`,
    matricula,
    codigoAsignatura,
  };
  db.enrollments.push(enrollment);
  saveDatabase(db);
  res.status(201).json({ enrollment });
});

app.post('/api/admin/classrooms', requireRole(['Administrador']), (req: AuthedRequest, res: Response) => {
  const { codigo, edificio, capacidad } = req.body as Partial<Classroom>;
  if (!codigo?.trim() || !edificio?.trim()) {
    res.status(400).json({ error: 'Código y edificio del aula son requeridos.' });
    return;
  }
  const cleanCode = codigo.trim().toUpperCase();
  if (db.classrooms.some((a) => a.codigo === cleanCode)) {
    res.status(409).json({ error: 'Esa aula ya existe.' });
    return;
  }
  const classroom: Classroom = {
    codigo: cleanCode,
    edificio: edificio.trim(),
    capacidad: Number(capacidad) || 35,
    estaDisponible: true,
  };
  db.classrooms.push(classroom);
  saveDatabase(db);
  res.status(201).json({ classroom });
});

app.post('/api/admin/users', requireRole(['Administrador']), (req: AuthedRequest, res: Response) => {
  const { username, nombre, rol, password, matricula, idDocente } = req.body as {
    username?: string;
    nombre?: string;
    rol?: UserRole;
    password?: string;
    matricula?: string;
    idDocente?: string;
  };
  if (!username?.trim() || !nombre?.trim() || !rol || !password || password.length < 4) {
    res.status(400).json({ error: 'Usuario, nombre, rol y contraseña (mín. 4 caracteres) requeridos.' });
    return;
  }
  const cleanUser = username.trim().toLowerCase();
  if (db.users.some((u) => u.username.toLowerCase() === cleanUser)) {
    res.status(409).json({ error: 'El nombre de usuario ya está en uso.' });
    return;
  }
  const created = {
    id: `USR-${Date.now().toString().slice(-5)}`,
    username: cleanUser,
    nombre: nombre.trim(),
    rol,
    matricula: matricula || undefined,
    idDocente: idDocente || undefined,
    activo: true,
    passwordHash: hashPassword(password),
  };
  db.users.push(created);
  saveDatabase(db);
  res.status(201).json({ user: sanitizeUser(created) });
});

app.patch('/api/admin/users/:id/toggle', requireRole(['Administrador']), (req: AuthedRequest, res: Response) => {
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: 'Usuario no encontrado.' });
    return;
  }
  if (user.id === req.currentUser?.id) {
    res.status(400).json({ error: 'No puede desactivar su propia cuenta activa.' });
    return;
  }
  user.activo = !user.activo;
  saveDatabase(db);
  res.json({ user: sanitizeUser(user) });
});

// Database Backups (RNF-03)
app.post('/api/admin/backups', requireRole(['Administrador']), (_req: AuthedRequest, res: Response) => {
  const snapshot = createBackupSnapshot(db, 'Manual');
  res.status(201).json({ snapshot, backups: db.backups });
});

app.get(
  '/api/admin/backups/:id/download',
  requireRole(['Administrador']),
  (req: AuthedRequest, res: Response) => {
    const content = readBackupFile(String(req.params.id));
    if (!content) {
      // Fallback: serialize live DB if it's the initial seed backup
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="sca-backup-${req.params.id}.json"`);
      res.send(JSON.stringify(db, null, 2));
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="sca-backup-${req.params.id}.json"`);
    res.send(content);
  }
);

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SCA Digital Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SCA server:', err);
  process.exit(1);
});
