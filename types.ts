/**
 * 営業提案書GPT - 型定義
 */

// フォーム入力の型
export interface ProposalInput {
  // 必須項目
  customerName: string;
  industry: string;
  customerSituation: string;
  pains: string;
  desiredOutcome: string;
  offering: string;
  constraints: string;
  // 任意項目
  competitors?: string;
  referenceUrls?: string[];
  tone?: 'formal' | 'enthusiastic' | 'balanced';
  language?: 'ja';
  // 一次情報（手動アップロード）
  customerDocuments?: string; // 顧客に関する一次情報（IR資料、ニュース記事など）
  // 自社プロダクト情報
  productStrengths?: string; // 自社プロダクトの強み
  productFeatures?: string; // 自社プロダクトの機能・特徴
  caseStudies?: string; // 導入事例
  differentiators?: string; // 競合との差別化ポイント
}

// 2段階生成の中間JSON（提案書設計情報）
export interface ProposalPlan {
  // 表紙情報
  cover: {
    customerName: string;
    proposalDate: string;
    authorPlaceholder: string;
  };
  // エグゼクティブサマリー
  executiveSummary: {
    points: string[];
  };
  // 背景と課題
  backgroundAndChallenges: {
    currentSituation: string;
    challenges: string[];
    risksIfIgnored: string[];
  };
  // 提案方針
  proposalPolicy: {
    principles: string[];
  };
  // 提案内容
  proposalDetails: {
    scope: {
      included: string[];
      excluded: string[];
    };
    expectedEffects: {
      quantitative: string[];
      qualitative: string[];
    };
    roles: {
      customer: string[];
      ourCompany: string[];
    };
  };
  // 導入計画
  implementationPlan: {
    phases: {
      name: string;
      duration: string;
      milestones: string[];
    }[];
  };
  // 費用レンジ
  costRange: {
    range: string;
    notes: string[];
  };
  // 想定QA
  expectedQA: {
    question: string;
    answer: string;
  }[];
  // 次アクション
  nextActions: {
    actions: string[];
  };
}

// 生成結果
export interface GenerationResult {
  success: boolean;
  markdown?: string;
  plan?: ProposalPlan;
  error?: string;
}

// APIレスポンス
export interface ApiResponse {
  success: boolean;
  data?: {
    markdown: string;
    plan: ProposalPlan;
  };
  error?: string;
}
