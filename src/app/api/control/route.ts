import { getHub } from "@/lib/heos-hub";
import type { ControlAction } from "@/lib/types";
import { errorResponse } from "@/lib/api-error";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as ControlAction;
    const r = await getHub().control(body);
    return Response.json({ ok: true, message: r?.message });
  } catch (e) {
    return errorResponse(e);
  }
}
