export const formatearFechaES = (fechaISO: string): string => {
  if (!fechaISO) return '';
  const partes = fechaISO.split('-');
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fechaISO;
};

export const convertToISODate = (fechaES: string): string => {
  if (!fechaES) return '';
  const limpia = String(fechaES).trim();
  const partes = limpia.split(/[/.-]/);
  if (partes.length === 3) {
    if (partes[0].length === 4) {
      return `${partes[0]}-${partes[1].padStart(2, '0')}-${partes[2].padStart(2, '0')}`;
    }
    return `${partes[2]}-${partes[1].padStart(2, '0')}-${partes[0].padStart(2, '0')}`;
  }
  return limpia;
};

export const convertToESDate = (fechaISO: string): string => {
  if (!fechaISO) return '';
  const partes = fechaISO.split('-');
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
  return fechaISO;
};

export const convertTimeToMinutes = (timeStr: string): number => {
  if (!timeStr) return 0;
  const parts = String(timeStr).trim().split(':').map(Number);
  if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
    return parts[0] * 60 + parts[1];
  }
  return 0;
};

export const normalizeTimeForInput = (timeStr: string): string => {
  if (!timeStr) return '';
  const parts = String(timeStr).trim().split(':');
  if (parts.length >= 2) {
    const h = parts[0].padStart(2, '0');
    const m = parts[1].padStart(2, '0');
    return `${h}:${m}`;
  }
  return timeStr;
};

export const formatDuration = (totalMin: number): string => {
  if (totalMin <= 0) return '0h 0m';
  return `${Math.floor(totalMin / 60)}h ${totalMin % 60}m`;
};

export const getLocalDateISO = (date: Date = new Date()): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getPresetRange = (preset: 'hoy' | 'semana' | 'mes' | 'mes_anterior'): { desde: string; hasta: string } => {
  const ahora = new Date();
  const hoyISO = getLocalDateISO(ahora);

  if (preset === 'hoy') {
    return { desde: hoyISO, hasta: hoyISO };
  }

  if (preset === 'semana') {
    const lunes = new Date(ahora);
    const diff = lunes.getDay() === 0 ? 6 : lunes.getDay() - 1;
    lunes.setDate(lunes.getDate() - diff);
    return { desde: getLocalDateISO(lunes), hasta: hoyISO };
  }

  if (preset === 'mes') {
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
    return { desde: getLocalDateISO(inicioMes), hasta: hoyISO };
  }

  // mes_anterior
  const inicioMesAnt = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1);
  const finMesAnt = new Date(ahora.getFullYear(), ahora.getMonth(), 0);
  return { desde: getLocalDateISO(inicioMesAnt), hasta: getLocalDateISO(finMesAnt) };
};
