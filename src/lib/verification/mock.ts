// A stand-in provider for the local end-to-end tests only (e2eLocal: never a deployed environment),
// so tests never call or pay a real verifier. The endpoint's last path segment decides the answer:
// https://verify.mock.test/v1/<valid|invalid|disposable|catch_all|unknown|weird|timeout|401|429|500>.
export const mockVerifyFetch = async (input: string, init: RequestInit): Promise<Response> => {
  const url = new URL(input);
  if (url.hostname !== "verify.mock.test") return new Response("not the mock", { status: 502 });
  const mode = url.pathname.split("/").pop() ?? "";
  if (mode === "timeout")
    return new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));
  if (/^\d{3}$/.test(mode)) return new Response("{}", { status: Number(mode) });
  if (mode === "weird") return new Response(JSON.stringify({ something: "else" }), { status: 200 });
  return new Response(JSON.stringify({ status: mode, sub_status: `mock_${mode}`, credits_used: 1 }), { status: 200, headers: { "content-type": "application/json" } });
};
