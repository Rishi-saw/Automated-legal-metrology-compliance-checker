"use client"

import { useState, useCallback } from "react"
import { useDropzone } from "react-dropzone"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Upload, FileImage, AlertTriangle, Loader2 } from "lucide-react"
import type { ComplianceResult } from "./compliance-checker"
import { processImageOCR } from "@/lib/api"

interface OCRUploadProps {
  onResult: (result: ComplianceResult) => void
  onUpdate: (id: string, updates: Partial<ComplianceResult>) => void
}

export function OCRUpload({ onResult, onUpdate }: OCRUploadProps) {
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isProcessing, setIsProcessing] = useState(false)
  const [currentFile, setCurrentFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0]
      if (!file) return

      setCurrentFile(file)
      setIsProcessing(true)
      setUploadProgress(0)

      // Create preview URL
      const url = URL.createObjectURL(file)
      setPreviewUrl(url)

      // Create initial result
      const resultId = `ocr-${Date.now()}`
      const initialResult: ComplianceResult = {
        id: resultId,
        type: "ocr",
        source: file.name,
        timestamp: new Date(),
        status: "processing",
        fields: {},
        violations: [],
        confidence: 0,
      }

      onResult(initialResult)

      try {
        // Simulate upload progress
        for (let i = 0; i <= 100; i += 10) {
          setUploadProgress(i)
          await new Promise((resolve) => setTimeout(resolve, 200))
        }

        const apiResult = await processImageOCR(file)

        if (apiResult.success && apiResult.result) {
          // Map backend response to frontend format
          const status = apiResult.complianceReport?.isCompliant ? "compliant" : "non-compliant";
          const violations = apiResult.complianceReport?.violations?.map(v => v.message) || [];
          
          onUpdate(resultId, {
            status: status,
            fields: apiResult.result,
            violations: violations,
            confidence: apiResult.confidence || (apiResult.complianceReport?.complianceScore || 0),
            complianceReport: apiResult.complianceReport ? {
              score: apiResult.complianceReport.complianceScore,
              isCompliant: apiResult.complianceReport.isCompliant,
              passedRules: apiResult.complianceReport.passedRules || 0,
              totalRules: apiResult.complianceReport.totalRules || 0,
              violations: apiResult.complianceReport.violations || [],
              recommendations: apiResult.complianceReport.recommendations || []
            } : undefined,
          })
        } else {
          onUpdate(resultId, {
            status: "error",
            violations: [apiResult.error || "Failed to process image"],
          })
        }
      } catch (error) {
        onUpdate(resultId, {
          status: "error",
          violations: ["Failed to process image"],
        })
      } finally {
        setIsProcessing(false)
        setUploadProgress(0)
        setCurrentFile(null)
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl)
          setPreviewUrl(null)
        }
      }
    },
    [onResult, onUpdate, previewUrl],
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/*": [".jpeg", ".jpg", ".png", ".webp"],
    },
    maxFiles: 1,
    disabled: isProcessing,
  })

  return (
    <div className="space-y-6">
      {/* Upload Area */}
      <div
        {...getRootProps()}
        className={`
          border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors
          ${isDragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}
          ${isProcessing ? "opacity-50 cursor-not-allowed" : ""}
        `}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center justify-center w-16 h-16 bg-muted rounded-full">
            {isProcessing ? (
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
            ) : (
              <Upload className="w-8 h-8 text-muted-foreground" />
            )}
          </div>
          <div>
            <p className="text-lg font-medium text-foreground">
              {isDragActive ? "Drop the image here" : "Upload Product Image"}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Drag and drop or click to select an image file (JPEG, PNG, WebP)
            </p>
          </div>
          {!isProcessing && (
            <Button variant="outline" size="sm">
              <FileImage className="w-4 h-4 mr-2" />
              Choose File
            </Button>
          )}
        </div>
      </div>

      {/* Processing Status */}
      {isProcessing && currentFile && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              Processing: {currentFile.name}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {previewUrl && (
              <div className="flex justify-center">
                <img
                  src={previewUrl || "/placeholder.svg"}
                  alt="Preview"
                  className="max-w-xs max-h-48 object-contain rounded-lg border"
                />
              </div>
            )}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>OCR Processing</span>
                <span>{uploadProgress}%</span>
              </div>
              <Progress value={uploadProgress} className="w-full" />
            </div>
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                🤖 Processing with Enhanced OCR + AI: 
                Text extraction → Error correction → Field parsing → Legal Metrology validation
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      )}

      {/* Instructions */}
      <Card>
        <CardHeader>
          <CardTitle>OCR Processing Instructions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h4 className="font-medium text-foreground">Legal Metrology Fields</h4>
              <div className="space-y-2">
                <div className="text-xs text-muted-foreground">Mandatory Fields (Legal Metrology Act 2009):</div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="default" className="text-xs">🏷️ Product Name</Badge>
                  <Badge variant="default" className="text-xs">💰 MRP (Rule 6)</Badge>
                  <Badge variant="default" className="text-xs">⚖️ Net Quantity (Sec 18)</Badge>
                  <Badge variant="default" className="text-xs">🏭 Manufacturer (Rule 19)</Badge>
                  <Badge variant="default" className="text-xs">🌍 Country of Origin (Rule 18)</Badge>
                </div>
                <div className="text-xs text-muted-foreground mt-2">Additional Fields:</div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary" className="text-xs">📅 Expiry Date</Badge>
                  <Badge variant="secondary" className="text-xs">🧾 Ingredients</Badge>
                  <Badge variant="secondary" className="text-xs">📊 Nutritional Info</Badge>
                  <Badge variant="secondary" className="text-xs">🏷️ Batch No</Badge>
                  <Badge variant="secondary" className="text-xs">📜 License</Badge>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium text-foreground">Best Practices</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Use high-resolution images</li>
                <li>• Ensure good lighting and contrast</li>
                <li>• Avoid blurry or tilted images</li>
                <li>• Include complete product label</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
