export interface LatLon {
  lat: number;
  lon: number;
}

export interface UtmCoord {
  easting: number;
  northing: number;
  zone: number;
  hemisphere: 'N' | 'S';
}

const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = 2 * WGS84_F - WGS84_F * WGS84_F;
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2);
const K0 = 0.9996;

export function utmToLatLon(
  easting: number,
  northing: number,
  zone: number,
  hemisphere: 'N' | 'S',
): LatLon {
  const x = easting - 500000.0;
  const y = hemisphere === 'S' ? northing - 10000000.0 : northing;
  const lon0 = ((zone - 1) * 6 - 180 + 3) * (Math.PI / 180);

  const m = y / K0;
  const e1 = (1 - Math.sqrt(1 - WGS84_E2)) / (1 + Math.sqrt(1 - WGS84_E2));
  const mu =
    m /
    (WGS84_A *
      (1 -
        WGS84_E2 / 4 -
        (3 * Math.pow(WGS84_E2, 2)) / 64 -
        (5 * Math.pow(WGS84_E2, 3)) / 256));

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32) * Math.sin(2 * mu) +
    ((21 * Math.pow(e1, 2)) / 16 - (55 * Math.pow(e1, 4)) / 32) * Math.sin(4 * mu) +
    ((151 * Math.pow(e1, 3)) / 96) * Math.sin(6 * mu) +
    ((1097 * Math.pow(e1, 4)) / 512) * Math.sin(8 * mu);

  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const tanPhi1 = Math.tan(phi1);

  const n1 = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi1 * sinPhi1);
  const t1 = tanPhi1 * tanPhi1;
  const c1 = WGS84_EP2 * cosPhi1 * cosPhi1;
  const r1 = (WGS84_A * (1 - WGS84_E2)) / Math.pow(1 - WGS84_E2 * sinPhi1 * sinPhi1, 1.5);
  const d = x / (n1 * K0);

  const lat =
    phi1 -
    ((n1 * tanPhi1) / r1) *
      ((d * d) / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * WGS84_EP2) * Math.pow(d, 4)) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * WGS84_EP2 - 3 * c1 * c1) * Math.pow(d, 6)) /
          720);

  const lon =
    lon0 +
    (d -
      ((1 + 2 * t1 + c1) * Math.pow(d, 3)) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * WGS84_EP2 + 24 * t1 * t1) * Math.pow(d, 5)) / 120) /
      cosPhi1;

  return {
    lat: (lat * 180) / Math.PI,
    lon: (lon * 180) / Math.PI,
  };
}

export function latLonToUtm(latDeg: number, lonDeg: number, forcedZone?: number): UtmCoord {
  const zone = forcedZone ?? Math.floor((lonDeg + 180) / 6) + 1;
  const hemisphere: 'N' | 'S' = latDeg >= 0 ? 'N' : 'S';
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const lon0 = ((zone - 1) * 6 - 180 + 3) * (Math.PI / 180);

  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const tanLat = Math.tan(lat);

  const n = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  const t = tanLat * tanLat;
  const c = WGS84_EP2 * cosLat * cosLat;
  const a = cosLat * (lon - lon0);

  const m =
    WGS84_A *
    ((1 - WGS84_E2 / 4 - (3 * Math.pow(WGS84_E2, 2)) / 64 - (5 * Math.pow(WGS84_E2, 3)) / 256) * lat -
      ((3 * WGS84_E2) / 8 + (3 * Math.pow(WGS84_E2, 2)) / 32 + (45 * Math.pow(WGS84_E2, 3)) / 1024) *
        Math.sin(2 * lat) +
      ((15 * Math.pow(WGS84_E2, 2)) / 256 + (45 * Math.pow(WGS84_E2, 3)) / 1024) * Math.sin(4 * lat) -
      ((35 * Math.pow(WGS84_E2, 3)) / 3072) * Math.sin(6 * lat));

  const easting =
    K0 *
      n *
      (a +
        ((1 - t + c) * Math.pow(a, 3)) / 6 +
        ((5 - 18 * t + t * t + 72 * c - 58 * WGS84_EP2) * Math.pow(a, 5)) / 120) +
    500000.0;

  let northing =
    K0 *
    (m +
      n *
        tanLat *
        ((a * a) / 2 +
          ((5 - t + 9 * c + 4 * c * c) * Math.pow(a, 4)) / 24 +
          ((61 - 58 * t + t * t + 600 * c - 330 * WGS84_EP2) * Math.pow(a, 6)) / 720));

  if (hemisphere === 'S') {
    northing += 10000000.0;
  }

  return { easting, northing, zone, hemisphere };
}

export function formatDms(deg: number): string {
  const norm = ((deg % 360) + 360) % 360;
  const d = Math.floor(norm);
  const mf = (norm - d) * 60;
  const m = Math.floor(mf);
  const s = (mf - m) * 60;
  return `${d}° ${String(m).padStart(2, '0')}' ${s.toFixed(1).padStart(4, '0')}"`;
}

export function azimuthToQuadrant(azDeg: number): string {
  const a = ((azDeg % 360) + 360) % 360;
  if (a <= 90) return `N ${formatDms(a)} E`;
  if (a <= 180) return `S ${formatDms(180 - a)} E`;
  if (a <= 270) return `S ${formatDms(a - 180)} W`;
  return `N ${formatDms(360 - a)} W`;
}

