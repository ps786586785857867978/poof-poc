import { ref, onUnmounted } from 'vue';
import { api } from '../api.js';
import { member } from '../identity.js';

const SEND_EVERY_MS = 4000; // send at most this often (the newest reading always goes out)
const HEARTBEAT_MS = 15000; // re-send the last reading this often, so a phone standing still keeps counting
// No timeout: with watchPosition a timeout fires again and again for a phone that isn't moving.
const GEO_OPTIONS = { enableHighAccuracy: true, maximumAge: 5000 };

const GEO_ERRORS = {
  1: 'Location access is blocked for this site. Allow it in your browser or phone settings, then tap Share my location again.',
  2: 'Your phone could not find its location right now. Check that location services are on.',
  3: 'Finding your location took too long. Try again outside, away from tall buildings.',
};

/**
 * Watches this phone's location and sends it to /api/location.
 * onState receives the updated meetup state after each send.
 * getMeetingPoint is only used by the debug simulation.
 */
export function useLocationSharing({ onState, getMeetingPoint }) {
  const active = ref(false);
  const error = ref('');
  const simulated = ref(null); // null | 'inside' | 'outside'  (debug only)

  let watchId = null;
  let heartbeat = null;
  let trailing = null;
  let lastReading = null;
  let lastSent = 0;
  let wakeLock = null;

  async function flush() {
    clearTimeout(trailing);
    trailing = null;
    if (!lastReading) return;
    lastSent = Date.now();
    try {
      onState(await api.location(member.value.id, lastReading));
      error.value = '';
    } catch (e) {
      error.value = e.message;
    }
  }

  /** Keep the newest reading and send it now, or as soon as the rate limit allows. */
  function queue(reading) {
    lastReading = reading;
    const wait = SEND_EVERY_MS - (Date.now() - lastSent);
    if (wait <= 0) flush();
    else if (!trailing) trailing = setTimeout(flush, wait);
  }

  const fromPosition = (position) => ({
    lat: position.coords.latitude,
    lng: position.coords.longitude,
    accuracy: position.coords.accuracy,
  });

  function onGeoError(geoError) {
    error.value = GEO_ERRORS[geoError.code] || geoError.message;
    if (geoError.code === 1) stop();
  }

  async function keepScreenOn() {
    try {
      wakeLock = await navigator.wakeLock?.request('screen');
    } catch {
      // Not supported or not allowed: the phone may lock and stop sending.
    }
  }

  function onVisibilityChange() {
    if (active.value && document.visibilityState === 'visible') keepScreenOn();
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  function stopWatching() {
    if (watchId !== null) navigator.geolocation?.clearWatch(watchId);
    watchId = null;
    clearInterval(heartbeat);
    clearTimeout(trailing);
    heartbeat = null;
    trailing = null;
  }

  function start() {
    error.value = '';
    stopWatching();
    lastReading = null;

    if (simulated.value) {
      // Debug only (?debug=1): pretend to be inside or outside the zone.
      const point = getMeetingPoint();
      const metresNorth = simulated.value === 'inside' ? 33 : 1000;
      queue({ lat: point.lat + metresNorth / 111195, lng: point.lng, accuracy: 8 });
    } else {
      if (!window.isSecureContext) {
        error.value = 'Location only works on https:// pages. Open the Vercel link instead of a local network address.';
        return;
      }
      if (!('geolocation' in navigator)) {
        error.value = 'This browser cannot share its location.';
        return;
      }
      watchId = navigator.geolocation.watchPosition((p) => queue(fromPosition(p)), onGeoError, GEO_OPTIONS);
    }

    active.value = true;
    heartbeat = setInterval(() => {
      if (lastReading) flush();
    }, HEARTBEAT_MS);
    keepScreenOn();
  }

  function stop() {
    stopWatching();
    active.value = false;
    wakeLock?.release?.();
    wakeLock = null;
  }

  function simulate(mode) {
    simulated.value = mode;
    start();
  }

  onUnmounted(() => {
    stop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
  });

  return { active, error, simulated, start, stop, simulate };
}
