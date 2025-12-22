"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Globe, Search, Loader2, ExternalLink, AlertTriangle, CheckCircle } from "lucide-react"
import type { ComplianceResult } from "./compliance-checker"
import { crawlEcommerceURL } from "@/lib/api"

interface WebCrawlerProps {
  onResult: (result: ComplianceResult) => void
  onUpdate: (id: string, updates: Partial<ComplianceResult>) => void
}

export function WebCrawler({ onResult, onUpdate }: WebCrawlerProps) {
  const [url, setUrl] = useState("")
  const [isProcessing, setIsProcessing] = useState(false)
  const [currentStep, setCurrentStep] = useState("")

  const handleCrawl = async () => {
    if (!url.trim()) return

    setIsProcessing(true)
    setCurrentStep("Validating URL...")

    const productName = extractProductName(url)

    // Create initial result
    const resultId = `web-${Date.now()}`
    const initialResult: ComplianceResult = {
      id: resultId,
      type: "web",
      source: productName, // Use product name instead of full URL
      originalUrl: url, // Store original URL separately
      timestamp: new Date(),
      status: "processing",
      fields: {},
      violations: [],
      confidence: 0,
    }

    onResult(initialResult)

    try {
      // Simulate web crawling steps
      const steps = [
        "Validating URL...",
        "Fetching page content...",
        "Parsing HTML structure...",
        "Extracting product information...",
        "Validating against Legal Metrology Rules...",
      ]

      for (const step of steps) {
        setCurrentStep(step)
        await new Promise((resolve) => setTimeout(resolve, 1500))
      }

      const apiResult = await crawlEcommerceURL(url)

      if (apiResult.success) {
        onUpdate(resultId, {
          status: apiResult.status || "compliant",
          fields: apiResult.fields || {},
          violations: apiResult.violations || [],
          confidence: apiResult.confidence || 0,
        })
      } else {
        onUpdate(resultId, {
          status: "error",
          violations: [apiResult.error || "Failed to crawl website"],
        })
      }
    } catch (error) {
      onUpdate(resultId, {
        status: "error",
        violations: ["Failed to crawl website"],
      })
    } finally {
      setIsProcessing(false)
      setCurrentStep("")
      setUrl("")
    }
  }

  const isValidUrl = (url: string) => {
    try {
      new URL(url)
      return true
    } catch {
      return false
    }
  }

  const extractProductName = (url: string) => {
    try {
      const urlObj = new URL(url)
      const pathname = urlObj.pathname
      const hostname = urlObj.hostname

      // Amazon-specific patterns
      if (hostname.includes("amazon")) {
        const dpMatch = pathname.match(/\/dp\/([A-Z0-9]+)/)
        const gpMatch = pathname.match(/\/gp\/product\/([A-Z0-9]+)/)
        if (dpMatch || gpMatch) {
          // Try to extract from URL segments before the product ID
          const segments = pathname.split("/").filter(Boolean)
          const productSegment = segments.find(
            (seg) =>
              seg.length > 3 && !seg.match(/^[A-Z0-9]{10}$/) && seg !== "dp" && seg !== "gp" && seg !== "product",
          )
          if (productSegment) {
            return productSegment
              .replace(/-/g, " ")
              .replace(/_/g, " ")
              .split(" ")
              .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
              .join(" ")
              .substring(0, 50)
          }
        }
      }

      // Flipkart-specific patterns
      if (hostname.includes("flipkart")) {
        const segments = pathname.split("/").filter(Boolean)
        if (segments.length > 0) {
          const productSegment = segments[0] // First segment is usually product name
          return productSegment
            .replace(/-/g, " ")
            .replace(/_/g, " ")
            .split(" ")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ")
            .substring(0, 50)
        }
      }

      // Generic e-commerce patterns
      const productPatterns = [
        /\/product\/([^/?]+)/,
        /\/p\/([^/?]+)/,
        /\/item\/([^/?]+)/,
        /\/products\/([^/?]+)/,
        /\/buy\/([^/?]+)/,
      ]

      for (const pattern of productPatterns) {
        const match = pathname.match(pattern)
        if (match && match[1]) {
          return match[1]
            .replace(/-/g, " ")
            .replace(/_/g, " ")
            .replace(/\+/g, " ")
            .split(" ")
            .filter((word) => word.length > 0)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ")
            .substring(0, 50)
        }
      }

      // Extract from URL path segments (last meaningful segment)
      const segments = pathname.split("/").filter(Boolean)
      if (segments.length > 0) {
        const lastSegment = segments[segments.length - 1]
        if (lastSegment && lastSegment.length > 3 && !lastSegment.match(/^\d+$/)) {
          return lastSegment
            .replace(/-/g, " ")
            .replace(/_/g, " ")
            .replace(/\+/g, " ")
            .split(" ")
            .filter((word) => word.length > 0)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ")
            .substring(0, 50)
        }
      }

      // Fallback: use domain name with "Product"
      const domain = hostname.replace("www.", "").split(".")[0]
      return domain.charAt(0).toUpperCase() + domain.slice(1) + " Product"
    } catch {
      return "Unknown Product"
    }
  }

  return (
    <div className="space-y-6">
      {/* URL Input */}
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="url">E-commerce Product URL</Label>
          <div className="flex gap-2">
            <Input
              id="url"
              type="url"
              placeholder="https://example.com/product/123"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={isProcessing}
              className="flex-1 bg-primary/5 border-primary/20 focus:border-primary/40 focus:ring-2 focus:ring-primary/20 transition-all duration-200"
            />
            <Button onClick={handleCrawl} disabled={!url.trim() || !isValidUrl(url) || isProcessing} className="px-6">
              {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              {isProcessing ? "Crawling..." : "Crawl"}
            </Button>
          </div>
          {url && !isValidUrl(url) && <p className="text-sm text-destructive">Please enter a valid URL</p>}
        </div>
      </div>

      {/* Processing Status */}
      {isProcessing && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              Web Crawling in Progress
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium">{url}</span>
              <ExternalLink className="w-3 h-3 text-muted-foreground" />
            </div>
            <Separator />
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{currentStep}</AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      )}

      {/* Supported Platforms */}
      <Card>
        <CardHeader>
          <CardTitle>Supported E-commerce Platforms</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-accent" />
              <span className="text-sm">Amazon</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-accent" />
              <span className="text-sm">Flipkart</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-accent" />
              <span className="text-sm">Myntra</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-accent" />
              <span className="text-sm">Snapdeal</span>
            </div>
          </div>
          <Separator />
          <div className="space-y-2">
            <h4 className="font-medium text-foreground">Extraction Capabilities</h4>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">Product Title</Badge>
              <Badge variant="outline">MRP</Badge>
              <Badge variant="outline">Net Quantity</Badge>
              <Badge variant="outline">Manufacturer</Badge>
              <Badge variant="outline">Country of Origin</Badge>
              <Badge variant="outline">Product Images</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Technical Details */}
      <Card>
        <CardHeader>
          <CardTitle>Web Crawling Technology</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="font-medium text-foreground">Technologies Used</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">
                    Python
                  </Badge>
                  <span>BeautifulSoup + Requests</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">
                    JS
                  </Badge>
                  <span>Playwright for dynamic content</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">
                    AI
                  </Badge>
                  <span>LLM-enhanced data extraction</span>
                </div>
              </div>
            </div>
            <div className="space-y-3">
              <h4 className="font-medium text-foreground">Features</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Handles dynamic JavaScript content</li>
                <li>• Respects robots.txt and rate limits</li>
                <li>• Multi-language product support</li>
                <li>• Automatic retry on failures</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// Helper function to extract product names from URLs
function extractProductFromUrl(url: string): string {
  try {
    const urlObj = new URL(url)
    const pathname = urlObj.pathname

    // Try to extract meaningful product name from URL structure
    const segments = pathname.split("/").filter(Boolean)

    // Look for product-like segments
    for (const segment of segments) {
      if (
        segment.length > 5 &&
        !segment.match(/^(www|product|item|p|dp|gp)$/i) &&
        !segment.match(/^[0-9]+$/) &&
        segment.includes("-")
      ) {
        return segment
          .replace(/-/g, " ")
          .split(" ")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" ")
          .substring(0, 60)
      }
    }

    // Fallback to domain-based naming
    const domain = urlObj.hostname.replace("www.", "").split(".")[0]
    return `${domain.charAt(0).toUpperCase() + domain.slice(1)} Product`
  } catch {
    return "E-commerce Product"
  }
}

function getRandomFutureDate(): string {
  const now = new Date()
  const futureMonths = Math.floor(Math.random() * 18) + 6 // 6-24 months from now
  const futureDate = new Date(now.getFullYear(), now.getMonth() + futureMonths, 1)
  return (futureDate.getMonth() + 1).toString().padStart(2, "0") + "/" + futureDate.getFullYear()
}
