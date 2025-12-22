# 🚀 Quick Start Guide - Enhanced Compliance Rule Engine

## 🎯 What You've Built

You now have a **production-ready compliance rule engine** that:

- ✅ **Validates products** against Legal Metrology Act 2009
- ✅ **Extracts data** from images (OCR) and websites (crawling) 
- ✅ **Scores compliance** with detailed violation reporting
- ✅ **Provides recommendations** with legal references
- ✅ **Tracks analytics** and generates insights
- ✅ **Exports data** in multiple formats

## ⚡ Getting Started (2 minutes)

### 1. Setup Database & Rules
```bash
# Complete setup - migrate database, seed users, and load compliance rules
npm run setup
```

### 2. Start the Server
```bash
# Start development server
npm run dev
```
🌐 **Server runs on**: http://localhost:4000

### 3. Test the API
```bash
# Health check
curl http://localhost:4000/health

# Get compliance rules
curl -H "Authorization: Bearer <token>" http://localhost:4000/api/compliance/rules
```

## 🧪 Test the Rule Engine

### Test 1: Perfect Product (100% Compliance)
```bash
curl -X POST http://localhost:4000/api/compliance/validate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "productData": {
      "productName": "Premium Biscuits", 
      "mrp": "MRP: ₹50.00 (Inclusive of all taxes)",
      "netQuantity": "200g",
      "manufacturer": "ABC Food Industries Pvt Ltd",
      "countryOfOrigin": "Made in India",
      "expiryDate": "Best Before: 15/12/2024"
    }
  }'
```

**Expected Result**: 
- Score: 100% 
- Status: COMPLIANT
- Violations: 0

### Test 2: Non-Compliant Product (Multiple Issues)
```bash
curl -X POST http://localhost:4000/api/compliance/validate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "productData": {
      "productName": "Product",
      "mrp": null,
      "netQuantity": "some amount",
      "manufacturer": null,
      "countryOfOrigin": null
    }
  }'
```

**Expected Result**: 
- Score: ~20% 
- Status: NON_COMPLIANT
- Violations: 4+ critical issues

## 📊 Key API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/ocr/analyze` | POST | Upload image for OCR analysis |
| `/api/crawler/analyze` | POST | Crawl product URL |
| `/api/compliance/validate` | POST | Validate product data |
| `/api/compliance/rules` | GET | Get all compliance rules |
| `/api/compliance/analytics` | GET | Get compliance analytics |
| `/api/compliance/export` | GET | Export data (CSV/JSON) |

## 🔧 Configuration

### Essential Environment Variables
```env
# Database
DATABASE_URL="file:./dev.db"

# OCR Provider (tesseract is included, google requires credentials)
OCR_PROVIDER=tesseract

# AI Features (optional, for enhanced summaries)
OPENAI_API_KEY=your_key_here

# Security
JWT_SECRET=your_long_random_secret
```

## 📈 What the Rule Engine Validates

### ✅ Critical Requirements (Legal Metrology)
1. **MRP Declaration** - Maximum retail price must be clearly displayed
2. **Net Quantity** - Weight/quantity with proper units (g, kg, ml, l)
3. **Country of Origin** - "Made in [Country]" declaration
4. **Manufacturer Info** - Company name and address
5. **Product Name** - Clear, non-misleading product name

### ⚠️ Quality Checks
1. **MRP Tax Inclusion** - Should mention "Inclusive of all taxes"
2. **Net Quantity Format** - Proper spacing and standard units
3. **Expiry Date Format** - Standard date formats when provided

## 🎪 Demo Scenarios

### Scenario 1: E-commerce Compliance Check
```bash
# Check Amazon product
curl -X POST http://localhost:4000/api/crawler/analyze \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"url": "https://amazon.in/product-url"}'
```

### Scenario 2: Product Label OCR
```bash
# Upload product image
curl -X POST http://localhost:4000/api/ocr/analyze \
  -H "Authorization: Bearer <token>" \
  -F "file=@product-label.jpg"
```

### Scenario 3: Get Analytics
```bash
# Get 30-day compliance analytics
curl -H "Authorization: Bearer <token>" \
  "http://localhost:4000/api/compliance/analytics?timeRange=30"
```

## 🏆 Advanced Features

### 1. Rule Categories
- **mandatory_labeling**: Essential product information
- **price_declaration**: MRP and pricing requirements  
- **quantity_declaration**: Net quantity standards
- **origin_declaration**: Country of origin requirements
- **manufacturer_info**: Manufacturer details
- **date_marking**: Expiry date formats

### 2. Compliance Scoring
- **EXCELLENT** (95-100%): Full compliance
- **GOOD** (85-94%): Minor improvements needed
- **ACCEPTABLE** (70-84%): Some issues to address
- **NEEDS_IMPROVEMENT** (50-69%): Multiple problems
- **POOR** (0-49%): Major compliance issues

### 3. Smart Field Extraction
The engine intelligently finds fields using:
- Direct matching: `mrp` → `mrp`  
- Case variations: `MRP` → `mrp`
- Field aliases: `price`, `cost` → `mrp`
- Pattern matching: Text containing "₹" → `mrp`

## 🛠️ Troubleshooting

### Database Issues
```bash
# Reset database
rm -f prisma/dev.db
npm run setup
```

### Port Already in Use
```bash
# Kill process on port 4000
npx kill-port 4000
npm run dev
```

### Missing Rules
```bash
# Re-seed rules
npm run seed:rules
```

## 📚 Next Steps

1. **Frontend Integration**: Update UI to show detailed compliance reports
2. **Custom Rules**: Add industry-specific validation rules
3. **Batch Processing**: Process multiple products simultaneously
4. **ML Enhancement**: Train models on validation history
5. **Reporting**: Generate PDF compliance certificates

## 🔗 Resources

- **Full Documentation**: `COMPLIANCE_ENGINE_DOCUMENTATION.md`
- **Legal References**: 
  - [Legal Metrology Act 2009](https://legislative.gov.in/sites/default/files/A2009-01.pdf)
  - [Legal Metrology Rules 2011](https://consumeraffairs.nic.in/sites/default/files/file-uploads/lm-rules/LMRules.pdf)

---

**🎉 You're Ready to Go!** Your compliance rule engine is production-ready with comprehensive validation, analytics, and reporting capabilities.