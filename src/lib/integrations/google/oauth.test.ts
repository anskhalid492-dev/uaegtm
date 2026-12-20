// Google OAuth for Sheets (C-91): scopes, PKCE, refusals. Uses a stand-in for Google (no network).
import { describe, expect, it } from "vitest";
import { connectUrl, DRIVE_FILE, exchangeConnect, pickerUrl, pkceChallenge, type OAuthClient } from "./oauth";
import { safeBack } from "./flow";
import { parseDestination } from "./delivery";
import { colLetter } from "./sheets";

const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, "");
const google = (body: unknown, status = 200): OAuthClient => ({ clientId: "c", clientSecret: "s", redirectUri: "https://app.example/cb", fetch: async () => new Response(JSON.stringify(body), { status }) });

describe("google oauth", () => {
  it("asks only for drive.file, openid and email, with PKCE and offline consent", async () => {
    const u = new URL(connectUrl(google({}), "st", await pkceChallenge("v".repeat(43)), null));
    expect(u.searchParams.get("scope")).toBe(`${DRIVE_FILE} openid email`);
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("access_type")).toBe("offline");
    expect(u.searchParams.get("prompt")).toBe("consent");
    const p = new URL(pickerUrl(google({}), "st", "ch", "a@example.com"));
    expect(p.searchParams.get("scope")).toBe(DRIVE_FILE);
    expect(p.searchParams.get("trigger_onepick")).toBe("true");
  });

  it("refuses a grant without drive.file, or without a refresh token or identity", async () => {
    const id = `${b64({})}.${b64({ sub: "123", email: "x@example.com", email_verified: true })}.`;
    expect(await exchangeConnect(google({ access_token: "a", refresh_token: "r", scope: "openid email", id_token: id }), "code", "v")).toMatchObject({ ok: false, code: "denied" });
    expect(await exchangeConnect(google({ access_token: "a", scope: DRIVE_FILE, id_token: id }), "code", "v")).toMatchObject({ ok: false, detail: "no_refresh_token" });
    expect(await exchangeConnect(google({ error: "invalid_grant" }, 400), "code", "v")).toMatchObject({ ok: false, code: "reconnect" });
    expect(await exchangeConnect(google({ access_token: "a", refresh_token: "r", scope: `${DRIVE_FILE} openid`, id_token: id }), "code", "v")).toMatchObject({ ok: true, sub: "123", email: "x@example.com" });
  });

  it("only returns to our own app pages", () => {
    expect(safeBack("/app/people")).toBe("/app/people");
    expect(safeBack("https://evil.example/app")).toBe("/app/settings/integrations");
    expect(safeBack("//evil.example")).toBe("/app/settings/integrations");
    expect(safeBack("/app//evil")).toBe("/app/settings/integrations");
  });

  it("validates destinations", () => {
    expect(parseDestination({ mode: "new_spreadsheet" }, "people")).toMatchObject({ mode: "new_spreadsheet", spreadsheetTitle: expect.stringMatching(/^UAEGTM People /) });
    expect(parseDestination({ mode: "append", spreadsheetId: "bad id!" , sheetTitle: "S" }, "people")).toMatchObject({ ok: false });
    expect(parseDestination({ mode: "replace", spreadsheetId: "abcdefghijkl", sheetTitle: "S", confirmReplace: true }, "businesses")).toMatchObject({ mode: "replace" });
    expect(colLetter(1)).toBe("A");
    expect(colLetter(28)).toBe("AB");
  });
});
