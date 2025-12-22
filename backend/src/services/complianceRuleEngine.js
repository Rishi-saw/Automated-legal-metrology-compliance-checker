/**
 * Advanced Compliance Rule Engine Service
 * Evaluates product data against Legal Metrology rules
 */

import { 
  COMPLIANCE_RULES, 
  COMPLIANCE_CATEGORIES, 
  RULE_PRIORITIES,
  RULE_CATEGORIES_INFO,
  getAllRules,
  getRulesByCategory,
  getCriticalRules
} from '../config/complianceRules.js';

export class ComplianceRuleEngine {
  constructor() {
    this.rules = getAllRules();
  }

  /**
   * Main validation function - evaluates all rules against extracted data
   * @param {Object} extractedData - Product data from OCR/crawler
   * @returns {Object} Comprehensive compliance report
   */
  async validateCompliance(extractedData) {
    const startTime = Date.now();
    
    try {
      const validationResults = await this.runAllValidations(extractedData);
      const complianceReport = this.generateComplianceReport(validationResults, extractedData);
      
      complianceReport.processingTime = Date.now() - startTime;
      return complianceReport;
      
    } catch (error) {
      return this.createErrorReport(error, extractedData);
    }
  }

  /**
   * Run all rule validations against the data
   * @param {Object} data - Extracted product data
   * @returns {Array} Array of validation results
   */
  async runAllValidations(data) {
    const results = [];
    
    for (const rule of this.rules) {
      try {
        const fieldValue = this.extractFieldValue(data, rule.field);
        const validationResult = await this.validateRule(rule, fieldValue);
        
        results.push({
          ruleId: rule.id,
          rule: rule,
          fieldValue: fieldValue,
          result: validationResult,
          timestamp: new Date()
        });
      } catch (error) {
        results.push({
          ruleId: rule.id,
          rule: rule,
          fieldValue: null,
          result: { 
            isValid: false, 
            level: 'error', 
            message: `Rule validation failed: ${error.message}` 
          },
          error: error.message,
          timestamp: new Date()
        });
      }
    }
    
    return results;
  }

  /**
   * Validate a single rule against a field value
   * @param {Object} rule - The rule definition
   * @param {*} value - The field value to validate
   * @returns {Object} Validation result
   */
  async validateRule(rule, value) {
    // If rule has custom validation function, use it
    if (rule.validate && typeof rule.validate === 'function') {
      return rule.validate(value);
    }
    
    // Otherwise, use pattern-based validation
    return this.validateByPattern(rule, value);
  }

  /**
   * Pattern-based validation for rules without custom validators
   * @param {Object} rule - Rule definition
   * @param {*} value - Value to validate
   * @returns {Object} Validation result
   */
  validateByPattern(rule, value) {
    // Check if field is required
    if (rule.required && (!value || String(value).trim().length === 0)) {
      return {
        isValid: false,
        level: 'error',
        message: rule.errorMessage || `${rule.name} is mandatory`
      };
    }

    // If not required and no value, that's OK
    if (!value && !rule.required) {
      return {
        isValid: true,
        level: 'info',
        message: `${rule.name} not provided (optional)`
      };
    }

    // Pattern validation if pattern exists
    if (rule.validationPattern && value) {
      const matches = rule.validationPattern.test(String(value));
      if (!matches) {
        return {
          isValid: false,
          level: rule.priority === RULE_PRIORITIES.CRITICAL ? 'error' : 'warning',
          message: rule.errorMessage || `${rule.name} format is invalid`
        };
      }
    }

    return {
      isValid: true,
      level: 'success',
      message: `${rule.name} is compliant`
    };
  }

