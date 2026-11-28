import { formatCoordsShort, formatDetailedAddress } from './utils/location';

export interface Usuario { id: string; nombre: string; activo: boolean; }
export interface Tarea { id: string; nombre: string; esDefault: boolean; activo: boolean; }
export interface ConfiguracionResponse { usuarios: Usuario[]; tareas: Tarea[]; }

export interface EditarRegistroPayload {
  usuarioId: string;
  fecha: string;
  nuevaFecha?: string;
  horaOriginal: string;
  accionOriginal: string;
  nuevaHora: string;
  nuevaAccion: string;
  nuevaTareaId: string;
  nuevaTareaNombre: string;
  nuevasObservaciones?: string;
}

// URL OPERATIVA DIARIA REAL DE GOOGLE APPS SCRIPT
const URL_WEB_APP = "https://script.google.com/macros/s/AKfycbzvdboP8zEikvDvihTkWPmSKkiwX_OBs8uW-tTEokpp1Q0ppXuYe_Kfaet44-JKK0-O/exec";

export const obtenerConfiguracion = async (): Promise<ConfiguracionResponse> => {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(`${URL_WEB_APP}?_t=${Date.now()}`, { signal: controller.signal });
    clearTimeout(timeoutId);
    return await res.json();
  } catch (error) { 
    console.error("Error al obtener configuración:", error);
    return { usuarios: [], tareas: [] }; 
  }
};

export const enviarFichaje = async (datos: any): Promise<void> => {
  await fetch(URL_WEB_APP, { method: 'POST', mode: 'no-cors', body: JSON.stringify(datos) });
};

export const añadirConfiguracion = async (tipo: string, nombre: string, esDefault: string = "SÍ") => {
  const payload = { tipoAccion: tipo, nombre: nombre.trim(), esDefault };
  await fetch(URL_WEB_APP, { method: 'POST', mode: 'no-cors', body: JSON.stringify(payload) });
};

export const eliminarRegistro = async (
  fecha: string,
  hEntrada: string,
  hSalida: string,
  usuarioId: string,
  tareaId: string,
  accion?: string
) => {
  const payload = {
    tipoAccion: "borrar_registro",
    fecha,
    horaEntrada: hEntrada,
    horaSalida: hSalida,
    usuarioId,
    tareaId,
    accion: accion || ""
  };
  await fetch(URL_WEB_APP, { method: 'POST', mode: 'no-cors', body: JSON.stringify(payload) });
};

export const actualizarRegistro = async (datos: EditarRegistroPayload) => {
  const payload = { tipoAccion: "editar_registro", ...datos };
  await fetch(URL_WEB_APP, { method: 'POST', mode: 'no-cors', body: JSON.stringify(payload) });
};

export const editarConfiguracion = async (tipo: string, id: string, nuevoNombre: string) => {
  const payload = { tipoAccion: "editar_config", tipo, id, nuevoNombre: nuevoNombre.trim() };
  await fetch(URL_WEB_APP, { method: 'POST', mode: 'no-cors', body: JSON.stringify(payload) });
};

export const toggleEstadoConfiguracion = async (tipo: string, id: string) => {
  const payload = { tipoAccion: "toggle_estado_config", tipo, id };
  await fetch(URL_WEB_APP, { method: 'POST', mode: 'no-cors', body: JSON.stringify(payload) });
};

export const archivarDatosAntiguos = async (fechaCorte: string) => {
  const payload = { tipoAccion: "archivar_datos", fechaCorte };
  await fetch(URL_WEB_APP, { method: 'POST', mode: 'no-cors', body: JSON.stringify(payload) });
};

export const obtenerUbicacionDetallada = async (lat: number, lon: number): Promise<string> => {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=es&lat=${lat}&lon=${lon}`,
      { signal: controller.signal }
    );
    clearTimeout(timeoutId);
    if (!res.ok) {
      return formatCoordsShort(lat, lon);
    }
    const data = await res.json();
    return formatDetailedAddress(data.address, lat, lon);
  } catch (error) { 
    console.error("Error al geocodificar ubicación detallada:", error);
    return formatCoordsShort(lat, lon);
  }
};

// Alias de compatibilidad
export const obtenerCodigoPostal = obtenerUbicacionDetallada;

export const obtenerRegistros = async (incluirHistorico: boolean = false): Promise<any[]> => {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(`${URL_WEB_APP}?action=get_registros&incluirHistorico=${incluirHistorico}&_t=${Date.now()}`, {
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) { 
    console.error("Error al obtener registros:", error);
    return []; 
  }
};
