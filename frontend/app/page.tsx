"use client"

import { useState } from "react"
import { Header } from "@/components/header"
import { ComplianceChecker } from "@/components/compliance-checker"

export default function Home() {
  const [activeSection, setActiveSection] = useState<"ocr" | "crawler">("ocr")

  const handleNavigate = (section: "ocr" | "crawler") => {
    setActiveSection(section)
  }

  return (
    <div className="min-h-screen gradient-bg">
      <Header onNavigate={handleNavigate} />
      <main className="container mx-auto px-4 py-12">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/10 rounded-2xl mb-6">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-primary-foreground" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
            </div>
            <h1 className="text-5xl font-bold text-foreground mb-6 text-balance">Legal Metrology Compliance Checker</h1>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto text-pretty leading-relaxed">
              Advanced OCR + AI system for automated Legal Metrology Act 2009 compliance validation. 
              Extract, validate, and score all mandatory fields with detailed regulatory insights.
            </p>
            <div className="flex items-center justify-center gap-6 mt-8">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="w-2 h-2 bg-secondary rounded-full"></div>
                <span>AI-Powered Analysis</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="w-2 h-2 bg-primary rounded-full"></div>
                <span>Real-time Validation</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="w-2 h-2 bg-accent rounded-full"></div>
                <span>Regulatory Compliance</span>
              </div>
            </div>
          </div>
          <ComplianceChecker initialTab={activeSection === "ocr" ? "ocr" : "web"} />
        </div>
      </main>
    </div>
  )
}