  /**
   * Extract field value from data object using flexible key matching
   * @param {Object} data - Product data
   * @param {string} fieldName - Field name to extract
   * @returns {*} Field value or null
   */
  extractFieldValue(data, fieldName) {
    if (!data || typeof data !== 'object') return null;

    // Direct match
    if (data.hasOwnProperty(fieldName)) {
      return data[fieldName];
    }

    // Case-insensitive match
    const keys = Object.keys(data);
    const matchingKey = keys.find(key => key.toLowerCase() === fieldName.toLowerCase());
    if (matchingKey) {
      return data[matchingKey];
    }

    // Partial matches for common variations
    const fieldVariations = this.getFieldVariations(fieldName);
    for (const variation of fieldVariations) {
      const variationKey = keys.find(key => 
        key.toLowerCase().includes(variation.toLowerCase()) ||
        variation.toLowerCase().includes(key.toLowerCase())
      );
      if (variationKey) {
        return data[variationKey];
      }
    }

    return null;
  }

  /**
   * Get common variations of field names
   * @param {string} fieldName - Original field name
   * @returns {Array} Array of field name variations
   */
  getFieldVariations(fieldName) {
    const variations = {
      'mrp': ['maxRetailPrice', 'price', 'cost', 'amount', 'rate'],
      'netQuantity': ['quantity', 'weight', 'size', 'volume', 'content'],
      'manufacturer': ['mfg', 'brand', 'company', 'producer', 'maker'],
      'countryOfOrigin': ['origin', 'country', 'source', 'manufactured'],
      'expiryDate': ['expiry', 'expire', 'bestBefore', 'useBy', 'date'],
      'productName': ['name', 'title', 'product', 'item']
    };

    return variations[fieldName] || [fieldName];
  }

  /**
   * Generate comprehensive compliance report
   * @param {Array} validationResults - Results from all rule validations
   * @param {Object} originalData - Original extracted data
   * @returns {Object} Compliance report
   */
  generateComplianceReport(validationResults, originalData) {
    const errors = validationResults.filter(r => r.result.level === 'error');
    const warnings = validationResults.filter(r => r.result.level === 'warning');
    const successes = validationResults.filter(r => r.result.level === 'success');
    const criticalErrors = errors.filter(r => r.rule.priority === RULE_PRIORITIES.CRITICAL);

    const overallCompliance = errors.length === 0;
    const criticalCompliance = criticalErrors.length === 0;

    // Calculate compliance score (0-100)
    const totalRules = validationResults.length;
    const successfulRules = successes.length;
    const warningPenalty = warnings.length * 0.1; // Small penalty for warnings
    const complianceScore = Math.max(0, Math.round(((successfulRules - warningPenalty) / totalRules) * 100));

    // Group violations by category
    const violationsByCategory = this.groupViolationsByCategory(errors.concat(warnings));

    // Generate recommendations
    const recommendations = this.generateRecommendations(errors, warnings);

    return {
      // Overall compliance status
      isCompliant: overallCompliance,
      isCriticallyCompliant: criticalCompliance,
      complianceScore: complianceScore,
      
      // Detailed results
      totalRules: totalRules,
      passedRules: successes.length,
      failedRules: errors.length,
      warningRules: warnings.length,
      
      // Critical analysis
      criticalErrors: criticalErrors.length,
      hasCriticalIssues: criticalErrors.length > 0,
      
      // Violations and issues
      violations: this.formatViolations(errors),
      warnings: this.formatViolations(warnings),
      violationsByCategory: violationsByCategory,
      
      // Recommendations and guidance
      recommendations: recommendations,
      nextSteps: this.generateNextSteps(criticalErrors, errors, warnings),
      
      // Detailed results for analysis
      detailedResults: validationResults,
      
      // Metadata
      evaluatedFields: this.getEvaluatedFields(validationResults),
      missingCriticalFields: this.getMissingCriticalFields(validationResults),
      originalData: originalData,
      timestamp: new Date(),
      
      // Legal references
      applicableRegulations: this.getApplicableRegulations(validationResults)
    };
  }

  /**
   * Group violations by category for better organization
   */
  groupViolationsByCategory(violations) {
    const grouped = {};
    
    for (const violation of violations) {
      const category = violation.rule.category;
      if (!grouped[category]) {
        grouped[category] = {
          categoryInfo: RULE_CATEGORIES_INFO[category],
          violations: []
        };
      }
      grouped[category].violations.push(this.formatViolation(violation));
    }
    
    return grouped;
  }

