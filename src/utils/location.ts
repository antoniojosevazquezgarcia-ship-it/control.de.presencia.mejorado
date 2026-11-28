export interface GPSData {
  lat?: string | number;
  lon?: string | number;
  obs?: string;
}

export interface Coords {
  lat: number;
  lon: number;
}

const NO_GPS_KEYWORDS = [
  'Manual',
  'Resolución Huérfano',
  'Sin GPS',
  'Resolución',
  'Resolución Huérfanos',
  'Sincronizando...',
  'S/N',
  'Error CP'
];

export const parseCoords = (lat?: string | number, lon?: string | number): Coords | null => {
  if (lat === undefined || lon === undefined || lat === null || lon === null) return null;
  const latNum = typeof lat === 'number' ? lat : parseFloat(String(lat).replace(',', '.'));
  const lonNum = typeof lon === 'number' ? lon : parseFloat(String(lon).replace(',', '.'));
  if (isNaN(latNum) || isNaN(lonNum)) return null;
  if (Math.abs(latNum) < 0.0001 && Math.abs(lonNum) < 0.0001) return null;
  return { lat: latNum, lon: lonNum };
};

export const buildGoogleMapsUrl = (lat: number, lon: number): string => {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lon.toFixed(6)}`;
};

export const formatCoordsShort = (lat: number, lon: number): string => {
  return `GPS ${lat.toFixed(5)}, ${lon.toFixed(5)}`;
};

export const isRealLocationObs = (obs?: string): boolean => {
  if (!obs) return false;
  const trimmed = String(obs).trim();
  if (!trimmed) return false;
  return !NO_GPS_KEYWORDS.includes(trimmed);
};

export const formatDetailedAddress = (address: Record<string, string> | undefined, lat: number, lon: number): string => {
  if (!address) {
    return formatCoordsShort(lat, lon);
  }

  const via =
    address.road ||
    address.pedestrian ||
    address.footway ||
    address.path ||
    address.industrial ||
    address.commercial ||
    address.residential ||
    address.hamlet ||
    address.neighbourhood ||
    address.suburb ||
    '';

  const numero = address.house_number ? ` ${address.house_number}` : '';
  const calleCompleta = via ? `${via}${numero}`.trim() : '';

  const localidad =
    address.city ||
    address.town ||
    address.village ||
    address.municipality ||
    address.county ||
    '';

  const cp = address.postcode ? `(${address.postcode})` : '';

  const partes: string[] = [];
  if (calleCompleta) partes.push(calleCompleta);
  if (localidad && localidad.toLowerCase() !== calleCompleta.toLowerCase()) {
    partes.push(localidad);
  }

  const textoBase = partes.join(', ');
  const resultado = [textoBase, cp].filter(Boolean).join(' ').trim();

  if (resultado) {
    return resultado;
  }

  return formatCoordsShort(lat, lon);
};

export const formatGPSObs = (eObs?: string, sObs?: string, eGPS?: GPSData, sGPS?: GPSData): string => {
  const eVal = eObs?.trim() || '';
  const sVal = sObs?.trim() || '';

  const eCoords = parseCoords(eGPS?.lat, eGPS?.lon);
  const sCoords = parseCoords(sGPS?.lat, sGPS?.lon);

  const eText = isRealLocationObs(eVal)
    ? eVal
    : eCoords
      ? formatCoordsShort(eCoords.lat, eCoords.lon)
      : '';

  const sText = isRealLocationObs(sVal)
    ? sVal
    : sCoords
      ? formatCoordsShort(sCoords.lat, sCoords.lon)
      : '';

  if (eText && !sText) return eText;
  if (!eText && sText) return sText;
  if (eText && sText) {
    return eText === sText ? eText : `E: ${eText} | S: ${sText}`;
  }
  return eVal || sVal || 'S/N';
};
