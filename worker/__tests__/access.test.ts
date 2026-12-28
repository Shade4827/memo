/**
 * @vitest-environment node
 */
import { describe, expect, it } from "vite-plus/test";

import { AccessError, requireAccess } from "../access";
import type { Env } from "../env";

function env(partial: Partial<Env> = {}): Env {
  return {
    DB: {} as Env["DB"],
    ASSETS: {} as Env["ASSETS"],
    ...partial,
  };
}

describe("requireAccess", () => {
  it("allows local bypass", async () => {
    const identity = await requireAccess(
      new Request("https://memo.example/api/snapshot"),
      env({ ACCESS_BYPASS: "true" }),
    );
    expect(identity.email).toBe("local@localhost");
  });

  it("rejects missing Access configuration", async () => {
    await expect(requireAccess(new Request("https://memo.example/"), env())).rejects.toBeInstanceOf(
      AccessError,
    );
  });

  it("rejects requests without a JWT", async () => {
    await expect(
      requireAccess(
        new Request("https://memo.example/api/snapshot"),
        env({
          TEAM_DOMAIN: "https://example.cloudflareaccess.com",
          POLICY_AUD: "aud",
          ALLOWED_EMAIL: "shade4827@gmail.com",
        }),
      ),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("rejects production requests when the allowlist is empty", async () => {
    await expect(
      requireAccess(
        new Request("https://memo.example/api/snapshot"),
        env({ TEAM_DOMAIN: "https://example.cloudflareaccess.com", POLICY_AUD: "aud" }),
      ),
    ).rejects.toMatchObject({ status: 403 });
  });
});