  /**
   * Format violations for easy consumption
   */
  formatViolations(violations) {
    return violations.map(v => this.formatViolation(v));
  }

  /**
   * Format individual violation
   */
  formatViolation(violation) {
    const priorityLabels = {
      1: 'CRITICAL',
      2: 'HIGH', 
      3: 'MEDIUM',
      4: 'LOW'
    };

    const categoryNames = {
      'mandatory_labeling': 'Mandatory Labeling',
      'quantity_declaration': 'Quantity Declaration', 
      'price_declaration': 'Price Declaration',
      'origin_declaration': 'Origin Declaration',
      'date_marking': 'Date Marking',
      'manufacturer_info': 'Manufacturer Information',
      'quality_standards': 'Quality Standards'
    };

    return {
      ruleId: violation.rule.id,
      ruleName: violation.rule.name,
      category: violation.rule.category,
      categoryName: categoryNames[violation.rule.category] || violation.rule.category,
      priority: violation.rule.priority,
      priorityLabel: priorityLabels[violation.rule.priority] || 'UNKNOWN',
      field: violation.rule.field,
      fieldValue: violation.fieldValue,
      message: violation.result.message,
      level: violation.result.level,
      legalReference: violation.rule.legalReference,
      suggestion: this.getSuggestion(violation.rule, violation.fieldValue),
      
      // Enhanced display information
      displayTitle: `${priorityLabels[violation.rule.priority]} - ${violation.rule.name}`,
      displayMessage: this.getDisplayMessage(violation),
      actionRequired: this.getActionRequired(violation)
    };
  }

  /**
   * Get user-friendly display message
   */
  getDisplayMessage(violation) {
    const field = violation.rule.field;
    const value = violation.fieldValue;
    
    switch(violation.rule.id) {
      case 'MRP_001':
        return value ? 
          `MRP "${value}" format needs improvement for legal compliance` :
          'Maximum Retail Price (MRP) is missing - this is mandatory by law';
      
      case 'NQ_001':
        return value ?
          `Net quantity "${value}" format needs proper unit declaration` :
          'Net quantity declaration is missing - required on all packaged goods';
      
      case 'COO_001':
        return value ?
          `Country of origin "${value}" should use standard legal format` :
          'Country of origin declaration is missing - mandatory for transparency';
      
      case 'MFG_001':
        return value ?
          `Manufacturer details "${value}" may be incomplete` :
          'Manufacturer name and address information is missing';
      
      case 'PN_001':
        return value ?
          `Product name "${value}" should be more descriptive` :
          'Clear product name is required for consumer identification';
      
      default:
        return violation.result.message;
    }
  }

  /**
   * Get specific action required
   */
  getActionRequired(violation) {
    const actions = {
      'MRP_001': 'Add MRP with ₹ symbol and "Inclusive of all taxes" mention',
      'NQ_001': 'Add net quantity with proper metric unit (g, kg, ml, l)',
      'COO_001': 'Add "Made in [Country]" or "Country of Origin: [Country]"',
      'MFG_001': 'Add complete manufacturer name and address',
      'PN_001': 'Use specific, descriptive product name',
      'MRP_002': 'Add "(Inclusive of all taxes)" to MRP declaration',
      'NQ_002': 'Use standard metric units only',
      'EXP_001': 'Use standard date format (DD/MM/YYYY)'
    };

    return actions[violation.rule.id] || 'Address compliance requirement';
  }

