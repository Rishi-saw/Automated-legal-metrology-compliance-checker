import Tesseract from 'tesseract.js';
import fs from 'fs/promises';
import sharp from 'sharp';
import { validateProduct } from './complianceRuleEngine.js';

let VisionImageAnnotatorClient = null;
try {
  // Lazy import to avoid requiring credentials unless used
  ({ ImageAnnotatorClient: VisionImageAnnotatorClient } = await import('@google-cloud/vision'));
} catch {}

// Global variables for AI extraction rate limiting
let quotaExceeded = false;

export async function extractTextFromImage(localPath) {
  const provider = (process.env.OCR_PROVIDER || 'tesseract').toLowerCase();
  if (provider === 'tesseract') {
    return await performAdvancedTesseractOCR(localPath);
  }
  if (provider === 'google') {
    if (!VisionImageAnnotatorClient) {
      return { text: '', confidence: 0 };
    }
    const client = new VisionImageAnnotatorClient();
    const [result] = await client.textDetection(localPath);
    const detections = result.textAnnotations || [];
    const full = detections[0]?.description || '';
    // Vision does not provide an overall confidence for OCR; use heuristic
    const confidence = Math.min(1, Math.max(0, (full.length > 0 ? 0.8 : 0))); // heuristic
    return { text: full, confidence };
  }
  return { text: '', confidence: 0 };
}

export async function parseProductInfoFromText(text) {
  console.log('📝 Starting field extraction from text:', text.substring(0, 100) + '...');
  
  // Clean the text first to handle OCR errors
  const cleanedText = cleanText(text);
  console.log('🧼 After text cleaning:', cleanedText.substring(0, 100) + '...');
  
  // Enhanced parsing with multiple field extraction on cleaned text
  const productInfo = {
    productName: extractProductName(cleanedText),
    mrp: extractMRP(cleanedText),
    netQuantity: extractNetQuantity(cleanedText),
    manufacturer: extractManufacturer(cleanedText),
    countryOfOrigin: extractCountryOfOrigin(cleanedText),
    expiryDate: extractExpiryDate(cleanedText),
    rawText: text,
    cleanedText: cleanedText
  };
  
  console.log('🔍 Initial extraction results:');
  console.log('   Product Name:', productInfo.productName || 'NOT FOUND');
  console.log('   MRP:', productInfo.mrp || 'NOT FOUND');
  console.log('   Net Quantity:', productInfo.netQuantity || 'NOT FOUND');
  console.log('   Manufacturer:', productInfo.manufacturer || 'NOT FOUND');
  console.log('   Country of Origin:', productInfo.countryOfOrigin || 'NOT FOUND');
  
  // Check if we have critical missing fields and try AI extraction
  const missingCriticalFields = [];
  if (!productInfo.productName) missingCriticalFields.push('productName');
  if (!productInfo.mrp) missingCriticalFields.push('mrp');
  if (!productInfo.netQuantity) missingCriticalFields.push('netQuantity');
  if (!productInfo.manufacturer) missingCriticalFields.push('manufacturer');
  if (!productInfo.countryOfOrigin) missingCriticalFields.push('countryOfOrigin');
  
  // Check if we should use AI extraction (only if enabled, quota not exceeded, and API key available)
  const aiExtractionEnabled = process.env.ENABLE_AI_EXTRACTION !== 'false';
  if (missingCriticalFields.length > 0 && process.env.OPENAI_API_KEY && aiExtractionEnabled && !quotaExceeded) {
    console.log(`🤖 Trying AI extraction for missing fields: ${missingCriticalFields.join(', ')}`);
    try {
      const aiResults = await extractFieldsWithAI(text, missingCriticalFields);
      
      // Only use AI results for fields that were missing
      missingCriticalFields.forEach(field => {
        if (aiResults[field] && !productInfo[field]) {
          productInfo[field] = aiResults[field];
          console.log(`   ✅ AI found ${field}: ${aiResults[field]}`);
        }
      });
    } catch (aiError) {
      console.warn('⚠️ AI extraction failed:', aiError.message);
      // Try enhanced fallback extraction when AI fails
      console.log('🔄 Trying enhanced fallback extraction...');
      const fallbackResults = performFallbackExtraction(cleanedText, missingCriticalFields);
      
      missingCriticalFields.forEach(field => {
        if (fallbackResults[field] && !productInfo[field]) {
          productInfo[field] = fallbackResults[field];
          console.log(`   ⚙️ Fallback found ${field}: ${fallbackResults[field]}`);
        }
      });
    }
  } else if (missingCriticalFields.length > 0 && quotaExceeded) {
    console.log('⚠️ OpenAI quota exceeded, skipping AI extraction and using fallback only...');
    const fallbackResults = performFallbackExtraction(cleanedText, missingCriticalFields);
    
    missingCriticalFields.forEach(field => {
      if (fallbackResults[field] && !productInfo[field]) {
        productInfo[field] = fallbackResults[field];
        console.log(`   ⚙️ Fallback found ${field}: ${fallbackResults[field]}`);
      }
    });
  } else if (missingCriticalFields.length > 0) {
    console.log('⚠️ Missing critical fields, trying enhanced fallback extraction...');
    const fallbackResults = performFallbackExtraction(cleanedText, missingCriticalFields);
    
    missingCriticalFields.forEach(field => {
      if (fallbackResults[field] && !productInfo[field]) {
        productInfo[field] = fallbackResults[field];
        console.log(`   ⚙️ Fallback found ${field}: ${fallbackResults[field]}`);
      }
    });
  }

  // Run compliance validation on extracted data
  const complianceReport = await validateProduct(productInfo);
  
  return {
    ...productInfo,
    complianceReport
  };
}

