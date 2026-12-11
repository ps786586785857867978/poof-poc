<script setup>
import { computed, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { api } from '../api.js';
import { member } from '../identity.js';
import { useMeetupState } from '../composables/useMeetupState.js';
import { useLocationSharing } from '../composables/useLocationSharing.js';
import { dateTime, dms, listNames, mapsUrl, phoneLabels } from '../format.js';

const route = useRoute();
const debug = computed(() => route.query.debug === '1');

const { state, error, loading, apply, refresh } = useMeetupState({ pollMs: 3000 });
const location = useLocationSharing({
  onState: apply,
  getMeetingPoint: () => state.value.meetup.meetingPoint,
});

const revealing = ref(false);
const revealError = ref('');

const point = computed(() => state.value?.meetup.meetingPoint);
const mine = computed(() => state.value?.me?.location);

const locationText = computed(() => {
  if (!location.active.value && !mine.value) return 'Not sharing your location yet.';
  if (!mine.value) return 'Finding your location…';
  const { distanceM, accuracyM, inside, precise } = mine.value;
  if (!precise) {
    return `Your GPS is too imprecise (±${accuracyM} m) to tell. Step outside, or turn on precise location for this browser.`;
  }
  const where = inside ? `inside the ${point.value.radiusM} m zone` : `outside the ${point.value.radiusM} m zone`;
  const text = `You're ${distanceM} m from the meeting point (GPS ±${accuracyM} m), ${where}.`;
  return location.active.value ? text : `Last location sent: ${text} Tap Share my location to keep it up to date.`;
});

const missing = computed(() =>
  (state.value?.members ?? []).filter((m) => m.phone !== 'here').map((m) => (m.id === member.value.id ? 'you' : m.name)),
);

const waitingText = computed(() => {
  if (!state.value) return '';
  if (state.value.canReveal) return 'All phones are at the meeting point.';
  return `Waiting for ${listNames(missing.value)}. The button unlocks when all ${state.value.requiredPhones} phones are within ${point.value.radiusM} m of the meeting point.`;
});

const resetting = ref(false);
async function resetDemo() {
  resetting.value = true;
  try {
    await api.reset();
    location.stop();
    window.location.assign('/');
  } catch (e) {
    revealError.value = e.message;
    resetting.value = false;
  }
}

async function reveal() {
  revealing.value = true;
  revealError.value = '';
  try {
    apply(await api.reveal(member.value.id));
  } catch (e) {
    revealError.value = e.message;
    refresh();
  } finally {
    revealing.value = false;
  }
}
</script>

<template>
  <p v-if="loading">Loading meetup day…</p>
  <template v-else-if="error && !state">
    <p class="error" role="alert">{{ error }}</p>
    <RouterLink to="/who">Choose who you are</RouterLink>
  </template>

  <template v-else-if="!state.me.confirmed">
    <h1>Meetup day</h1>
    <p>Confirm and pay for the meetup first. Then you can join the reveal.</p>
    <RouterLink class="button" to="/">Go to the meetup</RouterLink>
  </template>

  <template v-else>
    <h1>Meetup day</h1>
    <p class="lead">{{ dateTime(state.meetup.startsAt) }}</p>

    <!-- The reveal -->
    <section v-if="state.revealed && state.activity" class="reveal" aria-live="polite">
      <h2>Poof! Your activity</h2>
      <p class="activity-title">{{ state.activity.title }}</p>
      <dl class="facts">
        <dt>Venue</dt>
        <dd>{{ state.activity.venue }}</dd>
        <dt>Address</dt>
        <dd>{{ state.activity.address }}</dd>
        <dt>Booking code</dt>
        <dd><strong>{{ state.activity.bookingCode }}</strong></dd>
      </dl>
      <p>{{ state.activity.details }}</p>
      <a
        v-if="state.activity.lat"
        class="button"
        :href="mapsUrl(state.activity.lat, state.activity.lng)"
        target="_blank"
        rel="noopener"
      >Directions to {{ state.activity.venue }}</a>
    </section>

    <section>
      <h2>Meeting point</h2>
      <p>{{ point.name }}</p>
      <p class="mono">{{ dms(point.lat, point.lng) }}, {{ point.radiusM }} m zone</p>
      <a :href="mapsUrl(point.lat, point.lng)" target="_blank" rel="noopener">Open in maps</a>
    </section>

    <section>
      <h2>Your location</h2>
      <p class="tag" :class="{ inside: mine?.inside && mine?.precise && state.me.phone === 'here' }">
        {{ locationText }}
      </p>
      <button v-if="!location.active.value" class="secondary" @click="location.start()">
        Share my location
      </button>
      <p v-else class="hint">Keep this page open. Your phone sends its distance every few seconds.</p>
      <p v-if="location.error.value" class="error" role="alert">{{ location.error.value }}</p>
    </section>

    <section>
      <h2>Phones at the meeting point: {{ state.hereCount }} of {{ state.requiredPhones }}</h2>
      <ul class="people">
        <li v-for="person in state.members" :key="person.id">
          <span>{{ person.name }}{{ person.id === state.me.id ? ' (you)' : '' }}</span>
          <span :class="{ here: person.phone === 'here' }">{{ phoneLabels[person.phone] }}</span>
        </li>
      </ul>
    </section>

    <section v-if="!state.revealed">
      <button :disabled="!state.canReveal || revealing" @click="reveal">
        {{ revealing ? 'Revealing…' : 'Reveal the activity' }}
      </button>
      <p class="hint" aria-live="polite">{{ waitingText }}</p>
      <p v-if="revealError" class="error" role="alert">{{ revealError }}</p>
    </section>

    <section v-if="debug" class="debug">
      <h2>Debug: fake my location</h2>
      <p class="hint">For testing at home. Remove ?debug=1 from the address to hide this.</p>
      <div class="row">
        <button class="secondary" @click="location.simulate('inside')">At the meeting point</button>
        <button class="secondary" @click="location.simulate('outside')">1 km away</button>
        <button class="secondary" @click="location.simulate(null)">Real GPS</button>
      </div>
      <p class="hint">Now using: {{ location.simulated.value ? `fake location (${location.simulated.value})` : 'real GPS' }}</p>
      <button class="secondary" :disabled="resetting" @click="resetDemo">
        {{ resetting ? 'Resetting…' : 'Reset the demo for everyone' }}
      </button>
      <p class="hint">Sets everyone back to unpaid and hides the activity again.</p>
    </section>
  </template>
</template>
