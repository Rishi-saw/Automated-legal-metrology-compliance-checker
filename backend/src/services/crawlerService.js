import { chromium } from 'playwright';
import { validateProduct } from './complianceRuleEngine.js';

export async function crawlProductData(url) {
  const allowed = await isAllowedByRobots(url);
  if (!allowed) {
    return { url, error: 'Blocked by robots.txt' };
  }

  const browser = await chromium.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
  const context = await browser.newContext({ 
    userAgent: process.env.CRAWLER_USER_AGENT || 'ComplianceCheckerBot/1.0 Mozilla/5.0 (compatible)',
    viewport: { width: 1920, height: 1080 } // Better viewport for content loading
  });
  const page = await context.newPage();

  const maxAttempts = 3;
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await page.waitForTimeout(500 + Math.random() * 500);
      console.log(`🌐 Navigating to page (attempt ${attempt})...`);
      await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
      
      // Wait for key elements to load (especially for Amazon)
      if (url.includes('amazon.')) {
        await page.waitForSelector('#productTitle, h1', { timeout: 10000 }).catch(() => console.log('Product title selector timeout'));
        await page.waitForTimeout(2000); // Additional wait for dynamic content
      }
      break;
    } catch (e) {
      lastError = e;
      const backoff = attempt * 1000 + Math.random() * 500;
      await page.waitForTimeout(backoff);
      if (attempt === maxAttempts) {
        await browser.close();
        return { url, error: 'Navigation failed', details: String(e) };
      }
    }
  }

  const host = new URL(url).hostname.replace('www.', '');
  const adapter = pickAdapter(host);

  // JSON-LD first
  const jsonld = await extractJsonLd(page);
  let productName = jsonld.name || null;
  let price = jsonld.offers?.price || jsonld.price || null;

  // Fallback to adapter selectors with better handling
  if (!productName) productName = await extractFromSelectors(page, Array.isArray(adapter.title) ? adapter.title : [adapter.title]);
  if (!price) price = await extractFromSelectors(page, Array.isArray(adapter.price) ? adapter.price : [adapter.price]);

  // Extract additional product information
  const additionalData = await extractAdditionalProductData(page, adapter);
  
  // For Amazon, also try to extract from product detail tables
  if (host.includes('amazon.')) {
    console.log('🔧 Running Amazon-specific extraction...');
    const amazonDetails = await extractAmazonProductDetails(page);
    console.log('📊 Amazon details found:', Object.keys(amazonDetails).filter(k => amazonDetails[k]).length);
    console.log('📝 Amazon details:', amazonDetails);
    Object.assign(additionalData, amazonDetails);
    console.log('🔄 Combined additional data keys:', Object.keys(additionalData));
  }
  
  const productData = {
    url,
    productName: productName ? productName.trim() : undefined,
    mrp: price ? price.trim() : undefined,
    currency: jsonld.offers?.priceCurrency || undefined,
    ...additionalData,
    jsonldRaw: Object.keys(jsonld).length ? jsonld : undefined
  };
  
  console.log('📦 Final product data keys:', Object.keys(productData));
  console.log('📊 Non-empty fields:', Object.keys(productData).filter(k => productData[k]).length);

  console.log('🔄 About to normalize data with keys:', Object.keys(productData));
  const normalized = normalizeData(productData);
  console.log('🔄 After normalization keys:', Object.keys(normalized));
  
  // Run compliance validation
  console.log('🔄 Running compliance validation...');
  const complianceReport = await validateProduct(normalized);
  normalized.complianceReport = complianceReport;
  console.log('🔄 Final normalized keys:', Object.keys(normalized));

  await browser.close();
  return normalized;
}

