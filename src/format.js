// Display helpers.

export function money(cents, currency = 'eur') {
  return new Intl.NumberFormat('nl-BE', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);
}

export function dateTime(iso) {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Brussels',
  }).format(new Date(iso));
}

/** 51.0223333, 4.4877778 -> 51°01'20.4"N 4°29'16.0"E */
export function dms(lat, lng) {
  const part = (value, positive, negative) => {
    const abs = Math.abs(value);
    let deg = Math.floor(abs);
    let min = Math.floor((abs - deg) * 60);
    let sec = Math.round(((abs - deg) * 60 - min) * 600) / 10;
    if (sec >= 60) { sec = 0; min += 1; }
    if (min >= 60) { min = 0; deg += 1; }
    const pad = (n) => String(n).padStart(2, '0');
    return `${deg}°${pad(min)}'${sec.toFixed(1).padStart(4, '0')}"${value >= 0 ? positive : negative}`;
  };
  return `${part(lat, 'N', 'S')} ${part(lng, 'E', 'W')}`;
}

export function mapsUrl(lat, lng) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function listNames(names) {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export const phoneLabels = {
  here: 'At the meeting point',
  away: 'Not there yet',
  weak: 'GPS too imprecise',
  stale: 'No recent location',
  unknown: 'Not sharing location yet',
  not_confirmed: "Hasn't confirmed yet",
};
