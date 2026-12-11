import { useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import type { SystemUserPublic } from '../types/sca';

interface LoginScreenProps {
  accounts: SystemUserPublic[];
  onLogin: (username: string, password: string) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export function LoginScreen({ accounts, onLogin, loading, error }: LoginScreenProps) {
  const [username, setUsername] = useState('michael.valdemar');
  const [password, setPassword] = useState('sca2026');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onLogin(username, password);
  };

  const handleQuickRoleAccess = async (accountUsername: string) => {
    setUsername(accountUsername);
    setPassword('sca2026');
    await onLogin(accountUsername, 'sca2026');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-6 py-12">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left institutional context column */}
        <div className="lg:col-span-6 bg-slate-900 text-white rounded-xl p-8 lg:p-10 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-blue-300 mb-3">
              Sistema de Control de Asistencia
            </p>
            <h1 className="text-3xl lg:text-4xl font-semibold tracking-tight text-white leading-tight [text-wrap:balance]">
              Control académico digital, centralizado y en tiempo real.
            </h1>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-md">
              Identificación por carnet digital o verificación biométrica, validación automática de
              asignatura, aula y horario, gestión de excusas médicas y reportes institucionales.
            </p>
          </div>

          <div className="mt-10 pt-8 border-t border-slate-800 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-white">Acceso diferenciado por rol</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Estudiantes, Docentes, Administrativos, Coordinadores y Administradores con
                  contraseñas cifradas.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <UserCheck className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-white">Estación 100% digital</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Registro ágil sin interrupciones de clase y bitácora automática de rechazos.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right sign-in & role quick-entry column */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-8 lg:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Iniciar sesión en SCA</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Ingresa tus credenciales institucionales o selecciona un perfil de prueba.
                </p>
              </div>
              <KeyRound className="w-5 h-5 text-slate-400 shrink-0" aria-hidden="true" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Usuario institucional
                </label>
                <input
                  id="login-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ej. michael.valdemar"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Contraseña
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <span>{loading ? 'Verificando acceso...' : 'Entrar al sistema'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-500 mb-3">
              Acceso rápido por rol (contraseña por defecto: <span className="font-mono">sca2026</span>)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {accounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickRoleAccess(acc.username)}
                  className="text-left px-3 py-2.5 border border-slate-200 hover:border-blue-400 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="text-sm font-medium text-slate-900 truncate">{acc.rol}</div>
                  <div className="text-xs text-slate-500 truncate">
                    {acc.nombre} · <span className="font-mono">{acc.username}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
