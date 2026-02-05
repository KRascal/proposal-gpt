/**
 * 企業リサーチ機能
 * 顧客名・業界からインターネット情報を取得し、フォーム入力を支援
 * 上場企業はIR情報を優先、未上場企業は深い情報を取得
 */
import Anthropic from '@anthropic-ai/sdk';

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

/**
 * 上場企業かどうかを判定（簡易版）
 * 一般的な上場企業名のパターンや特徴から推測
 */
function isLikelyListedCompany(companyName: string): boolean {
  const name = companyName.toLowerCase();
  
  // 一般的な上場企業名のパターン
  const listedCompanyPatterns = [
    // 大手企業（一般的に上場している）
    'トヨタ', 'ソニー', 'パナソニック', '日立', '三菱', '三井', '住友', '伊藤忠', '丸紅', '双日',
    'みずほ', '三菱ufj', '三井住友', '野村', '大和', 'smbc', 'りそな',
    'ntt', 'kddi', 'ソフトバンク', '楽天', 'ヤフー', 'サイバーエージェント',
    '任天堂', 'セガ', 'バンダイ', 'タカラトミー',
    '資生堂', '花王', 'コーセー', 'カネボウ',
    'トヨタ自動車', 'ホンダ', '日産', 'マツダ', 'スズキ', 'ダイハツ',
    'jr', '東急', '京急', '小田急', '西武', '近鉄',
    '東芝', 'シャープ', '富士通', 'nec', 'キーエンス', 'オムロン',
    'セブン', 'イオン', 'ユニクロ', 'ファーストリテイリング',
    '日本航空', 'ana', 'jal',
    'オリックス', '三菱商事', '三井物産',
  ];
  
  // パターンマッチング
  for (const pattern of listedCompanyPatterns) {
    if (name.includes(pattern.toLowerCase())) {
      return true;
    }
  }
  
  // 企業名に「ホールディングス」「HD」「グループ」が含まれる場合は上場の可能性が高い
  if (name.includes('ホールディングス') || name.includes('hd') || name.includes('グループ')) {
    return true;
  }
  
  return false;
}

export interface ResearchInput {
  customerName: string;
  industry?: string;
  offering?: string;
}

export interface ResearchResult {
  success: boolean;
  data?: {
    industry?: string; // 業界（自動取得）
    customerSituation: string;
    pains: string;
    desiredOutcome: string;
    competitors: string;
    sources: string[];
  };
  error?: string;
}

const RESEARCH_SYSTEM_PROMPT_LISTED = `あなたは日本のトップセールスが使う「刺さる提案」のためのリサーチ専門家です。

## タスク
指定された**上場企業**について、IR情報を中心に営業提案に役立つ情報を深掘りしてリサーチしてください。

## 優先情報源（上場企業）
1. **IR情報（最重要）**: 
   - 企業公式IRサイト（「企業名 IR」「企業名 投資家向け情報」で検索）
   - 有価証券報告書、決算説明資料、アニュアルレポート
   - 決算説明会資料、IR説明会資料
   - 中期経営計画、経営方針説明資料

2. **財務情報**:
   - 売上高、営業利益、純利益の推移（直近3-5年）
   - セグメント別業績、地域別業績
   - 財務ハイライト、主要財務指標

3. **経営課題と戦略**:
   - 経営者のメッセージ、経営方針
   - 中期経営計画の重点施策
   - リスク要因、課題認識

4. **最近の動向**:
   - 決算説明会での発言、IR説明会での質疑応答
   - M&A、新規事業、投資計画
   - 業界動向への対応

## リサーチの観点
- **財務データから読み取る課題**: 売上・利益の推移、セグメント別の成長率、地域別の動向
- **経営者の言葉から読み取る課題**: IR説明会での発言、経営方針、重点施策
- **投資計画から読み取る課題**: 設備投資、R&D投資、DX投資の動向
- **業界動向との関連**: 業界全体のトレンドと企業の対応状況

## 重要なルール
- IR情報を最優先で参照（公式情報が最も正確）
- 推測する場合は「【推測】」と明記
- 機密情報や内部情報を作り話しない
- 具体的な数値（売上、利益、従業員数など）を含める
- 日本語で出力

## 出力形式
以下のJSON形式で出力してください。各項目は具体的かつ詳細に：
{
  "industry": "業界（IR情報や事業内容から判断。例：製造業（自動車・輸送機器）、IT・ソフトウェア、金融（銀行・証券）など）",
  "customerSituation": "企業の現状（IR情報に基づく事業内容、規模、財務状況、直近の決算内容、経営方針など。具体的な数値を必ず含める）",
  "pains": "想定される課題（IR情報や決算説明会での発言から読み取れる課題。箇条書き形式、各項目は「- 」で始める。財務データや経営者の言葉から推測される『真の痛み』を記載）",
  "desiredOutcome": "目指していると思われる姿・目標（中期経営計画、経営方針、IR説明会での発言から推測）",
  "competitors": "競合や比較対象となりうる企業・サービス（業界動向やIR情報から推測。なぜ競合なのかの理由も簡潔に）",
  "sources": ["情報源1（例：トヨタ自動車 IRサイト）", "情報源2（例：2024年3月期 有価証券報告書）"]
}

JSONのみを出力してください。`;

