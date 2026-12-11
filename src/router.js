import { createRouter, createWebHistory } from 'vue-router';
import { member, setMember } from './identity.js';
import ChooseMember from './views/ChooseMember.vue';
import EventView from './views/EventView.vue';
import ConfirmedView from './views/ConfirmedView.vue';
import MeetupDayView from './views/MeetupDayView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/who', component: ChooseMember, meta: { public: true } },
    { path: '/', component: EventView },
    { path: '/confirmed', component: ConfirmedView },
    { path: '/meetup-day', component: MeetupDayView },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

router.beforeEach((to) => {
  // Shortcut for testing: add ?as=lotte to any link to be Lotte on this phone.
  if (typeof to.query.as === 'string' && to.query.as) {
    if (to.query.as !== member.value.id) setMember(to.query.as);
    const { as, ...query } = to.query;
    return { path: to.path, query, hash: to.hash, replace: true };
  }
  if (!to.meta.public && !member.value.id) {
    return { path: '/who', query: { next: to.fullPath } };
  }
});
