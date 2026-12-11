import { routes } from '../lib/app.js';

export function POST(request) {
  return routes.checkout(request);
}
