import { MapPin, ExternalLink } from 'lucide-react';
import {
  buildGoogleMapsUrl,
  formatCoordsShort,
  isRealLocationObs,
  parseCoords,
  type GPSData,
} from '../utils/location';

interface LocationBadgeProps {
  entradaGPS?: GPSData;
  salidaGPS?: GPSData;
  singleGPS?: GPSData;
}

const renderSingleChip = (gps: GPSData | undefined, prefix?: string) => {
  const coords = parseCoords(gps?.lat, gps?.lon);
  const rawObs = gps?.obs?.trim() || '';
  const label = isRealLocationObs(rawObs)
    ? rawObs
    : coords
      ? formatCoordsShort(coords.lat, coords.lon)
      : rawObs || 'S/N';

  if (coords) {
    return (
      <a
        href={buildGoogleMapsUrl(coords.lat, coords.lon)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="inline-flex items-center gap-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80 px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors max-w-full"
        title={`Abrir en Google Maps (${coords.lat.toFixed(5)}, ${coords.lon.toFixed(5)})`}
      >
        <MapPin className="w-3 h-3 text-blue-600 flex-shrink-0" />
        <span className="truncate">
          {prefix ? `${prefix}: ` : ''}
          {label}
        </span>
        <ExternalLink className="w-2.5 h-2.5 text-blue-500 flex-shrink-0" />
      </a>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] text-slate-400 font-bold max-w-full"
      title="Ubicación registrada sin coordenadas GPS"
    >
      <MapPin className="w-3 h-3 text-slate-400 flex-shrink-0" />
      <span className="truncate">
        {prefix ? `${prefix}: ` : ''}
        {label}
      </span>
    </span>
  );
};

export function LocationBadge({ entradaGPS, salidaGPS, singleGPS }: LocationBadgeProps) {
  if (singleGPS) {
    return <div className="flex flex-wrap items-center gap-1 max-w-full">{renderSingleChip(singleGPS)}</div>;
  }

  const eCoords = parseCoords(entradaGPS?.lat, entradaGPS?.lon);
  const sCoords = parseCoords(salidaGPS?.lat, salidaGPS?.lon);
  const eObs = entradaGPS?.obs?.trim() || '';
  const sObs = salidaGPS?.obs?.trim() || '';

  const eHasReal = Boolean(eCoords || isRealLocationObs(eObs));
  const sHasReal = Boolean(sCoords || isRealLocationObs(sObs));

  if (eHasReal && !sHasReal) {
    return <div className="flex flex-wrap items-center gap-1 max-w-full">{renderSingleChip(entradaGPS)}</div>;
  }
  if (!eHasReal && sHasReal) {
    return <div className="flex flex-wrap items-center gap-1 max-w-full">{renderSingleChip(salidaGPS)}</div>;
  }
  if (eHasReal && sHasReal) {
    const sameCoords =
      eCoords &&
      sCoords &&
      Math.abs(eCoords.lat - sCoords.lat) < 0.0005 &&
      Math.abs(eCoords.lon - sCoords.lon) < 0.0005;
    const sameObs = isRealLocationObs(eObs) && isRealLocationObs(sObs) && eObs === sObs;

    if (sameCoords || sameObs) {
      return <div className="flex flex-wrap items-center gap-1 max-w-full">{renderSingleChip(entradaGPS)}</div>;
    }

    return (
      <div className="flex flex-wrap items-center gap-1 max-w-full">
        {renderSingleChip(entradaGPS, 'E')}
        {renderSingleChip(salidaGPS, 'S')}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1 max-w-full">
      {renderSingleChip(entradaGPS?.obs ? entradaGPS : salidaGPS)}
    </div>
  );
}
