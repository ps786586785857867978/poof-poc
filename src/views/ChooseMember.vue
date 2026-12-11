<script setup>
import { useRoute, useRouter } from 'vue-router';
import { useMeetupState } from '../composables/useMeetupState.js';
import { member, setMember } from '../identity.js';

const route = useRoute();
const router = useRouter();
const { state, error, loading } = useMeetupState({ anonymous: true });

function choose(person) {
  setMember(person.id, person.name);
  const next = typeof route.query.next === 'string' ? route.query.next : '/';
  router.replace(next.startsWith('/who') ? '/' : next);
}
</script>

<template>
  <h1>Who are you?</h1>
  <p>Each phone plays one member of the group. Pick a different person on each phone.</p>

  <p v-if="loading">Loading the group…</p>
  <p v-else-if="error" class="error" role="alert">{{ error }}</p>

  <ul v-else class="choices">
    <li v-for="person in state.members" :key="person.id">
      <button
        :class="{ secondary: person.id !== member.id }"
        @click="choose(person)"
      >
        {{ person.name }}{{ person.id === member.id ? ' (this phone)' : '' }}
      </button>
    </li>
  </ul>
</template>
