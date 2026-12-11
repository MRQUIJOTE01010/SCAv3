import fs from 'node:fs';
import path from 'node:path';
import type { BackupSnapshot } from '../types/sca';
import { createInitialDatabase, type PersistedDatabase } from './seedData';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'sca-db.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

export function loadDatabase(): PersistedDatabase {
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDatabase();
    saveDatabase(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw) as PersistedDatabase;
  } catch {
    const initial = createInitialDatabase();
    saveDatabase(initial);
    return initial;
  }
}

export function saveDatabase(db: PersistedDatabase): void {
  ensureDirs();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

export function countDatabaseRecords(db: PersistedDatabase): number {
  return (
    db.students.length +
    db.credentials.length +
    db.teachers.length +
    db.classrooms.length +
    db.courses.length +
    db.schedules.length +
    db.enrollments.length +
    db.attendances.length +
    db.rejectionLogs.length +
    db.incidents.length +
    db.users.length
  );
}

export function createBackupSnapshot(
  db: PersistedDatabase,
  tipo: 'Automático' | 'Manual'
): BackupSnapshot {
  ensureDirs();
  const now = new Date();
  const fecha = now.toISOString().slice(0, 10);
  const hora = now.toTimeString().slice(0, 8);
  const id = `BKP-${Date.now().toString().slice(-6)}`;
  const serialized = JSON.stringify(db, null, 2);
  const filePath = path.join(BACKUP_DIR, `${id}.json`);
  fs.writeFileSync(filePath, serialized, 'utf8');

  const snapshot: BackupSnapshot = {
    id,
    fecha,
    hora,
    tipo,
    registrosTotales: countDatabaseRecords(db),
    tamanoKb: Math.max(1, Math.ceil(Buffer.byteLength(serialized, 'utf8') / 1024)),
    estado: 'Verificado',
  };

  db.backups.unshift(snapshot);
  if (db.backups.length > 20) {
    db.backups = db.backups.slice(0, 20);
  }
  saveDatabase(db);
  return snapshot;
}

export function readBackupFile(id: string): string | null {
  const safeId = id.replace(/[^A-Za-z0-9_-]/g, '');
  const filePath = path.join(BACKUP_DIR, `${safeId}.json`);
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath, 'utf8');
}
