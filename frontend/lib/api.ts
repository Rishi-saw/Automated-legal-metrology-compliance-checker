// API utility functions for frontend-backend communication

export interface OCRResult {
  success: boolean
  result?: {
    productName?: string
    mrp?: string
    netQuantity?: string
    manufacturer?: string
    expiryDate?: string
    countryOfOrigin?: string
    rawText?: string
    cleanedText?: string
  }
  complianceReport?: {
    complianceScore: number
    isCompliant: boolean
    passedRules: number
    totalRules: number
    violations: Array<{
      ruleId: string
      ruleName: string
      category: string
      priority: number
      field: string
      message: string
      level: string
      legalReference: string
      fieldValue?: any
      suggestion?: string
    }>
    recommendations: Array<{
      type: string
      title: string
      description: string
      priority: number
    }>
  }
  confidence?: number
  status?: "compliant" | "non-compliant"
  error?: string
}

export interface CrawlResult {
  success: boolean
  fields?: Record<string, string>
  violations?: string[]
  confidence?: number
  status?: "compliant" | "non-compliant"
  error?: string
}


const API_BASE_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  "https://scansure-backend.vercel.app/api";

export async function processImageOCR(file: File): Promise<OCRResult> {
  const formData = new FormData();
  formData.append("file", file);

  try {
    const response = await fetch(`${API_BASE_URL}/ocr/demo`, {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `HTTP ${response.status}`);
    }

    return {
      success: data.success,
      result: data.productInfo,
      confidence: data.ocr?.confidence,
      complianceReport: data.compliance
        ? {
            complianceScore: data.compliance.score,
            isCompliant: data.compliance.isCompliant,
            passedRules: 0,
            totalRules: 0,
            violations: [],
            recommendations: data.compliance.recommendations || [],
          }
        : undefined,
      status: data.compliance?.isCompliant
        ? "compliant"
        : "non-compliant",
    };
  } catch (error) {
    console.error("OCR API error:", error);

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to process image",
    };
  }
}



  export async function crawlEcommerceURL(url: string): Promise<CrawlResult> {
    try {
      const response = await fetch("/api/crawl", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url }),
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return await response.json()
    } catch (error) {
      console.error("Crawl API error:", error)
      return {
        success: false,
        error: "Failed to crawl website",
      }
    }
  }
