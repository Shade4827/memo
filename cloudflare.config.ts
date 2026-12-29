import { bindings, defineConfig } from "cf/config";

// デプロイ前に、この4つだけ手で書き換える。秘密情報ではない。
// D1_ID: `vp exec cf d1 create --name memo` または `vp exec cf d1 list` で得た UUID。
//        ローカル開発用の仮 ID が入っている。リモート作成後に差し替える。
// TEAM_DOMAIN: https://<team-name>.cloudflareaccess.com
// POLICY_AUD: Access アプリケーションの Application Audience (AUD) Tag
// ALLOWED_EMAIL: 許可するメールアドレス
const D1_ID = "552354dd-dc3a-46c0-a0b2-fffa869fc1a1";
const TEAM_DOMAIN = "https://square-dew-6914.cloudflareaccess.com";
const POLICY_AUD = "9b9279b88f4ac68765895fd44003d432c0df91d56f2f5843aa6b7cb2eaad4f16";
const ALLOWED_EMAIL = "shade4827@gmail.com";

// Preview ビルド (`cf previews deploy`) でも同じ D1_ID を使う。
// 本番データを隔離するには isPreview で別の D1 を返す。
export default defineConfig(({ mode }) => ({
  worker: {
    name: "memo",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-27",
    workersDev: true,
    previewUrls: true,
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: true,
    },
    env: {
      DB: bindings.d1({
        name: "memo",
        id: D1_ID,
      }),
      ASSETS: bindings.assets(),
      TEAM_DOMAIN: bindings.text(TEAM_DOMAIN),
      POLICY_AUD: bindings.text(POLICY_AUD),
      ALLOWED_EMAIL: bindings.text(ALLOWED_EMAIL),
      // Vite plugin v2 keeps text bindings from this file; .dev.vars cannot override them.
      // Enable the local Access bypass only while `vp dev` runs in development mode.
      ACCESS_BYPASS: bindings.text(mode === "development" ? "true" : ""),
    },
  },
}));
