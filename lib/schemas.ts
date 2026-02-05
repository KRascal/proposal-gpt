/**
 * Zodスキーマ定義
 */
import { z } from 'zod';

// 入力バリデーションスキーマ
export const proposalInputSchema = z.object({
  customerName: z.string().min(1, '顧客名は必須です'),
  industry: z.string().min(1, '業界は必須です'),
  customerSituation: z.string().min(1, '現状は必須です'),
  pains: z.string().min(1, '課題は必須です'),
  desiredOutcome: z.string().optional(),
  offering: z.string().min(1, '提案サービス/プロダクトは必須です'),
  constraints: z.string().min(1, '制約は必須です'),
  competitors: z.string().optional(),
  referenceUrls: z.array(z.string().url()).optional(),
  tone: z.enum(['formal', 'enthusiastic', 'balanced']).optional().default('balanced'),
  language: z.literal('ja').optional().default('ja'),
  // 一次情報（手動アップロード）
  customerDocuments: z.string().optional(),
  // 自社プロダクト情報
  productStrengths: z.string().optional(),
  productFeatures: z.string().optional(),
  caseStudies: z.string().optional(),
  differentiators: z.string().optional(),
});

// 提案書設計情報（中間JSON）のスキーマ
export const proposalPlanSchema = z.object({
  cover: z.object({
    customerName: z.string(),
    proposalDate: z.string(),
    authorPlaceholder: z.string(),
  }),
  executiveSummary: z.object({
    points: z.array(z.string()).min(3).max(7),
  }),
  backgroundAndChallenges: z.object({
    currentSituation: z.string(),
    challenges: z.array(z.string()).min(1),
    risksIfIgnored: z.array(z.string()).min(1),
  }),
  proposalPolicy: z.object({
    principles: z.array(z.string()).length(3),
  }),
  proposalDetails: z.object({
    scope: z.object({
      included: z.array(z.string()).min(1),
      excluded: z.array(z.string()).min(1),
    }),
    expectedEffects: z.object({
      quantitative: z.array(z.string()).min(1),
      qualitative: z.array(z.string()).min(1),
    }),
    roles: z.object({
      customer: z.array(z.string()).min(1),
      ourCompany: z.array(z.string()).min(1),
    }),
  }),
  implementationPlan: z.object({
    phases: z.array(z.object({
      name: z.string(),
      duration: z.string(),
      milestones: z.array(z.string()).min(1),
    })).min(1),
  }),
  costRange: z.object({
    range: z.string(),
    notes: z.array(z.string()).min(1),
  }),
  expectedQA: z.array(z.object({
    question: z.string(),
    answer: z.string(),
  })).min(5).max(10),
  nextActions: z.object({
    actions: z.array(z.string()).min(1),
  }),
});

export type ValidatedProposalInput = z.infer<typeof proposalInputSchema>;
export type ValidatedProposalPlan = z.infer<typeof proposalPlanSchema>;
