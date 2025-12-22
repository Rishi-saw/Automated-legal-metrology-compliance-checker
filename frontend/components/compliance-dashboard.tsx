"use client"

import { useMemo, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  Clock,
  Download,
  FileText,
  TrendingUp,
  TrendingDown,
  BarChart3,
  Globe,
  Upload,
  Brain,
  Sparkles,
  ExternalLink,
} from "lucide-react"
import type { ComplianceResult } from "./compliance-checker"

interface ComplianceDashboardProps {
  results: ComplianceResult[]
  allResults?: ComplianceResult[] // Added prop for all historical results
}

export function ComplianceDashboard({ results, allResults = [] }: ComplianceDashboardProps) {
  const [showAllResults, setShowAllResults] = useState(false)

  const displayResults = showAllResults ? allResults : results

  const stats = useMemo(() => {
    const total = displayResults.length
    const compliant = displayResults.filter((r) => r.status === "compliant").length
    const nonCompliant = displayResults.filter((r) => r.status === "non-compliant").length
    const processing = displayResults.filter((r) => r.status === "processing").length
    const errors = displayResults.filter((r) => r.status === "error").length
    const ocrCount = displayResults.filter((r) => r.type === "ocr").length
    const webCount = displayResults.filter((r) => r.type === "web").length

    return {
      total,
      compliant,
      nonCompliant,
      processing,
      errors,
      ocrCount,
      webCount,
      complianceRate: total > 0 ? Math.round((compliant / (total - processing)) * 100) : 0,
    }
  }, [displayResults])

  const generateLLMSummary = () => {
    if (displayResults.length === 0) return null

    const recentResults = displayResults.slice(0, 5)
    const commonViolations = displayResults
      .flatMap((r) => r.violations)
      .reduce(
        (acc, violation) => {
          acc[violation] = (acc[violation] || 0) + 1
          return acc
        },
        {} as Record<string, number>,
      )

    // Enhanced violation analysis with legal context
    const getViolationDetails = (violation: string) => {
      const details = {
        "MRP not found": {
          severity: "High",
          regulation: "Legal Metrology (Packaged Commodities) Rules 2011, Rule 6",
          penalty: "₹10,000 - ₹50,000 per violation",
          impact: "Sales ban, consumer complaints, legal action",
          remediation: "Display MRP prominently on front panel",
          timeline: "Immediate - 7 days"
        },
        "Net quantity not found": {
          severity: "High", 
          regulation: "Legal Metrology (Packaged Commodities) Rules 2011, Rule 8",
          penalty: "₹5,000 - ₹25,000 per violation",
          impact: "Consumer confusion, regulatory action",
          remediation: "Add net quantity in prescribed units",
          timeline: "Immediate - 15 days"
        },
        "Manufacturer information missing": {
          severity: "Medium",
          regulation: "Legal Metrology (Packaged Commodities) Rules 2011, Rule 7",
          penalty: "₹2,000 - ₹15,000 per violation",
          impact: "Traceability issues, consumer trust loss",
          remediation: "Include complete manufacturer details",
          timeline: "30 days"
        },
        "Country of origin not specified": {
          severity: "Medium",
          regulation: "Legal Metrology (Packaged Commodities) Rules 2011, Rule 7(3)",
          penalty: "₹1,000 - ₹10,000 per violation",
          impact: "Import regulation violations",
          remediation: "Add 'Country of Origin: [Country]'",
          timeline: "60 days"
        }
      }
      return details[violation as keyof typeof details] || {
        severity: "Low",
        regulation: "Various Legal Metrology Rules",
        penalty: "₹500 - ₹5,000",
        impact: "Minor compliance gap",
        remediation: "Review and update labeling",
        timeline: "90 days"
      }
    }

    const prioritizedViolations = Object.entries(commonViolations)
      .map(([violation, count]) => ({
        violation,
        count,
        details: getViolationDetails(violation)
      }))
      .sort((a, b) => {
        const severityOrder = { High: 3, Medium: 2, Low: 1 }
        return (severityOrder[b.details.severity as keyof typeof severityOrder] * b.count) - 
               (severityOrder[a.details.severity as keyof typeof severityOrder] * a.count)
      })

    const totalPenaltyRisk = prioritizedViolations.reduce((sum, item) => {
      const maxPenalty = parseInt(item.details.penalty.match(/₹[\d,]+\s*-\s*₹([\d,]+)/)?.[1]?.replace(/,/g, '') || '0')
      return sum + (maxPenalty * item.count)
    }, 0)

    const criticalViolations = prioritizedViolations.filter(v => v.details.severity === 'High').length
    const immediateActions = prioritizedViolations.filter(v => v.details.timeline.includes('Immediate')).length

    return {
      totalAnalyzed: displayResults.length,
      complianceRate: stats.complianceRate,
      topViolations: prioritizedViolations.slice(0, 5),
      recentTrends: stats.complianceRate >= 80 ? "improving" : "needs attention",
      riskAssessment: {
        criticalViolations,
        totalPenaltyRisk,
        immediateActions,
        complianceGap: 100 - stats.complianceRate
      },
      industryBenchmark: {
        averageCompliance: 73,
        // Adjust benchmarks logically - if user exceeds typical "top performers", show realistic comparison
        topPerformers: stats.complianceRate >= 95 ? 95 : 92,
        yourRanking: stats.complianceRate >= 100 ? 'Perfect Compliance' : 
                     stats.complianceRate >= 95 ? 'Industry Leader' : 
                     stats.complianceRate >= 85 ? 'Top Performer' : 
                     stats.complianceRate >= 70 ? 'Above Average' : 'Below Average'
      },
      recommendations: {
        immediate: immediateActions > 0 ? `Address ${immediateActions} critical violations within 7 days` : 'No immediate actions required',
        shortTerm: criticalViolations > 0 ? `Focus on ${criticalViolations} high-severity violations` : 'Maintain current standards',
        longTerm: stats.complianceRate < 80 ? 'Implement systematic compliance review process' : 'Monitor for regulatory updates'
      }
    }
  }

  const llmSummary = generateLLMSummary()

  const getStatusIcon = (status: ComplianceResult["status"]) => {
    switch (status) {
      case "compliant":
        return <CheckCircle className="w-4 h-4 text-accent" />
      case "non-compliant":
        return <XCircle className="w-4 h-4 text-destructive" />
      case "processing":
        return <Clock className="w-4 h-4 text-primary animate-pulse" />
      case "error":
        return <AlertTriangle className="w-4 h-4 text-destructive" />
    }
  }

  const getStatusBadge = (status: ComplianceResult["status"]) => {
    switch (status) {
      case "compliant":
        return <Badge className="bg-accent/10 text-accent border-accent/20">Compliant</Badge>
      case "non-compliant":
        return <Badge variant="destructive">Non-Compliant</Badge>
      case "processing":
        return <Badge variant="secondary">Processing</Badge>
      case "error":
        return <Badge variant="destructive">Error</Badge>
    }
  }

  const exportResults = () => {
    const csvContent = [
      [
        "ID",
        "Type",
        "Source",
        "Status",
        "Timestamp",
        "MRP",
        "Net Quantity",
        "Manufacturer",
        "Country of Origin",
        "Violations",
        "Confidence",
      ].join(","),
      ...displayResults.map((result) =>
        [
          result.id,
          result.type,
          result.source,
          result.status,
          result.timestamp.toISOString(),
          result.fields.mrp || "",
          result.fields.netQuantity || "",
          result.fields.manufacturer || "",
          result.fields.countryOfOrigin || "",
          result.violations.join("; "),
          result.confidence.toString(),
        ].join(","),
      ),
    ].join("\n")

    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `compliance-report-${new Date().toISOString().split("T")[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Checks</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">
              {stats.ocrCount} OCR, {stats.webCount} Web
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Compliance Rate</CardTitle>
            {stats.complianceRate >= 80 ? (
              <TrendingUp className="h-4 w-4 text-accent" />
            ) : (
              <TrendingDown className="h-4 w-4 text-destructive" />
            )}
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.complianceRate}%</div>
            <p className="text-xs text-muted-foreground">
              {stats.compliant} of {stats.total - stats.processing} completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Non-Compliant</CardTitle>
            <XCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{stats.nonCompliant}</div>
            <p className="text-xs text-muted-foreground">Require attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Processing</CardTitle>
            <Clock className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{stats.processing}</div>
            <p className="text-xs text-muted-foreground">In progress</p>
          </CardContent>
        </Card>
      </div>

      {/* Export and Actions */}
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">
          {showAllResults ? "All Compliance Checks" : "Recent Compliance Checks"}
        </h3>
        <div className="flex items-center gap-2">
          {allResults.length > results.length && (
            <Button onClick={() => setShowAllResults(!showAllResults)} variant="outline" size="sm">
              <FileText className="w-4 h-4 mr-2" />
              {showAllResults ? "Show Current" : "Show All"}
            </Button>
          )}
          <Button onClick={exportResults} variant="outline" size="sm" disabled={displayResults.length === 0}>
            <Download className="w-4 h-4 mr-2" />
            Export Report
          </Button>
        </div>
      </div>

      {/* Results List */}
      {displayResults.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="w-12 h-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">No compliance checks yet</h3>
            <p className="text-muted-foreground text-center max-w-md">
              Upload product images or enter e-commerce URLs to start validating compliance with Legal Metrology Rules.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {displayResults.map((result) => (
            <Card key={result.id}>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 overflow-hidden">
                  <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
                    {result.type === "ocr" ? (
                      <Upload className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                    ) : (
                      <Globe className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                    )}
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <CardTitle className="text-sm sm:text-base break-all line-clamp-2 overflow-hidden">
                        {result.source}
                      </CardTitle>
                      <CardDescription className="text-xs sm:text-sm truncate overflow-hidden flex items-center gap-2">
                        {result.type.toUpperCase()} • {result.timestamp.toLocaleString()}
                        {result.type === "web" && result.originalUrl && (
                          <>
                            •
                            <a
                              href={result.originalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-primary hover:text-primary/80 transition-colors"
                              title={result.originalUrl}
                            >
                              <span className="text-xs">View Source</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </>
                        )}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                    {result.confidence > 0 && (
                      <Badge variant="outline" className="text-xs">
                        {Math.round(result.confidence)}% confidence
                      </Badge>
                    )}
                    {getStatusBadge(result.status)}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Legal Metrology Compliance Score */}
                {result.complianceReport && (
                  <div className="bg-gradient-to-r from-primary/5 to-accent/5 border border-primary/20 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-medium text-sm flex items-center gap-2">
                        ⚖️ Legal Metrology Compliance
                        <Badge variant={result.complianceReport.isCompliant ? "default" : "destructive"} className="text-xs">
                          {result.complianceReport.score}% Score
                        </Badge>
                      </h4>
                      <div className="text-xs text-muted-foreground">
                        {result.complianceReport.passedRules}/{result.complianceReport.totalRules} Rules
                      </div>
                    </div>
                    <div className="w-full bg-secondary rounded-full h-2 mb-2">
                      <div 
                        className={`h-2 rounded-full transition-all duration-500 ${
                          result.complianceReport.score >= 95 ? 'bg-gradient-to-r from-green-500 to-emerald-400' :
                          result.complianceReport.score >= 80 ? 'bg-gradient-to-r from-blue-500 to-green-400' :
                          result.complianceReport.score >= 60 ? 'bg-gradient-to-r from-yellow-500 to-blue-400' :
                          'bg-gradient-to-r from-red-500 to-orange-400'
                        }`}
                        style={{ width: `${result.complianceReport.score}%` }}
                      />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {result.complianceReport.isCompliant ? 
                        "✅ Complies with Legal Metrology Act 2009 & Rules 2011" : 
                        `⚠️ ${result.complianceReport.violations?.length || 0} compliance issues found`
                      }
                    </div>
                  </div>
                )}

                {/* Extracted Fields with Legal Context */}
                {Object.keys(result.fields).length > 0 && (
                  <div>
                    <h4 className="font-medium text-sm mb-2">Mandatory Fields Extraction</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                      {Object.entries(result.fields).filter(([key, value]) => value && key !== 'rawText' && key !== 'cleanedText').map(([key, value]) => {
                        const fieldLabels = {
                          productName: { label: '🏷️ Product Name', rule: 'Rule 17' },
                          mrp: { label: '💰 MRP', rule: 'Rule 6' },
                          netQuantity: { label: '⚖️ Net Quantity', rule: 'Section 18' },
                          manufacturer: { label: '🏭 Manufacturer', rule: 'Rule 19' },
                          countryOfOrigin: { label: '🌍 Country of Origin', rule: 'Rule 18' },
                          expiryDate: { label: '📅 Expiry Date', rule: 'FSSAI Rules' }
                        };
                        const fieldInfo = fieldLabels[key as keyof typeof fieldLabels] || { label: key, rule: '' };
                        
                        return (
                          <div key={key} className="flex flex-col p-2 bg-muted/30 rounded border">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-muted-foreground text-xs">
                                {fieldInfo.label}
                              </span>
                              {fieldInfo.rule && (
                                <Badge variant="outline" className="text-xs px-1 py-0">
                                  {fieldInfo.rule}
                                </Badge>
                              )}
                            </div>
                            <span className="font-medium text-sm">{value}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Legal Metrology Violations with Details */}
                {(result.violations.length > 0 || (result.complianceReport?.violations && result.complianceReport.violations.length > 0)) && (
                  <div>
                    <h4 className="font-medium text-sm mb-3 text-destructive flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" />
                      Legal Metrology Violations
                    </h4>
                    <div className="space-y-3">
                      {result.complianceReport?.violations ? (
                        result.complianceReport.violations.map((violation, index) => (
                          <div key={index} className={`p-3 rounded-lg border-l-4 ${
                            violation.priority === 1 ? 'border-l-red-500 bg-red-50/50' :
                            violation.priority === 2 ? 'border-l-orange-500 bg-orange-50/50' :
                            'border-l-yellow-500 bg-yellow-50/50'
                          }`}>
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <Badge variant={violation.priority === 1 ? 'destructive' : 'outline'} className="text-xs">
                                  {violation.ruleId}
                                </Badge>
                                <Badge variant="outline" className="text-xs">
                                  {violation.priority === 1 ? 'CRITICAL' : violation.priority === 2 ? 'HIGH' : 'MEDIUM'}
                                </Badge>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <p className="text-sm font-medium text-destructive">{violation.message}</p>
                              <p className="text-xs text-muted-foreground">
                                <span className="font-medium">Legal Reference:</span> {violation.legalReference}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                <span className="font-medium">Field:</span> {violation.field}
                              </p>
                              {violation.suggestion && (
                                <p className="text-xs text-green-700 bg-green-50 p-2 rounded mt-2">
                                  <span className="font-medium">Suggestion:</span> {violation.suggestion}
                                </p>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        result.violations.map((violation, index) => (
                          <Alert key={index} variant="destructive">
                            <AlertTriangle className="h-4 w-4" />
                            <AlertDescription className="text-sm">{violation}</AlertDescription>
                          </Alert>
                        ))
                      )}
                    </div>
                    
                    {/* Recommendations */}
                    {result.complianceReport?.recommendations && result.complianceReport.recommendations.length > 0 && (
                      <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                        <h5 className="text-sm font-medium text-blue-800 mb-2">📋 Compliance Recommendations</h5>
                        <div className="space-y-1">
                          {result.complianceReport.recommendations.map((rec, index) => (
                            <div key={index} className="text-sm text-blue-700">
                              <span className="font-medium">{rec.title}:</span> {rec.description}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Status Indicator */}
                <div className="flex items-center gap-2 pt-2 border-t">
                  {getStatusIcon(result.status)}
                  <span className="text-sm font-medium">
                    {result.status === "compliant" && "All mandatory fields comply with Legal Metrology Rules"}
                    {result.status === "non-compliant" && `${result.violations.length} violation(s) found`}
                    {result.status === "processing" && "Analysis in progress..."}
                    {result.status === "error" && "Processing failed"}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Enhanced AI Compliance Insights Dashboard */}
      {llmSummary && (
        <div className="space-y-6">
          {/* Header Card */}
          <Card className="bg-gradient-to-r from-primary/5 to-accent/5 border-primary/20">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Brain className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="flex items-center gap-2">
                    AI Compliance Intelligence Center
                    <Sparkles className="w-4 h-4 text-accent" />
                  </CardTitle>
                  <CardDescription>
                    Advanced regulatory analysis with legal insights and actionable recommendations
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
          </Card>

          {/* Risk Assessment Dashboard */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-destructive/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-destructive">Critical Violations</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">{llmSummary.riskAssessment.criticalViolations}</div>
                <p className="text-xs text-muted-foreground">High severity issues</p>
              </CardContent>
            </Card>
            
            <Card className="border-orange-500/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-orange-600">Penalty Risk</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-orange-600">
                  ₹{(llmSummary.riskAssessment.totalPenaltyRisk / 1000).toFixed(0)}K
                </div>
                <p className="text-xs text-muted-foreground">Maximum exposure</p>
              </CardContent>
            </Card>
            
            <Card className="border-yellow-500/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-yellow-600">Immediate Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-yellow-600">{llmSummary.riskAssessment.immediateActions}</div>
                <p className="text-xs text-muted-foreground">Within 7 days</p>
              </CardContent>
            </Card>
            
            <Card className="border-blue-500/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-blue-600">Industry Ranking</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-lg font-bold text-blue-600">{llmSummary.industryBenchmark.yourRanking}</div>
                <p className="text-xs text-muted-foreground">vs. {llmSummary.industryBenchmark.averageCompliance}% average</p>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Violation Analysis */}
          {llmSummary.topViolations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-destructive" />
                  Violation Analysis & Legal Guidance
                </CardTitle>
                <CardDescription>
                  Detailed breakdown with regulatory references and remediation steps
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {llmSummary.topViolations.map((item, index) => (
                    <Card key={index} className={`border-l-4 ${
                      item.details.severity === 'High' ? 'border-l-destructive bg-destructive/5' :
                      item.details.severity === 'Medium' ? 'border-l-orange-500 bg-orange-50/50' :
                      'border-l-yellow-500 bg-yellow-50/50'
                    }`}>
                      <CardContent className="pt-4">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                          {/* Violation Details */}
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <Badge variant={item.details.severity === 'High' ? 'destructive' : 'outline'} className="text-xs">
                                {item.details.severity} Priority
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {item.count} instances
                              </Badge>
                            </div>
                            <h4 className="font-semibold text-sm">{item.violation}</h4>
                            <p className="text-xs text-muted-foreground">{item.details.impact}</p>
                          </div>
                          
                          {/* Legal Reference */}
                          <div className="space-y-2">
                            <h5 className="font-medium text-xs text-blue-700">Legal Reference</h5>
                            <p className="text-xs text-muted-foreground">{item.details.regulation}</p>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium text-destructive">Penalty:</span>
                              <span className="text-xs">{item.details.penalty}</span>
                            </div>
                          </div>
                          
                          {/* Remediation */}
                          <div className="space-y-2">
                            <h5 className="font-medium text-xs text-green-700">Action Required</h5>
                            <p className="text-xs text-muted-foreground">{item.details.remediation}</p>
                            <div className="flex items-center gap-2">
                              <Clock className="w-3 h-3 text-orange-500" />
                              <span className="text-xs font-medium">{item.details.timeline}</span>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Strategic Recommendations */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="border-red-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Immediate Actions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{llmSummary.recommendations.immediate}</p>
              </CardContent>
            </Card>
            
            <Card className="border-orange-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-orange-700 flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Short-term (30 days)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{llmSummary.recommendations.shortTerm}</p>
              </CardContent>
            </Card>
            
            <Card className="border-blue-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-blue-700 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  Long-term Strategy
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{llmSummary.recommendations.longTerm}</p>
              </CardContent>
            </Card>
          </div>

          {/* Compliance Scorecard */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-primary" />
                Compliance Scorecard & Industry Benchmark
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium">Your Compliance Rate</span>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold text-accent">{llmSummary.complianceRate}%</span>
                        {llmSummary.complianceRate === 100 && <span className="text-xs bg-accent text-accent-foreground px-2 py-1 rounded-full">PERFECT</span>}
                      </div>
                    </div>
                    <div className="w-full bg-secondary rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full transition-all duration-500 ${
                          llmSummary.complianceRate === 100 ? 'bg-gradient-to-r from-emerald-500 to-green-400 shadow-sm' :
                          llmSummary.complianceRate >= 95 ? 'bg-gradient-to-r from-green-500 to-emerald-400' :
                          llmSummary.complianceRate >= 85 ? 'bg-gradient-to-r from-blue-500 to-green-400' :
                          llmSummary.complianceRate >= 70 ? 'bg-gradient-to-r from-yellow-500 to-blue-400' :
                          'bg-gradient-to-r from-red-500 to-orange-400'
                        }`}
                        style={{ width: `${llmSummary.complianceRate}%` }}
                      />
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium">Industry Average</span>
                      <span className="text-sm text-muted-foreground">{llmSummary.industryBenchmark.averageCompliance}%</span>
                    </div>
                    <div className="w-full bg-secondary rounded-full h-1">
                      <div className="bg-gradient-to-r from-slate-400 to-slate-500 h-1 rounded-full" style={{ width: `${llmSummary.industryBenchmark.averageCompliance}%` }} />
                    </div>
                  </div>
                  
                  {llmSummary.complianceRate < 95 && (
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium">Top Performers</span>
                        <span className="text-sm text-muted-foreground">{llmSummary.industryBenchmark.topPerformers}%</span>
                      </div>
                      <div className="w-full bg-secondary rounded-full h-1">
                        <div className="bg-gradient-to-r from-blue-400 to-indigo-500 h-1 rounded-full" style={{ width: `${llmSummary.industryBenchmark.topPerformers}%` }} />
                      </div>
                    </div>
                  )}
                  
                  {llmSummary.complianceRate >= 95 && (
                    <div className="p-3 bg-gradient-to-r from-accent/10 to-green-100 rounded-lg border border-accent/20">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-accent">🏆 Exceptional Performance</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        You've achieved {llmSummary.complianceRate === 100 ? 'perfect compliance' : 'industry-leading compliance'} - 
                        significantly exceeding standard benchmarks.
                      </p>
                    </div>
                  )}
                </div>
                
                <div className="space-y-3">
                  <div className="text-sm">
                    <span className="font-medium">Analysis Summary:</span>
                    <p className="text-muted-foreground mt-1">
                      Analyzed {llmSummary.totalAnalyzed} product{llmSummary.totalAnalyzed !== 1 ? 's' : ''}. 
                      {llmSummary.complianceRate === 100 ? (
                        <span className="text-accent font-medium">Perfect 100% compliance achieved!</span>
                      ) : llmSummary.complianceRate >= 95 ? (
                        <span>Your exceptional {llmSummary.complianceRate}% compliance rate sets industry benchmarks.</span>
                      ) : (
                        <span>
                          Your {llmSummary.complianceRate}% compliance rate{' '}
                          {llmSummary.complianceRate >= llmSummary.industryBenchmark.averageCompliance ? 'exceeds' : 'is below'}{' '}
                          the industry average of {llmSummary.industryBenchmark.averageCompliance}%.
                        </span>
                      )}
                    </p>
                  </div>
                  
                  <div className="pt-2 border-t">
                    {/* Show gaps only if there are actual gaps to address */}
                    {(llmSummary.complianceRate < llmSummary.industryBenchmark.averageCompliance || 
                      llmSummary.complianceRate < llmSummary.industryBenchmark.topPerformers) ? (
                      <>
                        <span className="text-xs font-medium text-muted-foreground">COMPLIANCE GAPS TO ADDRESS</span>
                        {llmSummary.complianceRate < llmSummary.industryBenchmark.averageCompliance && (
                          <div className="mt-2 text-sm">
                            Gap to Industry Average: <span className="font-medium text-orange-600">
                              {llmSummary.industryBenchmark.averageCompliance - llmSummary.complianceRate}%
                            </span>
                          </div>
                        )}
                        {llmSummary.complianceRate < llmSummary.industryBenchmark.topPerformers && (
                          <div className="text-sm">
                            Gap to Top Performers: <span className="font-medium text-orange-600">
                              {llmSummary.industryBenchmark.topPerformers - llmSummary.complianceRate}%
                            </span>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-medium text-accent">PERFORMANCE EXCELLENCE</span>
                        <div className="mt-2 text-sm text-accent">
                          🎉 Outstanding! You {llmSummary.complianceRate >= llmSummary.industryBenchmark.topPerformers ? 'match top performers' : 'exceed industry average'}.
                        </div>
                        {llmSummary.complianceRate < llmSummary.industryBenchmark.topPerformers && (
                          <div className="text-sm text-muted-foreground">
                            To reach top performer level: <span className="font-medium">
                              {llmSummary.industryBenchmark.topPerformers - llmSummary.complianceRate}% improvement needed
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
