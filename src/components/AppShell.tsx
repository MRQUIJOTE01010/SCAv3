import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  ClipboardCheck,
  FileWarning,
  GraduationCap,
  LogOut,
  Menu,
  ScanFace,
  Settings,
  X,
} from 'lucide-react';
import type { SystemUserPublic, UserRole } from '../types/sca';

export type NavSectionId =
  | 'checkin'
  | 'student'
  | 'teacher'
  | 'incidents'
  | 'reports'
  | 'admin';

export interface NavItem {
  id: NavSectionId;
  label: string;
  roles: UserRole[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'checkin',
    label: 'Registro Digital',
    roles: ['Estudiante', 'Docente', 'Administrativo', 'Coordinador', 'Administrador'],
  },
  {
    id: 'student',
    label: 'Mi Portal',
    roles: ['Estudiante', 'Administrador'],
  },
  {
    id: 'teacher',
    label: 'Panel Docente',
    roles: ['Docente', 'Coordinador', 'Administrador'],
  },
  {
    id: 'incidents',
    label: 'Excusas e Incidencias',
    roles: ['Administrativo', 'Coordinador', 'Administrador'],
  },
  {
    id: 'reports',
    label: 'Reportes y Analítica',
    roles: ['Docente', 'Administrativo', 'Coordinador', 'Administrador'],
  },
  {
    id: 'admin',
    label: 'Administración',
    roles: ['Administrador'],
  },
];

function SectionIcon({ id }: { id: NavSectionId }) {
  switch (id) {
    case 'checkin':
      return <ScanFace className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'student':
      return <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'teacher':
      return <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'incidents':
      return <FileWarning className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'reports':
      return <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'admin':
      return <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />;
  }
}

interface AppShellProps {
  user: SystemUserPublic;
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  onLogout: () => void;
  pendingIncidentsCount: number;
  children: ReactNode;
}

export function AppShell({
  user,
  activeSection,
  onSelectSection,
  onLogout,
  pendingIncidentsCount,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const allowedItems = NAV_ITEMS.filter((item) => item.roles.includes(user.rol));
  const currentItem = allowedItems.find((i) => i.id === activeSection) || allowedItems[0];

  const handleNav = (id: NavSectionId) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            SCA Académico
          </span>
        </div>

        <nav aria-label="Navegación principal" className="flex-1 px-3 py-5 space-y-1">
          {allowedItems.map((item) => {
            const isActive = item.id === activeSection;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <SectionIcon id={item.id} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'incidents' && pendingIncidentsCount > 0 && (
                  <span className="text-xs font-mono tabular-nums text-amber-700 font-semibold">
                    {pendingIncidentsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="text-sm font-medium text-slate-900 truncate">{user.nombre}</div>
          <div className="text-xs text-slate-500 mt-0.5 truncate">
            {user.rol}
            {user.matricula ? ` · ${user.matricula}` : ''}
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Mobile drawer overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-slate-200">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold text-slate-900 whitespace-nowrap">
                SCA Académico
              </span>
              <button
                type="button"
                aria-label="Cerrar menú"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Navegación móvil" className="flex-1 px-3 py-4 space-y-1">
              {allowedItems.map((item) => {
                const isActive = item.id === activeSection;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <SectionIcon id={item.id} />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'incidents' && pendingIncidentsCount > 0 && (
                      <span className="text-xs font-mono tabular-nums text-amber-700 font-semibold">
                        {pendingIncidentsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <div className="text-sm font-medium text-slate-900">{user.nombre}</div>
              <div className="text-xs text-slate-500 mt-0.5">{user.rol}</div>
              <button
                type="button"
                onClick={onLogout}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar strictly following 3_saas_dashboard.md contract */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Abrir menú de navegación"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 min-w-0 truncate">
              <span className="hidden sm:inline whitespace-nowrap">Control de Asistencia</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {currentItem?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
              {user.nombre} · {user.rol}
            </span>
            {activeSection !== 'checkin' && (
              <button
                type="button"
                onClick={() => handleNav('checkin')}
                className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ir a Registro Digital
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
