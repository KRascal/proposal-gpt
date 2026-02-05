# 営業提案書GPT

顧客情報を入力すると、提案書ドラフト（Markdown）を自動生成するWebアプリケーションです。

## 機能

- 顧客情報フォーム入力
- 2段階AI生成（設計JSON → Markdown）
- Markdownプレビュー表示
- コピー機能
- レート制限（IP単位）

## 技術スタック

- Next.js 14+ (App Router)
- TypeScript
- Tailwind CSS
- Anthropic API (Claude Sonnet)
- Zod (バリデーション)
- react-markdown (Markdownレンダリング)

## セットアップ

### 1. 依存関係のインストール

```bash
npm install
```

### 2. 環境変数の設定

`.env.local` ファイルを作成し、Anthropic APIキーを設定します。

```bash
cp .env.example .env.local
```

`.env.local` を編集:

```
ANTHROPIC_API_KEY=sk-ant-your-api-key-here
```

APIキーは [Anthropic Console](https://console.anthropic.com/) で取得できます。

### 3. 開発サーバーの起動

```bash
npm run dev
```

ブラウザで http://localhost:3000 を開きます。

## 使い方

1. フォームに顧客情報を入力
2. 「提案書を生成」ボタンをクリック
3. 生成されたMarkdownがプレビュー表示される
4. 「Markdownをコピー」でクリップボードにコピー

## API仕様

### POST /api/generate

提案書を生成します。

#### リクエスト

```json
{
  "customerName": "株式会社ABC",
  "industry": "製造業（自動車部品）",
  "customerSituation": "従業員500名、売上100億円。基幹システムは10年前に導入...",
  "pains": "- システムの老朽化で保守コストが増大\n- データ連携が手作業",
  "desiredOutcome": "クラウド移行により保守コスト30%削減",
  "offering": "当社のクラウド移行支援サービス + AWS環境構築",
  "constraints": "予算1000万円以内、来年度中に完了",
  "competitors": "A社のSaaS",
  "tone": "balanced"
}
```

#### レスポンス（成功）

```json
{
  "success": true,
  "data": {
    "markdown": "# 株式会社ABC 様向け提案書\n\n...",
    "plan": { ... }
  }
}
```

#### レスポンス（エラー）

```json
{
  "success": false,
  "error": "エラーメッセージ"
}
```

## curlでのAPI実行例

```bash
curl -X POST http://localhost:3000/api/generate \
  -H "Content-Type: application/json" \
  -d '{
    "customerName": "株式会社サンプル",
    "industry": "小売業（EC）",
    "customerSituation": "従業員100名、年商30億円のEC事業者。現在は自社開発のレガシーシステムで運用中。",
    "pains": "- 在庫管理が手作業で月40時間のロス\n- 受注処理のミスが月5件発生\n- システム改修に3ヶ月以上かかる",
    "desiredOutcome": "在庫管理自動化で工数80%削減、受注ミスゼロ、システム改修を2週間以内に",
    "offering": "クラウド型EC基幹システム「ECプラットフォーム」の導入支援",
    "constraints": "予算500万円以内、6ヶ月以内に本番稼働、既存データの移行必須",
    "competitors": "Shopify、自社開発継続",
    "tone": "enthusiastic"
  }'
```

## サンプル入力データ

### ケース1: クラウド移行案件

```
顧客名: 株式会社ABC製作所
業界: 製造業（自動車部品）
現状: 従業員500名、売上100億円。基幹システムは10年前に導入したオンプレミス環境。サーバー老朽化が進み、年間保守費用が2000万円に達している。
課題:
- システムの老朽化で保守コストが年々増大
- データ連携が手作業で月20時間のロス
- 属人化が進み引継ぎが困難
- 災害時のBCP対策が不十分
目指す姿: クラウド移行により保守コスト30%削減、データ連携自動化で月20時間の工数削減、ドキュメント整備による属人化解消
提案サービス: 当社のクラウド移行支援サービス + AWS環境構築 + 運用保守
制約: 予算1000万円以内、来年度末までに完了、ISO27001準拠必須、専任担当者1名のみ
競合: A社のSaaS、内製化
トーン: バランス型
```

### ケース2: DX推進案件

```
顧客名: 株式会社デジタルトランス
業界: 金融（地方銀行）
現状: 預金残高1兆円規模の地方銀行。紙ベースの業務が多く、顧客対応に時間がかかっている。
課題:
- 窓口業務の待ち時間が平均30分
- 紙の申請書類が年間50万枚
- 若手行員の離職率が業界平均の1.5倍
目指す姿: 窓口待ち時間10分以内、ペーパーレス化80%達成、行員満足度向上
提案サービス: 銀行業務デジタル化パッケージ（タブレット窓口システム + 電子申請基盤）
制約: 予算3000万円、2年計画、金融庁ガイドライン準拠、既存勘定系との連携必須
競合: 大手SIer、メガバンク系ソリューション
トーン: フォーマル
```

## 出力仕様

生成されるMarkdownは以下の章立てで構成されます：

1. 表紙（顧客名、提案日、作成者欄）
2. エグゼクティブサマリー（3〜7行）
3. 背景と課題（現状整理→課題→放置リスク）
4. 提案方針（基本方針3点）
5. 提案内容
   - 5.1 スコープ（やること/やらないこと）
   - 5.2 期待効果（定量/定性）
   - 5.3 体制・役割分担（顧客/当社）
6. 導入計画（フェーズ・マイルストーン）
7. 費用レンジ（注意書き付き）
8. 想定QA（5〜10問）
9. 次アクション

## 将来の拡張

### RAG対応

`lib/openai.ts` の `generatePlan` / `generateMarkdown` 関数に、RAGからの検索結果を追加コンテキストとして渡す設計になっています。

```typescript
// 将来のRAG統合例
const ragContext = await searchRAG(input.industry, input.offering);
const userPrompt = `
## 参考情報（社内ナレッジ）
${ragContext}

## 顧客情報
...
`;
```

### データベース対応

生成結果の保存は、`app/api/generate/route.ts` の成功レスポンス前に追加できます。

```typescript
// 将来のDB保存例
await saveProposal({
  input: validationResult.data,
  plan: result.plan,
  markdown: result.markdown,
  createdAt: new Date(),
});
```

## セキュリティ

- APIキーは環境変数のみで管理
- 入力データはログに出力しない
- IPベースのレート制限（1分あたり5リクエスト）

## ライセンス

MIT
