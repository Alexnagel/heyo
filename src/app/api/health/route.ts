import { getHub } from "@/lib/heos-hub";

// Liveness/readiness probe. Always 200 while the server runs: a speaker being
// unreachable is a HEOS problem, not a reason to restart the pod.
export async function GET() {
  const { connected, host } = getHub().state;
  return Response.json({ ok: true, heos: { connected, host } });
}
