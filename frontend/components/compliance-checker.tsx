"use client"

import { useState, useEffect } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { OCRUpload } from "@/components/ocr-upload"
import { WebCrawler } from "@/components/web-crawler"
import { ComplianceDashboard } from "@/components/compliance-dashboard"
import { Upload, Globe, BarChart3 } from "lucide-react"

export interface ComplianceResult {
  id: string
  type: "ocr" | "web"
  source: string
  originalUrl?: string // Added optional originalUrl field for web crawling results
  timestamp: Date
  status: "compliant" | "non-compliant" | "processing" | "error"
  fields: {
    productName?: string
    mrp?: string
    netQuantity?: string
    manufacturer?: string
    expiryDate?: string
    countryOfOrigin?: string
    rawText?: string
    cleanedText?: string
  }
  violations: string[]
  confidence: number
  complianceReport?: {
    score: number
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
    nextSteps?: Array<{
      step: number
      action: string
      description: string
      urgency: string
    }>
    applicableRegulations?: Array<{
      reference: string
      url?: string
    }>
  }
}

interface ComplianceCheckerProps {
  initialTab?: string
}

export function ComplianceChecker({ initialTab = "ocr" }: ComplianceCheckerProps) {
  const [results, setResults] = useState<ComplianceResult[]>([])
  const [allResults, setAllResults] = useState<ComplianceResult[]>([])
  const [activeTab, setActiveTab] = useState(initialTab)

  useEffect(() => {
    setActiveTab(initialTab)
  }, [initialTab])

  const addResult = (result: ComplianceResult) => {
    setResults((prev) => [result, ...prev])
  }

  const updateResult = (id: string, updates: Partial<ComplianceResult>) => {
    setResults((prev) => prev.map((result) => (result.id === id ? { ...result, ...updates } : result)))
    setAllResults((prev) => {
      const existingIndex = prev.findIndex(r => r.id === id)
      if (existingIndex >= 0) {
        return prev.map((result) => (result.id === id ? { ...result, ...updates } : result))
      } else {
        const updatedResult = prev.find(r => r.id === id) || results.find(r => r.id === id)
        if (updatedResult) {
          return [{ ...updatedResult, ...updates }, ...prev]
        }
        return prev
      }
    })
    
    // Switch to dashboard tab when processing is complete
    if (updates.status && updates.status !== 'processing') {
      setActiveTab("dashboard")
    }
  }

  const handleResultProcessed = (result: ComplianceResult) => {
    setAllResults((prev) => [result, ...prev])
    setResults([result])
    setActiveTab("dashboard")
  }

  return (
    <div className="space-y-8">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 bg-card/50 backdrop-blur-sm border border-border/50 p-2 rounded-xl h-16">
          <TabsTrigger
            value="ocr"
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all duration-200"
          >
            <Upload className="w-4 h-4" />
            <span className="text-sm font-medium hidden sm:inline">OCR</span>
          </TabsTrigger>
          <TabsTrigger
            value="web"
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all duration-200"
          >
            <Globe className="w-4 h-4" />
            <span className="text-sm font-medium hidden sm:inline">Web</span>
          </TabsTrigger>
          <TabsTrigger
            value="dashboard"
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all duration-200"
          >
            <BarChart3 className="w-4 h-4" />
            <span className="text-sm font-medium hidden sm:inline">Dashboard</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="ocr" className="mt-8">
          <Card className="card-gradient border-border/50 shadow-xl shadow-primary/5 backdrop-blur-sm">
            <CardHeader className="pb-6">
              <div className="flex items-center gap-4">
                <div className="flex items-center justify-center w-12 h-12 bg-primary/10 rounded-xl">
                  <Upload className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-2xl">OCR Image Processing</CardTitle>
                  <CardDescription className="text-base mt-2">
                    Upload product images to extract and validate mandatory field information
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <OCRUpload onResult={addResult} onUpdate={updateResult} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="web" className="mt-8">
          <Card className="card-gradient border-border/50 shadow-xl shadow-primary/5 backdrop-blur-sm">
            <CardHeader className="pb-6">
              <div className="flex items-center gap-4">
                <div className="flex items-center justify-center w-12 h-12 bg-primary/10 rounded-xl">
                  <Globe className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-2xl">Web Crawling</CardTitle>
                  <CardDescription className="text-base mt-2">
                    Enter e-commerce URLs to scrape and validate product information
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <WebCrawler onResult={handleResultProcessed} onUpdate={updateResult} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dashboard" className="mt-8">
          <ComplianceDashboard results={results} allResults={allResults} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
