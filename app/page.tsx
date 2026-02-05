'use client';

import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ProposalInput, ApiResponse, ProposalPlan } from '@/types';

type ToneType = 'formal' | 'enthusiastic' | 'balanced';

interface FormData extends Omit<ProposalInput, 'tone' | 'referenceUrls'> {
  tone: ToneType;
  referenceUrlsText: string;
}

// 業界リスト
const INDUSTRIES = [
  '製造業（自動車・輸送機器）',
  '製造業（電子・電気機器）',
  '製造業（機械・精密機器）',
  '製造業（化学・素材）',
  '製造業（食品・飲料）',
  '製造業（その他）',
  'IT・ソフトウェア',
  'インターネット・Webサービス',
  '通信・情報サービス',
  '金融（銀行・証券）',
  '金融（保険）',
  '金融（その他）',
  '小売・流通',
  'EC・ネット通販',
  '卸売・商社',
  '建設・不動産',
  '運輸・物流',
  'エネルギー・電力・ガス',
  '医療・ヘルスケア',
  '製薬・バイオ',
  '教育・人材',
  '広告・マスコミ',
  'コンサルティング',
  '外食・ホテル・旅行',
  'その他',
];

const initialFormData: FormData = {
  customerName: '',
  industry: '',
  customerSituation: '',
  pains: '',
  desiredOutcome: '',
  offering: '',
  constraints: '',
  competitors: '',
  tone: 'balanced',
  referenceUrlsText: '',
  // 一次情報
  customerDocuments: '',
  // 自社プロダクト情報
  productStrengths: '',
  productFeatures: '',
  caseStudies: '',
  differentiators: '',
};

