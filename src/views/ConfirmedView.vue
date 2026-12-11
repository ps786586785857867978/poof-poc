<script setup>
import { onMounted, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { member } from '../identity.js';
import { useMeetupState } from '../composables/useMeetupState.js';
import { dateTime, money } from '../format.js';

const route = useRoute();
const router = useRouter();
const { state, refresh } = useMeetupState({ pollMs: 10000, immediate: false });

const checking = ref(true);
const payment = ref(null); // result of /api/confirm
const problem = ref('');

onMounted(async () => {
  const sessionId = typeof route.query.session_id === 'string' ? route.query.session_id : '';
  try {
    if (sessionId) {
      // Ask the server to check with Stripe that this payment really went through.
      payment.value = await api.confirm(sessionId, member.value.id);
      await refresh();
    } else {
      await refresh();
      if (!state.value?.me?.confirmed) return router.replace('/');
    }
  } catch (e) {
    problem.value = e.message;
  } finally {
    checking.value = false;
  }
});
</script>

<template>
  <p v-if="checking">Checking your payment with Stripe…</p>

  <template v-else-if="problem">
    <h1>We couldn't confirm your payment</h1>
    <p class="error" role="alert">{{ problem }}</p>
    <RouterLink class="button" to="/">Back to the meetup</RouterLink>
  </template>

  <template v-else-if="payment && !payment.confirmed">
    <h1>Your payment hasn't gone through</h1>
    <p>Stripe says the payment status is "{{ payment.paymentStatus }}". You haven't been confirmed yet.</p>
    <RouterLink class="button" to="/">Try again</RouterLink>
  </template>

  <template v-else-if="state?.me?.confirmed">
    <h1>You're in</h1>

    <ul class="checks">
      <li>
        <strong>Payment received</strong>
        <span>
          {{ money(payment?.amountCents ?? state.meetup.shareCents, payment?.currency ?? state.meetup.currency) }}
          <template v-if="payment?.receiptUrl">
            (<a :href="payment.receiptUrl" target="_blank" rel="noopener">view receipt</a>)
          </template>
        </span>
      </li>
      <li>
        <strong>Attendance confirmed</strong>
        <span>{{ dateTime(state.meetup.startsAt) }}</span>
      </li>
    </ul>

    <section v-if="state.meetup.clue">
      <h2>Your clue</h2>
      <p class="clue">{{ state.meetup.clue }}</p>
    </section>

    <section>
      <p>{{ state.confirmedCount }} of {{ state.members.length }} friends have confirmed.</p>
      <RouterLink class="button" to="/meetup-day">Go to meetup day</RouterLink>
    </section>
  </template>

  <p v-else>Loading…</p>
</template>
