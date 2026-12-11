// Distance maths for the location check.

const EARTH_RADIUS_M = 6371008.8;
const toRad = (deg) => (deg * Math.PI) / 180;

/** 51°01'20.4"N -> dmsToDecimal(51, 1, 20.4, 'N') -> 51.0223333 */
export function dmsToDecimal(degrees, minutes, seconds, hemisphere) {
  const value = degrees + minutes / 60 + seconds / 3600;
  return hemisphere === 'S' || hemisphere === 'W' ? -value : value;
}

/** Great-circle (haversine) distance in metres between two { lat, lng } points. */
export function distanceMeters(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}
