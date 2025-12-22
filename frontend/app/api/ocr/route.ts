import { type NextRequest, NextResponse } from "next/server"

const BACKEND_API_URL = process.env.BACKEND_API_URL
const BACKEND_API_TOKEN = process.env.BACKEND_API_TOKEN

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File | null
    if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 })

    if (!BACKEND_API_URL) {
      return NextResponse.json({ error: "BACKEND_API_URL not configured" }, { status: 500 })
    }

    // Forward to backend OCR demo endpoint
    const upstream = new FormData()
    upstream.append("file", file)

    const res = await fetch(`${BACKEND_API_URL}/api/ocr/demo`, {
      method: "POST",
      headers: BACKEND_API_TOKEN ? { Authorization: `Bearer ${BACKEND_API_TOKEN}` } : undefined,
      body: upstream,
    })

    if (!res.ok) {
      const text = await res.text().catch(() => "")
      return NextResponse.json({ error: text || "Backend OCR failed" }, { status: res.status })
    }

    const payload = await res.json()
    // Backend returns { success, productInfo: { productName, mrp, ... }, compliance: { score, isCompliant, ... } }
    
    if (!payload.success) {
      return NextResponse.json({ error: "OCR processing failed" }, { status: 500 })
    }

    const productInfo = payload.productInfo || {}
    const compliance = payload.compliance || {}
    const ocr = payload.ocr || {}

    // Map backend response to frontend format
    const result = {
      productName: productInfo.productName,
      mrp: productInfo.mrp,
      netQuantity: productInfo.netQuantity,
      manufacturer: productInfo.manufacturer,
      countryOfOrigin: productInfo.countryOfOrigin,
      expiryDate: productInfo.expiryDate,
      rawText: ocr.text,
      cleanedText: ocr.text, // Same as raw text for now
    }

    const complianceReport = compliance ? {
      complianceScore: compliance.score || 0,
      isCompliant: compliance.isCompliant || false,
      passedRules: compliance.violations ? (10 - compliance.violations) : 10, // Estimate based on violations
      totalRules: 10, // Total mandatory rules
      violations: compliance.recommendations ? 
        compliance.recommendations.map((rec: any) => ({
          ruleId: `rule_${Math.random().toString(36).substr(2, 9)}`,
          ruleName: rec.title || "Compliance Rule",
          category: rec.type || "general",
          priority: rec.priority || 1,
          field: "unknown",
          message: rec.description || "Compliance issue detected",
          level: rec.priority > 2 ? "error" : "warning",
          legalReference: "Legal Metrology Act 2009",
          suggestion: rec.description
        })) : [],
      recommendations: compliance.recommendations || []
    } : null

    const confidence = typeof ocr.confidence === "number" ? Math.round(ocr.confidence * 100) : 0
    const status = compliance.isCompliant ? "compliant" : "non-compliant"

    return NextResponse.json({ 
      success: true, 
      result,
      complianceReport,
      confidence,
      status
    })
  } catch (error) {
    console.error("OCR proxy error:", error)
    return NextResponse.json({ error: "Failed to process image" }, { status: 500 })
  }
}

function safeParseJson<T = unknown>(value: unknown): T | null {
  if (typeof value === "string") {
    try { return JSON.parse(value) as T } catch { return null }
  }
  return (value as T) ?? null
}

