import { LogIn } from 'lucide-react';
import { VOLUME_PRESETS } from '../lib/validation';

interface AuthViewProps {
  busy: boolean;
  error: string | null;
  onSignIn: () => Promise<void>;
}

export function AuthView({ busy, error, onSignIn }: AuthViewProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Surtido
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogIn className="w-4 h-4" />
            {busy ? 'Conectando...' : 'Iniciar sesión con Google'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
              Registra cada producto con su formato exacto y categoría
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Organiza tu catálogo diferenciando claramente envases de 33 cl, 500 ml, 1 L, 1,5 L o
              cualquier medida personalizada, agrupa por categorías y calcula automáticamente el
              precio por litro.
            </p>

            {error && (
              <div className="p-3.5 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
                {error}
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={onSignIn}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4" />
                {busy ? 'Abriendo acceso...' : 'Acceder con cuenta de Google'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-sm font-semibold text-slate-900">
                Formatos preconfigurados
              </span>
              <span className="font-mono text-xs text-slate-500">cl · ml · L</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {VOLUME_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <span className="block font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {preset.label}
                  </span>
                  <span className="block text-[11px] text-slate-500 truncate">
                    {preset.hint}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-500 pt-1">
              Además permite añadir formatos personalizados (g, kg, ud) y crear categorías propias.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
