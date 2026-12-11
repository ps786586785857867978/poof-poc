import { routes } from '../lib/app.js';

export function GET(request) {
  return routes.state(request);
}