  /**
   * Generate specific suggestions for fixing violations
   */
  getSuggestion(rule, currentValue) {
    const specificSuggestions = {
      'MRP_001': currentValue ? 
        `Current MRP format needs improvement. Use "MRP: ₹XX.XX (Inclusive of all taxes)"` :
        'Add Maximum Retail Price clearly visible on package: "MRP: ₹XX.XX"',
      
      'MRP_002': 'Add "(Inclusive of all taxes)" after the MRP value',
      
      'NQ_001': currentValue ?
        `Current quantity "${currentValue}" needs proper unit. Use format: "Net Qty: 500 g"` :
        'Add net quantity declaration with proper unit (e.g., "Net Qty: 500 g", "Net Wt: 1 kg")',
      
      'NQ_002': `Quantity format "${currentValue}" should use metric units only (g, kg, ml, l, pcs)`,
      
      'COO_001': currentValue ?
        `Current origin "${currentValue}" should use standard format: "Made in India"` :
        'Add country of origin declaration: "Made in [Country Name]" or "Country of Origin: [Country]"',
      
      'MFG_001': currentValue ?
        `Manufacturer information "${currentValue}" may be incomplete. Include full name and address` :
        'Add complete manufacturer details: Company name, address with PIN code',
      
      'EXP_001': currentValue ?
        `Expiry date "${currentValue}" format unclear. Use DD/MM/YYYY or "Best Before: DD MMM YYYY"` :
        'Add expiry/best before date in clear format: DD/MM/YYYY',
      
      'PN_001': currentValue ?
        `Product name "${currentValue}" needs to be more descriptive and specific` :
        'Add clear, descriptive product name (avoid generic terms like "Product" or "Food")'
    };

    return specificSuggestions[rule.id] || 
           `${rule.name}: ${rule.description}. ${rule.errorMessage || 'Please ensure compliance with legal requirements.'}`;
  }

  /**
   * Generate actionable recommendations
   */
  generateRecommendations(errors, warnings) {
    const recommendations = [];

    if (errors.length > 0) {
      // Group errors by field to provide specific recommendations
      const errorsByField = {};
      errors.forEach(error => {
        const field = error.rule.field;
        if (!errorsByField[field]) errorsByField[field] = [];
        errorsByField[field].push(error);
      });

      // Create specific recommendations for each field
      Object.keys(errorsByField).forEach(field => {
        const fieldErrors = errorsByField[field];
        const primaryError = fieldErrors[0]; // Take the first/most critical
        
        recommendations.push({
          type: 'critical',
          title: `Missing: ${this.getFieldDisplayName(field)}`,
          description: primaryError.result.message,
          action: this.getActionRequired(primaryError),
          field: field,
          ruleId: primaryError.rule.id,
          legalReference: primaryError.rule.legalReference,
          priority: 1
        });
      });
    }

    if (warnings.length > 0) {
      // Group warnings similarly
      const warningsByField = {};
      warnings.forEach(warning => {
        const field = warning.rule.field;
        if (!warningsByField[field]) warningsByField[field] = [];
        warningsByField[field].push(warning);
      });

      Object.keys(warningsByField).forEach(field => {
        const fieldWarnings = warningsByField[field];
        const primaryWarning = fieldWarnings[0];
        
        recommendations.push({
          type: 'improvement',
          title: `Improve: ${this.getFieldDisplayName(field)}`,
          description: primaryWarning.result.message,
          action: this.getActionRequired(primaryWarning),
          field: field,
          ruleId: primaryWarning.rule.id,
          legalReference: primaryWarning.rule.legalReference,
          priority: 2
        });
      });
    }

    if (errors.length === 0 && warnings.length === 0) {
      recommendations.push({
        type: 'success',
        title: '✓ Full Legal Compliance Achieved',
        description: 'Product labeling meets all Legal Metrology Act 2009 requirements',
        action: 'Continue monitoring for regulatory updates and maintain current standards',
        priority: 3
      });
    }

    return recommendations;
  }

  /**
   * Get user-friendly field display names
   */
  getFieldDisplayName(field) {
    const displayNames = {
      'mrp': 'Maximum Retail Price (MRP)',
      'netQuantity': 'Net Quantity Declaration',
      'countryOfOrigin': 'Country of Origin',
      'manufacturer': 'Manufacturer Information',
      'productName': 'Product Name',
      'expiryDate': 'Expiry Date'
    };
    
    return displayNames[field] || field;
  }

