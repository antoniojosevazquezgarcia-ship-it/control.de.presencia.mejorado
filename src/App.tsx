import { useState, useEffect, useMemo, useRef } from 'react';
import { 
  obtenerConfiguracion, 
  enviarFichaje, 
  obtenerUbicacionDetallada, 
  obtenerRegistros, 
  añadirConfiguracion, 
  eliminarRegistro, 
  actualizarRegistro, 
  editarConfiguracion, 
  toggleEstadoConfiguracion, 
  archivarDatosAntiguos
} from './api';
import type { Usuario, Tarea } from './api';
import {
  formatearFechaES,
  convertToISODate,
  convertToESDate,
  convertTimeToMinutes,
  normalizeTimeForInput,
  formatDuration,
  getLocalDateISO,
  getPresetRange,
} from './utils/dateUtils';
import { formatCoordsShort, formatGPSObs } from './utils/location';
import { LocationBadge } from './components/LocationBadge';
import {
  ModalEditarIndividual,
  ModalEditarTramo,
  ModalFichajeManual,
  type EditIndividualState,
  type EditTramoState,
  type ManualFormState,
} from './components/EditModals';
import { 
  Clock, 
  Calendar, 
  TrendingUp, 
  Settings, 
  Plus, 
  Trash2, 
  Edit, 
  LogOut, 
  Printer, 
  AlertTriangle, 
  CalendarDays, 
  User, 
  RefreshCw, 
  FolderOpen,
  CheckCircle2,
  Archive,
  Zap,
  RotateCcw,
  SlidersHorizontal
} from 'lucide-react';