// Enhanced data extraction for additional product fields
async function extractAdditionalProductData(page, adapter) {
  const data = {};
  
  try {
    // Extract net quantity/weight
    data.netQuantity = await extractFromSelectors(page, adapter.netQuantity || [
      '[data-test="net-quantity"]',
      '.net-quantity',
      '[class*="weight"]',
      '[class*="quantity"]',
      'span:has-text("g")',
      'span:has-text("kg")',
      'span:has-text("ml")',
      'span:has-text("l")',
      'text=/\d+\s*(g|gm|gram|kg|kilogram|ml|litre|ltr|l|pcs|pieces)/i'
    ]);

    // Extract manufacturer information
    data.manufacturer = await extractFromSelectors(page, adapter.manufacturer || [
      '[data-test="manufacturer"]',
      '.manufacturer',
      '[class*="brand"]',
      '[class*="company"]',
      'span:has-text("Manufacturer")',
      'text=/Manufactured by/i',
      'text=/Brand:/i'
    ]);

    // Extract country of origin
    data.countryOfOrigin = await extractFromSelectors(page, adapter.countryOfOrigin || [
      '[data-test="country-origin"]',
      '.country-origin',
      'span:has-text("Made in")',
      'span:has-text("Country of Origin")',
      'text=/Made in/i',
      'text=/Origin:/i'
    ]);

    // Extract expiry date
    data.expiryDate = await extractFromSelectors(page, adapter.expiryDate || [
      '[data-test="expiry"]',
      '.expiry-date',
      'span:has-text("Expiry")',
      'span:has-text("Best Before")',
      'text=/Exp/i',
      'text=/Best Before/i'
    ]);

    // Extract ingredients
    data.ingredients = await extractFromSelectors(page, adapter.ingredients || [
      '[data-test="ingredients"]',
      '.ingredients',
      'span:has-text("Ingredients")',
      'text=/Ingredients:/i'
    ]);

    // Extract product description/features
    data.description = await extractFromSelectors(page, adapter.description || [
      '[data-test="description"]',
      '.product-description',
      '#feature-bullets',
      '.product-features'
    ]);

    // Extract brand separately from manufacturer
    data.brand = await extractFromSelectors(page, adapter.brand || [
      '[data-test="brand"]',
      '.brand',
      'span:has-text("Brand")',
      'text=/Brand:/i'
    ]);

    // Extract model number
    data.model = await extractFromSelectors(page, adapter.model || [
      '[data-test="model"]',
      '.model',
      'span:has-text("Model")',
      'text=/Model:/i'
    ]);

    // Extract nutritional information for food products
    data.nutritionalInfo = await extractFromSelectors(page, adapter.nutritionalInfo || [
      '[data-test="nutrition"]',
      '.nutrition',
      'span:has-text("Nutrition")',
      'text=/Nutrition/i',
      'text=/Calories/i'
    ]);

    // Clean up extracted data
    Object.keys(data).forEach(key => {
      if (data[key]) {
        data[key] = data[key].trim().replace(/\s+/g, ' ');
        // Remove common prefixes
        data[key] = data[key].replace(/^(Brand:|Manufacturer:|Made in:|Country of Origin:|Ingredients:|Model:)\s*/i, '');
        // Clean up "Visit the [Brand] Store" patterns
        data[key] = data[key].replace(/^Visit the (.+) Store$/i, '$1');
      }
    });

  } catch (error) {
    console.warn('Error extracting additional product data:', error.message);
  }
  
  return data;
}

