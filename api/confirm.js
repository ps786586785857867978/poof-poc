import { routes } from '../lib/app.js';

export function POST(request) {
  return routes.confirm(request);
}