export function calcLineGeometry(
  e1: number,
  n1: number,
  z1: number,
  e2: number,
  n2: number,
  z2: number,
) {
  const de = e2 - e1;
  const dn = n2 - n1;
  const dz = z2 - z1;
  const horiz = Math.hypot(de, dn);
  const slope = Math.hypot(horiz, dz);
  const gradePct = horiz > 0 ? (dz / horiz) * 100 : 0;
  const azRad = Math.atan2(de, dn);
  const azimuth = ((azRad * 180) / Math.PI + 360) % 360;
  return { de, dn, dz, horiz, slope, gradePct, azimuth, dms: formatDms(azimuth), quadrant: azimuthToQuadrant(azimuth) };
}

export interface TraverseLegInput {
  from: string;
  to: string;
  length: number;
  azimuthDeg: number;
}

export interface AdjustedLeg {
  from: string;
  to: string;
  length: number;
  azimuthDeg: number;
  rawLat: number;
  rawDep: number;
  corrLat: number;
  corrDep: number;
  adjLat: number;
  adjDep: number;
}

export function adjustTraverse(legs: TraverseLegInput[], method: 'bowditch' | 'transit') {
  const raw = legs.map((l) => {
    const rad = (l.azimuthDeg * Math.PI) / 180;
    return {
      ...l,
      rawLat: l.length * Math.cos(rad),
      rawDep: l.length * Math.sin(rad),
    };
  });

  const perimeter = raw.reduce((s, r) => s + r.length, 0);
  const errLat = raw.reduce((s, r) => s + r.rawLat, 0);
  const errDep = raw.reduce((s, r) => s + r.rawDep, 0);
  const sumAbsLat = raw.reduce((s, r) => s + Math.abs(r.rawLat), 0);
  const sumAbsDep = raw.reduce((s, r) => s + Math.abs(r.rawDep), 0);
  const misclosure = Math.hypot(errLat, errDep);
  const precision = misclosure > 1e-9 ? Math.round(perimeter / misclosure) : Infinity;

  const adjusted: AdjustedLeg[] = raw.map((r) => {
    const corrLat =
      method === 'bowditch'
        ? -errLat * (r.length / (perimeter || 1))
        : -errLat * (Math.abs(r.rawLat) / (sumAbsLat || 1));
    const corrDep =
      method === 'bowditch'
        ? -errDep * (r.length / (perimeter || 1))
        : -errDep * (Math.abs(r.rawDep) / (sumAbsDep || 1));
    return {
      from: r.from,
      to: r.to,
      length: r.length,
      azimuthDeg: r.azimuthDeg,
      rawLat: r.rawLat,
      rawDep: r.rawDep,
      corrLat,
      corrDep,
      adjLat: r.rawLat + corrLat,
      adjDep: r.rawDep + corrDep,
    };
  });

  return { perimeter, errLat, errDep, misclosure, precision, adjusted };
}

export interface LevelStationRow {
  station: string;
  bs: number | null;
  is: number | null;
  fs: number | null;
  hi: number | null;
  rl: number;
  remark: string;
}

export function reduceLevelsHI(
  bmRL: number,
  readings: Array<{ station: string; bs: number | null; is: number | null; fs: number | null; remark: string }>,
) {
  let currentHI = 0;
  let sumBS = 0;
  let sumFS = 0;
  const rows: LevelStationRow[] = [];

  for (let i = 0; i < readings.length; i++) {
    const r = readings[i];
    let rl = bmRL;

    if (i === 0 && r.bs !== null) {
      currentHI = bmRL + r.bs;
      sumBS += r.bs;
      rows.push({ ...r, hi: currentHI, rl: bmRL });
      continue;
    }

    if (r.fs !== null) {
      rl = currentHI - r.fs;
      sumFS += r.fs;
    } else if (r.is !== null) {
      rl = currentHI - r.is;
    }

    let stationHI: number | null = null;
    if (r.bs !== null) {
      currentHI = rl + r.bs;
      stationHI = currentHI;
      sumBS += r.bs;
    }

    rows.push({ ...r, hi: stationHI, rl });
  }

  const lastRL = rows.length ? rows[rows.length - 1].rl : bmRL;
  const checkBsFs = sumBS - sumFS;
  const checkRl = lastRL - bmRL;
  return { rows, sumBS, sumFS, checkBsFs, checkRl, balanced: Math.abs(checkBsFs - checkRl) < 1e-4 };
}

export function calcSuperelevation(speedKmh: number, radiusM: number, fMax = 0.15, eMax = 0.07) {
  const eEquil = (speedKmh * speedKmh) / (127 * Math.max(radiusM, 1)) - fMax;
  const eDesign = Math.max(0.025, Math.min(eMax, eEquil));
  const ePct = eDesign * 100;
  const fRequired = (speedKmh * speedKmh) / (127 * Math.max(radiusM, 1)) - eDesign;
  return {
    eEquilPct: eEquil * 100,
    eDesignPct: ePct,
    fRequired,
    safe: fRequired <= fMax + 1e-6,
    transitionM: Math.max(25, (eDesign * 7.0) * (speedKmh <= 60 ? 100 : 150)),
  };
}
