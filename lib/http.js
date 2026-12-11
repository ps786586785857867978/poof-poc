// Small helpers shared by the API routes.

export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, 'The request body must be JSON.');
  }
}

/** Run a route and turn its result or error into a JSON response. */
export async function handle(run) {
  try {
    return json(await run());
  } catch (error) {
    if (error instanceof HttpError) {
      return json({ error: error.message, ...error.extra }, error.status);
    }
    console.error(error);
    return json({ error: 'Something went wrong on the server. Check the Vercel function logs.' }, 500);
  }
}
