/**
 * Anthropic API連携
 * 2段階生成: 入力 → 設計JSON → Markdown
 */
import Anthropic from '@anthropic-ai/sdk';
import { proposalPlanSchema, type ValidatedProposalInput } from './schemas';
import type { ProposalPlan, GenerationResult } from '@/types';

// Anthropicクライアント（遅延初期化）
let anthropicClient: Anthropic | null = null;

function getAnthropicClient(): Anthropic {
  if (!anthropicClient) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY is not set');
    }
    anthropicClient = new Anthropic({ apiKey });
  }
  return anthropicClient;
}

// システムプロンプト（共通）
const SYSTEM_PROMPT = `あなたは日本のトップセールスが使う「刺さる提案書」を作成する専門家です。
15年以上の法人営業経験を持ち、数百件の受注実績があります。

## あなたの強み
- 顧客の「本当の課題」を見抜き、経営層の心に響く提案ができる
- 業界特有の課題やトレンドを熟知している
- 競合との差別化ポイントを明確に打ち出せる
- 数字で語り、ROIを明確に示せる

## 提案書作成の鉄則
1. **顧客視点で書く**: 「当社は〜」ではなく「御社は〜」から始める
2. **課題を深掘りする**: 表面的な課題の裏にある「真の痛み」を言語化する
3. **放置リスクを具体化**: 「このまま放置すると〇〇万円の損失」のように数値化
4. **競合との差別化**: なぜ他社ではなく当社なのかを明確に
5. **意思決定を促す**: 「今やるべき理由」を提示する

## 重要なルール
- 過度な断定を避け、仮説は「【仮説】」と明記
- 誇大広告や過剰な表現は禁止
- 機密情報を作り話しない
- 入力にない固有事実は断言しない
- 出力は日本語で、簡潔かつ具体的に
- 読み手は決裁者（ROI重視）と現場責任者（実現可能性重視）

## 出力品質
- 具体的な数値は業界平均や一般的なベンチマークを活用
- 効果は「〇〇%削減」「〇〇時間短縮」など定量化
- 投資対効果（ROI）を必ず言及
- 導入事例や業界動向を織り交ぜて説得力を高める`;

// Step 1: 設計JSON生成用プロンプト
const PLAN_GENERATION_PROMPT = `以下の顧客情報を元に、提案書の設計情報をJSON形式で出力してください。

## 設計のポイント
- 課題は深掘り、放置リスクは数値化、効果は具体的に、競合との差別化を明確に

## 出力JSON構造
{
  "cover": {
    "customerName": "顧客名",
    "proposalDate": "YYYY年MM月DD日",
    "authorPlaceholder": "【作成者名を入力】"
  },
  "executiveSummary": {
    "points": ["要点1", "要点2", ...] // 3〜7項目。経営層が30秒で判断できる内容
  },
  "backgroundAndChallenges": {
    "currentSituation": "現状の整理（具体的な数値を含める）",
    "challenges": ["課題1（真の痛みを言語化）", "課題2", ...],
    "risksIfIgnored": ["放置リスク1（数値化）", "放置リスク2", ...]
  },
  "proposalPolicy": {
    "principles": ["方針1", "方針2", "方針3"] // 必ず3つ。顧客の課題に直結させる
  },
  "proposalDetails": {
    "scope": {
      "included": ["やること1（具体的に）", ...],
      "excluded": ["やらないこと1（期待値調整）", ...]
    },
    "expectedEffects": {
      "quantitative": ["定量効果1（〇〇%削減、〇〇時間短縮など）", ...],
      "qualitative": ["定性効果1", ...]
    },
    "roles": {
      "customer": ["顧客の役割1（負担を最小化）", ...],
      "ourCompany": ["当社の役割1（責任を明確に）", ...]
    }
  },
  "implementationPlan": {
    "phases": [
      {
        "name": "フェーズ名",
        "duration": "期間",
        "milestones": ["マイルストーン1（成果物を明確に）", ...]
      }
    ]
  },
  "costRange": {
    "range": "費用レンジ（例：500万円〜800万円）",
    "notes": ["ROI観点の補足", "変動要因", ...]
  },
  "expectedQA": [
    {"question": "想定質問1（決裁者が気にするポイント）", "answer": "回答1（具体的に）"},
    ... // 5〜10問。反論処理を想定
  ],
  "nextActions": {
    "actions": ["次アクション1（具体的な日程感）", ...]
  }
}

重要: 上記のJSON構造のみを出力してください。
- 説明文、前置き、後書きは一切不要です
- \`\`\`json や \`\`\` で囲まないでください
- { で始まり } で終わる純粋なJSONのみを出力してください`;

// Step 2: Markdown生成用プロンプト
const MARKDOWN_GENERATION_PROMPT = `以下の設計情報JSONを元に、提案書のMarkdownを生成してください。

## 必須の章立て
1. 表紙 2. エグゼクティブサマリー（3〜7行） 3. 背景と課題 4. 提案方針（3点） 5. 提案内容（スコープ/効果/体制） 6. 導入計画 7. 費用レンジ 8. 想定QA（5〜10問） 9. 次アクション

## ポイント
- 冒頭で結論、数字で語る、顧客の言葉を使う、ストーリーを作る、行動を促す
- 見出しは # ## ###、箇条書きは -、表を積極使用、推測は「【仮説】」、重要数値は**太字**

Markdownのみを出力してください。`;

/**
 * Step 1: 入力から設計JSONを生成
 */
