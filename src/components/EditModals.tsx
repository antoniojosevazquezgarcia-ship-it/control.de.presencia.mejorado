import { Edit, FolderPlus, Clock, AlertTriangle } from 'lucide-react';
import type { Usuario, Tarea } from '../api';
import { convertTimeToMinutes, formatDuration } from '../utils/dateUtils';

export interface EditIndividualState {
  usuarioId: string;
  usuarioNombre: string;
  fechaOriginal: string;
  nuevaFechaISO: string;
  horaOriginal: string;
  nuevaHora: string;
  accionOriginal: 'Entrada' | 'Salida';
  nuevaAccion: 'Entrada' | 'Salida';
  nuevaTareaId: string;
  observacionesOriginal: string;
  nuevasObservaciones: string;
}

export interface EditTramoState {
  usuarioId: string;
  usuarioNombre: string;
  fechaOriginal: string;
  nuevaFechaISO: string;
  inicioOriginal: string;
  nuevaHoraEntrada: string;
  finOriginal: string;
  nuevaHoraSalida: string;
  taskIdOriginal: string;
  nuevaTareaId: string;
}

export interface ManualFormState {
  open: boolean;
  modo: 'tramo' | 'individual';
  isResolution: boolean;
  contextoResolucion?: string;
  userId: string;
  taskId: string;
  fechaISO: string;
  hora: string;
  horaEntrada: string;
  horaSalida: string;
  accion: 'Entrada' | 'Salida';
  observaciones: string;
}

interface ModalEditarIndividualProps {
  editando: EditIndividualState | null;
  tareas: Tarea[];
  onChange: (next: EditIndividualState) => void;
  onCancel: () => void;
  onSave: () => void;
}