function App() {
  const [tabActiva, setTabActiva] = useState('fichaje');

  // --- 1. CARGA INSTANTÁNEA DESDE CACHÉ LOCAL (0 SEGUNDOS DE ESPERA) ---
  const [usuarios, setUsuarios] = useState<Usuario[]>(() => {
    try {
      const c = localStorage.getItem('cp_cache_usuarios');
      return c ? JSON.parse(c) : [];
    } catch { return []; }
  });

  const [tareas, setTareas] = useState<Tarea[]>(() => {
    try {
      const c = localStorage.getItem('cp_cache_tareas');
      return c ? JSON.parse(c) : [];
    } catch { return []; }
  });

  const [registrosBrutos, setRegistrosBrutos] = useState<any[]>(() => {
    try {
      const c = localStorage.getItem('cp_cache_registros');
      return c ? JSON.parse(c) : [];
    } catch { return []; }
  });

  // Solo mostramos pantalla de carga si no existe NINGÚN dato previo en caché
  const [cargandoInicial, setCargandoInicial] = useState(() => {
    return !localStorage.getItem('cp_cache_usuarios');
  });
  const [sincronizandoFondo, setSincronizandoFondo] = useState(false);

  // --- 2. REGISTRO Y PERSISTENCIA DEL ÚLTIMO VOLCADO A HISTÓRICO ---
  const [ultimoVolcado, setUltimoVolcado] = useState<{ fechaCorte: string; fechaEjecucion: string } | null>(() => {
    try {
      const v = localStorage.getItem('cp_ultimo_volcado');
      return v ? JSON.parse(v) : null;
    } catch { return null; }
  });

  // Persistencia de los estados cargada desde localStorage
  const [usuarioId, setUsuarioId] = useState(() => localStorage.getItem('cp_usuarioId') || '');
  const [tareaId, setTareaId] = useState(() => localStorage.getItem('cp_tareaId') || '');
  const [usuarioDiarioId, setUsuarioDiarioId] = useState(() => localStorage.getItem('cp_usuarioDiarioId') || 'TODOS');
  const [tareaDiarioId, setTareaDiarioId] = useState(() => localStorage.getItem('cp_tareaDiarioId') || 'TODOS');
  const [usuarioAnalisisId, setUsuarioAnalisisId] = useState(() => localStorage.getItem('cp_usuarioAnalisisId') || '');
  
  const [nuevoOperario, setNuevoOperario] = useState('');
  const [nuevoCentro, setNuevoCentro] = useState('');
  const [refrescando, setRefrescando] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: 'exito' | 'error' | 'info' } | null>(null);

  // Notificación flotante Toast para fichaje instantáneo (sin modales engorrosos)
  const [toastFichaje, setToastFichaje] = useState<{
    visible: boolean;
    accion: string;
    hora: string;
    usuario: string;
    ubicacion?: string;
    estado: 'guardando' | 'completado' | 'error';
  } | null>(null);
  const toastTimeoutRef = useRef<any>(null);
  
  // Estados de Históricos, Auditoría, Edición e Impresión
  const [incluirHistorico, setIncluirHistorico] = useState(false);
  const [filtroEstadoDiario, setFiltroEstadoDiario] = useState<'todos' | 'incompletos' | 'completos'>('todos');
  const [fechaCorteArchivo, setFechaCorteArchivo] = useState('');
  
  // Modales
  const [modalSalirOpen, setModalSalirOpen] = useState(false);
  const [editando, setEditando] = useState<EditIndividualState | null>(null);
  const [editandoTramo, setEditandoTramo] = useState<EditTramoState | null>(null);
  const [editandoConfig, setEditandoConfig] = useState<{ tipo: string; id: string; nombre: string } | null>(null);

  // Modal de Fichaje Manual (Jornada completa o Marcaje individual) y Resolución de Huérfanos
  const [manualForm, setManualForm] = useState<ManualFormState>({
    open: false,
    modo: 'tramo',
    isResolution: false,
    userId: '',
    taskId: '',
    fechaISO: getLocalDateISO(),
    hora: '',
    horaEntrada: '08:00',
    horaSalida: '16:00',
    accion: 'Entrada',
    observaciones: 'Manual',
  });

  // Reloj en tiempo real
  const [horaActualLocal, setHoraActualLocal] = useState('');
  const [fechaActualLocal, setFechaActualLocal] = useState('');

  const [filtroDesde, setFiltroDesde] = useState(() => getPresetRange('semana').desde);
  const [filtroHasta, setFiltroHasta] = useState(() => getPresetRange('semana').hasta);

  // Sincronizar persistencia con localStorage
  useEffect(() => { localStorage.setItem('cp_usuarioId', usuarioId); }, [usuarioId]);
  useEffect(() => { localStorage.setItem('cp_tareaId', tareaId); }, [tareaId]);
  useEffect(() => { localStorage.setItem('cp_usuarioDiarioId', usuarioDiarioId); }, [usuarioDiarioId]);
  useEffect(() => { localStorage.setItem('cp_tareaDiarioId', tareaDiarioId); }, [tareaDiarioId]);
  useEffect(() => { localStorage.setItem('cp_usuarioAnalisisId', usuarioAnalisisId); }, [usuarioAnalisisId]);

  // Actualizar reloj dinámico
  useEffect(() => {
    const updateTime = () => {
      const ahora = new Date();
      setHoraActualLocal(ahora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      setFechaActualLocal(ahora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Sincronización en segundo plano al montar la aplicación
  useEffect(() => {
    const sincronizarDatos = async () => {
      setSincronizandoFondo(true);
      try {
        const [config, registros] = await Promise.all([obtenerConfiguracion(), obtenerRegistros(false)]);
        
        if (config.usuarios && config.usuarios.length > 0) {
          setUsuarios(config.usuarios);
          localStorage.setItem('cp_cache_usuarios', JSON.stringify(config.usuarios));
          
          const usuariosActivos = config.usuarios.filter(u => u.activo !== false);
          if (usuariosActivos.length > 0) {
            if (!usuarioAnalisisId) setUsuarioAnalisisId(usuariosActivos[0].id);
          }
        }
        
        if (config.tareas && config.tareas.length > 0) {
          setTareas(config.tareas);
          localStorage.setItem('cp_cache_tareas', JSON.stringify(config.tareas));
          
          const tareasActivas = config.tareas.filter(t => t.activo !== false);
          if (tareasActivas.length > 0 && !tareaId) {
            const def = tareasActivas.find((t: Tarea) => t.esDefault);
            setTareaId(def ? def.id : tareasActivas[0].id);
          }
        }

        if (registros && registros.length > 0) {
          setRegistrosBrutos(registros);
          localStorage.setItem('cp_cache_registros', JSON.stringify(registros));
        }
      } catch (e) { 
        console.error("Error sincronizando en segundo plano:", e); 
      } finally { 
        setCargandoInicial(false);
        setSincronizandoFondo(false);
      }
    };

    sincronizarDatos();
  }, []);

  const refrescarDatos = async (forzarHistorico?: boolean) => {
    setRefrescando(true);
    const consultarH = forzarHistorico !== undefined ? forzarHistorico : incluirHistorico;
    try {
      const data = await obtenerRegistros(consultarH);
      if (Array.isArray(data) && data.length > 0) {
        setRegistrosBrutos(data);
        if (!consultarH) {
          localStorage.setItem('cp_cache_registros', JSON.stringify(data));
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setRefrescando(false);
    }
  };

  useEffect(() => {
    if (tabActiva !== 'fichaje' && !cargandoInicial) {
      refrescarDatos();
    }
  }, [tabActiva, incluirHistorico, cargandoInicial]);

  const handlePrint = () => window.print();

  // Calcular dinámicamente el estado actual del usuario hoy para el indicador y alertas
  const estadoUsuarioHoy = useMemo(() => {
    if (!usuarioId) return null;
    const hoyES = new Date().toLocaleDateString('es-ES');
    
    // Obtener los marcajes del usuario hoy
    const registrosHoy = registrosBrutos.filter((r: any[], idx: number) => {
      if (idx === 0 || !r[0] || r[0] === "Fecha") return false;
      const [fR, , , , , , , , uId] = r;
      return String(uId) === String(usuarioId) && fR === hoyES;
    });

    if (registrosHoy.length === 0) return { estado: 'SIN_REGISTROS' };

    // Ordenar por hora para sacar el último marcaje
    const ordenados = [...registrosHoy].sort((a, b) => {
      return convertTimeToMinutes(a[1]) - convertTimeToMinutes(b[1]);
    });
    const ultimo = ordenados[ordenados.length - 1];

    return {
      estado: ultimo[3] === 'Entrada' ? 'DENTRO' : 'FUERA',
      hora: ultimo[1],
      centro: ultimo[4]
    };
  }, [usuarioId, registrosBrutos]);

  // --- 3. FICHAJE ULTRA-ÁGIL E INSTANTÁNEO (< 100ms) ---
  const handleFichaje = async (accion: 'Entrada' | 'Salida') => {
    if (!usuarioId) return;

    // Control de advertencia por doble Entrada o doble Salida
    if (estadoUsuarioHoy) {
      if (accion === 'Entrada' && estadoUsuarioHoy.estado === 'DENTRO') {
        const confirmar = window.confirm(
          `¡Atención! Tu último registro de hoy es de ENTRADA (a las ${estadoUsuarioHoy.hora} en ${estadoUsuarioHoy.centro}). ` + 
          `¿Quieres registrar otra ENTRADA?`
        );
        if (!confirmar) return;
      } else if (accion === 'Salida' && estadoUsuarioHoy.estado === 'FUERA') {
        const confirmar = window.confirm(
          `¡Atención! Tu último registro de hoy es de SALIDA (a las ${estadoUsuarioHoy.hora}). ` + 
          `¿Quieres registrar otra SALIDA?`
        );
        if (!confirmar) return;
      } else if (accion === 'Salida' && estadoUsuarioHoy.estado === 'SIN_REGISTROS') {
        const confirmar = window.confirm(
          `¡Atención! No tienes ningún registro de ENTRADA para el día de hoy. ` + 
          `¿Quieres registrar una SALIDA de todos modos?`
        );
        if (!confirmar) return;
      }
    }

    const user = usuarios.find((u: Usuario) => u.id === usuarioId);
    const task = tareas.find((t: Tarea) => t.id === tareaId);
    const fechaActual = new Date().toLocaleDateString('es-ES');
    const horaActual = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    
    // Vibración háptica en móviles si está soportado
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(60);
    }

    // 1. ACTUALIZACIÓN OPTIMISTA INMEDIATA (La UI responde al instante)
    const nuevoRegistroProvisional = [
      fechaActual, horaActual, user?.nombre || '', accion, task?.nombre || '',
      '0', '0', 'Sincronizando...', user?.id || '', task?.id || ''
    ];
    
    setRegistrosBrutos(prev => {
      const updated = [...prev, nuevoRegistroProvisional];
      localStorage.setItem('cp_cache_registros', JSON.stringify(updated));
      return updated;
    });

    // 2. MOSTRAR TOAST FLOTANTE ULTRA-RÁPIDO
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastFichaje({
      visible: true,
      accion,
      hora: horaActual,
      usuario: user?.nombre || 'Colaborador',
      estado: 'guardando'
    });

    // 3. OBTENCIÓN DE GPS RÁPIDO Y ENVÍO EN SEGUNDO PLANO
    const finalizarEnvio = async (lat: number, lon: number, obs: string) => {
      try {
        await enviarFichaje({
          tipoAccion: "fichaje", fecha: fechaActual, hora: horaActual,
          usuarioId: user?.id, usuarioNombre: user?.nombre, accion,
          tareaId: task?.id, tareaNombre: task?.nombre,
          latitud: lat, longitud: lon, observaciones: obs 
        });

        setRegistrosBrutos(prev => {
          const updated = prev.map(r => 
            (r[8] === user?.id && r[9] === task?.id && r[0] === fechaActual && r[1] === horaActual)
              ? [fechaActual, horaActual, user?.nombre || '', accion, task?.nombre || '', String(lat), String(lon), obs, user?.id || '', task?.id || '']
              : r
          );
          localStorage.setItem('cp_cache_registros', JSON.stringify(updated));
          return updated;
        });

        setToastFichaje(prev => prev ? { ...prev, estado: 'completado', ubicacion: obs } : null);
        toastTimeoutRef.current = setTimeout(() => {
          setToastFichaje(null);
        }, 4200);
      } catch (err) {
        console.error("Error enviando fichaje:", err);
        setToastFichaje(prev => prev ? { ...prev, estado: 'completado', ubicacion: 'Guardado local' } : null);
        toastTimeoutRef.current = setTimeout(() => {
          setToastFichaje(null);
        }, 3800);
      }
    };

    // Intentar geolocalización precisa (Calle + Nº + Localidad + CP) con respaldo en coordenadas exactas
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const ubicacion = await obtenerUbicacionDetallada(pos.coords.latitude, pos.coords.longitude);
            await finalizarEnvio(pos.coords.latitude, pos.coords.longitude, ubicacion);
          } catch {
            await finalizarEnvio(
              pos.coords.latitude,
              pos.coords.longitude,
              formatCoordsShort(pos.coords.latitude, pos.coords.longitude)
            );
          }
        },
        async () => {
          await finalizarEnvio(0, 0, 'Sin GPS');
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
      );
    } else {
      await finalizarEnvio(0, 0, 'Sin GPS');
    }
  };

  // Borrar marcaje individual
  const handleBorrarIndividual = async (fecha: string, hora: string, accion: 'Entrada' | 'Salida', uId: string, tId: string, uNombre: string) => {
    if (!window.confirm(`¿Seguro que quieres borrar el marcaje de ${accion.toUpperCase()} de las ${hora} para ${uNombre}?`)) return;
    
    const fechaISO = convertToISODate(fecha);
    const horaMin = convertTimeToMinutes(hora);

    setRegistrosBrutos(prev => {
      let eliminado = false;
      const updated = prev.filter(r => {
        if (
          !eliminado &&
          String(r[8]) === String(uId) && 
          convertToISODate(String(r[0])) === fechaISO && 
          convertTimeToMinutes(String(r[1])) === horaMin &&
          String(r[3]) === String(accion)
        ) {
          eliminado = true;
          return false;
        }
        return true;
      });
      localStorage.setItem('cp_cache_registros', JSON.stringify(updated));
      return updated;
    });
    
    setMensaje({ texto: 'Marcaje eliminado con éxito.', tipo: 'exito' });
    setTimeout(() => setMensaje(null), 2500);

    try { 
      await eliminarRegistro(fecha, hora, "", uId, tId, accion); 
      setTimeout(() => refrescarDatos(), 1200);
    } catch (e) { 
      refrescarDatos(); 
    }
  };

  // Borrado de tramo completo (Entrada + Salida)
  const handleBorrarTramoCompleto = async (fecha: string, hEntrada: string, hSalida: string, uId: string, tId: string, uNombre: string) => {
    if (!window.confirm(`¿Seguro que quieres borrar el tramo COMPLETO de ${uNombre} (${hEntrada} a ${hSalida})? Se eliminarán ambas marcas en la base de datos.`)) return;

    const fechaISO = convertToISODate(fecha);
    const minE = convertTimeToMinutes(hEntrada);
    const minS = convertTimeToMinutes(hSalida);

    setRegistrosBrutos(prev => {
      const updated = prev.filter(r => !(
        String(r[8]) === String(uId) && 
        convertToISODate(String(r[0])) === fechaISO && 
        (convertTimeToMinutes(String(r[1])) === minE || convertTimeToMinutes(String(r[1])) === minS)
      ));
      localStorage.setItem('cp_cache_registros', JSON.stringify(updated));
      return updated;
    });

    setMensaje({ texto: 'Jornada eliminada con éxito.', tipo: 'exito' });
    setTimeout(() => setMensaje(null), 2500);

    try { 
      await eliminarRegistro(fecha, hEntrada, hSalida, uId, tId);
      setTimeout(() => refrescarDatos(), 1200);
    } catch (e) { 
      refrescarDatos(); 
    }
  };

  // Guardar edición de marcaje individual (incluyendo cambio de fecha y nota)
  const handleGuardarEdicion = async () => {
    if (!editando) return;
    if (!editando.nuevaFechaISO || !editando.nuevaHora) {
      alert("Indica una fecha y hora válidas.");
      return;
    }
    const t = tareas.find((task: Tarea) => task.id === editando.nuevaTareaId);
    const u = usuarios.find((user: Usuario) => user.id === editando.usuarioId);
    const fechaOrigISO = convertToISODate(editando.fechaOriginal);
    const fechaCambio = editando.nuevaFechaISO !== fechaOrigISO;
    const nuevaFechaES = fechaCambio ? convertToESDate(editando.nuevaFechaISO) : editando.fechaOriginal;
    const horaOrigMin = convertTimeToMinutes(editando.horaOriginal);

    setRegistrosBrutos(prev => {
      let actualizado = false;
      const updated = prev.map(r => {
        if (
          !actualizado &&
          String(r[8]) === String(editando.usuarioId) && 
          convertToISODate(String(r[0])) === fechaOrigISO && 
          convertTimeToMinutes(String(r[1])) === horaOrigMin &&
          String(r[3]) === String(editando.accionOriginal)
        ) {
          actualizado = true;
          return [
            nuevaFechaES,
            editando.nuevaHora,
            u?.nombre || r[2],
            editando.nuevaAccion,
            t?.nombre || r[4],
            r[5],
            r[6],
            editando.nuevasObservaciones.trim() || r[7],
            editando.usuarioId,
            editando.nuevaTareaId
          ];
        }
        return r;
      });
      localStorage.setItem('cp_cache_registros', JSON.stringify(updated));
      return updated;
    });

    setMensaje({ texto: '¡Marcaje actualizado con éxito!', tipo: 'exito' });
    const copia = { ...editando };
    setEditando(null);
    setTimeout(() => setMensaje(null), 3000);

    try {
      await actualizarRegistro({
        usuarioId: copia.usuarioId,
        fecha: copia.fechaOriginal,
        nuevaFecha: fechaCambio ? nuevaFechaES : undefined,
        horaOriginal: copia.horaOriginal,
        accionOriginal: copia.accionOriginal,
        nuevaHora: copia.nuevaHora,
        nuevaAccion: copia.nuevaAccion,
        nuevaTareaId: copia.nuevaTareaId,
        nuevaTareaNombre: t?.nombre || '',
        nuevasObservaciones: copia.nuevasObservaciones !== copia.observacionesOriginal
          ? copia.nuevasObservaciones.trim()
          : undefined,
      });
      setTimeout(() => refrescarDatos(), 1200);
    } catch (e) { 
      refrescarDatos(); 
    }
  };

  // Guardar edición integral de una jornada completa (Entrada + Salida + Fecha + Centro)
  const handleGuardarEdicionTramo = async () => {
    if (!editandoTramo) return;
    const minE = convertTimeToMinutes(editandoTramo.nuevaHoraEntrada);
    const minS = convertTimeToMinutes(editandoTramo.nuevaHoraSalida);
    if (!editandoTramo.nuevaFechaISO || !editandoTramo.nuevaHoraEntrada || !editandoTramo.nuevaHoraSalida || minS <= minE) {
      alert("Revisa la fecha y asegúrate de que la hora de salida sea posterior a la entrada.");
      return;
    }

    const t = tareas.find((task: Tarea) => task.id === editandoTramo.nuevaTareaId);
    const u = usuarios.find((user: Usuario) => user.id === editandoTramo.usuarioId);
    const fechaOrigISO = convertToISODate(editandoTramo.fechaOriginal);
    const fechaCambio = editandoTramo.nuevaFechaISO !== fechaOrigISO;
    const nuevaFechaES = fechaCambio ? convertToESDate(editandoTramo.nuevaFechaISO) : editandoTramo.fechaOriginal;
    const inicioOrigMin = convertTimeToMinutes(editandoTramo.inicioOriginal);
    const finOrigMin = convertTimeToMinutes(editandoTramo.finOriginal);

    setRegistrosBrutos(prev => {
      let editadaE = false;
      let editadaS = false;
      const updated = prev.map(r => {
        if (String(r[8]) === String(editandoTramo.usuarioId) && convertToISODate(String(r[0])) === fechaOrigISO) {
          if (!editadaE && String(r[3]) === 'Entrada' && convertTimeToMinutes(String(r[1])) === inicioOrigMin) {
            editadaE = true;
            return [nuevaFechaES, editandoTramo.nuevaHoraEntrada, u?.nombre || r[2], 'Entrada', t?.nombre || r[4], r[5], r[6], r[7], editandoTramo.usuarioId, editandoTramo.nuevaTareaId];
          }
          if (!editadaS && String(r[3]) === 'Salida' && convertTimeToMinutes(String(r[1])) === finOrigMin) {
            editadaS = true;
            return [nuevaFechaES, editandoTramo.nuevaHoraSalida, u?.nombre || r[2], 'Salida', t?.nombre || r[4], r[5], r[6], r[7], editandoTramo.usuarioId, editandoTramo.nuevaTareaId];
          }
        }
        return r;
      });
      localStorage.setItem('cp_cache_registros', JSON.stringify(updated));
      return updated;
    });

    const copia = { ...editandoTramo };
    setEditandoTramo(null);
    setMensaje({ texto: '¡Jornada actualizada con éxito!', tipo: 'exito' });
    setTimeout(() => setMensaje(null), 3000);

    try {
      await actualizarRegistro({
        usuarioId: copia.usuarioId,
        fecha: copia.fechaOriginal,
        nuevaFecha: fechaCambio ? nuevaFechaES : undefined,
        horaOriginal: copia.inicioOriginal,
        accionOriginal: 'Entrada',
        nuevaHora: copia.nuevaHoraEntrada,
        nuevaAccion: 'Entrada',
        nuevaTareaId: copia.nuevaTareaId,
        nuevaTareaNombre: t?.nombre || '',
      });
      await actualizarRegistro({
        usuarioId: copia.usuarioId,
        fecha: copia.fechaOriginal,
        nuevaFecha: fechaCambio ? nuevaFechaES : undefined,
        horaOriginal: copia.finOriginal,
        accionOriginal: 'Salida',
        nuevaHora: copia.nuevaHoraSalida,
        nuevaAccion: 'Salida',
        nuevaTareaId: copia.nuevaTareaId,
        nuevaTareaNombre: t?.nombre || '',
      });
      setTimeout(() => refrescarDatos(), 1400);
    } catch (e) {
      refrescarDatos();
    }
  };

  // Abrir modal de fichaje manual para resolver un registro huérfano
  const abrirResolucionHuerfano = (huerfano: any, accionFaltante: 'Entrada' | 'Salida') => {
    let horaSugerida = '';
    if (huerfano.hora) {
      const [h, m] = String(huerfano.hora).split(':').map(Number);
      if (!isNaN(h) && !isNaN(m)) {
        const sugeridaH = accionFaltante === 'Salida' ? (h + 8) % 24 : (h + 16) % 24;
        horaSugerida = `${String(sugeridaH).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      }
    }

    setManualForm({
      open: true,
      modo: 'individual',
      isResolution: true,
      contextoResolucion: `Completando ${huerfano.tipo} de las ${huerfano.hora} (${huerfano.fechaOriginal}) de ${huerfano.user}`,
      userId: huerfano.userId,
      taskId: huerfano.taskId,
      fechaISO: convertToISODate(huerfano.fechaOriginal),
      hora: horaSugerida,
      horaEntrada: '08:00',
      horaSalida: '16:00',
      accion: accionFaltante,
      observaciones: 'Resolución Huérfano',
    });
  };

  // Abrir fichaje manual en limpio (por defecto en modo Jornada Completa E+S)
  const abrirFichajeManualNuevo = () => {
    const ahora = new Date();
    const horaAhora = ahora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    setManualForm({
      open: true,
      modo: 'tramo',
      isResolution: false,
      contextoResolucion: undefined,
      userId: usuarioDiarioId !== 'TODOS' ? usuarioDiarioId : (usuarioId || ''),
      taskId: tareaDiarioId !== 'TODOS' ? tareaDiarioId : (tareaId || ''),
      fechaISO: filtroHasta || getLocalDateISO(),
      hora: horaAhora,
      horaEntrada: '08:00',
      horaSalida: '16:00',
      accion: 'Entrada',
      observaciones: 'Manual',
    });
  };

  // Guardar fichaje manual (Jornada completa o Marcaje suelto) o resolución de huérfano
  const handleGuardarManual = async () => {
    const { modo, isResolution, userId, taskId, fechaISO, hora, horaEntrada, horaSalida, accion, observaciones } = manualForm;
    const esTramo = modo === 'tramo' && !isResolution;

    if (!userId || !taskId || !fechaISO) {
      alert("Por favor, selecciona colaborador, centro y fecha.");
      return;
    }

    if (esTramo) {
      if (!horaEntrada || !horaSalida || convertTimeToMinutes(horaSalida) <= convertTimeToMinutes(horaEntrada)) {
        alert("Indica una hora de entrada y salida válidas (salida posterior a entrada).");
        return;
      }
    } else if (!hora || !accion) {
      alert("Por favor, indica la hora y el tipo de acción.");
      return;
    }

    const user = usuarios.find(u => u.id === userId);
    const task = tareas.find(t => t.id === taskId);
    const fechaES = convertToESDate(fechaISO);
    const obsFinal = observaciones.trim() || (isResolution ? 'Resolución Huérfano' : 'Manual');

    setManualForm(prev => ({ ...prev, open: false }));
    setMensaje({ texto: esTramo ? 'Guardando jornada completa...' : 'Guardando fichaje manual...', tipo: 'info' });

    if (esTramo) {
      const regE = [fechaES, horaEntrada, user?.nombre || '', 'Entrada', task?.nombre || '', '0', '0', obsFinal, userId, taskId];
      const regS = [fechaES, horaSalida, user?.nombre || '', 'Salida', task?.nombre || '', '0', '0', obsFinal, userId, taskId];
      setRegistrosBrutos(prev => {
        const updated = [...prev, regE, regS];
        localStorage.setItem('cp_cache_registros', JSON.stringify(updated));
        return updated;
      });

      try {
        await enviarFichaje({
          tipoAccion: "fichaje", fecha: fechaES, hora: horaEntrada,
          usuarioId: userId, usuarioNombre: user?.nombre, accion: 'Entrada',
          tareaId: taskId, tareaNombre: task?.nombre, latitud: 0, longitud: 0, observaciones: obsFinal
        });
        await enviarFichaje({
          tipoAccion: "fichaje", fecha: fechaES, hora: horaSalida,
          usuarioId: userId, usuarioNombre: user?.nombre, accion: 'Salida',
          tareaId: taskId, tareaNombre: task?.nombre, latitud: 0, longitud: 0, observaciones: obsFinal
        });
        setMensaje({ texto: '¡Jornada completa guardada con éxito!', tipo: 'exito' });
        setTimeout(() => setMensaje(null), 3000);
        setTimeout(() => refrescarDatos(), 1400);
      } catch (e) {
        console.error(e);
        refrescarDatos();
      }
    } else {
      const nuevoReg = [
        fechaES, hora, user?.nombre || '', accion, task?.nombre || '',
        '0', '0', obsFinal, userId, taskId
      ];
      setRegistrosBrutos(prev => {
        const updated = [...prev, nuevoReg];
        localStorage.setItem('cp_cache_registros', JSON.stringify(updated));
        return updated;
      });

      try {
        await enviarFichaje({
          tipoAccion: "fichaje",
          fecha: fechaES,
          hora,
          usuarioId: userId,
          usuarioNombre: user?.nombre,
          accion,
          tareaId: taskId,
          tareaNombre: task?.nombre,
          latitud: 0,
          longitud: 0,
          observaciones: obsFinal
        });
        setMensaje({ texto: isResolution ? '¡Registro incompleto resuelto!' : '¡Fichaje manual guardado con éxito!', tipo: 'exito' });
        setTimeout(() => setMensaje(null), 3000);
        setTimeout(() => refrescarDatos(), 1200);
      } catch (e) {
        console.error(e);
        refrescarDatos();
      }
    }
  };

  const handleGuardarEdicionConfig = async () => {
    if (!editandoConfig) return;
    setMensaje({ texto: 'Guardando datos maestros...', tipo: 'info' });
    const { tipo, id, nombre } = editandoConfig;

    if (tipo === 'config_usuario') {
      setUsuarios(prev => {
        const up = prev.map(u => u.id === id ? { ...u, nombre } : u);
        localStorage.setItem('cp_cache_usuarios', JSON.stringify(up));
        return up;
      });
    } else {
      setTareas(prev => {
        const up = prev.map(t => t.id === id ? { ...t, nombre } : t);
        localStorage.setItem('cp_cache_tareas', JSON.stringify(up));
        return up;
      });
    }
    setEditandoConfig(null);
    setTimeout(() => setMensaje(null), 2000);

    try {
      await editarConfiguracion(tipo, id, nombre);
      const configActualizada = await obtenerConfiguracion();
      setUsuarios(configActualizada.usuarios || []);
      setTareas(configActualizada.tareas || []);
    } catch (e) { 
      console.error(e); 
    }
  };

  const handleToggleEstado = async (tipo: string, id: string) => {
    setMensaje({ texto: 'Actualizando estado...', tipo: 'info' });
    if (tipo === 'config_usuario') {
      setUsuarios(prev => {
        const up = prev.map(u => u.id === id ? { ...u, activo: !u.activo } : u);
        localStorage.setItem('cp_cache_usuarios', JSON.stringify(up));
        return up;
      });
    } else {
      setTareas(prev => {
        const up = prev.map(t => t.id === id ? { ...t, activo: !t.activo } : t);
        localStorage.setItem('cp_cache_tareas', JSON.stringify(up));
        return up;
      });
    }

    try {
      await toggleEstadoConfiguracion(tipo, id);
      setMensaje({ texto: 'Disponibilidad actualizada con éxito.', tipo: 'exito' });
      setTimeout(() => setMensaje(null), 2000);
    } catch (e) { 
      refrescarDatos(); 
    }
  };

  // --- 4. GESTIÓN DEL VOLCADO A HISTÓRICO CON MEMORIA ---
  const handleArchivar = async () => {
    if (!fechaCorteArchivo) return alert("Selecciona una fecha de corte.");
    if (!window.confirm(`¿Confirmas archivar todos los registros anteriores o iguales al ${formatearFechaES(fechaCorteArchivo)} hacia el histórico?`)) return;
    
    setMensaje({ texto: 'Archivando base de datos a histórico...', tipo: 'info' });
    try {
      await archivarDatosAntiguos(fechaCorteArchivo);
      
      const ahoraStr = new Date().toLocaleString('es-ES', { 
        day: '2-digit', month: '2-digit', year: 'numeric', 
        hour: '2-digit', minute: '2-digit' 
      });
      const nuevoInfoVolcado = {
        fechaCorte: fechaCorteArchivo,
        fechaEjecucion: ahoraStr
      };
      
      setUltimoVolcado(nuevoInfoVolcado);
      localStorage.setItem('cp_ultimo_volcado', JSON.stringify(nuevoInfoVolcado));

      // Actualización optimista local inmediata del conteo y listado de registros activos
      setRegistrosBrutos(prev => {
        const actualizados = prev.filter((r, idx) => {
          if (idx === 0 || !r[0] || r[0] === 'Fecha') return true;
          const fR = String(r[0]).trim();
          const p = fR.split(/[\/\.\-]/);
          const iso = p.length === 3 ? (p[0].length === 4 ? `${p[0]}-${p[1].padStart(2,'0')}-${p[2].padStart(2,'0')}` : `${p[2]}-${p[1].padStart(2,'0')}-${p[0].padStart(2,'0')}`) : '';
          return !iso || iso > fechaCorteArchivo;
        });
        localStorage.setItem('cp_cache_registros', JSON.stringify(actualizados));
        return actualizados;
      });

      setMensaje({ texto: `¡Archivado completado! Registros hasta ${formatearFechaES(fechaCorteArchivo)} movidos a histórico.`, tipo: 'exito' });
      setFechaCorteArchivo('');
      setTimeout(() => setMensaje(null), 3500);
      setTimeout(() => refrescarDatos(), 3000);
    } catch (e) { 
      setMensaje(null); 
    }
  };

  const handleAddConfig = async (tipo: string, valor: string) => {
    if (!valor.trim()) return;
    setMensaje({ texto: 'Guardando nuevo elemento...', tipo: 'info' });
    try {
      await añadirConfiguracion(tipo, valor);
      if (tipo === 'config_usuario') setNuevoOperario(''); else setNuevoCentro('');
      const configActualizada = await obtenerConfiguracion();
      setUsuarios(configActualizada.usuarios || []);
      setTareas(configActualizada.tareas || []);
      localStorage.setItem('cp_cache_usuarios', JSON.stringify(configActualizada.usuarios || []));
      localStorage.setItem('cp_cache_tareas', JSON.stringify(configActualizada.tareas || []));
      setMensaje({ texto: '¡Datos guardados con éxito!', tipo: 'exito' });
    } catch (e) { 
      setMensaje(null); 
    }
    setTimeout(() => setMensaje(null), 2000);
  };

  // Limpiar selección de usuario para cambio rápido
  const handleCambiarColaborador = () => {
    setUsuarioId('');
    setMensaje({ texto: 'Colaborador deseleccionado.', tipo: 'info' });
    setTimeout(() => setMensaje(null), 1500);
  };

  const dataStore = useMemo(() => {
    const diasMap: Record<string, any> = {};
    const analitica: Record<string, any> = {};

    // 1. Mapear y ordenar los registros cronológicamente
    const registrosOrdenados = registrosBrutos
      .slice(1)
      .filter((r: any[]) => r[0] && r[0] !== "Fecha")
      .map((r: any[]) => {
        const [fR, hR, uName, acc, tName, lat, lon, obs, uId, tId] = r;
        const p = fR.split(/[/.-]/);
        const iso = p[0].length === 4 ? `${p[0]}-${p[1].padStart(2,'0')}-${p[2].padStart(2,'0')}` : `${p[2]}-${p[1].padStart(2,'0')}-${p[0].padStart(2,'0')}`;
        return { fR, hR, uName, acc, tName, lat, lon, obs, uId, tId, iso };
      })
      .sort((a, b) => {
        const dateCompare = a.iso.localeCompare(b.iso);
        if (dateCompare !== 0) return dateCompare;
        return convertTimeToMinutes(a.hR) - convertTimeToMinutes(b.hR);
      });

    // 2. Procesar el listado ordenado para emparejar Entrada y Salida
    registrosOrdenados.forEach((item) => {
      const { fR, hR, uName, acc, tName, lat, lon, obs, uId, tId, iso } = item;
      
      if (iso >= filtroDesde && iso <= filtroHasta) {
        if (!diasMap[iso]) diasMap[iso] = { iso, tramos: [], pends: [], huerfanos: [] };
        if (!analitica[uId]) analitica[uId] = { nombre: uName, totalMin: 0, diasUnicos: new Set(), tareas: {} };
        
        if (acc === 'Entrada') {
          diasMap[iso].pends.push({ hora: hR, user: uName, userId: uId, task: tName, taskId: tId, fechaOriginal: fR, lat, lon, obs });
        } else if (acc === 'Salida') {
          const iE = diasMap[iso].pends.findIndex((e: any) => e.userId === uId && e.taskId === tId);
          if (iE !== -1) {
            const e = diasMap[iso].pends.splice(iE, 1)[0];
            const [hE, mE] = e.hora.split(':').map(Number);
            const [hS, mS] = hR.split(':').map(Number);
            const dur = (hS * 60 + mS) - (hE * 60 + mE);
            diasMap[iso].tramos.push({ 
              user: uName, userId: uId, inicio: e.hora, fin: hR, task: tName, taskId: tId, 
              durMin: dur > 0 ? dur : 0, durStr: dur > 0 ? `${Math.floor(dur/60)}h ${dur%60}m` : 'Error hora', fechaOriginal: fR,
              entradaGPS: { lat: e.lat, lon: e.lon, obs: e.obs },
              salidaGPS: { lat, lon, obs }
            });
            analitica[uId].totalMin += dur > 0 ? dur : 0;
            analitica[uId].diasUnicos.add(iso);
            analitica[uId].tareas[tName] = (analitica[uId].tareas[tName] || 0) + (dur > 0 ? dur : 0);
          } else {
            diasMap[iso].huerfanos.push({ hora: hR, user: uName, userId: uId, task: tName, taskId: tId, fechaOriginal: fR, tipo: 'Salida', lat, lon, obs });
          }
        }
      }
    });
    
    // Todos los pendientes de Entrada que quedan al final se mueven a huérfanos
    Object.values(diasMap).forEach((dia: any) => {
      dia.pends.forEach((p: any) => dia.huerfanos.push({ ...p, tipo: 'Entrada' }));
    });
    
    return { 
      dias: Object.values(diasMap).sort((a: any, b: any) => b.iso.localeCompare(a.iso)), 
      analitica 
    };
  }, [registrosBrutos, filtroDesde, filtroHasta]);

  // Resumen del rango de fechas presente en la base de datos activa
  const estadoBDActiva = useMemo(() => {
    const fechas = registrosBrutos
      .slice(1)
      .filter(r => r[0] && r[0] !== 'Fecha')
      .map(r => {
        const fR = String(r[0]);
        const p = fR.split(/[/.-]/);
        return p[0].length === 4 ? `${p[0]}-${p[1].padStart(2,'0')}-${p[2].padStart(2,'0')}` : `${p[2]}-${p[1].padStart(2,'0')}-${p[0].padStart(2,'0')}`;
      })
      .filter(f => !isNaN(Date.parse(f)))
      .sort();

    if (fechas.length === 0) return null;
    return {
      masAntigua: fechas[0],
      masReciente: fechas[fechas.length - 1],
      total: fechas.length
    };
  }, [registrosBrutos]);

  // Previsualización de cuántos registros se archivarán con la fecha de corte seleccionada
  const previsualizacionArchivo = useMemo(() => {
    if (!fechaCorteArchivo || !estadoBDActiva) return null;
    let aMover = 0;
    let aMantener = 0;
    
    registrosBrutos.slice(1).forEach(r => {
      if (!r[0] || r[0] === 'Fecha') return;
      const fR = String(r[0]);
      const p = fR.split(/[/.-]/);
      const iso = p[0].length === 4 ? `${p[0]}-${p[1].padStart(2,'0')}-${p[2].padStart(2,'0')}` : `${p[2]}-${p[1].padStart(2,'0')}-${p[0].padStart(2,'0')}`;
      if (iso <= fechaCorteArchivo) {
        aMover++;
      } else {
        aMantener++;
      }
    });

    return { aMover, aMantener };
  }, [fechaCorteArchivo, registrosBrutos, estadoBDActiva]);


  if (cargandoInicial) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center font-bold text-blue-800 animate-pulse text-sm text-center tracking-widest uppercase p-4">
        <Clock className="w-12 h-12 text-blue-600 animate-spin mb-4" />
        <span>Conectando por primera vez...</span>
      </div>
    );
  }

  const stats = dataStore.analitica[usuarioAnalisisId] || { nombre: '', totalMin: 0, diasUnicos: new Set(), tareas: {} };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-start p-2 sm:p-4 md:p-6 text-slate-800 font-sans">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 15mm; }
          body { background: white !important; color: black !important; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 10pt; }
          th { background-color: #f1f5f9 !important; border: 1px solid #cbd5e1 !important; padding: 8px; text-align: left; text-transform: uppercase; font-weight: bold; }
          td { border: 1px solid #cbd5e1 !important; padding: 8px; }
          .report-title { font-size: 20pt; font-weight: 900; border-bottom: 2px solid black; padding-bottom: 10px; margin-bottom: 20px; text-transform: uppercase; }
        }
      `}</style>

      {/* NOTIFICACIÓN FLOTANTE (TOAST) DE FICHAJE INSTANTÁNEO */}
      {toastFichaje && toastFichaje.visible && (
        <div className="fixed top-4 z-50 w-full max-w-sm px-4 animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="bg-slate-900/95 backdrop-blur-md text-white p-4 rounded-2xl shadow-2xl border border-slate-700/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                toastFichaje.accion === 'Entrada' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
              }`}>
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <span className="font-black text-sm uppercase tracking-tight">
                    {toastFichaje.accion} registrada
                  </span>
                  <span className="text-xs font-bold text-slate-300">({toastFichaje.hora})</span>
                </div>
                <div className="text-[11px] text-slate-400 font-semibold flex items-center gap-1.5 mt-0.5">
                  <span>{toastFichaje.usuario}</span>
                  <span>•</span>
                  {toastFichaje.estado === 'guardando' ? (
                    <span className="text-blue-400 flex items-center gap-1">
                      <RefreshCw className="w-3 h-3 animate-spin inline" /> Guardando en nube...
                    </span>
                  ) : (
                    <span className="text-emerald-400 flex items-center gap-1 max-w-[200px] truncate">
                      <Zap className="w-3 h-3 inline flex-shrink-0" />
                      <span className="truncate">{toastFichaje.ubicacion || 'Guardado'}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button 
              onClick={() => setToastFichaje(null)} 
              className="text-slate-400 hover:text-white text-xs font-bold px-2 py-1"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* MODAL SALIR / CERRAR SESIÓN */}
      {modalSalirOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 print:hidden animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl space-y-5 border border-slate-100 text-center">
            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto border-2 border-emerald-100">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            
            <div className="space-y-1.5">
              <h2 className="text-lg font-black uppercase tracking-tight text-slate-900">Jornada Guardada</h2>
              <p className="text-xs text-slate-600 font-semibold leading-relaxed">
                Tus fichajes están registrados y sincronizados con éxito en la nube.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 text-xs text-slate-600 text-left space-y-1">
              <p className="font-bold text-slate-800 flex items-center gap-1.5">
                <span>💡 Para salir de la app:</span>
              </p>
              <p className="text-[11px] text-slate-500 font-medium">
                Cierra la pestaña de tu navegador con la <strong>✕ superior</strong> o cambia de aplicación. Tus datos no se perderán.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <button 
                onClick={() => {
                  handleCambiarColaborador();
                  setModalSalirOpen(false);
                }} 
                className="w-full py-3 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-xl font-bold text-xs uppercase transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Cambiar de colaborador</span>
              </button>

              <button 
                onClick={() => setModalSalirOpen(false)} 
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs uppercase shadow-sm transition-all cursor-pointer"
              >
                Continuar en la aplicación
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALES MODULARES DE EDICIÓN Y ALTA MANUAL */}
      <ModalEditarIndividual
        editando={editando}
        tareas={tareas}
        onChange={setEditando}
        onCancel={() => setEditando(null)}
        onSave={handleGuardarEdicion}
      />

      <ModalEditarTramo
        editandoTramo={editandoTramo}
        tareas={tareas}
        onChange={setEditandoTramo}
        onCancel={() => setEditandoTramo(null)}
        onSave={handleGuardarEdicionTramo}
      />

      <ModalFichajeManual
        form={manualForm}
        usuarios={usuarios}
        tareas={tareas}
        onChange={setManualForm}
        onCancel={() => setManualForm(prev => ({ ...prev, open: false }))}
        onSave={handleGuardarManual}
      />

      {/* MODAL CONFIGURACIÓN MAESTROS */}
      {editandoConfig && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl space-y-4 border border-slate-100">
            <h2 className="text-xl font-black uppercase tracking-tighter">Editar Maestro</h2>
            <input type="text" className="w-full p-3 bg-slate-100 rounded-xl font-black outline-none border focus:border-blue-500 focus:bg-white transition-all" value={editandoConfig.nombre} onChange={e => setEditandoConfig({...editandoConfig, nombre: e.target.value})} />
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditandoConfig(null)} className="flex-1 py-3 font-bold text-xs text-slate-400 uppercase">Cancelar</button>
              <button onClick={handleGuardarEdicionConfig} className="flex-1 py-3 bg-blue-600 text-white rounded-2xl font-bold text-xs uppercase shadow-lg">Guardar</button>
            </div>
          </div>
        </div>
      )}

      {/* REPORTE DE IMPRESIÓN */}
      <div className="hidden print:block w-full">
        <div className="report-title">Reporte de Control de Presencia</div>
        <p>
          <strong>Periodo:</strong> {formatearFechaES(filtroDesde)} al {formatearFechaES(filtroHasta)}
          {' · '}
          <strong>Total acumulado:</strong> {formatDuration(
            dataStore.dias.reduce((accDia: number, dia: any) => {
              const filtrados = dia.tramos.filter((t: any) =>
                (usuarioDiarioId === 'TODOS' || t.userId === usuarioDiarioId) &&
                (tareaDiarioId === 'TODOS' || t.taskId === tareaDiarioId)
              );
              return accDia + filtrados.reduce((s: number, t: any) => s + t.durMin, 0);
            }, 0)
          )}
        </p>
        <table>
          <thead><tr><th>Fecha</th><th>Usuario</th><th>Centro</th><th>Entrada</th><th>Salida</th><th>Total</th><th>Ubicación</th></tr></thead>
          <tbody>
            {dataStore.dias.flatMap((dia: any) => 
              dia.tramos
                .filter((t: any) => (usuarioDiarioId === 'TODOS' || t.userId === usuarioDiarioId) && (tareaDiarioId === 'TODOS' || t.taskId === tareaDiarioId))
                .map((t: any, i: number) => (
                  <tr key={`${dia.iso}-${i}`}>
                    <td>{formatearFechaES(dia.iso)}</td><td>{t.user}</td><td>{t.task}</td><td>{t.inicio}</td><td>{t.fin}</td><td>{t.durStr}</td>
                    <td>{formatGPSObs(t.entradaGPS?.obs, t.salidaGPS?.obs, t.entradaGPS, t.salidaGPS)}</td>
                  </tr>
                ))
            )}
          </tbody>
        </table>
      </div>

      {/* APLICACIÓN VISUAL PRINCIPAL */}
      <div className="w-full max-w-md bg-white rounded-[2.5rem] shadow-xl p-4 flex flex-col min-h-[92vh] border border-slate-150 overflow-hidden relative print:hidden">
        
        {/* CABECERA ÁGIL SIN MENÚS REDUNDANTES */}
        <div className="flex justify-between items-center border-b border-slate-100 pb-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-black uppercase tracking-widest text-slate-700">Control CP</span>
            {sincronizandoFondo && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full" title="Sincronizando con Google Sheets">
                <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                <span>Sync</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {usuarioId && (
              <button 
                onClick={handleCambiarColaborador} 
                className="text-[11px] font-bold text-slate-500 hover:text-slate-800 transition-colors bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 rounded-xl cursor-pointer"
                title="Cambiar de colaborador"
              >
                Cambiar
              </button>
            )}
            <button 
              onClick={() => setModalSalirOpen(true)} 
              className="text-[11px] font-black text-rose-600 hover:text-white bg-rose-50 hover:bg-rose-600 border border-rose-200 hover:border-rose-600 transition-all flex items-center gap-1 px-3 py-1.5 rounded-xl shadow-sm cursor-pointer"
              title="Salir de la aplicación"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>SALIR</span>
            </button>
          </div>
        </div>
        
        {/* Barra superior de pestañas táctiles */}
        <div className="flex bg-slate-100 p-1.5 rounded-2xl mb-3 flex-shrink-0">
          {[
            { id: 'fichaje', label: 'Fichar', icon: Clock },
            { id: 'informes', label: 'Diario', icon: Calendar },
            { id: 'analisis', label: 'Análisis', icon: TrendingUp },
            { id: 'admin', label: 'Ajustes', icon: Settings },
          ].map(tab => {
            const Icon = tab.icon;
            return (
              <button 
                key={tab.id} 
                onClick={() => setTabActiva(tab.id)} 
                className={`flex-1 py-2.5 rounded-xl font-black text-xs uppercase flex items-center justify-center transition-all ${
                  tabActiva === tab.id ? 'bg-white text-blue-700 shadow-sm border border-slate-200/50' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 mr-1" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mensaje de notificación temporal si procede */}
        {mensaje && (
          <div className={`p-3 rounded-2xl text-center font-black text-xs mb-3 shadow-sm border animate-in fade-in duration-150 ${
            mensaje.tipo === 'exito' ? 'bg-emerald-500 text-white border-emerald-600' :
            mensaje.tipo === 'error' ? 'bg-rose-500 text-white border-rose-600' :
            'bg-blue-600 text-white border-blue-700'
          }`}>
            {mensaje.texto}
          </div>
        )}

        <div className="flex-1 flex flex-col overflow-hidden">
          
          {/* TAB 1: FICHAJE ULTRA-RÁPIDO */}
          {tabActiva === 'fichaje' && (
            <div className="flex-1 flex flex-col justify-between">
              
              {/* Encabezado con reloj en tiempo real */}
              <div className="text-center pt-1 pb-3">
                <h1 className="text-xs font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Jornada Laboral</h1>
                <div className="text-5xl font-black text-blue-900 tracking-tight leading-none tabular-nums my-2">
                  {horaActualLocal || '--:--:--'}
                </div>
                <p className="text-xs font-semibold text-slate-500 capitalize">{fechaActualLocal}</p>
              </div>

              {/* Selector de Usuario y Estado Actual */}
              <div className="bg-slate-50/80 p-3.5 rounded-3xl border border-slate-200/70 shadow-sm space-y-3">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Colaborador</label>
                    {usuarioId && (
                      <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                        Recordado ✓
                      </span>
                    )}
                  </div>
                  
                  <select 
                    className="w-full p-3 bg-white border border-slate-200 rounded-xl font-bold text-base outline-none focus:border-blue-500 transition-all cursor-pointer shadow-sm"
                    value={usuarioId} 
                    onChange={(e) => setUsuarioId(e.target.value)}
                  >
                    <option value="">Selecciona tu nombre...</option>
                    {usuarios.filter(u => u.activo !== false).map((u: Usuario) => (
                      <option key={u.id} value={u.id}>{u.nombre}</option>
                    ))}
                  </select>
                </div>

                {/* Mostrar Estado Actual del Colaborador en Tiempo Real */}
                {usuarioId && estadoUsuarioHoy && (
                  <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between">
                    <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Estado hoy:</span>
                    <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-full border border-slate-200/80 shadow-sm">
                      {estadoUsuarioHoy.estado === 'DENTRO' ? (
                        <>
                          <span className="relative flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                          </span>
                          <span className="text-xs font-black text-emerald-600">DENTRO ({estadoUsuarioHoy.hora})</span>
                        </>
                      ) : estadoUsuarioHoy.estado === 'FUERA' ? (
                        <>
                          <span className="h-2.5 w-2.5 rounded-full bg-rose-500"></span>
                          <span className="text-xs font-black text-rose-600">FUERA (Salida {estadoUsuarioHoy.hora})</span>
                        </>
                      ) : (
                        <>
                          <span className="h-2.5 w-2.5 rounded-full bg-slate-300"></span>
                          <span className="text-xs font-black text-slate-500">SIN REGISTROS</span>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Selector de Centro de Trabajo */}
              <div className="bg-slate-50/80 p-3.5 rounded-3xl border border-slate-200/70 shadow-sm mt-2">
                <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block mb-1">Centro de Trabajo</label>
                <select 
                  className="w-full p-3 bg-white border border-slate-200 rounded-xl font-bold text-base outline-none focus:border-blue-500 transition-all cursor-pointer shadow-sm"
                  value={tareaId} 
                  onChange={(e) => setTareaId(e.target.value)}
                  disabled={!usuarioId}
                >
                  {tareas.filter(t => t.activo !== false).map((t: Tarea) => (
                    <option key={t.id} value={t.id}>{t.nombre}</option>
                  ))}
                </select>
              </div>

              {/* Espaciador / Icono animado */}
              <div className="flex-1 flex items-center justify-center my-4">
                <div className="p-5 bg-gradient-to-b from-blue-50 to-indigo-50 rounded-full border-4 border-white shadow-inner">
                  <Clock className="w-12 h-12 text-blue-600" />
                </div>
              </div>

              {/* Botones Grandes de Entrada / Salida con Respuesta Inmediata */}
              <div className="grid grid-cols-2 gap-3.5 pb-2">
                <button 
                  onClick={() => handleFichaje('Entrada')} 
                  disabled={!usuarioId}
                  className="bg-emerald-500 hover:bg-emerald-600 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed text-white py-4 sm:py-5 rounded-3xl font-black text-lg sm:text-xl shadow-lg hover:shadow-emerald-500/20 uppercase tracking-widest border-b-4 border-emerald-600 transition-all flex flex-col items-center justify-center cursor-pointer"
                >
                  <span>Entrada</span>
                  <span className="text-[11px] font-semibold tracking-normal opacity-90 lowercase mt-0.5">clock in</span>
                </button>
                
                <button 
                  onClick={() => handleFichaje('Salida')} 
                  disabled={!usuarioId}
                  className="bg-rose-500 hover:bg-rose-600 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed text-white py-4 sm:py-5 rounded-3xl font-black text-lg sm:text-xl shadow-lg hover:shadow-rose-500/20 uppercase tracking-widest border-b-4 border-rose-600 transition-all flex flex-col items-center justify-center cursor-pointer"
                >
                  <span>Salida</span>
                  <span className="text-[11px] font-semibold tracking-normal opacity-90 lowercase mt-0.5">clock out</span>
                </button>
              </div>

              {/* Aviso si no hay colaborador seleccionado */}
              {!usuarioId && (
                <div className="text-center py-2 px-3 bg-amber-50 rounded-xl border border-amber-200/60 text-[11px] font-bold text-amber-700 flex items-center justify-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Por seguridad, selecciona tu nombre antes de fichar.</span>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DIARIO Y EDICIÓN DE PERIODO */}
          {tabActiva === 'informes' && (() => {
            const diasFiltradosBase = dataStore.dias.map((dia: any) => {
              const tramos = dia.tramos.filter((t: any) =>
                (usuarioDiarioId === 'TODOS' || t.userId === usuarioDiarioId) &&
                (tareaDiarioId === 'TODOS' || t.taskId === tareaDiarioId)
              );
              const huerfanos = dia.huerfanos.filter((h: any) =>
                (usuarioDiarioId === 'TODOS' || h.userId === usuarioDiarioId) &&
                (tareaDiarioId === 'TODOS' || h.taskId === tareaDiarioId)
              );
              return { ...dia, tramos, huerfanos };
            }).filter((dia: any) => dia.tramos.length > 0 || dia.huerfanos.length > 0);

            const totalTramosPeriodo = diasFiltradosBase.reduce((acc: number, d: any) => acc + d.tramos.length, 0);
            const totalIncompletosPeriodo = diasFiltradosBase.reduce(
              (acc: number, d: any) =>
                acc + d.huerfanos.length + d.tramos.filter((t: any) => t.durMin <= 0).length,
              0
            );
            const totalMinPeriodo = diasFiltradosBase.reduce(
              (acc: number, d: any) => acc + d.tramos.reduce((s: number, t: any) => s + t.durMin, 0),
              0
            );

            const diasVisibles = diasFiltradosBase.map((dia: any) => {
              if (filtroEstadoDiario === 'incompletos') {
                return {
                  ...dia,
                  tramos: dia.tramos.filter((t: any) => t.durMin <= 0),
                  huerfanos: dia.huerfanos,
                };
              }
              if (filtroEstadoDiario === 'completos') {
                return {
                  ...dia,
                  tramos: dia.tramos.filter((t: any) => t.durMin > 0),
                  huerfanos: [],
                };
              }
              return dia;
            }).filter((dia: any) => dia.tramos.length > 0 || dia.huerfanos.length > 0);

            const aplicarPreset = (preset: 'hoy' | 'semana' | 'mes' | 'mes_anterior') => {
              const r = getPresetRange(preset);
              setFiltroDesde(r.desde);
              setFiltroHasta(r.hasta);
            };

            return (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
                  <h1 className="text-base font-black uppercase tracking-tight flex items-center gap-1 text-slate-800">
                    <CalendarDays className="w-4 h-4 text-blue-600" />
                    <span>Diario y Edición</span>
                  </h1>
                  
                  <div className="flex gap-1.5">
                    <button 
                      onClick={abrirFichajeManualNuevo}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 rounded-lg text-xs font-black uppercase flex items-center gap-1 transition-colors shadow-sm cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Añadir
                    </button>
                    <button 
                      onClick={handlePrint} 
                      className="bg-slate-900 hover:bg-slate-800 text-white px-2.5 py-1.5 rounded-lg text-xs font-black uppercase flex items-center gap-1 transition-colors shadow-sm cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Reporte
                    </button>
                  </div>
                </div>

                {/* Panel de Filtros y Revisión de Periodo */}
                <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-2xl space-y-2 mb-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <div className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200">
                      <User className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                      <select 
                        className="flex-1 bg-transparent text-xs font-black outline-none border-none cursor-pointer py-0.5 min-w-0"
                        value={usuarioDiarioId} 
                        onChange={(e) => setUsuarioDiarioId(e.target.value)}
                      >
                        <option value="TODOS">TODOS LOS COLABORADORES</option>
                        {usuarios.map((u: Usuario) => (
                          <option key={u.id} value={u.id}>{u.nombre.toUpperCase()}{u.activo === false ? ' [INACTIVO]' : ''}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200">
                      <FolderOpen className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                      <select 
                        className="flex-1 bg-transparent text-xs font-black outline-none border-none cursor-pointer py-0.5 min-w-0"
                        value={tareaDiarioId} 
                        onChange={(e) => setTareaDiarioId(e.target.value)}
                      >
                        <option value="TODOS">TODOS LOS CENTROS</option>
                        {tareas.map((t: Tarea) => (
                          <option key={t.id} value={t.id}>{t.nombre.toUpperCase()}{t.activo === false ? ' [INACTIVO]' : ''}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Atajos rápidos de periodo */}
                  <div className="flex flex-wrap gap-1">
                    {([
                      { id: 'hoy', label: 'Hoy' },
                      { id: 'semana', label: 'Semana' },
                      { id: 'mes', label: 'Este mes' },
                      { id: 'mes_anterior', label: 'Mes ant.' },
                    ] as const).map(p => {
                      const rango = getPresetRange(p.id);
                      const activo = filtroDesde === rango.desde && filtroHasta === rango.hasta;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => aplicarPreset(p.id)}
                          className={`flex-1 min-w-[68px] py-1.5 px-2 rounded-lg text-[10px] font-black uppercase border transition-all cursor-pointer ${
                            activo
                              ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input type="date" value={filtroDesde} onChange={(e) => setFiltroDesde(e.target.value)} className="p-2 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-blue-500" />
                    <input type="date" value={filtroHasta} onChange={(e) => setFiltroHasta(e.target.value)} className="p-2 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-blue-500" />
                  </div>

                  {/* Filtro de Auditoría (Todos / Incompletos / Completos) */}
                  <div className="flex bg-slate-200/70 p-1 rounded-xl gap-1">
                    <button
                      type="button"
                      onClick={() => setFiltroEstadoDiario('todos')}
                      className={`flex-1 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer ${
                        filtroEstadoDiario === 'todos'
                          ? 'bg-white text-blue-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-800'
                      }`}
                    >
                      Todos ({totalTramosPeriodo + totalIncompletosPeriodo})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFiltroEstadoDiario('incompletos')}
                      className={`flex-1 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all flex items-center justify-center gap-1 cursor-pointer ${
                        filtroEstadoDiario === 'incompletos'
                          ? 'bg-rose-600 text-white shadow-sm'
                          : totalIncompletosPeriodo > 0
                            ? 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                            : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <AlertTriangle className="w-3 h-3" />
                      <span>Incompletos ({totalIncompletosPeriodo})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFiltroEstadoDiario('completos')}
                      className={`flex-1 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer ${
                        filtroEstadoDiario === 'completos'
                          ? 'bg-white text-emerald-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-800'
                      }`}
                    >
                      Completos
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <div className="flex items-center gap-2">
                      <input type="checkbox" id="check-h" checked={incluirHistorico} onChange={e => setIncluirHistorico(e.target.checked)} className="w-4 h-4 accent-blue-600 rounded" />
                      <label htmlFor="check-h" className="text-[11px] font-black uppercase text-slate-500 cursor-pointer">Incluir histórico</label>
                    </div>
                    
                    <button 
                      onClick={() => refrescarDatos()}
                      className="text-[11px] font-black text-blue-600 uppercase flex items-center gap-1 cursor-pointer"
                      disabled={refrescando}
                    >
                      <RefreshCw className={`w-3 h-3 ${refrescando ? 'animate-spin' : ''}`} />
                      <span>{refrescando ? 'Actualizando...' : 'Actualizar'}</span>
                    </button>
                  </div>

                  {/* Resumen rápido del periodo seleccionado */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200/80 text-[11px]">
                    <span className="font-bold text-slate-500 flex items-center gap-1">
                      <SlidersHorizontal className="w-3 h-3 text-blue-600" />
                      Total periodo: <strong className="text-blue-900 font-black">{formatDuration(totalMinPeriodo)}</strong>
                    </span>
                    {totalIncompletosPeriodo > 0 ? (
                      <button
                        type="button"
                        onClick={() => setFiltroEstadoDiario(filtroEstadoDiario === 'incompletos' ? 'todos' : 'incompletos')}
                        className="text-[10px] font-black text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full hover:bg-rose-100 cursor-pointer"
                      >
                        {totalIncompletosPeriodo} por revisar
                      </button>
                    ) : (
                      <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        Sin incompletos ✓
                      </span>
                    )}
                  </div>

                  {/* Indicador de Último Volcado en el Diario si procede */}
                  {ultimoVolcado && !incluirHistorico && (
                    <div className="text-[10px] text-slate-400 font-semibold bg-white/70 px-2 py-1 rounded-lg border border-slate-200/60 flex items-center gap-1">
                      <Archive className="w-3 h-3 text-slate-400" />
                      <span>Datos activos desde el {formatearFechaES(ultimoVolcado.fechaCorte)}</span>
                    </div>
                  )}
                </div>

                {/* Listado de Días */}
                <div className="flex-1 overflow-y-auto space-y-2.5 pb-2 custom-scrollbar">
                  {diasVisibles.length === 0 ? (
                    <div className="text-center py-8 bg-slate-50 rounded-2xl border border-slate-200 text-xs font-bold text-slate-400 px-4">
                      {filtroEstadoDiario === 'incompletos'
                        ? '¡Genial! No hay fichajes incompletos ni errores en este periodo.'
                        : 'No se han encontrado registros en este rango de fechas.'}
                    </div>
                  ) : (
                    diasVisibles.map((dia: any) => {
                      const total = dia.tramos.reduce((acc: number, t: any) => acc + t.durMin, 0);
                      
                      return (
                        <div key={dia.iso} className="bg-white border border-slate-200 rounded-2xl p-2.5 shadow-sm space-y-2">
                          {/* Cabecera del día */}
                          <div className="flex justify-between items-center border-b border-slate-100 pb-1">
                            <span className="text-[11px] font-black text-slate-500 uppercase">
                              {new Date(dia.iso + 'T00:00:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}
                            </span>
                            <span className="text-base font-black text-blue-900">{formatDuration(total)}</span>
                          </div>

                          {/* Tramos Completados */}
                          {dia.tramos.length > 0 && (
                            <div className="space-y-1.5">
                              {dia.tramos.map((t: any, i: number) => (
                                <div key={i} className={`p-2.5 rounded-xl border flex flex-col justify-between gap-1.5 relative group ${t.durMin <= 0 ? 'bg-amber-50/60 border-amber-200' : 'bg-slate-50 border-slate-200/70'}`}>
                                  <div className="flex justify-between items-start gap-2">
                                    <div className="min-w-0">
                                      <p className="text-xs font-black text-slate-900 uppercase leading-none mb-0.5 truncate">{t.user}</p>
                                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider truncate">{t.task}</p>
                                    </div>
                                    <div className="flex items-center gap-1 flex-shrink-0">
                                      <span className={`text-xs font-black px-2 py-0.5 rounded-md ${t.durMin <= 0 ? 'text-rose-700 bg-rose-100' : 'text-blue-700 bg-blue-50'}`}>
                                        {t.durStr}
                                      </span>
                                      {/* Editar jornada completa (tramo) */}
                                      <button
                                        onClick={() => setEditandoTramo({
                                          usuarioId: t.userId,
                                          usuarioNombre: t.user,
                                          fechaOriginal: t.fechaOriginal,
                                          nuevaFechaISO: convertToISODate(t.fechaOriginal),
                                          inicioOriginal: t.inicio,
                                          nuevaHoraEntrada: normalizeTimeForInput(t.inicio),
                                          finOriginal: t.fin,
                                          nuevaHoraSalida: normalizeTimeForInput(t.fin),
                                          taskIdOriginal: t.taskId,
                                          nuevaTareaId: t.taskId,
                                        })}
                                        className="text-blue-600 hover:bg-blue-100 bg-white border border-blue-200 p-1.5 rounded-lg transition-colors cursor-pointer"
                                        title="Editar jornada completa (fecha, centro y horas)"
                                      >
                                        <Edit className="w-3.5 h-3.5" />
                                      </button>
                                      {/* Botón borrar tramo completo */}
                                      <button 
                                        onClick={() => handleBorrarTramoCompleto(t.fechaOriginal, t.inicio, t.fin, t.userId, t.taskId, t.user)}
                                        className="text-rose-500 hover:bg-rose-100 bg-white border border-rose-200 p-1.5 rounded-lg transition-colors cursor-pointer"
                                        title="Borrar jornada completa"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                  
                                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 border-t border-slate-200/60 pt-1.5">
                                    {/* Entrada */}
                                    <span className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px]">
                                      <span className="font-black text-emerald-600">E:</span>
                                      <span className="font-bold text-slate-800">{t.inicio}</span>
                                      <button 
                                        onClick={() => setEditando({
                                          usuarioId: t.userId,
                                          usuarioNombre: t.user,
                                          fechaOriginal: t.fechaOriginal,
                                          nuevaFechaISO: convertToISODate(t.fechaOriginal),
                                          horaOriginal: t.inicio,
                                          nuevaHora: normalizeTimeForInput(t.inicio),
                                          accionOriginal: 'Entrada',
                                          nuevaAccion: 'Entrada',
                                          nuevaTareaId: t.taskId,
                                          observacionesOriginal: t.entradaGPS?.obs || '',
                                          nuevasObservaciones: t.entradaGPS?.obs || '',
                                        })}
                                        className="text-blue-500 hover:text-blue-700 p-0.5 ml-0.5 cursor-pointer"
                                        title="Editar entrada"
                                      >
                                        <Edit className="w-3 h-3" />
                                      </button>
                                      <button 
                                        onClick={() => handleBorrarIndividual(t.fechaOriginal, t.inicio, 'Entrada', t.userId, t.taskId, t.user)}
                                        className="text-rose-400 hover:text-rose-600 p-0.5 cursor-pointer"
                                        title="Borrar entrada"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </span>

                                    {/* Salida */}
                                    <span className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px]">
                                      <span className="font-black text-rose-500">S:</span>
                                      <span className="font-bold text-slate-800">{t.fin}</span>
                                      <button 
                                        onClick={() => setEditando({
                                          usuarioId: t.userId,
                                          usuarioNombre: t.user,
                                          fechaOriginal: t.fechaOriginal,
                                          nuevaFechaISO: convertToISODate(t.fechaOriginal),
                                          horaOriginal: t.fin,
                                          nuevaHora: normalizeTimeForInput(t.fin),
                                          accionOriginal: 'Salida',
                                          nuevaAccion: 'Salida',
                                          nuevaTareaId: t.taskId,
                                          observacionesOriginal: t.salidaGPS?.obs || '',
                                          nuevasObservaciones: t.salidaGPS?.obs || '',
                                        })}
                                        className="text-blue-500 hover:text-blue-700 p-0.5 ml-0.5 cursor-pointer"
                                        title="Editar salida"
                                      >
                                        <Edit className="w-3 h-3" />
                                      </button>
                                      <button 
                                        onClick={() => handleBorrarIndividual(t.fechaOriginal, t.fin, 'Salida', t.userId, t.taskId, t.user)}
                                        className="text-rose-400 hover:text-rose-600 p-0.5 cursor-pointer"
                                        title="Borrar salida"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </span>
                                  </div>

                                  {/* Geolocalización precisa con enlace directo a Google Maps */}
                                  <div className="pt-0.5">
                                    <LocationBadge entradaGPS={t.entradaGPS} salidaGPS={t.salidaGPS} />
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Fichadas Huérfanas / Incompletas */}
                          {dia.huerfanos.length > 0 && (
                            <div className="space-y-1.5 pt-1.5 border-t border-dashed border-slate-200">
                              <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 text-rose-500" />
                                <span>Incompletos o sin emparejar</span>
                              </p>
                              {dia.huerfanos.map((h: any, i: number) => (
                                <div key={i} className="bg-rose-50/70 p-2.5 rounded-xl border border-rose-200/80 space-y-1.5">
                                  <div className="flex flex-wrap justify-between items-center gap-2">
                                    <div className="text-xs flex flex-wrap items-center gap-1.5 min-w-0">
                                      <span className={`font-black px-1.5 py-0.5 rounded text-[10px] ${h.tipo === 'Entrada' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                                        {h.tipo.toUpperCase()}
                                      </span>
                                      <span className="font-extrabold text-slate-900 text-xs">{h.hora}</span>
                                      <span className="text-slate-700 font-black uppercase truncate max-w-[130px] text-[11px]">{h.user}</span>
                                    </div>
                                    <div className="flex gap-1.5 items-center">
                                      <button 
                                        onClick={() => abrirResolucionHuerfano(h, h.tipo === 'Entrada' ? 'Salida' : 'Entrada')}
                                        className="bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase flex items-center gap-1 transition-colors shadow-sm cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" /> Completar {h.tipo === 'Entrada' ? 'Salida' : 'Entrada'}
                                      </button>
                                      <button 
                                        onClick={() => setEditando({
                                          usuarioId: h.userId,
                                          usuarioNombre: h.user,
                                          fechaOriginal: h.fechaOriginal,
                                          nuevaFechaISO: convertToISODate(h.fechaOriginal),
                                          horaOriginal: h.hora,
                                          nuevaHora: normalizeTimeForInput(h.hora),
                                          accionOriginal: h.tipo,
                                          nuevaAccion: h.tipo,
                                          nuevaTareaId: h.taskId,
                                          observacionesOriginal: h.obs || '',
                                          nuevasObservaciones: h.obs || '',
                                        })}
                                        className="bg-white border border-blue-200 text-blue-600 hover:bg-blue-50 p-1.5 rounded-lg cursor-pointer"
                                        title="Editar marcaje"
                                      >
                                        <Edit className="w-3.5 h-3.5" />
                                      </button>
                                      <button 
                                        onClick={() => handleBorrarIndividual(h.fechaOriginal, h.hora, h.tipo, h.userId, h.taskId, h.user)}
                                        className="bg-white border border-rose-200 text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg cursor-pointer"
                                        title="Borrar marcaje"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] text-slate-500">
                                    <span className="font-bold uppercase tracking-wider">{h.task}</span>
                                    <LocationBadge singleGPS={{ lat: h.lat, lon: h.lon, obs: h.obs }} />
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })()}

          {/* TAB 3: ANÁLISIS */}
          {tabActiva === 'analisis' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="flex justify-between items-center mb-2.5">
                <h1 className="text-base font-black uppercase tracking-tight flex items-center gap-1 text-slate-800">
                  <TrendingUp className="w-4 h-4 text-blue-600" />
                  <span>Análisis de Jornada</span>
                </h1>
                <button onClick={handlePrint} className="bg-slate-900 hover:bg-slate-800 text-white px-2.5 py-1.5 rounded-lg text-xs font-black uppercase flex items-center gap-1 transition-colors shadow-sm">
                  <Printer className="w-3.5 h-3.5" /> Reporte
                </button>
              </div>
              
              <div className="space-y-2 mb-3">
                <div className="bg-blue-800 p-2.5 rounded-2xl text-white shadow-md flex items-center gap-2 border border-blue-900">
                   <User className="w-4 h-4 text-blue-200" />
                   <select 
                     className="flex-1 bg-transparent text-sm font-black outline-none border-none cursor-pointer" 
                     value={usuarioAnalisisId} 
                     onChange={(e) => setUsuarioAnalisisId(e.target.value)}
                   >
                     {usuarios.map((u: Usuario) => (
                       <option key={u.id} className="text-slate-800" value={u.id}>{u.nombre}</option>
                     ))}
                   </select>
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" value={filtroDesde} onChange={(e) => setFiltroDesde(e.target.value)} className="p-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold outline-none" />
                  <input type="date" value={filtroHasta} onChange={(e) => setFiltroHasta(e.target.value)} className="p-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold outline-none" />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pb-3 custom-scrollbar">
                {/* Indicadores Clave (KPIs) */}
                <div className="bg-slate-50 border border-slate-200 p-3 rounded-[1.5rem] shadow-sm">
                  <div className="grid grid-cols-3 gap-1 text-center">
                    <div className="border-r border-slate-200 pr-1">
                      <p className="text-[9px] font-black uppercase text-slate-400 mb-0.5 tracking-tight leading-none">Horas Totales</p>
                      <p className="text-sm font-extrabold text-slate-900 tracking-tight">{Math.floor(stats.totalMin/60)}h {stats.totalMin%60}m</p>
                    </div>
                    <div className="border-r border-slate-200 px-1">
                      <p className="text-[9px] font-black uppercase text-slate-400 mb-0.5 tracking-tight leading-none">Días Totales</p>
                      <p className="text-sm font-extrabold text-slate-900 tracking-tight">{stats.diasUnicos.size} d</p>
                    </div>
                    <div className="pl-1">
                      <p className="text-[9px] font-black uppercase text-slate-400 mb-0.5 tracking-tight leading-none">Ratio Diario</p>
                      <p className="text-sm font-extrabold text-blue-700 tracking-tight">
                        {(() => {
                          const ratio = stats.diasUnicos.size > 0 ? Math.round(stats.totalMin / stats.diasUnicos.size) : 0;
                          return `${Math.floor(ratio / 60)}h ${ratio % 60}m`;
                        })()}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Desglose de horas por Centro de Trabajo */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-0.5">Horas por centro de trabajo</p>
                  
                  {Object.keys(stats.tareas || {}).length === 0 ? (
                    <div className="text-center py-6 bg-slate-50 rounded-xl border text-xs text-slate-400 font-bold">
                      No hay horas registradas en este periodo.
                    </div>
                  ) : (
                    Object.entries(stats.tareas || {}).map(([tarea, mins]: any) => (
                      <div key={tarea} className="bg-white border border-slate-200 p-3 rounded-xl flex justify-between items-center text-xs shadow-sm">
                        <span className="font-extrabold text-slate-700 uppercase tracking-tight">{tarea}</span>
                        <span className="font-black text-blue-700 text-xs bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">{Math.floor(mins/60)}h {mins%60}m</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AJUSTES Y MANTENIMIENTO DE DATOS */}
          {tabActiva === 'admin' && (
            <div className="flex-1 space-y-4 overflow-y-auto pb-2 custom-scrollbar">
              <h1 className="text-base font-black uppercase tracking-tight text-slate-800 flex items-center gap-1">
                <Settings className="w-4 h-4 text-blue-600" />
                <span>Gestión de Maestros</span>
              </h1>
              
              {/* Mantenimiento de BD / Archivo con visualización del último volcado */}
              <div className="bg-slate-50 p-3.5 rounded-[1.5rem] border border-slate-200 space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-black text-blue-700 uppercase tracking-widest flex items-center gap-1">
                    <Archive className="w-3.5 h-3.5 text-blue-600" />
                    <span>Mantenimiento de Datos</span>
                  </p>
                </div>

                {/* Estado actual de la base de datos activa */}
                {estadoBDActiva && (
                  <div className="bg-white border border-slate-200 rounded-xl p-3 text-xs space-y-1 shadow-sm">
                    <div className="flex justify-between items-center text-slate-500 font-bold text-[11px]">
                      <span>📊 Registros activos en la hoja:</span>
                      <span className="font-extrabold text-blue-800 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">{estadoBDActiva.total} registros</span>
                    </div>
                    <p className="text-slate-700 font-medium text-xs">
                      Periodo activo: del <strong className="text-blue-900 font-black">{formatearFechaES(estadoBDActiva.masAntigua)}</strong> al <strong className="text-blue-900 font-black">{formatearFechaES(estadoBDActiva.masReciente)}</strong>
                    </p>
                  </div>
                )}

                {/* Tarjeta Informativa del Último Volcado a Histórico */}
                {ultimoVolcado && (
                  <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between text-blue-900 font-bold text-[11px]">
                      <span>Último volcado registrado:</span>
                      <span className="text-slate-500 font-medium">{ultimoVolcado.fechaEjecucion}</span>
                    </div>
                    <p className="text-slate-700 font-medium text-xs">
                      Registros archivados anteriores a: <strong className="text-blue-800 font-black">{formatearFechaES(ultimoVolcado.fechaCorte)}</strong>
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[11px] font-black text-slate-500 uppercase block px-0.5">
                      Mover a histórico registros hasta la fecha:
                    </label>
                  </div>

                  {/* Sugerencias rápidas de fecha de corte */}
                  <div className="flex flex-wrap gap-1.5 pb-0.5">
                    {(() => {
                      const hoy = new Date();
                      const finMesAnterior = new Date(hoy.getFullYear(), hoy.getMonth(), 0).toISOString().split('T')[0];
                      const hace30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
                      
                      return (
                        <>
                          <button
                            type="button"
                            onClick={() => setFechaCorteArchivo(finMesAnterior)}
                            className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-all ${
                              fechaCorteArchivo === finMesAnterior
                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                            }`}
                          >
                            Fin mes anterior ({formatearFechaES(finMesAnterior)})
                          </button>
                          <button
                            type="button"
                            onClick={() => setFechaCorteArchivo(hace30d)}
                            className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-all ${
                              fechaCorteArchivo === hace30d
                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                            }`}
                          >
                            Hace 30 días ({formatearFechaES(hace30d)})
                          </button>
                          {ultimoVolcado && (
                            <button
                              type="button"
                              onClick={() => setFechaCorteArchivo(ultimoVolcado.fechaCorte)}
                              className="text-[10px] font-bold px-2.5 py-1 rounded-lg border bg-white text-blue-700 border-blue-200 hover:bg-blue-50"
                            >
                              <RotateCcw className="w-2.5 h-2.5 inline mr-0.5" />
                              Último corte ({formatearFechaES(ultimoVolcado.fechaCorte)})
                            </button>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <input 
                    type="date" 
                    value={fechaCorteArchivo} 
                    onChange={e => setFechaCorteArchivo(e.target.value)} 
                    className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none shadow-sm focus:border-blue-500" 
                  />

                  {/* Previsualización en vivo del impacto del volcado */}
                  {previsualizacionArchivo && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-2.5 text-[11px] font-semibold flex items-center justify-between">
                      <span>Moverá: <strong className="font-extrabold text-amber-950">{previsualizacionArchivo.aMover}</strong> registros</span>
                      <span>Quedarán activos: <strong className="font-extrabold text-amber-950">{previsualizacionArchivo.aMantener}</strong> registros</span>
                    </div>
                  )}

                  <button 
                    onClick={handleArchivar} 
                    disabled={!fechaCorteArchivo}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white py-3 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors shadow-sm cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Archivar Datos Antiguos</span>
                  </button>
                </div>
              </div>

              {/* Gestión de Operarios */}
              <div className="bg-slate-50 p-3.5 rounded-[1.5rem] border border-slate-200 space-y-2.5 shadow-sm">
                <p className="text-xs font-black text-blue-700 uppercase tracking-widest">Colaboradores</p>
                <div className="flex gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
                  <input type="text" value={nuevoOperario} onChange={(e) => setNuevoOperario(e.target.value)} placeholder="Nombre del nuevo colaborador..." className="flex-1 bg-transparent p-2 text-xs outline-none font-bold" />
                  <button onClick={() => handleAddConfig('config_usuario', nuevoOperario)} className="bg-blue-600 hover:bg-blue-700 text-white w-8 h-8 flex items-center justify-center rounded-lg text-xs shadow transition-colors">➕</button>
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                  {usuarios.map((u: Usuario) => (
                    <div key={u.id} className={`bg-white border p-2 rounded-lg flex justify-between items-center text-xs px-2.5 shadow-sm ${u.activo === false ? 'bg-slate-50/50 opacity-60' : ''}`}>
                      <span className={`font-bold text-slate-700 uppercase tracking-tight ${u.activo === false ? 'line-through text-slate-400' : ''}`}>{u.nombre} {u.activo === false && ' (INACTIVO)'}</span>
                      <div className="flex gap-1.5 items-center">
                        <button onClick={() => setEditandoConfig({ tipo: 'config_usuario', id: u.id, nombre: u.nombre })} className="text-slate-400 hover:text-blue-600 transition-colors">
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => handleToggleEstado('config_usuario', u.id)} 
                          className={`text-[10px] font-black px-2 py-1 rounded transition-all shadow-sm ${
                            u.activo !== false ? 'bg-rose-50 text-rose-600 border border-rose-200' : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                          }`}
                        >
                          {u.activo !== false ? 'Desactivar' : 'Activar'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gestión de Centros */}
              <div className="bg-slate-50 p-3.5 rounded-[1.5rem] border border-slate-200 space-y-2.5 shadow-sm">
                <p className="text-xs font-black text-emerald-700 uppercase tracking-widest">Centros de Trabajo</p>
                <div className="flex gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
                  <input type="text" value={nuevoCentro} onChange={(e) => setNuevoCentro(e.target.value)} placeholder="Nombre del nuevo centro..." className="flex-1 bg-transparent p-2 text-xs outline-none font-bold" />
                  <button onClick={() => handleAddConfig('config_tarea', nuevoCentro)} className="bg-emerald-600 hover:bg-emerald-700 text-white w-8 h-8 flex items-center justify-center rounded-lg text-xs shadow transition-colors">➕</button>
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                  {tareas.map((t: Tarea) => (
                    <div key={t.id} className={`bg-white border p-2 rounded-lg flex justify-between items-center text-xs px-2.5 shadow-sm ${t.activo === false ? 'bg-slate-50/50 opacity-60' : ''}`}>
                      <span className={`font-bold text-slate-700 uppercase tracking-tight ${t.activo === false ? 'line-through text-slate-400' : ''}`}>{t.nombre} {t.activo === false && ' (INACTIVO)'}</span>
                      <div className="flex gap-1.5 items-center">
                        <button onClick={() => setEditandoConfig({ tipo: 'config_tarea', id: t.id, nombre: t.nombre })} className="text-slate-400 hover:text-emerald-600 transition-colors">
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => handleToggleEstado('config_tarea', t.id)} 
                          className={`text-[10px] font-black px-2 py-1 rounded transition-all shadow-sm ${
                            t.activo !== false ? 'bg-rose-50 text-rose-600 border border-rose-200' : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                          }`}
                        >
                          {t.activo !== false ? 'Desactivar' : 'Activar'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
