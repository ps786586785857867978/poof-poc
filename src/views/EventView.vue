<script setup>
import { computed, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { api } from '../api.js';
import { member } from '../identity.js';
import { useMeetupState } from '../composables/useMeetupState.js';
import { dateTime, money } from '../format.js';

const route = useRoute();
const { state, error, loading, refresh } = useMeetupState({ pollMs: 10000 });

const paying = ref(false);
const payError = ref('');
const cancelled = computed(() => route.query.payment === 'cancelled');

async function confirmAndPay() {
  paying.value = true;
  payError.value = '';
  try {
    const result = await api.checkout(member.value.id);
    if (result.alreadyPaid) {
      await refresh();
      paying.value = false;
      return;
    }
    window.location.assign(result.url); // Stripe's hosted payment page
  } catch (e) {
    payError.value = e.message;
    paying.value = false;
  }
}
</script>

<template>
  <p v-if="loading">Loading your meetup…</p>
  <template v-else-if="error">
    <p class="error" role="alert">{{ error }}</p>
    <RouterLink to="/who">Choose who you are</RouterLink>
  </template>

  <template v-else>
    <h1>{{ state.meetup.groupName }}</h1>
    <p class="lead">A mystery meetup. Confirm to book your place.</p>

    <p v-if="cancelled && !state.me.confirmed" class="notice" role="status">
      Payment cancelled. You haven't been charged.
    </p>

    <dl class="facts">
      <dt>When</dt>
      <dd>{{ dateTime(state.meetup.startsAt) }}</dd>
      <dt>Where</dt>
      <dd>{{ state.meetup.area }}. You get the exact meeting point after you confirm.</dd>
      <dt>Your share</dt>
      <dd>{{ money(state.meetup.shareCents, state.meetup.currency) }}</dd>
      <dt>Good to know</dt>
      <dd>{{ state.meetup.essentials }}</dd>
      <dt>Cancelling</dt>
      <dd>{{ state.meetup.cancellationTerms }}</dd>
    </dl>

    <section>
      <h2>Who's coming</h2>
      <ul class="people">
        <li v-for="person in state.members" :key="person.id">
          <span>{{ person.name }}{{ person.id === state.me.id ? ' (you)' : '' }}</span>
          <span>{{ person.confirmed ? 'Confirmed' : 'Not yet' }}</span>
        </li>
      </ul>
    </section>

    <section v-if="state.me.confirmed">
      <p>You're confirmed and paid.</p>
      <RouterLink class="button" to="/meetup-day">Go to meetup day</RouterLink>
    </section>

    <section v-else>
      <button :disabled="paying" @click="confirmAndPay">
        {{ paying ? 'Opening payment…' : `Confirm and pay ${money(state.meetup.shareCents, state.meetup.currency)}` }}
      </button>
      <p v-if="payError" class="error" role="alert">{{ payError }}</p>
      <p class="hint">
        You'll pay on Stripe's test page. Use card 4242 4242 4242 4242, any future date and any CVC.
        No real money is taken.
      </p>
    </section>
  </template>
</template>
