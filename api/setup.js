import { setupRoutes } from '../lib/setup.js';

export function GET() {
  return setupRoutes.setup();
}