  /**
   * Generate next steps for compliance
   */
  generateNextSteps(criticalErrors, errors, warnings) {
    const steps = [];

    if (criticalErrors.length > 0) {
      steps.push({
        step: 1,
        action: 'Address Critical Issues',
        description: 'Fix mandatory labeling requirements immediately',
        urgency: 'high'
      });
    }

    if (errors.length > criticalErrors.length) {
      steps.push({
        step: steps.length + 1,
        action: 'Fix Regulatory Requirements',
        description: 'Address remaining compliance issues',
        urgency: 'medium'
      });
    }

    if (warnings.length > 0) {
      steps.push({
        step: steps.length + 1,
        action: 'Improve Label Quality',
        description: 'Enhance formatting and clarity',
        urgency: 'low'
      });
    }

    if (steps.length === 0) {
      steps.push({
        step: 1,
        action: 'Monitor Compliance',
        description: 'Continue monitoring for regulatory changes',
        urgency: 'low'
      });
    }

    return steps;
  }

  /**
   * Get all evaluated fields
   */
  getEvaluatedFields(results) {
    return [...new Set(results.map(r => r.rule.field))];
  }

  /**
   * Get missing critical fields
   */
  getMissingCriticalFields(results) {
    return results
      .filter(r => r.rule.priority === RULE_PRIORITIES.CRITICAL && 
                  r.result.level === 'error' && 
                  r.rule.required)
      .map(r => ({
        field: r.rule.field,
        ruleName: r.rule.name,
        message: r.result.message
      }));
  }

  /**
   * Get applicable regulations for this validation
   */
  getApplicableRegulations(results) {
    const references = [...new Set(results
      .map(r => r.rule.legalReference)
      .filter(ref => ref))];
    
    return references.map(ref => ({
      reference: ref,
      url: this.getRegulationUrl(ref)
    }));
  }

  /**
   * Get URL for regulation reference (could be enhanced with actual links)
   */
  getRegulationUrl(reference) {
    // This could be enhanced to provide actual URLs to regulations
    if (reference.includes('Legal Metrology Act 2009')) {
      return 'https://legislative.gov.in/sites/default/files/A2009-01.pdf';
    }
    if (reference.includes('Legal Metrology Rules 2011')) {
      return 'https://consumeraffairs.nic.in/sites/default/files/file-uploads/lm-rules/LMRules.pdf';
    }
    return null;
  }

  /**
   * Create error report when validation fails
   */
  createErrorReport(error, originalData) {
    return {
      isCompliant: false,
      isCriticallyCompliant: false,
      complianceScore: 0,
      error: true,
      errorMessage: error.message,
      violations: [{
        ruleId: 'SYSTEM_ERROR',
        ruleName: 'System Validation Error',
        message: `Compliance validation failed: ${error.message}`,
        level: 'error'
      }],
      originalData: originalData,
      timestamp: new Date()
    };
  }

  /**
   * Get compliance summary for quick overview
   */
  getComplianceSummary(report) {
    return {
      status: report.isCompliant ? 'COMPLIANT' : 'NON_COMPLIANT',
      score: report.complianceScore,
      criticalIssues: report.criticalErrors,
      totalViolations: report.failedRules,
      warnings: report.warningRules
    };
  }
}

// Export singleton instance
export const complianceEngine = new ComplianceRuleEngine();

// Export specific validation functions for individual use
export async function validateProduct(productData) {
  return await complianceEngine.validateCompliance(productData);
}

export function getCriticalViolations(validationReport) {
  return validationReport.violations.filter(v => v.priority === RULE_PRIORITIES.CRITICAL);
}

export function getComplianceLevel(score) {
  if (score >= 95) return { level: 'EXCELLENT', color: '#16a34a' };
  if (score >= 85) return { level: 'GOOD', color: '#65a30d' };
  if (score >= 70) return { level: 'ACCEPTABLE', color: '#ca8a04' };
  if (score >= 50) return { level: 'NEEDS_IMPROVEMENT', color: '#ea580c' };
  return { level: 'POOR', color: '#dc2626' };
}