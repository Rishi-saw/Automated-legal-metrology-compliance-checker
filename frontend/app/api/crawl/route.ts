import { type NextRequest, NextResponse } from "next/server"

const BACKEND_API_URL = process.env.BACKEND_API_URL
const BACKEND_API_TOKEN = process.env.BACKEND_API_TOKEN

export async function POST(request: NextRequest) {
  try {
    const { url, anonymousUserId } = await request.json()
    if (!url) return NextResponse.json({ error: "No URL provided" }, { status: 400 })
    try { new URL(url) } catch { return NextResponse.json({ error: "Invalid URL format" }, { status: 400 }) }

    if (!BACKEND_API_URL) {
      return NextResponse.json({ error: "BACKEND_API_URL not configured" }, { status: 500 })
    }

    const res = await fetch(`${BACKEND_API_URL}/api/crawler/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(BACKEND_API_TOKEN ? { Authorization: `Bearer ${BACKEND_API_TOKEN}` } : {}),
      },
      body: JSON.stringify({ url, anonymousUserId }),
    })

    if (!res.ok) {
      const text = await res.text().catch(() => "")
      return NextResponse.json({ error: text || "Backend crawl failed" }, { status: res.status })
    }

    const payload = await res.json()
    const r = payload?.result || {}
    const extracted = safeParseJson<Record<string, unknown>>(r.extractedData)

    const fields = normalizeFieldsFromCrawl({
      productName: r.productName,
      extracted,
    })

    const violations: string[] = Array.isArray(safeParseJson(r.violations))
      ? (safeParseJson(r.violations) as string[])
      : Array.isArray(r.violations)
        ? r.violations
        : []

    // Backend may return confidence as percentage already
    const confidence = typeof r.confidenceScore === "number" ? 
                      r.confidenceScore > 1 ? Math.round(r.confidenceScore) : Math.round(r.confidenceScore * 100) : 0
    const status = r.status === "completed" ? (violations.length ? "non-compliant" : "compliant") : "processing"

    return NextResponse.json({ 
      success: true, 
      fields, 
      violations, 
      confidence, 
      status,
      anonymousUserId: payload?.anonymousUserId,
      resultId: r.id
    })
  } catch (error) {
    console.error("Web crawling proxy error:", error)
    return NextResponse.json({ error: "Failed to crawl website" }, { status: 500 })
  }
}

function safeParseJson<T = unknown>(value: unknown): T | null {
  if (typeof value === "string") {
    try { return JSON.parse(value) as T } catch { return null }
  }
  return (value as T) ?? null
}

function normalizeFieldsFromCrawl(params: { productName?: string; extracted: Record<string, unknown> | null }) {
  const { productName, extracted } = params
  
  // Extract all available fields from the crawl result
  return {
    productName: productName || (typeof extracted?.productName === "string" ? extracted.productName : undefined),
    mrp: typeof extracted?.mrp === "string" ? extracted.mrp : 
         typeof extracted?.price === "string" ? extracted.price : undefined,
    netQuantity: typeof extracted?.netQuantity === "string" ? extracted.netQuantity : undefined,
    manufacturer: typeof extracted?.manufacturer === "string" ? extracted.manufacturer : undefined,
    countryOfOrigin: typeof extracted?.countryOfOrigin === "string" ? extracted.countryOfOrigin : undefined,
    expiryDate: typeof extracted?.expiryDate === "string" ? extracted.expiryDate : undefined,
    // Additional e-commerce specific fields
    brand: typeof extracted?.brand === "string" ? extracted.brand : undefined,
    model: typeof extracted?.model === "string" ? extracted.model : undefined,
    description: typeof extracted?.description === "string" ? extracted.description : undefined,
    rating: typeof extracted?.rating === "string" ? extracted.rating : undefined,
    seller: typeof extracted?.seller === "string" ? extracted.seller : undefined,
    availability: typeof extracted?.availability === "string" ? extracted.availability : undefined,
  } as Record<string, string | undefined>
}
