/**
 * 提案書生成API
 * POST /api/generate
 */
import { NextRequest, NextResponse } from 'next/server';
import { proposalInputSchema } from '@/lib/schemas';
import { generateProposal } from '@/lib/openai';
import { checkRateLimit } from '@/lib/rateLimit';
import type { ApiResponse } from '@/types';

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
      { 
        status: 429,
        headers: {
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(Math.ceil(rateLimit.resetIn / 1000)),
        }
      }
    );
  }

  try {
    // リクエストボディ取得
    const body = await request.json();

    // 入力バリデーション
    const validationResult = proposalInputSchema.safeParse(body);
    if (!validationResult.success) {
      const errors = validationResult.error.issues.map(e => `${e.path.join('.')}: ${e.message}`).join(', ');
      return NextResponse.json(
        { success: false, error: `入力エラー: ${errors}` },
        { status: 400 }
      );
    }

    // 提案書生成
    const result = await generateProposal(validationResult.data);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          markdown: result.markdown!,
          plan: result.plan!,
        },
      },
      {
        headers: {
          'X-RateLimit-Remaining': String(rateLimit.remaining),
        }
      }
    );
  } catch (error) {
    // エラーメッセージのみ返す（詳細はログに出さない）
    const message = error instanceof Error ? error.message : '予期しないエラーが発生しました';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

// GETは許可しない
export async function GET(): Promise<NextResponse> {
  return NextResponse.json(
    { success: false, error: 'Method not allowed' },
    { status: 405 }
  );
}
