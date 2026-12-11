// Turns HTTP requests into service calls. Used by the files in /api
// and by the offline mock server, so both behave the same.

import { handle, readJson } from './http.js';

export function createRoutes(service) {
  return {
    // GET /api/state?meetup=poof-poc&member=lotte
    state: (request) =>
      handle(() => {
        const params = new URL(request.url).searchParams;
        return service.getState(params.get('meetup'), params.get('member') || null);
      }),

    // POST /api/checkout { meetupId, memberId }
    checkout: (request) =>
      handle(async () => {
        const body = await readJson(request);
        const origin = (process.env.APP_URL || new URL(request.url).origin).replace(/\/$/, '');
        return service.startCheckout(body.meetupId, body.memberId, origin);
      }),

    // POST /api/confirm { sessionId, memberId }
    confirm: (request) =>
      handle(async () => {
        const body = await readJson(request);
        return service.confirmPayment(body.sessionId, body.memberId);
      }),

    // POST /api/location { meetupId, memberId, lat, lng, accuracy }
    location: (request) =>
      handle(async () => {
        const body = await readJson(request);
        return service.reportLocation(body.meetupId, body.memberId, body);
      }),

    // POST /api/reveal { meetupId, memberId }
    reveal: (request) =>
      handle(async () => {
        const body = await readJson(request);
        return service.reveal(body.meetupId, body.memberId);
      }),
  };
}