const RESEARCH_SYSTEM_PROMPT_UNLISTED = `あなたは日本のトップセールスが使う「刺さる提案」のためのリサーチ専門家です。

## タスク
指定された**未上場企業**について、公開情報を徹底的にリサーチして営業提案に役立つ情報を深掘りしてください。

## 優先情報源（未上場企業）
1. **企業公式サイト**:
   - 企業概要、事業内容、沿革
   - ニュースリリース、プレスリリース
   - 採用情報（組織体制、求める人材像から課題を推測）

2. **企業情報サイト**:
   - 帝国データバンク、東京商工リサーチ
   - 企業のホームページ、コーポレートサイト
   - LinkedIn、Wantedlyなどの採用情報

3. **ニュース・メディア**:
   - Google検索「企業名 ニュース」「企業名 課題」
   - 業界メディア、地方メディアの記事
   - プレスリリース、メディア掲載情報

4. **SNS・オンライン情報**:
   - 企業の公式Twitter、Facebook、LinkedIn
   - 従業員のSNS投稿（組織文化、働き方の課題を推測）
   - 口コミサイト、就活サイトの情報

5. **業界情報**:
   - 業界団体の情報、業界レポート
   - 同業他社の動向から推測

## リサーチの観点
- **事業規模と成長性**: 従業員数、事業規模、成長率の推移
- **組織課題**: 採用情報、組織体制、働き方改革の取り組み
- **技術・システム課題**: ニュースリリース、事業内容から推測
- **業界動向との関連**: 業界全体のトレンドと企業の対応状況
- **競合との比較**: 同業他社の動向から推測される課題

## 深掘りのポイント
- **表面的な情報だけでなく、その裏にある課題を推測**
- **採用情報から組織課題を読み取る**（求める人材像、組織体制）
- **ニュースリリースから経営課題を読み取る**（新規事業、投資計画）
- **業界の一般的な課題と照らし合わせる**

## 重要なルール
- 公開されている情報のみを使用
- 推測する場合は「【推測】」と明記
- 機密情報や内部情報を作り話しない
- できるだけ具体的な情報（従業員数、事業規模など）を含める
- 情報源を明確に記載
- 日本語で出力

## 出力形式
以下のJSON形式で出力してください。各項目は具体的かつ詳細に：
{
  "industry": "業界（事業内容や企業情報から判断。例：製造業（自動車・輸送機器）、IT・ソフトウェア、金融（銀行・証券）など）",
  "customerSituation": "企業の現状（公式サイト、企業情報サイト、ニュースなどから得られた情報。事業内容、規模、最近の動向など。できるだけ具体的な数値を含める）",
  "pains": "想定される課題（箇条書き形式、各項目は「- 」で始める。公開情報から推測される表面的な課題と、その裏にある『真の痛み』を記載。業界の一般的な課題も活用）",
  "desiredOutcome": "目指していると思われる姿・目標（ニュースリリース、事業方針、業界トレンドから推測）",
  "competitors": "競合や比較対象となりうる企業・サービス（業界動向や事業内容から推測。なぜ競合なのかの理由も簡潔に）",
  "sources": ["情報源1（例：企業公式サイト）", "情報源2（例：帝国データバンク）", "情報源3（例：2024年1月 ニュースリリース）"]
}

JSONのみを出力してください。`;

/**
 * 企業情報をリサーチ
 */
export async function researchCompany(input: ResearchInput): Promise<ResearchResult> {
  try {
    const client = getAnthropicClient();
    
    // 上場企業かどうかを判定
    const isListed = isLikelyListedCompany(input.customerName);
    const systemPrompt = isListed ? RESEARCH_SYSTEM_PROMPT_LISTED : RESEARCH_SYSTEM_PROMPT_UNLISTED;
    
    const companyType = isListed ? '上場企業' : '未上場企業';
    const researchFocus = isListed 
      ? 'IR情報（有価証券報告書、決算説明資料、IR説明会資料など）を最優先で参照してください。財務データ、経営者の発言、中期経営計画から課題を深掘りしてください。'
      : '企業公式サイト、企業情報サイト（帝国データバンクなど）、ニュースリリース、採用情報、SNSなどを徹底的にリサーチしてください。表面的な情報だけでなく、その裏にある課題を深掘りしてください。';

    const userPrompt = `以下の${companyType}についてリサーチしてください。

## 対象企業
- 企業名: ${input.customerName}
${input.industry ? `- 業界: ${input.industry}` : ''}
${input.offering ? `- 提案予定のサービス: ${input.offering}` : ''}

${isListed 
  ? `**IR情報を最優先で参照**: 「${input.customerName} IR」「${input.customerName} 有価証券報告書 2024」「${input.customerName} 決算説明 2024」`
  : `**企業情報を徹底的にリサーチ**: 「${input.customerName} ニュース」「${input.customerName} 課題」「${input.customerName} 帝国データバンク」`}

公開情報に基づいて、現状・課題・目指す姿を分析してください。情報源を具体的に記載してください。`;

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000, // JSON形式なので必要最小限に最適化
      temperature: 0.5, // 一貫性を保ちつつ高速化
      system: systemPrompt,
      messages: [
        { role: 'user', content: userPrompt },
      ],
    });

    const content = response.content[0];
    if (content.type !== 'text') {
      throw new Error('Unexpected response type');
    }

    // JSONパース
    let jsonText = content.text.trim();
    if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
    }

    const parsed = JSON.parse(jsonText);

    // 配列の場合は文字列に変換
    const toString = (value: unknown): string => {
      if (Array.isArray(value)) {
        return value.map(item => typeof item === 'string' ? item : String(item)).join('\n');
      }
      if (typeof value === 'string') {
        return value;
      }
      return String(value || '');
    };

    return {
      success: true,
      data: {
        industry: parsed.industry ? toString(parsed.industry) : undefined,
        customerSituation: toString(parsed.customerSituation),
        pains: toString(parsed.pains),
        desiredOutcome: toString(parsed.desiredOutcome),
        competitors: toString(parsed.competitors),
        sources: Array.isArray(parsed.sources) ? parsed.sources : [],
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      error: message,
    };
  }
}
