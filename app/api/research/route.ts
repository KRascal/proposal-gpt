/**
 * 企業リサーチAPI
 * POST /api/research
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { researchCompany, type ResearchResult } from '@/lib/research';
import { checkRateLimit } from '@/lib/rateLimit';

const researchInputSchema = z.object({
  customerName: z.string().min(1, '顧客名は必須です'),
  industry: z.string().optional(),
  offering: z.string().optional(),
});

interface ApiResponse {
  success: boolean;
  data?: ResearchResult['data'];
  error?: string;
}

export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse>> {
  // IPアドレス取得
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() 
    || request.headers.get('x-real-ip') 
    || 'unknown';

  // レート制限チェック
  const rateLimit = checkRateLimit(ip);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { 
        success: false, 
        error: `レート制限を超えました。${Math.ceil(rateLimit.resetIn / 1000)}秒後に再試行してください。` 
      },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();

    // バリデーション
    const validationResult = researchInputSchema.safeParse(body);
    if (!validationResult.success) {
      const errors = validationResult.error.issues.map(e => `${e.path.join('.')}: ${e.message}`).join(', ');
      return NextResponse.json(
        { success: false, error: `入力エラー: ${errors}` },
        { status: 400 }
      );
    }

    // リサーチ実行
    const result = await researchCompany(validationResult.data);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result.data,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '予期しないエラーが発生しました';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
