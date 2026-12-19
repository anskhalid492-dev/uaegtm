// A stand-in Slack for the local end-to-end tests only (e2eLocal: never a deployed environment).
// Accepts any well-formed webhook; a webhook whose last part is "gone" answers 404 like a deleted one.
export const mockSlackFetch = async (url: string): Promise<Response> => {
  if (!url.startsWith("https://hooks.slack.com/services/")) return new Response("no", { status: 400 });
  return url.endsWith("/gone") ? new Response("no_service", { status: 404 }) : new Response("ok", { status: 200 });
};