export default function Home() {
  const [formData, setFormData] = useState<FormData>(initialFormData);
  const [isLoading, setIsLoading] = useState(false);
  const [isResearching, setIsResearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [researchSources, setResearchSources] = useState<string[]>([]);
  const [result, setResult] = useState<{ markdown: string; plan: ProposalPlan } | null>(null);
  const [activeTab, setActiveTab] = useState<'customer' | 'product'>('customer');
  const [industryCustom, setIndustryCustom] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // ファイル読み込み
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: keyof FormData) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      setFormData(prev => ({
        ...prev,
        [field]: prev[field] ? `${prev[field]}\n\n--- ${file.name} ---\n${text}` : text,
      }));
    } catch {
      setError('ファイルの読み込みに失敗しました');
    }
  };

  // 企業リサーチ実行
  const handleResearch = async () => {
    if (!formData.customerName.trim()) {
      setError('リサーチするには顧客名を入力してください');
      return;
    }

    setIsResearching(true);
    setError(null);
    setResearchSources([]);

    try {
      const response = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: formData.customerName,
          industry: formData.industry || undefined,
          offering: formData.offering || undefined,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'リサーチに失敗しました');
      }

      const researchData = data.data;

      const toString = (value: unknown): string => {
        if (Array.isArray(value)) {
          return value.map(item => typeof item === 'string' ? item : String(item)).join('\n');
        }
        if (typeof value === 'string') {
          return value;
        }
        return String(value || '');
      };

      // 業界の自動設定
      let newIndustry = formData.industry;
      let newIndustryCustom = industryCustom;
      
      if (researchData.industry) {
        const detectedIndustry = toString(researchData.industry);
        // INDUSTRIESリストに完全一致するか確認
        const matchedIndustry = INDUSTRIES.find(ind => ind === detectedIndustry);
        
        if (matchedIndustry) {
          // リストに一致する場合は選択
          newIndustry = matchedIndustry;
          newIndustryCustom = false;
        } else {
          // リストに一致しない場合はカスタム入力に設定
          newIndustry = detectedIndustry;
          newIndustryCustom = true;
        }
      }

      setFormData(prev => ({
        ...prev,
        industry: prev.industry || newIndustry,
        customerSituation: prev.customerSituation || toString(researchData.customerSituation),
        pains: prev.pains || toString(researchData.pains),
        desiredOutcome: prev.desiredOutcome || toString(researchData.desiredOutcome),
        competitors: prev.competitors || toString(researchData.competitors),
      }));

      // 業界のカスタムフラグも更新
      if (researchData.industry) {
        setIndustryCustom(newIndustryCustom);
      }

      setResearchSources(Array.isArray(researchData.sources) ? researchData.sources : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'リサーチ中にエラーが発生しました');
    } finally {
      setIsResearching(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const ensureString = (value: unknown): string => {
        if (Array.isArray(value)) {
          return value.join('\n');
        }
        return typeof value === 'string' ? value : String(value || '');
      };

      const referenceUrlsText = ensureString(formData.referenceUrlsText);
      const referenceUrls = referenceUrlsText
        .split('\n')
        .map(url => url.trim())
        .filter(url => url.length > 0);

      const payload: ProposalInput = {
        customerName: ensureString(formData.customerName),
        industry: ensureString(formData.industry),
        customerSituation: ensureString(formData.customerSituation),
        pains: ensureString(formData.pains),
        desiredOutcome: ensureString(formData.desiredOutcome),
        offering: ensureString(formData.offering),
        constraints: ensureString(formData.constraints),
        competitors: ensureString(formData.competitors) || undefined,
        referenceUrls: referenceUrls.length > 0 ? referenceUrls : undefined,
        tone: formData.tone,
        language: 'ja',
        // 一次情報
        customerDocuments: ensureString(formData.customerDocuments) || undefined,
        // 自社プロダクト情報
        productStrengths: ensureString(formData.productStrengths) || undefined,
        productFeatures: ensureString(formData.productFeatures) || undefined,
        caseStudies: ensureString(formData.caseStudies) || undefined,
        differentiators: ensureString(formData.differentiators) || undefined,
      };

      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data: ApiResponse = await response.json();

      if (!data.success) {
        throw new Error(data.error || '生成に失敗しました');
      }

      setResult(data.data!);
    } catch (err) {
      setError(err instanceof Error ? err.message : '予期しないエラーが発生しました');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyMarkdown = () => {
    if (result?.markdown) {
      navigator.clipboard.writeText(result.markdown);
      alert('Markdownをコピーしました');
    }
  };

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">
          営業提案書GPT
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* 入力フォーム */}
          <div className="bg-white rounded-lg shadow p-6">
            {/* タブ切り替え */}
            <div className="flex border-b mb-4">
              <button
                type="button"
                onClick={() => setActiveTab('customer')}
                className={`px-4 py-2 font-medium text-sm ${activeTab === 'customer' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
              >
                顧客情報
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('product')}
                className={`px-4 py-2 font-medium text-sm ${activeTab === 'product' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
              >
                自社プロダクト情報
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* 顧客情報タブ */}
              {activeTab === 'customer' && (
                <>
                  {/* 顧客名 + リサーチボタン */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      顧客名 <span className="text-red-500">*</span>
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        name="customerName"
                        value={formData.customerName}
                        onChange={handleChange}
                        required
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="例: 株式会社ABC"
                      />
                      <button
                        type="button"
                        onClick={handleResearch}
                        disabled={isResearching || !formData.customerName.trim()}
                        className="px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 disabled:bg-gray-400 disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        {isResearching ? '調査中...' : '自動リサーチ'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      業界 <span className="text-red-500">*</span>
                    </label>
                    <div className="flex gap-2">
                      <select
                        name="industry"
                        value={industryCustom ? 'その他' : formData.industry}
                        onChange={(e) => {
                          if (e.target.value === 'その他') {
                            setIndustryCustom(true);
                            setFormData(prev => ({ ...prev, industry: '' }));
                          } else {
                            setIndustryCustom(false);
                            setFormData(prev => ({ ...prev, industry: e.target.value }));
                          }
                        }}
                        required={!industryCustom}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">選択してください</option>
                        {INDUSTRIES.map(industry => (
                          <option key={industry} value={industry}>
                            {industry}
                          </option>
                        ))}
                      </select>
                    </div>
                    {industryCustom && (
                      <input
                        type="text"
                        name="industry"
                        value={formData.industry}
                        onChange={handleChange}
                        required
                        placeholder="業界を入力してください"
                        className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    )}
                  </div>

                  {/* 一次情報アップロード */}
                  <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
                    <label className="block text-sm font-medium text-blue-800 mb-2">
                      一次情報をアップロード（IR資料、ニュース記事など）
                    </label>
                    <div className="flex gap-2 items-center">
                      <input
                        type="file"
                        accept=".txt,.md,.csv"
                        onChange={(e) => handleFileUpload(e, 'customerDocuments')}
                        className="text-sm text-gray-500 file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:text-sm file:bg-blue-100 file:text-blue-700 hover:file:bg-blue-200"
                      />
                    </div>
                    <textarea
                      name="customerDocuments"
                      value={formData.customerDocuments}
                      onChange={handleChange}
                      rows={3}
                      className="mt-2 w-full px-3 py-2 border border-blue-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                      placeholder="または直接テキストを貼り付け（IR情報、ニュース記事、企業情報など）"
                    />
                    <p className="mt-1 text-xs text-blue-600">
                      ここに入力した情報は提案書生成時に優先的に参照されます
                    </p>
                  </div>

                  {/* リサーチ結果の情報源表示 */}
                  {researchSources.length > 0 && (
                    <div className="bg-green-50 border border-green-200 rounded-md p-3">
                      <p className="text-sm font-medium text-green-800 mb-1">リサーチ完了</p>
                      <details className="mt-2">
                        <summary className="text-xs text-green-600 cursor-pointer">情報源を表示</summary>
                        <ul className="mt-1 text-xs text-green-600 list-disc list-inside">
                          {researchSources.map((source, i) => (
                            <li key={i}>{source}</li>
                          ))}
                        </ul>
                      </details>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      現状（わかる範囲） <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      name="customerSituation"
                      value={formData.customerSituation}
                      onChange={handleChange}
                      required
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="例: 従業員500名、売上100億円。基幹システムは10年前に導入..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      課題（箇条書き可） <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      name="pains"
                      value={formData.pains}
                      onChange={handleChange}
                      required
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="例:&#10;- システムの老朽化で保守コストが増大&#10;- データ連携が手作業で月20時間のロス"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      目指す姿
                    </label>
                    <textarea
                      name="desiredOutcome"
                      value={formData.desiredOutcome}
                      onChange={handleChange}
                      rows={2}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="例: クラウド移行により保守コスト30%削減（任意）"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      制約（予算/期間/セキュリティ/体制） <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      name="constraints"
                      value={formData.constraints}
                      onChange={handleChange}
                      required
                      rows={2}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="例: 予算1000万円以内、来年度中に完了"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      競合/比較対象
                    </label>
                    <input
                      type="text"
                      name="competitors"
                      value={formData.competitors}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="例: A社のSaaS、内製化"
                    />
                  </div>
                </>
              )}

              {/* 自社プロダクト情報タブ */}
              {activeTab === 'product' && (
                <>
                  <div className="bg-purple-50 border border-purple-200 rounded-md p-3 mb-4">
                    <p className="text-sm text-purple-800">
                      自社プロダクトの情報を入力すると、顧客の課題と自社の強みをマッチングさせた提案書を生成します。
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      提案サービス/プロダクト名 <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      name="offering"
                      value={formData.offering}
                      onChange={handleChange}
                      required
                      rows={2}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="例: 当社のクラウド移行支援サービス + AWS環境構築 + 運用保守"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      自社プロダクトの強み
                    </label>
                    <textarea
                      name="productStrengths"
                      value={formData.productStrengths}
                      onChange={handleChange}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="例:&#10;- 10年以上の実績、500社以上の導入実績&#10;- 24時間365日のサポート体制&#10;- 業界最安値の価格設定"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      機能・特徴
                    </label>
                    <textarea
                      name="productFeatures"
                      value={formData.productFeatures}
                      onChange={handleChange}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="例:&#10;- ノーコードで設定可能&#10;- 既存システムとのAPI連携&#10;- リアルタイムダッシュボード"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      導入事例
                    </label>
                    <textarea
                      name="caseStudies"
                      value={formData.caseStudies}
                      onChange={handleChange}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="例:&#10;- A社（製造業）: 導入後6ヶ月で工数40%削減&#10;- B社（金融）: 年間2000万円のコスト削減を実現"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      競合との差別化ポイント
                    </label>
                    <textarea
                      name="differentiators"
                      value={formData.differentiators}
                      onChange={handleChange}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="例:&#10;- 競合A社より30%安価&#10;- 競合B社にはない日本語サポート&#10;- 業界唯一のオンプレミス対応"
                    />
                  </div>

                  {/* プロダクト資料アップロード */}
                  <div className="bg-purple-50 border border-purple-200 rounded-md p-3">
                    <label className="block text-sm font-medium text-purple-800 mb-2">
                      プロダクト資料をアップロード
                    </label>
                    <input
                      type="file"
                      accept=".txt,.md,.csv"
                      onChange={(e) => handleFileUpload(e, 'productFeatures')}
                      className="text-sm text-gray-500 file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:text-sm file:bg-purple-100 file:text-purple-700 hover:file:bg-purple-200"
                    />
                    <p className="mt-1 text-xs text-purple-600">
                      製品仕様書、機能一覧、価格表などをアップロードできます
                    </p>
                  </div>
                </>
              )}

              {/* 共通オプション */}
              <div className="pt-4 border-t">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      トーン
                    </label>
                    <select
                      name="tone"
                      value={formData.tone}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="balanced">バランス型</option>
                      <option value="formal">フォーマル</option>
                      <option value="enthusiastic">熱量高め</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      参考URL
                    </label>
                    <input
                      type="text"
                      name="referenceUrlsText"
                      value={formData.referenceUrlsText}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="https://..."
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || isResearching}
                className="w-full py-3 px-4 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {isLoading ? '生成中...' : '提案書を生成'}
              </button>
            </form>
          </div>

          {/* 出力エリア */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">生成結果</h2>
              {result && (
                <button
                  onClick={handleCopyMarkdown}
                  className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded-md"
                >
                  Markdownをコピー
                </button>
              )}
            </div>

            {(isLoading || isResearching) && (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                <span className="ml-3 text-gray-600">
                  {isResearching ? '企業情報をリサーチしています...' : '提案書を生成しています...'}
                </span>
              </div>
            )}

            {error && !isLoading && !isResearching && (
              <div className="bg-red-50 border border-red-200 rounded-md p-4">
                <p className="text-red-700">{error}</p>
              </div>
            )}

            {result && !isLoading && (
              <div className="prose prose-sm max-w-none overflow-auto max-h-[calc(100vh-200px)]">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {result.markdown}
                </ReactMarkdown>
              </div>
            )}

            {!isLoading && !isResearching && !error && !result && (
              <div className="flex items-center justify-center h-64 text-gray-400">
                <p>左のフォームに入力して「提案書を生成」をクリックしてください</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