export function ModalEditarIndividual({
  editando,
  tareas,
  onChange,
  onCancel,
  onSave,
}: ModalEditarIndividualProps) {
  if (!editando) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 print:hidden">
      <div className="bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl space-y-4 border border-slate-100 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-blue-600">
            <Edit className="w-5 h-5" />
            <h2 className="text-lg font-black uppercase tracking-tight">Editar Marcaje</h2>
          </div>
          <span className="text-[10px] font-black uppercase bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full truncate max-w-[130px]">
            {editando.usuarioNombre}
          </span>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Fecha</label>
              <input
                type="date"
                className="w-full p-3 bg-slate-100 rounded-xl font-bold text-xs outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition-all"
                value={editando.nuevaFechaISO}
                onChange={(e) => onChange({ ...editando, nuevaFechaISO: e.target.value })}
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Hora</label>
              <input
                type="time"
                className="w-full p-3 bg-slate-100 rounded-xl font-bold text-xs outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition-all"
                value={editando.nuevaHora}
                onChange={(e) => onChange({ ...editando, nuevaHora: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Acción</label>
            <select
              className="w-full p-3 bg-slate-100 rounded-xl font-bold text-sm outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition-all"
              value={editando.nuevaAccion}
              onChange={(e) => onChange({ ...editando, nuevaAccion: e.target.value as 'Entrada' | 'Salida' })}
            >
              <option value="Entrada">ENTRADA</option>
              <option value="Salida">SALIDA</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Centro / Tarea</label>
            <select
              className="w-full p-3 bg-slate-100 rounded-xl font-bold text-sm outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition-all"
              value={editando.nuevaTareaId}
              onChange={(e) => onChange({ ...editando, nuevaTareaId: e.target.value })}
            >
              {tareas.map((t: Tarea) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Ubicación / Nota</label>
            <input
              type="text"
              placeholder="Ej: Corrección manual, dirección..."
              className="w-full p-3 bg-slate-100 rounded-xl font-semibold text-xs outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition-all"
              value={editando.nuevasObservaciones}
              onChange={(e) => onChange({ ...editando, nuevasObservaciones: e.target.value })}
            />
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-3 font-bold text-xs text-slate-400 uppercase hover:text-slate-600 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onSave}
            className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold text-xs uppercase shadow-md transition-all cursor-pointer"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

interface ModalEditarTramoProps {
  editandoTramo: EditTramoState | null;
  tareas: Tarea[];
  onChange: (next: EditTramoState) => void;
  onCancel: () => void;
  onSave: () => void;
}

export function ModalEditarTramo({
  editandoTramo,
  tareas,
  onChange,
  onCancel,
  onSave,
}: ModalEditarTramoProps) {
  if (!editandoTramo) return null;

  const minE = convertTimeToMinutes(editandoTramo.nuevaHoraEntrada);
  const minS = convertTimeToMinutes(editandoTramo.nuevaHoraSalida);
  const duracion = minS - minE;
  const duracionValida = Boolean(editandoTramo.nuevaHoraEntrada && editandoTramo.nuevaHoraSalida && duracion > 0);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 print:hidden">
      <div className="bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl space-y-4 border border-slate-100 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-blue-600">
            <Clock className="w-5 h-5" />
            <h2 className="text-lg font-black uppercase tracking-tight">Editar Jornada</h2>
          </div>
          <span className="text-[10px] font-black uppercase bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full truncate max-w-[130px]">
            {editandoTramo.usuarioNombre}
          </span>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Fecha</label>
            <input
              type="date"
              className="w-full p-3 bg-slate-100 rounded-xl font-bold text-sm outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition-all"
              value={editandoTramo.nuevaFechaISO}
              onChange={(e) => onChange({ ...editandoTramo, nuevaFechaISO: e.target.value })}
            />
          </div>

          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Centro / Tarea</label>
            <select
              className="w-full p-3 bg-slate-100 rounded-xl font-bold text-sm outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition-all"
              value={editandoTramo.nuevaTareaId}
              onChange={(e) => onChange({ ...editandoTramo, nuevaTareaId: e.target.value })}
            >
              {tareas.map((t: Tarea) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-black text-emerald-600 uppercase block mb-1">Hora Entrada</label>
              <input
                type="time"
                className="w-full p-3 bg-slate-100 rounded-xl font-bold text-sm outline-none border border-slate-200 focus:border-emerald-500 focus:bg-white transition-all"
                value={editandoTramo.nuevaHoraEntrada}
                onChange={(e) => onChange({ ...editandoTramo, nuevaHoraEntrada: e.target.value })}
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-rose-500 uppercase block mb-1">Hora Salida</label>
              <input
                type="time"
                className="w-full p-3 bg-slate-100 rounded-xl font-bold text-sm outline-none border border-slate-200 focus:border-rose-500 focus:bg-white transition-all"
                value={editandoTramo.nuevaHoraSalida}
                onChange={(e) => onChange({ ...editandoTramo, nuevaHoraSalida: e.target.value })}
              />
            </div>
          </div>

          <div
            className={`p-2.5 rounded-xl text-xs font-black flex items-center justify-between border ${
              duracionValida
                ? 'bg-blue-50 text-blue-800 border-blue-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            <span>Duración resultante:</span>
            <span>{duracionValida ? formatDuration(duracion) : 'La salida debe ser posterior'}</span>
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-3 font-bold text-xs text-slate-400 uppercase hover:text-slate-600 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={!duracionValida || !editandoTramo.nuevaFechaISO}
            className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-2xl font-bold text-xs uppercase shadow-md transition-all cursor-pointer"
          >
            Guardar Cambios
          </button>
        </div>
      </div>
    </div>
  );
}

interface ModalFichajeManualProps {
  form: ManualFormState;
  usuarios: Usuario[];
  tareas: Tarea[];
  onChange: (next: ManualFormState) => void;
  onCancel: () => void;
  onSave: () => void;
}

export function ModalFichajeManual({
  form,
  usuarios,
  tareas,
  onChange,
  onCancel,
  onSave,
}: ModalFichajeManualProps) {
  if (!form.open) return null;

  const minE = convertTimeToMinutes(form.horaEntrada);
  const minS = convertTimeToMinutes(form.horaSalida);
  const durTramo = minS - minE;
  const tramoValido = Boolean(form.horaEntrada && form.horaSalida && durTramo > 0);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 print:hidden">
      <div className="bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl space-y-4 border border-slate-100 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center gap-2 text-blue-600">
          <FolderPlus className="w-5 h-5" />
          <h2 className="text-lg font-black uppercase tracking-tight">
            {form.isResolution ? 'Completar Registro' : 'Añadir Fichaje'}
          </h2>
        </div>

        {form.isResolution && form.contextoResolucion && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-[11px] font-bold text-amber-800 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <span>{form.contextoResolucion}</span>
          </div>
        )}

        {!form.isResolution && (
          <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => onChange({ ...form, modo: 'tramo' })}
              className={`flex-1 py-2 rounded-lg text-[11px] font-black uppercase transition-all cursor-pointer ${
                form.modo === 'tramo'
                  ? 'bg-white text-blue-700 shadow-sm border border-slate-200/70'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Jornada (E + S)
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...form, modo: 'individual' })}
              className={`flex-1 py-2 rounded-lg text-[11px] font-black uppercase transition-all cursor-pointer ${
                form.modo === 'individual'
                  ? 'bg-white text-blue-700 shadow-sm border border-slate-200/70'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Marcaje suelto
            </button>
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Colaborador</label>
            <select
              className="w-full p-3 bg-slate-100 rounded-xl font-bold text-sm outline-none border border-slate-200 disabled:opacity-70 focus:border-blue-500 focus:bg-white transition-all"
              value={form.userId}
              onChange={(e) => onChange({ ...form, userId: e.target.value })}
              disabled={form.isResolution}
            >
              <option value="">Selecciona colaborador...</option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Centro / Tarea</label>
            <select
              className="w-full p-3 bg-slate-100 rounded-xl font-bold text-sm outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition-all"
              value={form.taskId}
              onChange={(e) => onChange({ ...form, taskId: e.target.value })}
            >
              <option value="">Selecciona centro...</option>
              {tareas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </div>

          {form.modo === 'tramo' && !form.isResolution ? (
            <>
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Fecha</label>
                <input
                  type="date"
                  className="w-full p-3 bg-slate-100 rounded-xl font-bold text-xs outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition-all"
                  value={form.fechaISO}
                  onChange={(e) => onChange({ ...form, fechaISO: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-black text-emerald-600 uppercase block mb-1">Entrada</label>
                  <input
                    type="time"
                    className="w-full p-3 bg-slate-100 rounded-xl font-bold text-xs outline-none border border-slate-200 focus:border-emerald-500 focus:bg-white transition-all"
                    value={form.horaEntrada}
                    onChange={(e) => onChange({ ...form, horaEntrada: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-rose-500 uppercase block mb-1">Salida</label>
                  <input
                    type="time"
                    className="w-full p-3 bg-slate-100 rounded-xl font-bold text-xs outline-none border border-slate-200 focus:border-rose-500 focus:bg-white transition-all"
                    value={form.horaSalida}
                    onChange={(e) => onChange({ ...form, horaSalida: e.target.value })}
                  />
                </div>
              </div>
              <div
                className={`p-2 rounded-xl text-[11px] font-black flex items-center justify-between border ${
                  tramoValido
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                <span>Jornada a registrar:</span>
                <span>{tramoValido ? formatDuration(durTramo) : 'Revisa horas'}</span>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Fecha</label>
                  <input
                    type="date"
                    className="w-full p-3 bg-slate-100 rounded-xl font-bold outline-none text-xs border border-slate-200 disabled:opacity-70 focus:border-blue-500 focus:bg-white transition-all"
                    value={form.fechaISO}
                    onChange={(e) => onChange({ ...form, fechaISO: e.target.value })}
                    disabled={form.isResolution}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Hora</label>
                  <input
                    type="time"
                    className="w-full p-3 bg-slate-100 rounded-xl font-bold outline-none text-xs border border-slate-200 focus:border-blue-500 focus:bg-white transition-all"
                    value={form.hora}
                    onChange={(e) => onChange({ ...form, hora: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Acción</label>
                <select
                  className="w-full p-3 bg-slate-100 rounded-xl font-bold text-sm outline-none border border-slate-200 disabled:opacity-70 focus:border-blue-500 focus:bg-white transition-all"
                  value={form.accion}
                  onChange={(e) => onChange({ ...form, accion: e.target.value as 'Entrada' | 'Salida' })}
                  disabled={form.isResolution}
                >
                  <option value="Entrada">ENTRADA</option>
                  <option value="Salida">SALIDA</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Nota / Observación</label>
            <input
              type="text"
              placeholder="Ej: Manual, Olvido de fichaje..."
              className="w-full p-3 bg-slate-100 rounded-xl font-semibold text-xs outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition-all"
              value={form.observaciones}
              onChange={(e) => onChange({ ...form, observaciones: e.target.value })}
            />
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-3 font-bold text-xs text-slate-400 uppercase hover:text-slate-600 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={form.modo === 'tramo' && !form.isResolution && !tramoValido}
            className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-2xl font-bold text-xs uppercase shadow-md transition-all cursor-pointer"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
