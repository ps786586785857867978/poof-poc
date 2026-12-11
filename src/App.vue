<script setup>
import { RouterLink, RouterView, useRoute } from 'vue-router';
import { member } from './identity.js';

const route = useRoute();
</script>

<template>
  <header class="bar">
    <RouterLink to="/" class="brand">Poof POC</RouterLink>
    <span v-if="member.id && route.path !== '/who'">
      {{ member.name || member.id }}
      <RouterLink :to="{ path: '/who', query: { next: route.fullPath } }">Switch</RouterLink>
    </span>
  </header>
  <main class="page">
    <RouterView />
  </main>
</template>
