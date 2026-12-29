# メモ

Google Keep をベースにした、自分専用のメモ Web アプリです。左の縦タブでノートを切り替えます。本文では Markdown が使えます。

## モデル

- **タブ**: ノート / カテゴリ。中にメモが入ります。作成、名前変更、並べ替え、削除ができます。
- **メモ**: タブに入れることも、どのタブにも入れないこともできます。ノート（本文先頭の `# 見出し` がタイトル）、チェックリスト、数量付きチェックリスト。固定、アーカイブ、ゴミ箱。

データは Cloudflare D1 に保存するので、端末をまたいで同期します。ログイン画面はアプリ側に持たず、Cloudflare Access だけが入口になります。

## 技術スタック

- Vue 3
- Vize (`@vizejs/vite-plugin`) による SFC コンパイル、lint、format、typecheck
- Vite+ (`vp`) による開発、テスト、lint、ビルド
- Cloudflare Workers + Static Assets + D1
- Cloudflare Access (Zero Trust) + Worker 側の `Cf-Access-Jwt-Assertion` 検証

Vize は alpha です。Cloudflare Vite plugin 2.x は `wrangler.jsonc` を読まないため、設定は `cloudflare.config.ts` に置きます。

## ローカル起動

```bash
curl -fsSL https://vite.plus | bash
vp install
vp run db:migrate:local
vp dev
```

初回起動時は空です。タブがなくてもメモを作れます。以前のサンプル行は Worker 起動時と `0002_order_and_clear_samples.sql` で削除します。ローカルの Access バイパスは `vp dev` の development モードだけで有効です。

よく使うコマンド:

```bash
vp dev
vp test run
vp run check
vp build
```

## Cloudflare へのデプロイ

ローカルからは `vp run deploy` を使います。Workers Builds の自動デプロイでは、依存関係のインストール後に次を実行します。

- 本番の Deploy command: `npx cf deploy`
- Preview command: `npx cf previews deploy`

`packageManager` と `devEngines.packageManager` で pnpm `10.33.4` を固定しています。`devEngines.packageManager.onFail` は `ignore` です。Cloudflare の `npx` は npm 経由で起動するため、`onFail` が `download` だと `EBADDEVENGINES` で止まります。

Preview は `cloudflare.config.ts` の同じ D1 (`DB`) を使います。本番データを分けたい場合は、Preview 用の D1 を作り、`isPreview` で別 ID を返すようにしてください。Access の JWT 検証は Preview でも有効です。Preview URL を使うには、対象ホストを同じ Access アプリケーション（同じ AUD）で保護してください。
