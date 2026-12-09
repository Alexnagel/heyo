// Open the HEOS connection as soon as the server boots, not on the first request.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getHub } = await import("./lib/heos-hub");
    getHub();
  }
}
