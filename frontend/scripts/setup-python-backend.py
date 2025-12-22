"""
Python Backend Setup for Compliance Checker
This script demonstrates the Python components needed for the compliance checker.
In production, this would be a separate Flask/FastAPI service.
"""

import cv2
import pytesseract
import requests
from bs4 import BeautifulSoup
import re
from typing import Dict, List, Tuple
import json

class ComplianceChecker:
    def __init__(self):
        self.legal_metrology_rules = {
            'mrp_pattern': r'₹\s*\d+(?:,\d+)*(?:\.\d{2})?',
            'net_quantity_pattern': r'\d+(?:\.\d+)?\s*(?:kg|g|ml|l|pieces?|pcs?)',
            'required_fields': ['mrp', 'net_quantity', 'manufacturer', 'country_of_origin']
        }
    
    def process_image_ocr(self, image_path: str) -> Dict:
        """
        Process image using OpenCV and Tesseract OCR
        """
        try:
            # Load and preprocess image
            image = cv2.imread(image_path)
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            
            # Apply image preprocessing for better OCR
            denoised = cv2.fastNlMeansDenoising(gray)
            thresh = cv2.threshold(denoised, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1]
            
            # Extract text using Tesseract
            text = pytesseract.image_to_string(thresh, config='--psm 6')
            
            # Extract fields using regex patterns
            fields = self.extract_fields_from_text(text)
            
            # Validate compliance
            violations = self.validate_compliance(fields, text)
            
            return {
                'success': True,
                'fields': fields,
                'violations': violations,
                'confidence': self.calculate_confidence(fields),
                'status': 'compliant' if not violations else 'non-compliant'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e)
            }
    
    def crawl_ecommerce_url(self, url: str) -> Dict:
        """
        Crawl e-commerce URL and extract product information
        """
        try:
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
            
            response = requests.get(url, headers=headers, timeout=10)
            response.raise_for_status()
            
            soup = BeautifulSoup(response.content, 'html.parser')
            
            # Extract product information based on common e-commerce patterns
            fields = self.extract_ecommerce_fields(soup, url)
            
            # Validate compliance
            violations = self.validate_ecommerce_compliance(fields, soup)
            
            return {
                'success': True,
                'fields': fields,
                'violations': violations,
                'confidence': self.calculate_confidence(fields),
                'status': 'compliant' if not violations else 'non-compliant'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e)
            }
    
    def extract_fields_from_text(self, text: str) -> Dict[str, str]:
        """Extract mandatory fields from OCR text"""
        fields = {}
        
        # Extract MRP
        mrp_match = re.search(self.legal_metrology_rules['mrp_pattern'], text, re.IGNORECASE)
        if mrp_match:
            fields['mrp'] = mrp_match.group()
        
        # Extract net quantity
        qty_match = re.search(self.legal_metrology_rules['net_quantity_pattern'], text, re.IGNORECASE)
        if qty_match:
            fields['netQuantity'] = qty_match.group()
        
        # Extract manufacturer (simplified pattern)
        mfg_patterns = [r'(?:mfg|manufactured)\s*by[:\s]*([^\n]+)', r'manufacturer[:\s]*([^\n]+)']
        for pattern in mfg_patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                fields['manufacturer'] = match.group(1).strip()
                break
        
        # Extract country of origin
        country_match = re.search(r'(?:made in|country of origin)[:\s]*([^\n]+)', text, re.IGNORECASE)
        if country_match:
            fields['countryOfOrigin'] = country_match.group(1).strip()
        
        return fields
    
    def extract_ecommerce_fields(self, soup: BeautifulSoup, url: str) -> Dict[str, str]:
        """Extract fields from e-commerce page HTML"""
        fields = {}
        
        # Common selectors for different platforms
        selectors = {
            'amazon': {
                'mrp': ['.a-price-whole', '.a-price .a-offscreen'],
                'title': ['#productTitle', '.product-title'],
                'manufacturer': ['.po-brand .po-break-word', '.brand']
            },
            'flipkart': {
                'mrp': ['._30jeq3', '._1_WHN1'],
                'title': ['.B_NuCI', '.product-title'],
                'manufacturer': ['._2aK_gu']
            }
        }
        
        # Determine platform and extract accordingly
        platform = self.detect_platform(url)
        if platform in selectors:
            for field, css_selectors in selectors[platform].items():
                for selector in css_selectors:
                    element = soup.select_one(selector)
                    if element:
                        fields[field] = element.get_text(strip=True)
                        break
        
        return fields
    
    def validate_compliance(self, fields: Dict[str, str], text: str) -> List[str]:
        """Validate extracted fields against Legal Metrology Rules"""
        violations = []
        
        # Check for required fields
        for field in self.legal_metrology_rules['required_fields']:
            if field not in fields or not fields[field]:
                violations.append(f"Missing {field.replace('_', ' ')} declaration")
        
        # Validate MRP format
        if 'mrp' in fields:
            if not re.match(self.legal_metrology_rules['mrp_pattern'], fields['mrp']):
                violations.append("MRP format does not comply with Legal Metrology Rules")
        
        # Check for prominent display requirements
        if 'net_quantity' in fields:
            # In real implementation, check font size and positioning
            pass
        
        return violations
    
    def validate_ecommerce_compliance(self, fields: Dict[str, str], soup: BeautifulSoup) -> List[str]:
        """Validate e-commerce page compliance"""
        violations = []
        
        # Check if mandatory information is prominently displayed
        required_info = ['mrp', 'netQuantity', 'manufacturer', 'countryOfOrigin']
        
        for info in required_info:
            if info not in fields:
                violations.append(f"{info.replace('_', ' ').title()} not found on product page")
        
        return violations
    
    def calculate_confidence(self, fields: Dict[str, str]) -> float:
        """Calculate confidence score based on extracted fields"""
        total_fields = len(self.legal_metrology_rules['required_fields'])
        extracted_fields = len([f for f in fields.values() if f])
        return (extracted_fields / total_fields) * 100
    
    def detect_platform(self, url: str) -> str:
        """Detect e-commerce platform from URL"""
        if 'amazon' in url.lower():
            return 'amazon'
        elif 'flipkart' in url.lower():
            return 'flipkart'
        elif 'myntra' in url.lower():
            return 'myntra'
        elif 'snapdeal' in url.lower():
            return 'snapdeal'
        return 'generic'

# Example usage
if __name__ == "__main__":
    checker = ComplianceChecker()
    
    # Example OCR processing
    # result = checker.process_image_ocr("product_image.jpg")
    # print(json.dumps(result, indent=2))
    
    # Example web crawling
    # result = checker.crawl_ecommerce_url("https://example-ecommerce.com/product/123")
    # print(json.dumps(result, indent=2))
    
    print("Python backend components ready for integration")
