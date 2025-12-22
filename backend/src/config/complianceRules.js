/**
 * Legal Metrology Compliance Rules Engine
 * Based on Legal Metrology Act 2009 and Legal Metrology Rules 2011
 */

export const COMPLIANCE_CATEGORIES = {
  MANDATORY_LABELING: 'mandatory_labeling',
  QUANTITY_DECLARATION: 'quantity_declaration', 
  PRICE_DECLARATION: 'price_declaration',
  ORIGIN_DECLARATION: 'origin_declaration',
  DATE_MARKING: 'date_marking',
  MANUFACTURER_INFO: 'manufacturer_info',
  QUALITY_STANDARDS: 'quality_standards'
};

export const RULE_PRIORITIES = {
  CRITICAL: 1,    // Legal requirement, immediate non-compliance
  HIGH: 2,        // Important regulatory requirement
  MEDIUM: 3,      // Good practice, potential issue
  LOW: 4          // Advisory, minor formatting
};

export const COMPLIANCE_RULES = {
  // Maximum Retail Price Rules
  MRP_MANDATORY: {
    id: 'MRP_001',
    category: COMPLIANCE_CATEGORIES.PRICE_DECLARATION,
    priority: RULE_PRIORITIES.CRITICAL,
    field: 'mrp',
    required: true,
    name: 'MRP Declaration Mandatory',
    description: 'Maximum Retail Price must be clearly displayed on all packaged commodities',
    legalReference: 'Legal Metrology Rules 2011, Rule 6',
    validationPattern: /₹?\s*\d+\.?\d*|Rs\.?\s*\d+\.?\d*|MRP\s*:?\s*₹?\s*\d+\.?\d*/i,
    errorMessage: 'MRP is mandatory and must be clearly visible. Format: MRP: ₹XX.XX',
    warningMessage: 'MRP format should follow standard notation (₹XX.XX)',
    validate: (value) => {
      if (!value || value.trim().length === 0) {
        return { isValid: false, level: 'error', message: 'MRP is mandatory on all packaged goods' };
      }
      
      const hasNumericValue = /\d+\.?\d*/.test(value);
      if (!hasNumericValue) {
        return { isValid: false, level: 'error', message: 'MRP must contain a numeric value' };
      }

      const hasCorrectFormat = /₹|Rs\.?|MRP/i.test(value);
      if (!hasCorrectFormat) {
        return { isValid: true, level: 'warning', message: 'MRP should be prefixed with ₹ or "MRP:"' };
      }

      return { isValid: true, level: 'success', message: 'MRP declaration is compliant' };
    }
  },

  MRP_INCLUSIVE_OF_TAXES: {
    id: 'MRP_002',
    category: COMPLIANCE_CATEGORIES.PRICE_DECLARATION,
    priority: RULE_PRIORITIES.HIGH,
    field: 'mrp',
    required: false,
    name: 'MRP Inclusive of All Taxes',
    description: 'MRP should indicate that it includes all taxes',
    legalReference: 'Legal Metrology Rules 2011, Rule 6(2)',
    validationPattern: /inclusive.*tax|incl.*tax|all.*tax.*inclusive/i,
    errorMessage: 'MRP should mention "Inclusive of all taxes"',
    validate: (value) => {
      if (!value) return { isValid: true, level: 'info', message: 'No MRP value to validate' };
      
      const hasTaxMention = /inclusive.*tax|incl.*tax|all.*tax.*inclusive/i.test(value);
      if (!hasTaxMention) {
        return { isValid: true, level: 'warning', message: 'Consider adding "Inclusive of all taxes" for clarity' };
      }
      
      return { isValid: true, level: 'success', message: 'Tax inclusion properly declared' };
    }
  },

  // Net Quantity Rules
  NET_QUANTITY_MANDATORY: {
    id: 'NQ_001',
    category: COMPLIANCE_CATEGORIES.QUANTITY_DECLARATION,
    priority: RULE_PRIORITIES.CRITICAL,
    field: 'netQuantity',
    required: true,
    name: 'Net Quantity Declaration Mandatory',
    description: 'Net quantity must be declared on all packaged commodities',
    legalReference: 'Legal Metrology Act 2009, Section 18',
    validationPattern: /\d+\.?\d*\s*(g|gm|gram|kg|kilogram|ml|litre|ltr|l|pcs|pieces|nos|number)s?\b/i,
    errorMessage: 'Net quantity is mandatory with proper unit (g, kg, ml, l, pcs)',
    validate: (value) => {
      if (!value || value.trim().length === 0) {
        return { isValid: false, level: 'error', message: 'Net quantity declaration is mandatory' };
      }

      const hasNumericValue = /\d+\.?\d*/.test(value);
      if (!hasNumericValue) {
        return { isValid: false, level: 'error', message: 'Net quantity must contain numeric value' };
      }

      const hasValidUnit = /g|gm|gram|kg|kilogram|ml|litre|ltr|l|pcs|pieces|nos|number/i.test(value);
      if (!hasValidUnit) {
        return { isValid: false, level: 'error', message: 'Net quantity must include valid unit (g, kg, ml, l, pcs)' };
      }

      return { isValid: true, level: 'success', message: 'Net quantity declaration is compliant' };
    }
  },

  NET_QUANTITY_FORMAT: {
    id: 'NQ_002', 
    category: COMPLIANCE_CATEGORIES.QUANTITY_DECLARATION,
    priority: RULE_PRIORITIES.HIGH,
    field: 'netQuantity',
    required: false,
    name: 'Net Quantity Format Standards',
    description: 'Net quantity should follow standard metric units and formatting',
    legalReference: 'Legal Metrology Rules 2011, Rule 8',
    validate: (value) => {
      if (!value) return { isValid: true, level: 'info', message: 'No net quantity to validate format' };

      // Check for non-standard units
      const nonStandardUnits = /ounce|oz|pound|lb|gallon|quart|pint/i.test(value);
      if (nonStandardUnits) {
        return { isValid: false, level: 'error', message: 'Only metric units are allowed (g, kg, ml, l)' };
      }

      // Check spacing between number and unit
      const properSpacing = /\d+\.?\d*\s+[a-z]/i.test(value);
      if (!properSpacing && /\d+[a-z]/i.test(value)) {
        return { isValid: true, level: 'warning', message: 'Consider adding space between number and unit' };
      }

      return { isValid: true, level: 'success', message: 'Net quantity format is proper' };
    }
  },

  // Country of Origin Rules
  COUNTRY_OF_ORIGIN_MANDATORY: {
    id: 'COO_001',
    category: COMPLIANCE_CATEGORIES.ORIGIN_DECLARATION,
    priority: RULE_PRIORITIES.CRITICAL,
    field: 'countryOfOrigin',
    required: true,
    name: 'Country of Origin Declaration',
    description: 'Country of origin must be declared on imported goods',
    legalReference: 'Legal Metrology Rules 2011, Rule 18',
    validationPattern: /made\s+in|origin|country|manufactured\s+in/i,
    errorMessage: 'Country of origin is mandatory for all imported goods',
    validate: (value) => {
      if (!value || value.trim().length === 0) {
        return { isValid: false, level: 'error', message: 'Country of origin declaration is mandatory' };
      }

      const hasCountryFormat = /made\s+in|origin|country|manufactured\s+in/i.test(value);
      if (!hasCountryFormat) {
        return { isValid: true, level: 'warning', message: 'Consider using standard format: "Made in [Country]"' };
      }

      return { isValid: true, level: 'success', message: 'Country of origin is properly declared' };
    }
  },

  // Manufacturer Information Rules
  MANUFACTURER_NAME_MANDATORY: {
    id: 'MFG_001',
    category: COMPLIANCE_CATEGORIES.MANUFACTURER_INFO,
    priority: RULE_PRIORITIES.CRITICAL,
    field: 'manufacturer',
    required: true,
    name: 'Manufacturer Name Declaration',
    description: 'Name and address of manufacturer must be provided',
    legalReference: 'Legal Metrology Rules 2011, Rule 19',
    errorMessage: 'Manufacturer name and address is mandatory',
    validate: (value) => {
      if (!value || value.trim().length === 0) {
        return { isValid: false, level: 'error', message: 'Manufacturer name and address is mandatory' };
      }

      if (value.length < 3) {
        return { isValid: false, level: 'error', message: 'Manufacturer information seems incomplete' };
      }

      return { isValid: true, level: 'success', message: 'Manufacturer information is provided' };
    }
  },

  // Expiry Date Rules
  EXPIRY_DATE_FORMAT: {
    id: 'EXP_001',
    category: COMPLIANCE_CATEGORIES.DATE_MARKING,
    priority: RULE_PRIORITIES.HIGH,
    field: 'expiryDate',
    required: false, // Not mandatory for all products
    name: 'Expiry Date Format',
    description: 'Expiry date should be in proper format when provided',
    legalReference: 'Food Safety and Standards Rules 2011',
    validationPattern: /exp|expiry|best\s+before|use\s+by/i,
    validate: (value) => {
      if (!value) return { isValid: true, level: 'info', message: 'No expiry date provided' };

      const hasDateFormat = /\d{2}[\/\-\.]\d{2}[\/\-\.]\d{2,4}|\d{2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(value);
      if (!hasDateFormat) {
        return { isValid: false, level: 'warning', message: 'Expiry date format should be DD/MM/YYYY or DD MMM YYYY' };
      }

      return { isValid: true, level: 'success', message: 'Expiry date format is acceptable' };
    }
  },

  // Product Name Rules
  PRODUCT_NAME_CLARITY: {
    id: 'PN_001',
    category: COMPLIANCE_CATEGORIES.MANDATORY_LABELING,
    priority: RULE_PRIORITIES.MEDIUM,
    field: 'productName',
    required: true,
    name: 'Product Name Clarity',
    description: 'Product name should be clear and not misleading',
    legalReference: 'Legal Metrology Rules 2011, Rule 17',
    errorMessage: 'Product name should be clear and descriptive',
    validate: (value) => {
      if (!value || value.trim().length === 0) {
        return { isValid: false, level: 'error', message: 'Product name is mandatory' };
      }

      if (value.length < 2) {
        return { isValid: false, level: 'error', message: 'Product name is too short to be descriptive' };
      }

      // Check for generic terms that might be unclear
      const vague = /^(product|item|goods|thing|food|snack)$/i.test(value.trim());
      if (vague) {
        return { isValid: true, level: 'warning', message: 'Product name should be more specific' };
      }
      
      // Check for field labels that got extracted as product names
      const isFieldLabel = /^(MRP|Net|Qty|Made|Mfg|Price|Rs|₹|Manufacturer)/i.test(value.trim());
      if (isFieldLabel) {
        return { isValid: false, level: 'error', message: 'Product name appears to be a field label, not a product name' };
      }

      return { isValid: true, level: 'success', message: 'Product name is appropriate' };
    }
  }
};

// Rule categories for systematic validation
export const RULE_CATEGORIES_INFO = {
  [COMPLIANCE_CATEGORIES.MANDATORY_LABELING]: {
    name: 'Mandatory Labeling',
    description: 'Essential labeling requirements for all products',
    color: '#dc2626' // Red for critical
  },
  [COMPLIANCE_CATEGORIES.QUANTITY_DECLARATION]: {
    name: 'Quantity Declaration',
    description: 'Net quantity and measurement requirements',
    color: '#ea580c' // Orange for high priority
  },
  [COMPLIANCE_CATEGORIES.PRICE_DECLARATION]: {
    name: 'Price Declaration',
    description: 'MRP and pricing information requirements',
    color: '#16a34a' // Green for financial
  },
  [COMPLIANCE_CATEGORIES.ORIGIN_DECLARATION]: {
    name: 'Origin Declaration',
    description: 'Country of origin and source information',
    color: '#059669' // Emerald green for origin (better readability)
  },
  [COMPLIANCE_CATEGORIES.DATE_MARKING]: {
    name: 'Date Marking',
    description: 'Manufacturing and expiry date requirements',
    color: '#7c3aed' // Purple for dates (keeping as is - looks good)
  },
  [COMPLIANCE_CATEGORIES.MANUFACTURER_INFO]: {
    name: 'Manufacturer Information',
    description: 'Manufacturer name and contact details',
    color: '#7c2d12' // Warm brown for manufacturer info (professional look)
  }
};

// Export rule validation functions
export function getAllRules() {
  return Object.values(COMPLIANCE_RULES);
}

export function getRulesByCategory(category) {
  return Object.values(COMPLIANCE_RULES).filter(rule => rule.category === category);
}

export function getRulesByPriority(priority) {
  return Object.values(COMPLIANCE_RULES).filter(rule => rule.priority === priority);
}

export function getCriticalRules() {
  return getRulesByPriority(RULE_PRIORITIES.CRITICAL);
}