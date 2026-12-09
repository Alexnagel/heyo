import { getHub } from "@/lib/heos-hub";
import { errorResponse } from "@/lib/api-error";

export async function GET(req: Request) {
  const url = new URL(req.url);
  try {
    const result = await getHub().browse(url.searchParams.get("sid") ?? undefined, url.searchParams.get("cid") ?? undefined);
    return Response.json(result);
  } catch (e) {
    return errorResponse(e);
  }
}
