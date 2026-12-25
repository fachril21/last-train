import type { Line, Service, StationId } from '../types.ts';

export function servicesOf(lines: readonly Line[]): Service[] {
  return lines.flatMap((line) => {
    const local: Service = { id: `${line.id}-lokal`, line, kind: 'lokal', stops: line.stops, headway: line.headway * 60 };
    if (!line.rapidStops || !line.rapidHeadway) return [local];
    return [local, { id: `${line.id}-cepat`, line, kind: 'cepat', stops: line.rapidStops, headway: line.rapidHeadway * 60 }];
  });
}

export function servicesAt(services: readonly Service[], station: StationId): Service[] {
  return services.filter((s) => s.stops.includes(station));
}