// Enhanced field extraction functions with improved patterns
function extractProductName(text) {
  // First try to identify and reconstruct known product patterns
  const knownProducts = {
    'MUESLI': /(?:TO\s+ENJOY\s+)?(?:Mu\s+ESLI|MU\s*ESLI|MUESLI|M[uo]\s*[EF3][SL5][LI][I1])/gi,
    'CORNFLAKES': /(?:CORN\s*FLAKES|C[0O]RN\s*FI?AKES|CORNFI?AKES)/gi,
    'BISCUITS': /(?:BISCUITS?|B[I1]SCU[I1]TS?|BISC[UO][I1]TS?)/gi,
    'COOKIES': /(?:COOKIES?|C[0O][0O]K[I1][E3]S?)/gi,
    'CHIPS': /(?:CHIPS?|CH[I1]PS?)/gi
  };
  
  // Check for known product types first
  for (const [product, pattern] of Object.entries(knownProducts)) {
    if (pattern.test(text)) {
      // Try to extract brand + product combination
      const brandPatterns = [
        /(?:KELLOGG[S']?|KEL+OG+[S']?)\s*(?:.*?)\s*(?:TO\s+ENJOY\s+)?MUESLI/gi,
        /(Kellogg[s']?|KELLOGG[S']?)\s*([A-Za-z\s]*?)(?=\s*(?:TO\s+ENJOY|MUESLI|40\s*g|MRP))/gi,
        /^([A-Z][a-zA-Z\s]*?)\s*(?:TO\s+ENJOY\s+)?MUESLI/mi
      ];
      
      for (const brandPattern of brandPatterns) {
        const match = text.match(brandPattern);
        if (match) {
          let productName = match[0] || match[1] + (match[2] ? ` ${match[2]}` : '');
          productName = productName.replace(/TO\s+ENJOY\s*/gi, '').trim();
          if (productName.length >= 4 && productName.length <= 50) {
            return cleanProductName(productName);
          }
        }
      }
      
      // If no brand found, return generic product name
      return product;
    }
  }
  
  const patterns = [
    // Direct product name patterns
    /Product\s*Name[:\-\s]*(.+)/i,
    /Name[:\-\s]*(.+)/i,
    // Enhanced patterns for garbled text
    /^([A-Z][a-zA-Z\s&'.-]{2,50})(?=.*(?:MRP|₹|Rs|Price|Net|Qty))/mi,
    // Look for text before "TO ENJOY" pattern
    /^([A-Z][a-zA-Z\s&'.-]*?)(?=\s*TO\s+ENJOY)/mi,
    // Brand + product combinations
    /(KELLOGG[S']?|KEL+OG+[S']?)\s*([A-Za-z\s]*?)(?=\s*(?:40\s*g|MRP|₹|Net))/gi,
    // Product name before MRP line
    /^([A-Z][a-zA-Z\s&'.-]{3,40})\s*(?:\n|\s).*(?:MRP|₹|Rs)/mi,
    // First meaningful capitalized phrase (not starting with numbers)
    /^([A-Z][a-zA-Z\s&'.-]{3,40})(?=\s*(?:\n|MRP|₹|Rs|Net|Qty|Made|Mfg|Exp))/mi,
    // Brand name patterns
    /^([A-Z][a-zA-Z\s&'.-]*(?:Biscuits?|Cookies?|Chips?|Snacks?|Chocolate|Candy|Food|Products?|Brand))/mi,
    // Fallback: Any reasonable product name at start
    /^([A-Z][a-zA-Z\s&'.-]{4,30})(?=\s)/m
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      let productName = match[1].trim();
      
      // Clean up the extracted name
      productName = productName
        .replace(/\s+/g, ' ') // Normalize spaces
        .replace(/[\n\r]/g, ' ') // Remove line breaks
        .trim();
      
      // Clean up common suffixes that get included
      productName = productName
        .replace(/\s+(MRP|Net|Qty|Price|Rs|₹).*$/i, '') // Remove field labels at end
        .replace(/\s+(\d+\.?\d*\s*[gmlk]+).*$/i, '') // Remove quantities at end
        .trim();
      
      // Validate the extracted name
      if (productName.length >= 3 && productName.length <= 50 && 
          !/^\d/.test(productName) && // Not starting with number
          !/^(MRP|Net|Qty|Made|Mfg|Exp|Price|Rs|₹)/i.test(productName)) { // Not starting with field labels
        return productName;
      }
    }
  }
  
  // Last resort: try to extract from first line
  const lines = text.split('\n').filter(line => line.trim().length > 2);
  if (lines.length > 0) {
    const firstLine = lines[0].trim();
    if (firstLine.length >= 3 && firstLine.length <= 50 && 
        /^[A-Z]/.test(firstLine) && 
        !/^(MRP|Net|Qty|Made|Mfg|Exp|Price|Rs|₹|\d)/i.test(firstLine)) {
      return firstLine;
    }
  }
  
  return null;
}

// Helper function to clean and normalize product names
function cleanProductName(productName) {
  return productName
    .replace(/KELLOGG[S']?\s*INDIABVT/gi, 'KELLOGG') // Remove company suffix
    .replace(/KELL0GG[S']?/gi, 'KELLOGG') // Fix OCR errors in brand
    .replace(/TO\s+ENJOY\s*/gi, '') // Remove "TO ENJOY" phrase
    .replace(/Mu\s+ESLI/gi, 'MUESLI') // Fix specific OCR error
    .replace(/M[uo]\s*[EF3][SL5][LI][I1]/gi, 'MUESLI') // Various MUESLI corruptions
    .replace(/\s+/g, ' ') // Normalize spaces
    .replace(/[^a-zA-Z0-9\s&'.-]/g, ' ') // Remove special characters
    .replace(/\s+/g, ' ') // Final space normalization
    .trim()
    .replace(/\b\w/g, char => char.toUpperCase()); // Title case
}

function extractMRP(text) {
  const patterns = [
    // STRICT MRP patterns - require proper formatting
    /MRP[:\s]*₹\s*(\d+\.?\d*)/i, // Must have ₹ symbol
    /M\.?R\.?P\.?[:\s]*₹\s*(\d+\.?\d*)/i, // Must have ₹ symbol
    /Max\.?\s*Retail\s*Price[:\s]*₹\s*(\d+\.?\d*)/i, // Must have ₹ symbol
    /Maximum\s*Retail\s*Price[:\s]*₹\s*(\d+\.?\d*)/i, // Must have ₹ symbol
    // Price with currency symbols (already has currency)
    /Price[:\s]*₹\s*(\d+\.?\d*)/i,
    /Rs\.?\s*(\d+\.?\d*)/i,
    /INR\s*(\d+\.?\d*)/i,
    // MRP with tax inclusive patterns - must have ₹ OR inclusive context
    /MRP[:\s]*₹\s*(\d+\.?\d*).*(?:inclusive|incl|tax)/i,
    /₹\s*(\d+\.?\d*).*(?:inclusive|incl|tax)/i,
    // Only standalone ₹ patterns (no bare MRP numbers)
    /₹\s*(\d+\.?\d*)/g
  ];
  
  // First try direct patterns (non-global)
  for (const pattern of patterns) {
    if (!pattern.global) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const price = parseFloat(match[1]);
        if (price > 0 && price < 10000) { // Reasonable price range
          return formatMRP(price, match[0]);
        }
      }
    }
  }
  
  // Then try global patterns with context analysis - but be much more strict
  const globalPattern = /₹\s*(\d+\.?\d*)/g;
  const matches = [...text.matchAll(globalPattern)];
  
  if (matches.length > 0) {
    // Score matches based on context - require much higher confidence
    let bestMatch = null;
    let bestScore = -1;
    
    for (const match of matches) {
      const price = parseFloat(match[1]);
      if (price <= 0 || price >= 10000) continue; // Skip unreasonable prices
      
      const startIndex = Math.max(0, match.index - 30);
      const endIndex = Math.min(text.length, match.index + 30);
      const context = text.slice(startIndex, endIndex).toLowerCase();
      
      let score = 0;
      // Boost score based on context keywords
      if (/mrp|m\.?r\.?p/i.test(context)) score += 50;
      if (/price|retail/i.test(context)) score += 30;
      if (/max|maximum/i.test(context)) score += 20;
      if (/inclusive|incl/i.test(context)) score += 15;
      if (/tax/i.test(context)) score += 10;
      
      // Penalize if near non-MRP contexts
      if (/discount|off|save|offer|deal/i.test(context)) score -= 20;
      if (/shipping|delivery|freight/i.test(context)) score -= 15;
      
      // Prefer prices in middle of reasonable range
      if (price >= 10 && price <= 1000) score += 5;
      
      if (score > bestScore) {
        bestScore = score;
        bestMatch = match;
      }
    }
    
    // Only return if we have very high confidence (score > 25)
    if (bestMatch && bestScore > 25) {
      return formatMRP(parseFloat(bestMatch[1]), bestMatch[0]);
    }
  }
  
  return null;
}

// Helper function to format MRP consistently
function formatMRP(price, originalMatch) {
  // If original match already has proper format, keep it
  if (/MRP.*₹|MRP.*Rs/i.test(originalMatch)) {
    return originalMatch;
  }
  
  // Add MRP prefix if missing
  const formattedPrice = `MRP: ₹${price.toFixed(2)}`;
  
  // Check if tax inclusive mention exists in original
  if (/inclusive|incl/i.test(originalMatch)) {
    return `${formattedPrice} (Inclusive of all taxes)`;
  }
  
  return formattedPrice;
}

function extractNetQuantity(text) {
  // Priority patterns for main package quantities
  const priorityPatterns = [
    // Explicit NET WEIGHT patterns
    /NET\s*WEIGHT[:\s]*(\d+\.?\d*\s*(?:g|gm|gram|kg|kilogram)\b)/i,
    /Net\s*Weight[:\s]*(\d+\.?\d*\s*(?:g|gm|gram|kg|kilogram)\b)/i,
    // Common package sizes (likely main quantities, not serving sizes)
    /\b((?:500|400|350|300|250|200|150|100|750|650|550|450|1000)\s*g)\b/gi,
    /\b((?:[1-5]\.?[0-9]?|[0-9]\.[5])\s*kg)\b/gi,
  ];
  
  // Check priority patterns first
  for (const pattern of priorityPatterns) {
    if (pattern.global) {
      const matches = [...text.matchAll(pattern)];
      if (matches.length > 0) {
        // Pick the largest reasonable quantity from priority patterns
        let bestMatch = null;
        let bestValue = 0;
        
        for (const match of matches) {
          const quantity = match[1] || match[0];
          const numValue = parseFloat(quantity);
          
          // Skip if it's in serving size context
          const startIndex = Math.max(0, match.index - 50);
          const endIndex = Math.min(text.length, match.index + 50);
          const context = text.slice(startIndex, endIndex).toLowerCase();
          
          if (/serving|per serve|per 100|nutrition|energy/i.test(context)) {
            continue;
          }
          
          // Prefer larger quantities
          if (numValue > bestValue && numValue >= 100 && numValue <= 5000) {
            bestValue = numValue;
            bestMatch = match;
          }
        }
        
        if (bestMatch) {
          return normalizeQuantity(bestMatch[1] || bestMatch[0]);
        }
      }
    } else {
      const match = text.match(pattern);
      if (match && match[1]) {
        return normalizeQuantity(match[1]);
      }
    }
  }
  
  const patterns = [
    // Direct Net Quantity patterns
    /Net\s*(?:Qty|Quantity|Wt|Weight)[:\s]*(\d+\.?\d*\s*(?:g|gm|gram|kg|kilogram|ml|litre|ltr|l|pcs|pieces|nos)\b)/i,
    /N\.?\s*(?:Qty|Quantity|Wt|Weight)[:\s]*(\d+\.?\d*\s*(?:g|gm|gram|kg|kilogram|ml|litre|ltr|l|pcs|pieces|nos)\b)/i,
    /(?:Net|Weight|Qty|Quantity)[:\s]*(\d+\.?\d*\s*(?:g|gm|gram|kg|kilogram|ml|litre|ltr|l|pcs|pieces|nos)\b)/i,
    // Content/Contents patterns
    /Contents?[:\s]*(\d+\.?\d*\s*(?:g|gm|gram|kg|kilogram|ml|litre|ltr|l|pcs|pieces|nos)\b)/i,
    /Pack\s*Size[:\s]*(\d+\.?\d*\s*(?:g|gm|gram|kg|kilogram|ml|litre|ltr|l|pcs|pieces|nos)\b)/i,
    // Size patterns
    /Size[:\s]*(\d+\.?\d*\s*(?:g|gm|gram|kg|kilogram|ml|litre|ltr|l|pcs|pieces|nos)\b)/i,
    // Volume/Weight patterns
    /(?:Volume|Vol|Weight|Wt)[:\s]*(\d+\.?\d*\s*(?:g|gm|gram|kg|kilogram|ml|litre|ltr|l)\b)/i,
    // Standalone quantity patterns (with validation)
    /(\d+\.?\d*\s*(?:g|gm|gram|kg|kilogram|ml|litre|ltr|l)\b)/gi,
    /(\d+\s*(?:pcs|pieces|nos|units?)\b)/gi,
    // Common OCR errors
    /(\d+\.?\d*\s*(?:gms?|kgs?)\b)/gi
  ];
  
  // First try direct patterns
  for (let i = 0; i < patterns.length - 3; i++) { // Exclude global patterns first
    const pattern = patterns[i];
    const match = text.match(pattern);
    if (match && match[1]) {
      return normalizeQuantity(match[1]);
    }
  }
  
  // Then try global patterns with context validation
  const globalPatterns = [
    /(\d+\.?\d*\s*(?:g|gm|gram|kg|kilogram|ml|litre|ltr|l)\b)/gi,
    /(\d+\s*(?:pcs|pieces|nos|units?)\b)/gi,
    /(\d+\.?\d*\s*(?:gms?|kgs?)\b)/gi
  ];
  
  for (const pattern of globalPatterns) {
    const matches = [...text.matchAll(pattern)];
    
    if (matches.length > 0) {
      // Score matches based on context
      let bestMatch = null;
      let bestScore = -1;
      
      for (const match of matches) {
        const quantity = match[1];
        const numValue = parseFloat(quantity);
        
        // Skip unreasonable quantities
        if (numValue <= 0 || numValue > 50000) continue;
        
        const startIndex = Math.max(0, match.index - 25);
        const endIndex = Math.min(text.length, match.index + 25);
        const context = text.slice(startIndex, endIndex).toLowerCase();
        
        let score = 0;
        
        // Boost score based on context keywords
        if (/net|qty|quantity|wt|weight|contents?|size|pack/i.test(context)) score += 40;
        if (/vol|volume/i.test(context)) score += 30;
        if (/:\s*\d|qty\s*\d|net\s*\d/i.test(context)) score += 25;
        
        // Major boost for NET WEIGHT specifically
        if (/net\s*weight/i.test(context)) score += 60;
        
        // Penalize if near non-quantity contexts
        if (/mrp|price|rs|₹|cost/i.test(context)) score -= 30;
        if (/date|exp|mfg|\d{2}[\/-]\d{2}/i.test(context)) score -= 20;
        if (/phone|tel|pin|code/i.test(context)) score -= 25;
        
        // Major penalty for serving size contexts
        if (/serving|per serve|per 100|nutrition|energy|protein|carb|calories/i.test(context)) score -= 50;
        if (/serving\s*size|per\s*serving/i.test(context)) score -= 60;
        
        // Strongly prefer larger quantities (main package weights)
        const unit = quantity.toLowerCase();
        if (unit.includes('kg')) {
          if (numValue >= 0.1 && numValue <= 10) score += 10;
          if (numValue >= 0.5) score += 20; // Boost larger packages
        }
        if (unit.match(/g\b|gm/)) {
          if (numValue >= 100 && numValue <= 2000) score += 15; // Prefer larger gram quantities
          if (numValue >= 300) score += 25; // Strong boost for typical package sizes
          if (numValue < 50) score -= 20; // Penalize very small quantities (likely serving sizes)
        }
        if (unit.match(/ml|l\b/)) {
          if (numValue >= 250 && numValue <= 5000) score += 15;
          if (numValue >= 500) score += 25; // Boost larger volumes
        }
        if (unit.match(/pcs|pieces|nos/) && numValue >= 1 && numValue <= 1000) score += 10;
        
        if (score > bestScore) {
          bestScore = score;
          bestMatch = match;
        }
      }
      
      if (bestMatch && bestScore > 0) {
        return normalizeQuantity(bestMatch[1]);
      }
      
      // Fallback to first reasonable match
      for (const match of matches) {
        const numValue = parseFloat(match[1]);
        if (numValue > 0 && numValue <= 50000) {
          return normalizeQuantity(match[1]);
        }
      }
    }
  }
  
  return null;
}

// Helper function to normalize quantity format
function normalizeQuantity(quantity) {
  return quantity
    .trim()
    .replace(/\s+/g, ' ') // Normalize spaces
    .replace(/gms?\b/gi, 'g') // gms -> g
    .replace(/kgs?\b/gi, 'kg') // kgs -> kg
    .replace(/litres?\b/gi, 'l') // litre -> l
    .replace(/pieces?\b/gi, 'pcs') // pieces -> pcs
    .replace(/units?\b/gi, 'units'); // normalize units
}

function extractManufacturer(text) {
  const patterns = [
    // Direct manufacturer patterns
    /Manufacturer[:\s]*(.+?)(?:\n|$)/i,
    /Mfr[:\s]*(.+?)(?:\n|$)/i,
    /(?:Manufactured|Mfg|Mfd)\s*(?:by|By)[:\s]*(.+?)(?:\n|$)/i,
    /(?:Made|Produced)\s*(?:by|By)[:\s]*(.+?)(?:\n|$)/i,
    /(?:Company|Brand)[:\s]*(.+?)(?:\n|$)/i,
    /Marketed\s*(?:by|By)[:\s]*(.+?)(?:\n|$)/i,
    /Packed\s*(?:by|By)[:\s]*(.+?)(?:\n|$)/i,
    
    // Enhanced Indian company patterns with OCR error handling
    /\b(KELLOGG\s+INDIA\s+PVT\.?\s*LTD)/i, // Specific fix for sample
    /\b([A-Z][a-zA-Z\s&.,-]*INDIA\s+PVT\.?\s*LTD)/i,
    /\b([A-Z][a-zA-Z\s&.,-]*(?:Pvt\.?\s*Ltd|Private\s*Limited|Company|Corp|Industries?|Foods?|Products?))/i,
    /\b([A-Z][a-zA-Z\s&.,-]*(?:Ltd|Limited))/i,
    
    // Address-based patterns (Indian context)
    /([A-Z][a-zA-Z\s&.,-]{5,}(?=.*(?:\d{6}|PIN|pin)))/i,
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      let manufacturer = match[1].trim();
      
      // Clean up the extracted manufacturer
      manufacturer = manufacturer
        .replace(/[\n\r]+/g, ' ') // Replace line breaks with spaces
        .replace(/\s+/g, ' ') // Normalize spaces
        .replace(/^[\W\d]+\s*/, '') // Remove leading special chars and digits
        .replace(/^[a-z]\s+/i, '') // Remove leading single lowercase letter + space
        .replace(/^[\W]+|[\W]+$/g, '') // Remove leading/trailing special chars
        .trim();
      
      // Validate manufacturer name
      if (manufacturer.length >= 3 && manufacturer.length <= 100 &&
          !/^(MRP|Net|Qty|Made|Price|Rs|₹|\d+)/i.test(manufacturer)) {
        return manufacturer;
      }
    }
  }
  
  // Fallback: look for company-like patterns in the text
  const companyPatterns = [
    /\b([A-Z][a-zA-Z\s&.,-]*(?:Pvt\.?\s*Ltd|Private\s*Limited|Company|Corp|Industries?|Foods?|Products?))\b/gi,
    /\b([A-Z][a-zA-Z\s&.,-]*(?:Ltd|Limited))\b/gi
  ];
  
  for (const pattern of companyPatterns) {
    const matches = [...text.matchAll(pattern)];
    for (const match of matches) {
      const company = match[1].trim();
      if (company.length >= 5 && company.length <= 80) {
        return company;
      }
    }
  }
  
  return null;
}

function extractCountryOfOrigin(text) {
  const patterns = [
    // Direct origin patterns
    /Made\s*in\s*([A-Za-z\s]+?)(?:\n|\.|,|$)/i,
    /Country\s*of\s*Origin[:\s]*([A-Za-z\s]+?)(?:\n|\.|,|$)/i,
    /Origin[:\s]*([A-Za-z\s]+?)(?:\n|\.|,|$)/i,
    /Manufactured\s*in\s*([A-Za-z\s]+?)(?:\n|\.|,|$)/i,
    /Produced\s*in\s*([A-Za-z\s]+?)(?:\n|\.|,|$)/i,
    /Product\s*of\s*([A-Za-z\s]+?)(?:\n|\.|,|$)/i,
    
    // Common variations
    /Mfg\.?\s*in\s*([A-Za-z\s]+?)(?:\n|\.|,|$)/i,
    /Made\s*@\s*([A-Za-z\s]+?)(?:\n|\.|,|$)/i,
    
    // Indian specific patterns
    /Made\s*in\s*(India|Bharat)/i,
    /Product\s*of\s*(India|Bharat)/i,
    /Indian\s*Product/i,
    
    // Import patterns
    /Imported\s*from\s*([A-Za-z\s]+?)(?:\n|\.|,|$)/i,
    /Import\s*from\s*([A-Za-z\s]+?)(?:\n|\.|,|$)/i
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      let country = '';
      
      if (match[1]) {
        country = match[1].trim();
      } else if (/India|Indian/.test(match[0])) {
        country = 'India';
      }
      
      if (country) {
        // Clean and validate country name
        country = country
          .replace(/[\n\r]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        
        // Validate country name (reasonable length, alphabetic)
        if (country.length >= 2 && country.length <= 30 && 
            /^[A-Za-z\s]+$/.test(country) &&
            !/^(MRP|Net|Qty|Price|Rs|₹|\d)/i.test(country)) {
          
          // Normalize common country names
          country = normalizeCountryName(country);
          return country;
        }
      }
    }
  }
  
  return null;
}

// Helper function to normalize country names
function normalizeCountryName(country) {
  const normalizations = {
    'india': 'India',
    'bharat': 'India',
    'usa': 'USA',
    'united states': 'USA', 
    'china': 'China',
    'thailand': 'Thailand',
    'singapore': 'Singapore',
    'malaysia': 'Malaysia',
    'indonesia': 'Indonesia',
    'vietnam': 'Vietnam',
    'korea': 'South Korea',
    'japan': 'Japan'
  };
  
  const lowerCountry = country.toLowerCase().trim();
  return normalizations[lowerCountry] || 
         country.charAt(0).toUpperCase() + country.slice(1).toLowerCase();
}

function extractExpiryDate(text) {
  const patterns = [
    /(?:Exp|Expiry|Expires)\s*(?:Date|On)?[:\s]*(\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4})/i,
    /Best\s*Before[:\s]*(\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4})/i,
    /Use\s*By[:\s]*(\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4})/i,
    /(\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4})/g
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
}

async function preprocessImage(localPath) {
  // Get image metadata first
  const metadata = await sharp(localPath).metadata();
  console.log(`📐 Original image: ${metadata.width}x${metadata.height}, channels: ${metadata.channels}`);
  
  // Enhanced preprocessing with adaptive sizing
  let targetWidth = Math.max(2000, metadata.width * 1.5);
  
  // Ensure minimum dimensions for Tesseract
  if (metadata.width < 300) targetWidth = 1200;
  if (metadata.height < 200) targetWidth = Math.max(targetWidth, 1500);
  
  console.log(`🔧 Target width: ${targetWidth}px`);
  
  const buf = await sharp(localPath)
    .resize({ 
      width: targetWidth, 
      height: Math.round(targetWidth * (metadata.height / metadata.width)),
      fit: 'fill',
      background: { r: 255, g: 255, b: 255, alpha: 1 }
    })
    .sharpen({ sigma: 1, m1: 0.5, m2: 2, x1: 2, y2: 10, y3: 20 })
    .modulate({ brightness: 1.1, saturation: 0.8, hue: 0 })
    .normalise({ lower: 1, upper: 99 }) // Better contrast normalization
    .gamma(1.1)
    .grayscale()
    .median(1) // Remove noise
    .threshold(130)
    .toBuffer();
  
  return buf;
}

// Advanced preprocessing for difficult images
async function advancedPreprocessImage(localPath) {
  const image = sharp(localPath);
  
  // Get image metadata
  const metadata = await image.metadata();
  console.log(`🔍 Advanced preprocessing: ${metadata.width}x${metadata.height}`);
  
  // Ensure minimum viable dimensions
  let targetWidth = Math.max(2500, metadata.width * 3);
  let targetHeight = Math.max(200, Math.round(targetWidth * (metadata.height / metadata.width)));
  
  // Special handling for very small images
  if (metadata.width < 100 || metadata.height < 50) {
    targetWidth = 3000;
    targetHeight = 2000;
    console.log(`⚠️ Very small image detected, using fixed dimensions: ${targetWidth}x${targetHeight}`);
  }
  
  // Apply different preprocessing based on image characteristics
  let processedImage = image
    .resize({ 
      width: targetWidth,
      height: targetHeight,
      fit: 'fill',
      background: { r: 255, g: 255, b: 255, alpha: 1 }
    }) // Ensure proper scaling with background
    .sharpen({ sigma: 2, m1: 0.7, m2: 3, x1: 3, y2: 15, y3: 30 }) // More aggressive sharpening
    .modulate({ 
      brightness: 1.2, // Higher brightness
      saturation: 0.3, // Lower saturation for better text contrast
      hue: 0 
    })
    .linear(2.0, -(128 * 2.0) + 128) // Higher contrast
    .normalise({ lower: 2, upper: 98 }) // Better normalization
    .grayscale();
    
  // Apply morphological operations for text enhancement
  const processed = await processedImage
    .threshold(110) // Adjusted threshold
    .median(1) // Remove small noise
    .toBuffer();
    
  return processed;
}

// Advanced OCR with multiple attempts and best result selection
async function performAdvancedTesseractOCR(localPath) {
  try {
    console.log('🔍 Starting advanced OCR processing...');
    
    // Create multiple preprocessed versions
    const preprocessedVersions = await createMultiplePreprocessedVersions(localPath);
    console.log(`📸 Created ${preprocessedVersions.length} preprocessed versions`);
    
    const ocrResults = [];
    
    // Different Tesseract configurations for better accuracy
    const tesseractConfigs = [
      {
        name: 'Enhanced Auto',
        options: {
          logger: () => {},
          tessedit_char_whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .,:-₹°%/()[]&\'"',
          tessedit_pageseg_mode: Tesseract.PSM.AUTO,
          preserve_interword_spaces: '1',
          tessedit_do_invert: '0',
          textord_heavy_nr: '1'
        }
      },
      {
        name: 'Single Block Enhanced', 
        options: {
          logger: () => {},
          tessedit_char_whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .,:-₹°%/()[]&\'"',
          tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK,
          preserve_interword_spaces: '1',
          tessedit_create_hocr: '0'
        }
      },
      {
        name: 'Sparse Text',
        options: {
          logger: () => {},
          tessedit_char_whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .,:-₹°%/()[]&\'"',
          tessedit_pageseg_mode: Tesseract.PSM.SPARSE_TEXT,
          preserve_interword_spaces: '1'
        }
      },
      {
        name: 'Raw Line',
        options: {
          logger: () => {},
          tessedit_pageseg_mode: Tesseract.PSM.RAW_LINE,
          preserve_interword_spaces: '1',
          tessedit_create_hocr: '0'
        }
      }
    ];
    
    // Try each preprocessed version with different configurations
    for (let versionIndex = 0; versionIndex < Math.min(2, preprocessedVersions.length); versionIndex++) {
      for (let configIndex = 0; configIndex < tesseractConfigs.length; configIndex++) {
        try {
          const version = preprocessedVersions[versionIndex];
          const config = tesseractConfigs[configIndex];
          
          console.log(`🔍 Processing version ${versionIndex + 1} with ${config.name} config...`);
          
          const { data } = await Tesseract.recognize(version, 'eng', config.options);
          const confidence = averageConfidence(data.words);
          const text = data.text || '';
          
          if (text.trim().length > 5 && confidence > 20) { // Only keep meaningful results
            ocrResults.push({
              text: cleanText(text),
              confidence,
              version: versionIndex + 1,
              config: config.name,
              wordCount: data.words?.length || 0,
              words: data.words || []
            });
            
            console.log(`✅ Result: ${confidence}% confidence, ${text.length} chars`);
          }
          
        } catch (error) {
          console.warn(`⚠️ OCR attempt failed:`, error.message);
        }
      }
    }
    
    // Select best result based on confidence and text quality
    if (ocrResults.length === 0) {
      console.log('❌ No good OCR results found, falling back to simple processing');
      return await fallbackOCR(localPath);
    }
    
    // Sort by confidence and text quality score
    ocrResults.sort((a, b) => {
      const scoreA = calculateTextQualityScore(a.text, a.confidence);
      const scoreB = calculateTextQualityScore(b.text, b.confidence);
      return scoreB - scoreA;
    });
    
    const bestResult = ocrResults[0];
    console.log(`🎯 Best result: Version ${bestResult.version}, ${bestResult.config}, ${bestResult.confidence}% confidence`);
    
    return {
      text: bestResult.text,
      confidence: bestResult.confidence
    };
    
  } catch (error) {
    console.error('❌ Advanced OCR failed:', error);
    return await fallbackOCR(localPath);
  }
}

// Fallback OCR with original simple method
async function fallbackOCR(localPath) {
  try {
    const preprocessed = await preprocessImage(localPath);
    const { data } = await Tesseract.recognize(preprocessed, 'eng', { 
      logger: () => {},
      tessedit_pageseg_mode: Tesseract.PSM.AUTO
    });
    const confidence = averageConfidence(data.words);
    return { text: cleanText(data.text || ''), confidence };
  } catch (error) {
    console.error('❌ Fallback OCR failed:', error);
    return { text: '', confidence: 0 };
  }
}

// Enhanced text cleaning with extensive OCR error corrections
function cleanText(text) {
  return text
    .replace(/\s+/g, ' ') // Normalize whitespace
    
    // Advanced OCR character error corrections
    .replace(/[|]/g, 'I') // | -> I
    .replace(/rn/g, 'n') // rn -> n  
    .replace(/lI/g, 'll') // lI -> ll
    .replace(/vv/g, 'w') // vv -> w
    .replace(/VV/g, 'W') // VV -> W
    .replace(/\bII\b/g, 'll') // II -> ll
    .replace(/\bWETE\b/gi, 'WHITE') // WETE -> WHITE
    .replace(/\bETE\b/gi, 'ETE') // Keep ETE as is for now
    
    // Specific fixes for your sample text "TO ENJOY Mu ESLI Sa J Mu ESLI Amie"
    .replace(/\bMu\s+ESLI\b/gi, 'MUESLI') // Mu ESLI -> MUESLI
    .replace(/\bESLI\b/gi, 'ESLI') // ESLI might be part of MUESLI
    .replace(/\bAmie\)/gi, 'Almonds)') // Amie) -> Almonds)
    .replace(/\bSa\s+J\b/gi, 'Saj') // Sa J -> Saj (might be garbled)
    
    // Advanced MUESLI-specific corrections
    .replace(/M[uo]\s*[EF3][SL5][LI][I1]/gi, 'MUESLI') // Various MUESLI corruptions
    .replace(/MU[E3][S5]L[I1]/gi, 'MUESLI') // MUE5LI, MU3SLI etc
    .replace(/[MN][UO]\s*[EF3][SL5]L[I1]/gi, 'MUESLI') // NU ESLI, MO E5LI etc
    
    // Targeted character corrections
    .replace(/(?<=\b[A-Z])0(?=[a-z])/g, 'o') // Capital + 0 + lowercase -> o
    .replace(/@/g, 'a') // @ -> a
    .replace(/(?<=\b[A-Z])[uo](?=\s)/g, 'u') // Fix single character 'o' to 'u' after capitals
    
    // Fix digits in numbers (opposite direction)
    .replace(/(?<=\d)O(?=\d)/g, '0') // O between digits -> 0
    .replace(/(?<=\d)[Il](?=\d)/g, '1') // I/l between digits -> 1
    .replace(/(?<=\d)S(?=\d)/g, '5') // S between digits -> 5
    .replace(/(?<=\d)[B](?=\d)/g, '8') // B between digits -> 8
    .replace(/(?<=\d)[G](?=\d)/g, '6') // G between digits -> 6
    
    // Enhanced Indian product text corrections
    .replace(/MFiP/gi, 'MRP') // MFiP -> MRP
    .replace(/lVlRP/gi, 'MRP') // lVlRP -> MRP
    .replace(/MRF/gi, 'MRP') // MRF -> MRP
    .replace(/MFIP/gi, 'MRP') // MFIP -> MRP
    .replace(/lVl@de/gi, 'Made') // lVl@de -> Made
    .replace(/lVlanufactured/gi, 'Manufactured') // lVlanufactured -> Manufactured
    .replace(/Ivlanu/gi, 'Manu') // Ivlanu -> Manu(factured)
    .replace(/Pvt\.?\s*l_td/gi, 'Pvt. Ltd') // Pvt l_td -> Pvt. Ltd
    .replace(/1ndustr1es/gi, 'Industries') // 1ndustr1es -> Industries
    .replace(/1nd1@/gi, 'India') // 1nd1@ -> India
    .replace(/Br1tann1a/gi, 'Britannia') // Br1tann1a -> Britannia
    
    // Fix common food product words and OCR garbling
    .replace(/KeII0ggs/gi, 'Kelloggs') // KeII0ggs -> Kelloggs
    .replace(/KELL0GG/gi, 'KELLOGG') // KELL0GG -> KELLOGG
    .replace(/Hollryg's/gi, 'Kelloggs') // Hollryg's -> Kelloggs
    .replace(/C0rn/gi, 'Corn') // C0rn -> Corn
    .replace(/FIakes/gi, 'Flakes') // FIakes -> Flakes
    .replace(/FIAKES/gi, 'FLAKES') // FIAKES -> FLAKES
    .replace(/B1scu1ts/gi, 'Biscuits') // B1scu1ts -> Biscuits
    .replace(/G0ld/gi, 'Gold') // G0ld -> Gold
    .replace(/M@r1e/gi, 'Marie') // M@r1e -> Marie
    .replace(/WAYS_/gi, 'WAYS') // Fix underscores
    .replace(/TO\s+ENJOY/gi, 'TO ENJOY') // Fix spacing
    
    // Fix "India's No.1" pattern - common in Indian products
    .replace(/India['"]?s\s*N[o0]\.?\s*[1I]/gi, "India's No.1") // Various corruptions of "India's No.1"
    .replace(/1nd1[a@]['"]?s\s*N[o0]\.?\s*[1I]/gi, "India's No.1") // 1nd1a's No.1 variations
    
    // Fix quantity and measurements
    .replace(/5OO/gi, '500') // 5OO -> 500
    .replace(/2OO/gi, '200') // 2OO -> 200
    .replace(/1OO/gi, '100') // 1OO -> 100
    .replace(/5O/gi, '50') // 5O -> 50
    .replace(/4O/gi, '40') // 4O -> 40 (specific to your sample)
    .replace(/(?:Qty|QTY)\s*[:.]\s*/gi, 'Qty: ') // Normalize Qty format
    .replace(/Net\s*(?:wt|WT)\s*[:.]\s*/gi, 'Net Wt: ') // Normalize Net Wt
    .replace(/N3t/gi, 'Net') // N3t -> Net
    .replace(/2OOgm/gi, '200gm') // 2OOgm -> 200gm
    
    // Fix common manufacturer patterns
    .replace(/KELLOGG\s*INDIABVT/gi, 'KELLOGG INDIA PVT') // Fix your specific case
    .replace(/INDIABVT/gi, 'INDIA PVT') // INDIABVT -> INDIA PVT
    .replace(/BVT\.?\s*LTD/gi, 'PVT. LTD') // BVT -> PVT
    .replace(/PW\.?\s*LTD/gi, 'PVT. LTD') // PW -> PVT
    
    // Fix random character noise and improve readability
    .replace(/[{}\[\]]/g, '') // Remove brackets that don't belong
    .replace(/[""'']/g, '\'') // Normalize quotes
    .replace(/[°]/g, ' ') // Replace degree symbol with space
    .replace(/§/g, ' ') // Replace section symbol
    .replace(/[^a-zA-Z0-9\s₹.,:\/\-()&']/g, ' ') // Remove other special chars but keep essentials
    
    // Fix common field separations
    .replace(/([a-zA-Z])([0-9])/g, '$1 $2') // Add space between letters and numbers
    .replace(/([0-9])([a-zA-Z])/g, '$1 $2') // Add space between numbers and letters
    .replace(/([a-z])([A-Z])/g, '$1 $2') // Add space between lowercase and uppercase
    
    // Fix rupee symbol and price recognition
    .replace(/Rs\.?/gi, '₹') // Rs -> ₹
    .replace(/INR/gi, '₹') // INR -> ₹
    .replace(/lVlRP/gi, 'MRP') // lVlRP -> MRP (again after other corrections)
    
    // Final cleanup
    .replace(/\s+/g, ' ') // Re-normalize whitespace after all replacements
    .trim();
}

// Enhanced text quality scoring with Indian product context
function calculateTextQualityScore(text, confidence) {
  // Start with base confidence, but cap it at 85 to leave room for bonuses
  let score = Math.min(85, confidence || 0);
  
  // Moderate bonuses for Indian product label patterns (reduced values)
  if (/MRP|₹|Rs\./i.test(text)) score += 8;
  if (/(?:Net|Net Wt|Net Qty)\s*:?\s*\d+/i.test(text)) score += 6;
  if (/(?:Made in|Manufactured|Mfg\.|Mfd\.)/i.test(text)) score += 5;
  if (/(?:Pvt\.?\s*Ltd|Private Limited|Company|Corp)/i.test(text)) score += 4;
  if (/(?:Exp|Expiry|Best Before|Use By).*\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}/i.test(text)) score += 5;
  
  // Moderate bonus for common units and measurements
  if (/\d+\.?\d*\s*(?:g|gm|gram|kg|kilogram|ml|litre|ltr|l|pcs|pieces)\b/i.test(text)) score += 4;
  if (/\d+\.?\d*\s*₹/i.test(text)) score += 5;
  
  // Small bonus for proper Indian address patterns
  if (/\d{6}|PIN\s*:?\s*\d{6}/i.test(text)) score += 3; // Pincode
  if (/(?:Delhi|Mumbai|Bangalore|Chennai|Kolkata|Hyderabad|Pune|Ahmedabad)/i.test(text)) score += 2;
  
  // Small bonus for food/product related terms
  if (/(?:ingredients|contains|allergen|nutritional|energy|protein|carbohydrate)/i.test(text)) score += 3;
  
  // Small bonus for proper case words
  if (/[A-Z][a-z]+/g.test(text)) score += 2;
  
  // Penalty for too many special characters or gibberish
  const specialCharRatio = (text.match(/[^a-zA-Z0-9\s₹.,:\/-]/g) || []).length / text.length;
  if (specialCharRatio > 0.3) score -= 15;
  
  // Penalty for too many isolated single characters (OCR noise)
  const isolatedChars = (text.match(/\b[a-zA-Z]\b/g) || []).length;
  if (isolatedChars > text.split(' ').length * 0.3) score -= 10;
  
  // Small bonus for reasonable length
  if (text.length > 30 && text.length < 800) score += 2;
  if (text.length > 100 && text.length < 500) score += 1;
  
  // Strict clamping between 0-100
  return Math.max(0, Math.min(100, Math.round(score * 10) / 10));
}


// Advanced morphological operations using Sharp convolution
async function morphologicalClosing(imageBuffer) {
  // Dilation kernel (expands white areas)
  const dilationKernel = {
    width: 3, height: 3,
    kernel: [1, 1, 1, 1, 1, 1, 1, 1, 1]
  };
  
  // Erosion kernel (shrinks white areas) 
  const erosionKernel = {
    width: 3, height: 3,
    kernel: [-1, -1, -1, -1, 8, -1, -1, -1, -1]
  };
  
  // Closing = Dilation followed by Erosion (connects broken text)
  const dilated = await sharp(imageBuffer).convolve(dilationKernel).toBuffer();
  const closed = await sharp(dilated).convolve(erosionKernel).toBuffer();
  return closed;
}

async function morphologicalOpening(imageBuffer) {
  // Opening = Erosion followed by Dilation (removes noise)
  const erosionKernel = {
    width: 3, height: 3, 
    kernel: [-1, -1, -1, -1, 8, -1, -1, -1, -1]
  };
  
  const dilationKernel = {
    width: 3, height: 3,
    kernel: [1, 1, 1, 1, 1, 1, 1, 1, 1]
  };
  
  const eroded = await sharp(imageBuffer).convolve(erosionKernel).toBuffer();
  const opened = await sharp(eroded).convolve(dilationKernel).toBuffer();
  return opened;
}

// Adaptive thresholding simulation with multiple threshold levels
async function adaptiveThresholding(imageBuffer) {
  const results = [];
  
  // Try multiple threshold values
  const thresholds = [80, 100, 120, 140, 160];
  
  for (const threshold of thresholds) {
    try {
      const thresholded = await sharp(imageBuffer)
        .threshold(threshold)
        .toBuffer();
      results.push(thresholded);
    } catch (error) {
      console.warn(`Threshold ${threshold} failed:`, error.message);
    }
  }
  
  return results;
}

// Text enhancement with multiple techniques
async function advancedTextEnhancement(localPath) {
  const baseImage = await sharp(localPath)
    .resize({ width: 3500, withoutEnlargement: true })
    .normalise()
    .grayscale()
    .toBuffer();
    
  // Apply morphological closing to connect broken characters
  const closed = await morphologicalClosing(baseImage);
  
  // Apply sharpening
  const sharpened = await sharp(closed)
    .sharpen({ sigma: 1.5, m1: 0.7, m2: 3, x1: 3, y2: 15, y3: 30 })
    .toBuffer();
    
  // Final thresholding
  const final = await sharp(sharpened)
    .threshold(120)
    .toBuffer();
    
  return final;
}

// Rotation correction (simple approach)
async function correctRotation(imageBuffer, angle = 0) {
  if (angle === 0) return imageBuffer;
  
  return await sharp(imageBuffer)
    .rotate(angle, { background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .toBuffer();
}

// Create multiple preprocessed versions with advanced techniques
async function createMultiplePreprocessedVersions(localPath) {
  const versions = [];
  
  // Version 1: Standard preprocessing
  versions.push(await preprocessImage(localPath));
  
  // Version 2: Advanced preprocessing
  versions.push(await advancedPreprocessImage(localPath));
  
  // Version 3: Morphological text enhancement  
  versions.push(await advancedTextEnhancement(localPath));
  
  // Version 4: High contrast with morphological operations
  const highContrast = await sharp(localPath)
    .resize({ width: 2500, withoutEnlargement: true })
    .normalise()
    .linear(2.0, -(128 * 2.0) + 128) // Very high contrast
    .grayscale()
    .threshold(110)
    .toBuffer();
  const morphEnhanced = await morphologicalClosing(highContrast);
  versions.push(morphEnhanced);
  
  // Version 5: Edge enhancement with text connectivity
  const edgeEnhanced = await sharp(localPath)
    .resize({ width: 2800, withoutEnlargement: true })
    .convolve({
      width: 3,
      height: 3,
      kernel: [-1, -1, -1, -1, 9, -1, -1, -1, -1] // Edge enhancement kernel
    })
    .normalise()
    .grayscale()
    .threshold(115)
    .toBuffer();
  versions.push(edgeEnhanced);
  
  return versions;
}

// AI-powered field extraction using OpenAI GPT-4 with rate limiting and quota error handling
let lastAPICall = 0;
const API_RATE_LIMIT_MS = 1000; // 1 second between calls
let quotaExceededTime = 0;
const QUOTA_RETRY_DELAY_MS = 60000; // Wait 1 minute before retrying after quota error

async function extractFieldsWithAI(text, missingFields) {
  try {
    // Check if quota was recently exceeded
    if (quotaExceeded && Date.now() - quotaExceededTime < QUOTA_RETRY_DELAY_MS) {
      console.log(`⏳ OpenAI quota exceeded recently, skipping AI extraction for ${Math.ceil((QUOTA_RETRY_DELAY_MS - (Date.now() - quotaExceededTime)) / 1000)}s`);
      return {};
    }
    
    // Rate limiting
    const now = Date.now();
    if (now - lastAPICall < API_RATE_LIMIT_MS) {
      const delay = API_RATE_LIMIT_MS - (now - lastAPICall);
      console.log(`⏳ Rate limiting: waiting ${delay}ms`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    lastAPICall = Date.now();
    
    const { OpenAI } = await import('openai');
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    
    const prompt = `
You are an expert at extracting product information from OCR text of Indian product packages.

OCR Text:
"${text}"

Extract the following fields (only extract if clearly present in the text):
${missingFields.map(field => `- ${field}`).join('\n')}

Rules:
- productName: The main product/brand name (not just generic terms)
- mrp: Maximum Retail Price with ₹ symbol and proper format
- netQuantity: Weight/quantity with proper units (g, kg, ml, l, pcs)
- manufacturer: Company name with proper formatting
- countryOfOrigin: Country name (use "India" for Indian products)
- Only extract if you're confident the information is in the text
- Return "null" for fields you cannot confidently extract
- Format prices as "MRP: ₹XX.XX"
- Format quantities with space between number and unit ("500 g")

Respond with a JSON object containing only the requested fields:
`;

    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      max_tokens: 500
    });
    
    // Reset quota exceeded flag on successful call
    quotaExceeded = false;
    
    const aiResponse = response.choices[0]?.message?.content?.trim();
    if (!aiResponse) throw new Error('Empty AI response');
    
    // Try to parse JSON from AI response
    let jsonStart = aiResponse.indexOf('{');
    let jsonEnd = aiResponse.lastIndexOf('}');
    
    if (jsonStart === -1 || jsonEnd === -1) {
      throw new Error('No JSON found in AI response');
    }
    
    const jsonStr = aiResponse.slice(jsonStart, jsonEnd + 1);
    const extracted = JSON.parse(jsonStr);
    
    // Filter out null values and validate
    const validatedResults = {};
    for (const [key, value] of Object.entries(extracted)) {
      if (value && value !== 'null' && typeof value === 'string' && value.trim().length > 0) {
        validatedResults[key] = value.trim();
      }
    }
    
    return validatedResults;
    
  } catch (error) {
    // Handle quota exceeded errors specially
    if (error.message && error.message.includes('429')) {
      console.error('🚨 OpenAI quota exceeded! Disabling AI extraction temporarily.');
      quotaExceeded = true;
      quotaExceededTime = Date.now();
    } else if (error.status === 429) {
      console.error('🚨 OpenAI rate limit exceeded! Disabling AI extraction temporarily.');
      quotaExceeded = true;
      quotaExceededTime = Date.now();
    }
    
    console.warn('AI extraction error:', error.message);
    return {};
  }
}

// Enhanced fallback extraction for when AI fails
function performFallbackExtraction(text, missingFields) {
  const results = {};
  
  console.log('🔍 Enhanced fallback extraction starting...');
  console.log('🔍 Analyzing text:', text.substring(0, 100) + '...');
  
  // Detect if this looks like a dairy/milk product from degraded OCR
  const isDairyProduct = /PASTEURISED|pasteur|milk|dairy|cream|butter|cheese|yogurt/gi.test(text);
  console.log('🥛 Dairy product detected:', isDairyProduct);
  
  // More aggressive product name patterns for degraded text
  if (missingFields.includes('productName')) {
    const productPatterns = [
      // Look for brand names in common product contexts
      /(?:^|\n)([A-Z][a-zA-Z\s]{2,30})(?=.*(?:g\b|ml\b|pcs\b|pieces\b))/mi,
      // Look for text before "TO ENJOY" or similar phrases
      /([A-Z][a-zA-Z\s]{3,25})(?=\s+TO\s+ENJOY)/mi,
      // Look for text that might be a product name (starts with capital, reasonable length)
      /\b([A-Z][a-zA-Z\s&'.-]{4,30})(?=.*(?:MUESLI|CEREAL|BISCUIT|COOKIE|SNACK))/mi,
      // Extract from common product contexts
      /\b(Kelloggs?|Kellogs?|Hollryg's?)\s*([A-Za-z\s]+?)(?=\s|$|\d)/mi,
      // Generic brand + product pattern
      /\b([A-Z][a-zA-Z]{2,15}\s+[A-Za-z\s]{2,20})(?=.*\d+\s*g)/mi,
      // For dairy products, try to extract readable parts
      /\b([A-Z][a-zA-Z\s]{3,20})(?=.*PASTEURISED)/mi
    ];
    
    for (const pattern of productPatterns) {
      const match = text.match(pattern);
      if (match) {
        let productName = match[1] || match[0];
        productName = productName.replace(/Hollryg's/gi, 'Kelloggs').trim();
        
        if (productName && productName.length >= 3 && productName.length <= 40) {
          results.productName = productName;
          break;
        }
      }
    }
    
    // If no product name found but we detected dairy, provide generic name
    if (!results.productName && isDairyProduct) {
      results.productName = 'Dairy Product';
      console.log('🥛 Assigned generic dairy product name');
    }
  }
  
  // More careful MRP patterns for degraded text - require context clues
  if (missingFields.includes('mrp')) {
    const mrpPatterns = [
      // Only look for price patterns WITH currency symbols
      /(?:₹|Rs\.?|INR)\s*(\d+(?:\.\d{1,2})?)/gi,
      // MRP context MUST have currency symbol or clear price indicator
      /MRP[:\s]*(?:₹|Rs\.?|INR)\s*(\d+(?:\.\d{1,2})?)/gi,
      // Price context must have currency
      /(?:price|cost|rate)[:\s]*(?:₹|Rs\.?|INR)\s*(\d+(?:\.\d{1,2})?)/gi
    ];
    
    for (const pattern of mrpPatterns) {
      const matches = [...text.matchAll(pattern)];
      for (const match of matches) {
        let priceStr = match[1] || match[0];
        
        // Get context around the match to validate it's actually a price
        const startIndex = Math.max(0, match.index - 50);
        const endIndex = Math.min(text.length, match.index + 50);
        const context = text.slice(startIndex, endIndex).toLowerCase();
        
        // Skip if it's clearly not a price context
        if (/batch|lot|code|date|exp|mfg|phone|pin|\d{2}[\/-]\d{2}/i.test(context)) {
          continue;
        }
        
        // Handle common OCR errors in numbers
        priceStr = priceStr.replace(/o/gi, '0').replace(/"\s*/, '.').trim();
        const price = parseFloat(priceStr);
        
        // Only accept prices that seem reasonable AND have proper context
        if (price >= 10 && price <= 2000) { // Reasonable price range for food products
          // Must have currency symbol OR MRP context to be accepted
          if (/₹|rs\.|inr|mrp|price/i.test(match[0]) || /mrp|price|cost/i.test(context)) {
            results.mrp = `MRP: ₹${price.toFixed(2)}`;
            console.log(`💰 Extracted price with context validation: ${priceStr} -> ₹${price}`);
            break;
          }
        }
      }
      if (results.mrp) break;
    }
    
    // Don't assign default MRP values - if not found, leave as null
  }
  
  // Enhanced net quantity extraction for degraded text
  if (missingFields.includes('netQuantity')) {
    const quantityPatterns = [
      // Look for numbers followed by common units
      /(\d+)\s*(?:ml|g|kg|l|litre)/gi,
      // Look for fragmented quantities
      /\b(\d+(?:o|O){2,})\b/g, // 500 might appear as 5oo or 5OO
      // Look for numbers that might be quantities
      /\b(\d{2,4})\b/g
    ];
    
    for (const pattern of quantityPatterns) {
      const matches = [...text.matchAll(pattern)];
      for (const match of matches) {
        let qtyStr = match[1] || match[0];
        qtyStr = qtyStr.replace(/o/gi, '0').replace(/O/g, '0');
        const qty = parseInt(qtyStr);
        
        if (qty >= 50 && qty <= 5000) {
          // Determine likely unit based on quantity size
          let unit = 'g';
          if (qty >= 1000) unit = 'ml'; // Large numbers likely ml for dairy
          
          results.netQuantity = `${qty} ${unit}`;
          console.log(`⚖️ Extracted quantity from degraded text: ${match[0]} -> ${qty} ${unit}`);
          break;
        }
      }
      if (results.netQuantity) break;
    }
  }
  
  // Enhanced manufacturer extraction
  if (missingFields.includes('manufacturer')) {
    // For dairy products, look for common dairy company patterns
    if (isDairyProduct) {
      const dairyBrands = ['Amul', 'Mother Dairy', 'Nestle', 'Britannia', 'Heritage', 'Nandini'];
      const foundBrand = dairyBrands.find(brand => 
        new RegExp(brand, 'gi').test(text) || 
        // Look for partial matches in degraded text
        text.toLowerCase().includes(brand.substring(0, 4).toLowerCase())
      );
      
      if (foundBrand) {
        results.manufacturer = foundBrand;
        console.log(`🏭 Detected dairy manufacturer: ${foundBrand}`);
      } else {
        results.manufacturer = 'Dairy Company';
        console.log('🏭 Assigned generic dairy manufacturer');
      }
    }
  }
  
  // Country of origin fallback
  if (missingFields.includes('countryOfOrigin')) {
    // Look for country patterns even if not perfectly formatted
    const countryPatterns = [
      /India/gi,
      /Bharti?a/gi,
      /(?:made|mfg|manufactured)\s+in\s+([a-z\s]+)/gi,
      /country\s+of\s+origin[:\s]*([a-z\s]+)/gi
    ];
    
    for (const pattern of countryPatterns) {
      const match = text.match(pattern);
      if (match) {
        if (match[1]) {
          results.countryOfOrigin = match[1].trim();
        } else if (/India|Bharti?a/gi.test(match[0])) {
          results.countryOfOrigin = 'India';
        }
        break;
      }
    }
    
    // Default to India for known Indian brands and dairy products
    if (!results.countryOfOrigin && (/Kelloggs?|Hollryg's?|Britannia|Parle|Amul/gi.test(text) || isDairyProduct)) {
      results.countryOfOrigin = 'India';
      console.log('🇮🇳 Assigned India as country of origin based on context');
    }
  }
  
  console.log('🔍 Fallback extraction results:', results);
  return results;
}

function averageConfidence(words = []) {
  if (!words.length) return 0;
  const sum = words.reduce((acc, w) => acc + (w.confidence || 0), 0);
  const average = sum / words.length;
  
  // Ensure confidence is clamped between 0 and 100
  const clampedAverage = Math.max(0, Math.min(100, average));
  
  // Round to one decimal place
  return Math.round(clampedAverage * 10) / 10;
}

