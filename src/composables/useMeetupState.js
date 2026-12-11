import { ref, onMounted, onUnmounted } from 'vue';
import { api } from '../api.js';
import { member, setMember } from '../identity.js';

/**
 * Loads the meetup from /api/state and, if pollMs is set, keeps it up to date.
 * anonymous: load without "me" (used on the Who are you? screen).
 * immediate: load as soon as the page opens (turn off to load manually).
 */
export function useMeetupState({ pollMs = 0, anonymous = false, immediate = true } = {}) {
  const state = ref(null);
  const error = ref('');
  const loading = ref(true);
  let timer = null;
  let latest = 0; // ignore answers that arrive after a newer one

  function setState(data) {
    state.value = data;
    if (data.me?.name && data.me.name !== member.value.name) setMember(data.me.id, data.me.name);
  }

  /** Use a fresh state returned by another call (location, reveal). */
  function apply(data) {
    latest += 1;
    setState(data);
  }

  async function refresh() {
    const id = ++latest;
    try {
      const data = await api.state(anonymous ? '' : member.value.id);
      if (id === latest) {
        setState(data);
        error.value = '';
      }
    } catch (e) {
      if (id === latest) error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  onMounted(() => {
    if (immediate) refresh();
    if (pollMs) {
      timer = setInterval(() => {
        if (!document.hidden) refresh();
      }, pollMs);
    }
  });
  onUnmounted(() => clearInterval(timer));

  return { state, error, loading, refresh, apply };
}