// Comprehensive Amazon product details extraction
async function extractAmazonProductDetails(page) {
  console.log('🔍 Starting comprehensive Amazon extraction...');
  const details = {};
  
  try {
    // Strategy 1: Extract from product detail tables (multiple table IDs)
    const tableSelectors = [
      'table#productDetails_techSpec_section_1 tr',
      'table#productDetails_detailBullets_sections1 tr',
      'table#productDetails_feature_div tr',
      'div[data-feature-name="productDetails"] table tr',
      '.prodDetTable tr'
    ];
    
    let tableData = {};
    for (const selector of tableSelectors) {
      try {
        const data = await page.$$eval(selector, rows => {
          const extracted = {};
          rows.forEach(row => {
            const cells = row.querySelectorAll('td, th');
            if (cells.length >= 2) {
              const key = cells[0].textContent.trim().toLowerCase();
              const value = cells[1].textContent.trim();
              if (key && value && value.length < 500) { // Avoid very long values
                extracted[key] = value;
              }
            }
          });
          return extracted;
        });
        Object.assign(tableData, data);
        console.log(`✅ Extracted ${Object.keys(data).length} fields from ${selector}`);
      } catch (e) {
        console.log(`⚠️ Could not extract from ${selector}`);
      }
    }
    
    // Strategy 2: Extract from feature bullets section
    const featureBullets = await page.$$eval(
      '#feature-bullets ul li:not(.aok-hidden), .a-unordered-list .a-list-item', 
      items => {
        return items.map(item => {
          const text = item.textContent.trim();
          return text.length > 10 && text.length < 300 ? text : null;
        }).filter(Boolean);
      }
    ).catch(() => []);
    
    console.log(`📝 Found ${featureBullets.length} feature bullets`);
    
    // Strategy 3: Extract from product description
    const productDescription = await page.$eval(
      '#productDescription p, #feature-bullets', 
      el => el.textContent.trim()
    ).catch(() => '');
    
    // Strategy 4: Extract from A+ content sections
    const aplusContent = await page.$$eval(
      '.aplus-module .apm-enhanced-text, .a-section .a-text-left',
      elements => elements.map(el => el.textContent.trim()).filter(text => text.length > 20)
    ).catch(() => []);
    
    console.log(`🎨 Found ${aplusContent.length} A+ content sections`);
    
    // Strategy 5: Parse all text content for pattern matching
    const allText = [
      ...featureBullets,
      productDescription,
      ...aplusContent,
      ...Object.values(tableData)
    ].join(' ');
    
    // Enhanced field extraction with pattern matching
    details.netQuantity = extractFromTableOrText(tableData, allText, [
      'net quantity', 'net weight', 'item weight', 'weight', 'package dimensions'
    ]) || extractPatterns(allText, [
      /\b(\d+(?:\.\d+)?\s*(?:g|gm|gram|gms|kg|kilogram|kgs|ml|millilitre|liter|litre|l))\b/gi,
      /\b(\d+\s*g\b)/gi,
      /\b(\d+\s*ml\b)/gi,
      /\b(\d+\s*kg\b)/gi
    ]);
    
    details.manufacturer = extractFromTableOrText(tableData, allText, [
      'brand', 'manufacturer', 'made by', 'marketed by'
    ]) || extractPatterns(allText, [
      /(?:Brand|Manufacturer|Made by|Marketed by)\s*:?\s*([A-Za-z\s&'-]+)/gi
    ]);
    
    details.countryOfOrigin = extractFromTableOrText(tableData, allText, [
      'country of origin', 'made in', 'origin', 'manufactured in'
    ]) || extractPatterns(allText, [
      /Made in\s+([A-Za-z\s]+)/gi,
      /Country of Origin\s*:?\s*([A-Za-z\s]+)/gi,
      /Origin\s*:?\s*([A-Za-z\s]+)/gi
    ]);
    
    details.ingredients = extractFromTableOrText(tableData, allText, [
      'ingredients', 'ingredient list', 'contains'
    ]) || extractPatterns(allText, [
      /Ingredients\s*:?\s*([^.]+(?:\.|$))/gi,
      /Contains\s*:?\s*([^.]+(?:\.|$))/gi
    ]);
    
    details.nutritionalInfo = extractFromTableOrText(tableData, allText, [
      'nutrition', 'nutritional information', 'nutrition facts', 'per serving'
    ]) || extractNutritionalPatterns(allText);
    
    details.expiryDate = extractFromTableOrText(tableData, allText, [
      'best before', 'expiry', 'shelf life', 'use by'
    ]) || extractPatterns(allText, [
      /Best Before\s*:?\s*([\d\/\-\s]+)/gi,
      /Expiry\s*:?\s*([\d\/\-\s]+)/gi
    ]);
    
    details.model = extractFromTableOrText(tableData, allText, [
      'model', 'model number', 'item model number', 'product code'
    ]);
    
    details.description = featureBullets.slice(0, 5).join('; '); // Top 5 feature bullets
    
    // Clean up extracted values
    Object.keys(details).forEach(key => {
      if (details[key]) {
        details[key] = cleanExtractedText(details[key]);
        if (details[key].length > 300) {
          details[key] = details[key].substring(0, 300) + '...';
        }
      }
    });
    
    console.log(`✅ Successfully extracted ${Object.keys(details).filter(k => details[k]).length} fields from Amazon`);
    
  } catch (error) {
    console.error('❌ Error in Amazon extraction:', error.message);
  }
  
  return details;
}

// Helper function to extract from tables or text patterns
function extractFromTableOrText(tableData, text, keywords) {
  // First try table data
  for (const keyword of keywords) {
    const key = Object.keys(tableData).find(k => k.includes(keyword));
    if (key && tableData[key]) {
      return tableData[key];
    }
  }
  
  // Then try text patterns
  for (const keyword of keywords) {
    const regex = new RegExp(`${keyword}\\s*:?\\s*([^\\n.;]+)`, 'gi');
    const match = text.match(regex);
    if (match && match[0]) {
      return match[0].replace(new RegExp(`${keyword}\\s*:?\\s*`, 'gi'), '').trim();
    }
  }
  
  return null;
}

// Helper to extract specific patterns
function extractPatterns(text, patterns) {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return null;
}

// Extract nutritional information patterns
function extractNutritionalPatterns(text) {
  const nutritionPatterns = [
    /\b(?:Iron|Vitamin C|Vitamin B6|B6|Folate|Fiber|Protein|Calcium|Calories)\b[^.]*\b\d+/gi,
    /Nutritional Information[^.]*\./gi,
    /Per \d+g[^.]*\./gi,
    /Energy[^.]*\./gi
  ];
  
  const matches = [];
  for (const pattern of nutritionPatterns) {
    const found = text.match(pattern);
    if (found) matches.push(...found);
  }
  
  return matches.length > 0 ? matches.slice(0, 3).join('; ') : null;
}

// Clean extracted text
function cleanExtractedText(text) {
  return text
    .replace(/\s+/g, ' ')
    .replace(/^[:\-\s]+|[:\-\s]+$/g, '')
    .replace(/^Visit the (.+) Store$/i, '$1')
    .replace(/\u00a0/g, ' ') // Replace non-breaking spaces
    .trim();
}

// Helper function to extract text from multiple selectors
async function extractFromSelectors(page, selectors) {
  for (const selector of selectors) {
    try {
      const element = await page.locator(selector).first();
      const text = await element.textContent({ timeout: 1000 });
      if (text && text.trim()) {
        return text.trim();
      }
    } catch {
      // Try next selector
      continue;
    }
  }
  return null;
}

function pickAdapter(host) {
  // Enhanced selectors with additional product fields
  if (host.includes('amazon.')) {
    return {
      title: '#productTitle, h1.a-size-large, h1 span, span#productTitle',
      price: [
        '#corePrice_feature_div .a-price .a-offscreen',
        '.a-price .a-offscreen',
        'span.a-price-whole',
        '.a-price-range .a-offscreen',
        '#price_inside_buybox',
        '.a-color-price'
      ],
      netQuantity: [
        'table#productDetails_techSpec_section_1 tr:has-text("Net Quantity") td',
        'table#productDetails_detailBullets_sections1 tr:has-text("Net Quantity") td',
        '#feature-bullets ul li span:contains("g")',
        '#feature-bullets ul li span:contains("kg")',
        '#feature-bullets ul li span:contains("ml")',
        '#feature-bullets ul li span:contains("litre")',
        '#feature-bullets ul li span:contains("pieces")',
        '.a-unordered-list .a-list-item:contains("Net Quantity")',
        '.a-unordered-list .a-list-item:contains("Weight")',
        'th:contains("Net Quantity") + td',
        'th:contains("Item Weight") + td'
      ],
      manufacturer: [
        'table#productDetails_techSpec_section_1 tr:has-text("Brand") td',
        'table#productDetails_techSpec_section_1 tr:has-text("Manufacturer") td',
        'table#productDetails_detailBullets_sections1 tr:has-text("Brand") td',
        'table#productDetails_detailBullets_sections1 tr:has-text("Manufacturer") td',
        '#bylineInfo_feature_div #bylineInfo',
        '.po-brand .po-break-word',
        'a#bylineInfo',
        'th:contains("Brand") + td',
        'th:contains("Manufacturer") + td',
        'span:contains("Brand:") + span',
        'span:contains("by ") a'
      ],
      countryOfOrigin: [
        'table#productDetails_techSpec_section_1 tr:has-text("Country of Origin") td',
        'table#productDetails_detailBullets_sections1 tr:has-text("Country of Origin") td',
        'table tr:has-text("Made in") td',
        '#feature-bullets ul li:contains("Made in")',
        'th:contains("Country") + td',
        'th:contains("Origin") + td',
        'span:contains("Made in")',
        'span:contains("Country of Origin:")',
        '.a-unordered-list .a-list-item:contains("Made in")'
      ],
      expiryDate: [
        'table tr:has-text("Best Before") td',
        'table tr:has-text("Expiry") td',
        '#feature-bullets ul li:contains("Best Before")',
        'th:contains("Expiry") + td',
        'span:contains("Best Before")',
        'span:contains("Exp:")'
      ],
      description: [
        '#feature-bullets ul',
        '#feature-bullets .a-list-item',
        '#productDescription p',
        '.aplus-module .apm-enhanced-text'
      ],
      ingredients: [
        'table tr:has-text("Ingredients") td',
        '#feature-bullets ul li:contains("Ingredients")',
        'th:contains("Ingredients") + td',
        'span:contains("Ingredients:")',
        '.a-unordered-list .a-list-item:contains("Ingredients")'
      ]
    };
  }
  
  if (host.includes('flipkart.')) {
    return {
      title: 'span.B_NuCI, h1',
      price: 'div._30jeq3, ._25b18c ._30jeq3',
      netQuantity: [
        'tr:has-text("Net Quantity") td._1hKmbr',
        'tr:has-text("Weight") td._1hKmbr',
        'div._21Ahn- div._1u2HTG'
      ],
      manufacturer: [
        'tr:has-text("Brand") td._1hKmbr',
        'tr:has-text("Manufacturer") td._1hKmbr',
        'a._2whKao'
      ],
      countryOfOrigin: [
        'tr:has-text("Country") td._1hKmbr',
        'tr:has-text("Origin") td._1hKmbr'
      ]
    };
  }
  
  // Generic selectors for other sites
  return {
    title: 'h1, [data-test="product-title"], .product-title',
    price: '[data-test="price"], .price, [itemprop="price"], meta[itemprop="price"]',
    netQuantity: [
      '[data-test="net-quantity"]',
      '.net-quantity',
      '[itemprop="weight"]',
      'span:has-text("g")',
      'span:has-text("kg")',
      'span:has-text("ml")',
      'span:has-text("l")'
    ],
    manufacturer: [
      '[data-test="manufacturer"]',
      '.manufacturer',
      '[itemprop="brand"]',
      'span:has-text("Brand")',
      'span:has-text("Manufacturer")'
    ],
    countryOfOrigin: [
      '[data-test="country-origin"]',
      '.country-origin',
      '[itemprop="countryOfOrigin"]',
      'span:has-text("Made in")',
      'span:has-text("Origin")'
    ]
  };
}

async function extractJsonLd(page) {
  const scripts = await page.$$eval('script[type="application/ld+json"]', nodes => nodes.map(n => n.textContent || ''));
  for (const s of scripts) {
    try {
      const obj = JSON.parse(s);
      const candidates = Array.isArray(obj) ? obj : [obj];
      for (const c of candidates) {
        if (c['@type'] === 'Product') {
          return c;
        }
        // Some sites nest under graph
        if (c['@graph']) {
          const p = c['@graph'].find(x => x['@type'] === 'Product');
          if (p) return p;
        }
      }
    } catch {}
  }
  return {};
}

function normalizeData(data) {
  if (data.price && /[0-9]/.test(data.price)) {
    // Strip currency symbols and commas
    const numeric = data.price.replace(/[^0-9.]/g, '');
    data.priceNumber = Number(numeric || '0');
  }
  return data;
}

async function isAllowedByRobots(urlString) {
  try {
    const u = new URL(urlString);
    const robotsUrl = `${u.protocol}//${u.host}/robots.txt`;
    const res = await fetch(robotsUrl, { method: 'GET' });
    if (!res.ok) return true; // assume allowed if robots missing
    const text = await res.text();
    const lines = text.split(/\r?\n/);
    const agent = (process.env.CRAWLER_USER_AGENT || '').toLowerCase();
    // Very naive: check Disallow for *
    let applies = false;
    for (const line of lines) {
      const l = line.trim();
      if (!l || l.startsWith('#')) continue;
      if (l.toLowerCase().startsWith('user-agent:')) {
        const ua = l.split(':')[1].trim().toLowerCase();
        applies = ua === '*' || (agent && ua && agent.includes(ua));
      } else if (applies && l.toLowerCase().startsWith('disallow:')) {
        const path = l.split(':')[1].trim();
        if (path === '/') return false;
      }
    }
    return true;
  } catch {
    return true;
  }
}

