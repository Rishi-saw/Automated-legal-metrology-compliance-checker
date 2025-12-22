"use client"

import { Shield, FileCheck, Globe } from "lucide-react"

interface HeaderProps {
  onNavigate?: (section: "ocr" | "crawler") => void
}

export function Header({ onNavigate }: HeaderProps) {
  return (
    <header className="glass-effect border-b border-border/50 backdrop-blur-xl">
      <div className="container mx-auto px-4 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="flex items-center justify-center w-12 h-12 bg-gradient-to-br from-primary to-primary/80 rounded-xl shadow-lg shadow-primary/25">
                <Shield className="w-7 h-7 text-primary-foreground" />
              </div>
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-secondary rounded-full border-2 border-background"></div>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">ScanSure</h1>
              <p className="text-sm text-muted-foreground font-medium">Legal Metrology Validator</p>
            </div>
          </div>

          <nav className="flex items-center gap-3">
            <button
              onClick={() => onNavigate?.("ocr")}
              className="group relative flex items-center gap-3 px-6 py-3 text-sm font-medium text-muted-foreground 
                         bg-background/80 border border-border/50 rounded-xl
                         hover:text-primary hover:border-primary/30 hover:bg-primary/5
                         transition-all duration-300 ease-out
                         hover:shadow-lg hover:shadow-primary/10
                         hover:-translate-y-1 active:translate-y-0
                         backdrop-blur-sm"
            >
              <div className="flex items-center justify-center w-8 h-8 bg-primary/10 rounded-lg group-hover:bg-primary/20 transition-colors">
                <FileCheck className="w-4 h-4" />
              </div>
              <span className="relative font-semibold">
                OCR Processing
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-primary to-secondary transition-all duration-300 group-hover:w-full"></span>
              </span>
            </button>
            <button
              onClick={() => onNavigate?.("crawler")}
              className="group relative flex items-center gap-3 px-6 py-3 text-sm font-medium text-muted-foreground 
                         bg-background/80 border border-border/50 rounded-xl
                         hover:text-primary hover:border-primary/30 hover:bg-primary/5
                         transition-all duration-300 ease-out
                         hover:shadow-lg hover:shadow-primary/10
                         hover:-translate-y-1 active:translate-y-0
                         backdrop-blur-sm"
            >
              <div className="flex items-center justify-center w-8 h-8 bg-primary/10 rounded-lg group-hover:bg-primary/20 transition-colors">
                <Globe className="w-4 h-4" />
              </div>
              <span className="relative font-semibold">
                Web Crawling
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-primary to-secondary transition-all duration-300 group-hover:w-full"></span>
              </span>
            </button>
          </nav>
        </div>
      </div>
    </header>
  )
}
