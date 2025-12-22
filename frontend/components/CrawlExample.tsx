'use client';

import { useState } from 'react';
import { getAnonymousUserId, getUserType } from '@/lib/anonymousUser';

interface CrawlResult {
  success: boolean;
  fields: Record<string, string | undefined>;
  violations: string[];
  confidence: number;
  status: string;
  anonymousUserId?: string;
  resultId?: string;
}

export default function CrawlExample() {
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<CrawlResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCrawl = async () => {
    if (!url) return;
    
    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      // Get anonymous user ID (creates one if doesn't exist)
      const anonymousUserId = getAnonymousUserId();
      
      const response = await fetch('/api/crawl', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          url,
          anonymousUserId 
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Crawl failed');
      }

      const data = await response.json();
      setResult(data);

      // If we got a new anonymous user ID from the backend, we could update it
      // (though our current implementation generates it on frontend)
      if (data.anonymousUserId) {
        console.log('Using anonymous user ID:', data.anonymousUserId);
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const userType = getUserType();

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-4">
      <div className="bg-blue-50 p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-2">Product Compliance Crawler</h2>
        <p className="text-sm text-gray-600">
          User Type: <span className="font-medium">{userType}</span>
          {userType === 'anonymous' && (
            <span className="ml-2 text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
              Your results are saved automatically
            </span>
          )}
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <label htmlFor="url" className="block text-sm font-medium text-gray-700 mb-1">
            Product URL
          </label>
          <input
            id="url"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/product"
            className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <button
          onClick={handleCrawl}
          disabled={!url || isLoading}
          className="w-full bg-blue-600 text-white py-3 px-4 rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed font-medium"
        >
          {isLoading ? 'Crawling...' : 'Analyze Compliance'}
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-red-800">Error: {error}</p>
        </div>
      )}

      {result && (
        <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Compliance Analysis</h3>
            {result.resultId && (
              <span className="text-xs text-gray-500">
                Result ID: {result.resultId}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gray-50 p-3 rounded">
              <p className="text-sm text-gray-600">Confidence Score</p>
              <p className="text-xl font-bold text-blue-600">{result.confidence}%</p>
            </div>
            <div className="bg-gray-50 p-3 rounded">
              <p className="text-sm text-gray-600">Status</p>
              <p className={`text-lg font-semibold ${
                result.status === 'compliant' ? 'text-green-600' : 
                result.status === 'non-compliant' ? 'text-red-600' : 
                'text-yellow-600'
              }`}>
                {result.status}
              </p>
            </div>
          </div>

          {result.violations.length > 0 && (
            <div>
              <h4 className="font-medium text-gray-800 mb-2">Violations ({result.violations.length})</h4>
              <ul className="space-y-1">
                {result.violations.map((violation, index) => (
                  <li key={index} className="text-sm text-red-600 bg-red-50 p-2 rounded">
                    {violation}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h4 className="font-medium text-gray-800 mb-2">Extracted Fields</h4>
            <div className="grid grid-cols-1 gap-2">
              {Object.entries(result.fields).map(([key, value]) => (
                <div key={key} className="flex justify-between text-sm">
                  <span className="text-gray-600 capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
                  <span className="font-medium">{value || 'Not found'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded">
        <p><strong>How it works:</strong></p>
        <ul className="mt-1 space-y-1">
          <li>• Your browser generates a unique anonymous ID</li>
          <li>• All your compliance checks are saved to this ID</li>
          <li>• Data persists across browser sessions</li>
          <li>• No personal information is collected</li>
        </ul>
      </div>
    </div>
  );
}