async function generatePlan(input: ValidatedProposalInput): Promise<ProposalPlan> {
  const client = getAnthropicClient();
  
  // 自社プロダクト情報のセクション
  const productInfoSection = (input.productStrengths || input.productFeatures || input.caseStudies || input.differentiators) 
    ? `
## 自社プロダクト情報（提案に活用）
${input.productStrengths ? `### 強み\n${input.productStrengths}` : ''}
${input.productFeatures ? `### 機能・特徴\n${input.productFeatures}` : ''}
${input.caseStudies ? `### 導入事例\n${input.caseStudies}` : ''}
${input.differentiators ? `### 競合との差別化ポイント\n${input.differentiators}` : ''}
`
    : '';

  // 一次情報のセクション
  const customerDocsSection = input.customerDocuments 
    ? `
## 一次情報（優先参照）
${input.customerDocuments}
`
    : '';

  const userPrompt = `## 顧客情報
- 顧客名: ${input.customerName}
- 業界: ${input.industry}
- 現状: ${input.customerSituation}
- 課題: ${input.pains}
${input.desiredOutcome ? `- 目指す姿: ${input.desiredOutcome}` : '- 目指す姿: 未指定（課題から推測してください）'}
- 提案サービス/プロダクト: ${input.offering}
- 制約: ${input.constraints}
${input.competitors ? `- 競合/比較対象: ${input.competitors}` : ''}
${input.referenceUrls?.length ? `- 参考URL: ${input.referenceUrls.join(', ')}` : ''}
- トーン: ${input.tone === 'formal' ? 'フォーマル' : input.tone === 'enthusiastic' ? '熱量高め' : 'バランス型'}
${customerDocsSection}
${productInfoSection}

## 重要な指示
- 顧客の課題と自社プロダクトの強みを明確にマッチングさせてください
- 自社プロダクトの導入事例があれば、類似事例として提案書に活用してください
- 競合との差別化ポイントを提案の中で強調してください
- 顧客の課題に対して、自社プロダクトがどのように解決できるかを具体的に示してください

${PLAN_GENERATION_PROMPT}`;

  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096, // JSONが途中で切れないよう十分な長さを確保
    temperature: 0.5, // 一貫性を保ちつつ高速化
    system: SYSTEM_PROMPT,
    messages: [
      { role: 'user', content: userPrompt },
    ],
  });

  const content = response.content[0];
  if (content.type !== 'text') {
    throw new Error('Anthropic returned non-text response for plan generation');
  }

  // レスポンスが途中で切れていないかチェック
  if (response.stop_reason === 'max_tokens') {
    throw new Error('生成が途中で切れました。入力を短くするか、再試行してください。');
  }

  // JSONパース（複数パターンに対応）
  let parsedPlan: unknown;
  try {
    let jsonText = content.text.trim();
    
    // パターン1: ```json ... ``` で囲まれている場合
    const jsonBlockMatch = jsonText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonBlockMatch) {
      jsonText = jsonBlockMatch[1].trim();
    }
    
    // パターン2: JSONの前後に説明文がある場合、最初の { から最後の } までを抽出
    if (!jsonText.startsWith('{')) {
      const startIndex = jsonText.indexOf('{');
      const endIndex = jsonText.lastIndexOf('}');
      if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
        jsonText = jsonText.substring(startIndex, endIndex + 1);
      }
    }
    
    // JSONが不完全な場合（最後が } で終わっていない）のチェック
    const trimmedJson = jsonText.trim();
    if (!trimmedJson.endsWith('}')) {
      throw new Error('JSONが不完全です（途中で切れています）');
    }
    
    parsedPlan = JSON.parse(jsonText);
  } catch (parseError) {
    const errorMessage = parseError instanceof Error ? parseError.message : 'Unknown error';
    // デバッグ用：レスポンスの最初と最後を含める
    const preview = content.text.length > 300 
      ? `${content.text.substring(0, 150)}...${content.text.substring(content.text.length - 150)}`
      : content.text;
    throw new Error(`JSONパースエラー: ${errorMessage}. Preview: ${preview}`);
  }

  // Zodでバリデーション
  const validationResult = proposalPlanSchema.safeParse(parsedPlan);
  if (!validationResult.success) {
    const errors = validationResult.error.issues.map(e => `${e.path.join('.')}: ${e.message}`).join(', ');
    throw new Error(`Plan validation failed: ${errors}`);
  }

  return validationResult.data;
}

/**
 * Step 2: 設計JSONからMarkdownを生成
 */
async function generateMarkdown(plan: ProposalPlan, tone: string): Promise<string> {
  const client = getAnthropicClient();
  
  const toneInstruction = tone === 'formal' 
    ? 'フォーマルで堅実なトーンで記述してください。'
    : tone === 'enthusiastic'
    ? '熱量高めで前向きなトーンで記述してください。'
    : 'バランスの取れた、プロフェッショナルなトーンで記述してください。';

  const userPrompt = `## 設計情報JSON
${JSON.stringify(plan, null, 2)}

## トーン指示
${toneInstruction}

${MARKDOWN_GENERATION_PROMPT}`;

  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4000, // 適切な長さの提案書なら十分（高速化）
    temperature: 0.5, // 一貫性を保ちつつ高速化
    system: SYSTEM_PROMPT,
    messages: [
      { role: 'user', content: userPrompt },
    ],
  });

  const content = response.content[0];
  if (content.type !== 'text') {
    throw new Error('Anthropic returned non-text response for markdown generation');
  }

  return content.text;
}

/**
 * メイン生成関数（2段階生成）
 */
export async function generateProposal(input: ValidatedProposalInput): Promise<GenerationResult> {
  try {
    // Step 1: 設計JSON生成
    const plan = await generatePlan(input);
    
    // Step 2: Markdown生成
    const markdown = await generateMarkdown(plan, input.tone || 'balanced');
    
    return {
      success: true,
      markdown,
      plan,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error occurred';
    return {
      success: false,
      error: message,
    };
  }
}
