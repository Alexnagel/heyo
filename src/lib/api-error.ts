export function errorResponse(e: unknown) {
  const message = e instanceof Error ? e.message : String(e);
  const status = /Not connected/.test(message) ? 503 : 500;
  return Response.json({ error: message }, { status });
}
