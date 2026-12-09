import { getHub } from "@/lib/heos-hub";
import { errorResponse } from "@/lib/api-error";

export async function GET(req: Request) {
  const pid = new URL(req.url).searchParams.get("pid");
  if (!pid) return Response.json({ error: "pid required" }, { status: 400 });
  try {
    return Response.json(await getHub().queue(pid));
  } catch (e) {
    return errorResponse(e);
  }
}
