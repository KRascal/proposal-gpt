/**
 * 簡易レート制限
 * IPごとに短時間の制限を実装
 */

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitMap = new Map<string, RateLimitEntry>();

// 設定
const WINDOW_MS = 60 * 1000; // 1分
const MAX_REQUESTS = 5; // 1分あたり5リクエストまで

/**
 * レート制限チェック
 * @param ip クライアントIP
 * @returns 制限内ならtrue、制限超過ならfalse
 */
export function checkRateLimit(ip: string): { allowed: boolean; remaining: number; resetIn: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  // エントリがない、またはウィンドウが過ぎている場合
  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(ip, {
      count: 1,
      resetTime: now + WINDOW_MS,
    });
    return { allowed: true, remaining: MAX_REQUESTS - 1, resetIn: WINDOW_MS };
  }

  // ウィンドウ内でカウント
  if (entry.count >= MAX_REQUESTS) {
    return { 
      allowed: false, 
      remaining: 0, 
      resetIn: entry.resetTime - now 
    };
  }

  entry.count++;
  return { 
    allowed: true, 
    remaining: MAX_REQUESTS - entry.count, 
    resetIn: entry.resetTime - now 
  };
}

/**
 * 古いエントリをクリーンアップ（メモリリーク防止）
 */
export function cleanupRateLimitMap(): void {
  const now = Date.now();
  for (const [ip, entry] of rateLimitMap.entries()) {
    if (now > entry.resetTime) {
      rateLimitMap.delete(ip);
    }
  }
}
