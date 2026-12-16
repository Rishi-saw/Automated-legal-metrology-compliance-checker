# 📏 ScanSure – Automated Legal Metrology Compliance Checker

**An AI-powered product label analysis and legal metrology compliance checking platform.**

ScanSure is a web-based application designed to automate the process of checking product labels against applicable Legal Metrology requirements in India. It uses Optical Character Recognition (OCR), automated data extraction, and a rule-based compliance engine to identify missing, incorrect, or potentially non-compliant product declarations.

The platform aims to simplify product label verification, reduce manual inspection efforts, and provide understandable compliance reports with recommendations for improvement.

---

## 📌 Table of Contents

1. Project Overview
2. Problem Statement
3. Objectives
4. Key Features
5. System Architecture
6. Technology Stack
7. Compliance Parameters
8. Application Workflow
9. Project Structure
10. Installation and Setup
11. Environment Configuration
12. API Documentation
13. Database Design
14. Security and Data Handling
15. Limitations
16. Future Enhancements
17. References
18. Author

---

## 1. Project Overview

Legal Metrology is concerned with standards of weights, measurements, packaged commodities, and declarations made on product labels. In India, packaged commodities must comply with applicable requirements under the Legal Metrology Act, 2009, and the Legal Metrology (Packaged Commodities) Rules, 2011, including subsequent amendments.

Checking product labels manually can be time-consuming and difficult, especially when dealing with a large number of products.

ScanSure addresses this problem through an automated workflow:

- Accepts product label images for analysis.
- Extracts text using OCR technology.
- Identifies important product information.
- Evaluates extracted information against configured compliance rules.
- Generates compliance scores and identifies potential violations.
- Provides recommendations to improve product label compliance.

The system combines web technologies, OCR, database management, and automated rule evaluation into a single platform.

## 2. Problem Statement

Product labels contain important information such as:

- Maximum Retail Price (MRP).
- Net quantity.
- Manufacturer or packer details.
- Country of origin.
- Manufacturing and expiry information.

Incorrect, incomplete, or missing declarations can create regulatory compliance issues and affect consumer awareness.

Traditional manual verification requires time and human effort. It can also lead to inconsistent results.

**The objective of ScanSure is to develop an automated system that assists in identifying potential legal metrology compliance issues through image processing, text extraction, and rule-based validation.**

## 3. Project Objectives

1. Automate the extraction of information from product labels.
2. Reduce manual effort in product label verification.
3. Identify missing and potentially incorrect declarations.
4. Implement a configurable rule-based compliance engine.
5. Generate compliance scores and violation reports.
6. Provide recommendations for improving product labels.
7. Maintain a structured database for users and compliance information.
8. Provide a modular architecture that can be extended with additional rules and AI capabilities.

## 4. Key Features

### 4.1 Optical Character Recognition (OCR)

- Extracts text from uploaded product label images.
- Uses Tesseract.js for OCR processing.
- Supports image preprocessing using Sharp.
- Provides extracted text and confidence information.

### 4.2 Product Information Extraction

The system identifies important product information, including:

- Product name.
- MRP.
- Net quantity.
- Manufacturer information.
- Country of origin.
- Expiry or best-before date.

### 4.3 Automated Compliance Rule Engine

The rule engine evaluates extracted product information against configured compliance requirements.

It can identify:

- Missing mandatory information.
- Incorrect declaration formats.
- Invalid or suspicious values.
- Potential labeling violations.
- Areas requiring further verification.

### 4.4 Compliance Scoring

The system generates a compliance score based on the configured validation rules and their evaluation results.

The report can include:

- Overall compliance score.
- Compliance status.
- Total rules evaluated.
- Passed and failed rules.
- Violations and warnings.
- Recommendations.

### 4.5 Website Analysis

The backend includes a crawler module designed to analyze product information obtained from URLs.

### 4.6 User Authentication

- User registration and login.
- Password hashing using bcrypt.
- JWT-based authentication.
- Protected API routes.

### 4.7 Database Management

PostgreSQL and Prisma are used to manage structured application data, including users, compliance results, rules, evaluations, and reports.

### 4.8 AI-Assisted Processing

Optional integrations include OpenAI and Google Cloud Vision for enhanced extraction and analysis workflows.

### 4.9 Cloud Storage

AWS S3 integration is available for storing uploaded product images.

---

## 5. System Architecture

The application follows a modular client-server architecture.

### Architecture Components

**1. Presentation Layer**
- Web-based user interface.
- Product image upload.
- Compliance result visualization.
- User interaction.

**2. Backend Layer**
- Express.js REST API.
- Authentication and authorization.
- OCR processing.
- Product information extraction.
- Compliance rule evaluation.
- Crawler and AI services.

**3. Database Layer**
- PostgreSQL database.
- Prisma ORM.
- User and compliance data management.
- Rule and evaluation storage.

**4. External Services**
- Tesseract.js.
- OpenAI API (optional).
- Google Cloud Vision (optional).
- AWS S3 (optional).

### Application Workflow

1. User uploads a product label image.
2. The backend receives the image.
3. OCR extracts text from the image.
4. The extracted text is processed to identify product information.
5. The compliance engine evaluates the extracted information.
6. The system identifies potential violations.
7. A compliance report is generated.
8. The frontend displays the results and recommendations.

---

## 6. Technology Stack

| Component | Technology |
|---|---|
| Frontend | Next.js, React |
| Programming Language | JavaScript, TypeScript |
| Styling | Tailwind CSS |
| Backend | Node.js |
| Backend Framework | Express.js |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT |
| Password Security | bcryptjs |
| OCR | Tesseract.js |
| Image Processing | Sharp |
| Web Crawling | Playwright |
| AI Integration | OpenAI API |
| Alternative OCR | Google Cloud Vision |
| Cloud Storage | AWS S3 |
| API Security | Helmet, CORS, Express Rate Limit |
| Version Control | Git and GitHub |
| Deployment Target | Vercel |

*Optional integrations require their respective credentials and configuration.*

---

## 7. Compliance Parameters

The compliance engine focuses on important packaged commodity declarations.

| Parameter | Purpose |
|---|---|
| Product Name | Identifies the product |
| MRP | Checks maximum retail price declaration |
| Net Quantity | Checks quantity and measurement units |
| Manufacturer Details | Checks manufacturer or packer information |
| Country of Origin | Checks origin declaration |
| Expiry / Best Before | Checks applicable date declarations |

The system also supports configurable compliance rules through its rule management module.

**Important:** Actual legal applicability depends on the product category, applicable exemptions, current regulations, and amendments. The generated report is an automated preliminary assessment, not an official legal certification.

---

## 8. Application Workflow

**Input:** Product label image or supported product URL.

**Processing:**

- Image upload and validation.
- OCR-based text extraction.
- Product information identification.
- Rule-based validation.
- Compliance scoring.

**Output:**

- Extracted product information.
- Compliance score.
- Compliance status.
- Identified violations.
- Recommendations for improvement.

---

## 9. Project Structure

The repository is organized into separate frontend and backend modules.

```text
Automated-legal-metrology-compliance-checker/
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── public/
│   └── package.json
│
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   │
│   ├── src/
│   │   ├── middleware/
│   │   ├── scripts/
│   │   ├── services/
│   │   ├── setup/
│   │   └── web/
│   │       ├── authRoutes.js
│   │       ├── ocrRoutes.js
│   │       ├── crawlerRoutes.js
│   │       ├── resultsRoutes.js
│   │       ├── aiRoutes.js
│   │       └── ruleManagementRoutes.js
│   │
│   ├── package.json
│   ├── .env.sample
│   └── vercel.json
│
├── README.md
└── .gitignore
```

---

## 10. Installation and Setup

### Prerequisites

Install the following:

- Node.js 18.18 or later.
- npm.
- Git.
- PostgreSQL database (local or hosted).
- VS Code or another code editor.

### Step 1: Clone the Repository

```bash
git clone https://github.com/Rishi-saw/Automated-legal-metrology-compliance-checker.git

cd Automated-legal-metrology-compliance-checker
```

### Step 2: Install Backend Dependencies

```bash
cd backend
npm install
```

### Step 3: Configure Environment Variables

Create a `.env` file inside the backend directory.

```env
NODE_ENV=development
PORT=4003

DATABASE_URL="your_postgresql_connection_string"
DIRECT_URL="your_direct_postgresql_connection_string"

JWT_SECRET="your_secure_secret"
JWT_EXPIRES_IN="your_expiry_value"

OCR_PROVIDER=tesseract

ENABLE_AI_EXTRACTION=false
```

Add other optional environment variables only when the corresponding integrations are enabled.

Never commit `.env` files or expose database credentials.

### Step 4: Generate Prisma Client

```bash
npx prisma generate
```

### Step 5: Apply Database Migrations

For an existing PostgreSQL migration history:

```bash
npx prisma migrate deploy
```

### Step 6: Seed Application Data

The project provides the following seed scripts:

```bash
npm run seed
npm run seed:rules
```

These initialize application users and compliance rules according to the configured seed scripts.

### Step 7: Start the Backend

```bash
npm run dev
```

The backend runs locally at:

```text
http://localhost:4003
```

Health-check endpoint:

```text
http://localhost:4003/health
```

### Step 8: Start the Frontend

Open a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Configure the frontend API base URL to point to the backend server.

---

## 11. API Documentation

The backend exposes REST API routes through Express.

| Endpoint | Method | Purpose |
|---|---|---|
| `/health` | GET | Backend health check |
| `/api` | GET | API root |
| `/api/auth` | Multiple | Authentication |
| `/api/ocr/analyze` | POST | Product label image analysis |
| `/api/ocr/demo` | POST | OCR demonstration |
| `/api/crawler` | Multiple | Product URL analysis |
| `/api/results` | Multiple | Results management |
| `/api/ai` | Multiple | AI-related operations |
| `/api/compliance` | Multiple | Compliance rule management |

The exact request formats, authentication requirements, and available methods are defined in the respective route files.

### Example: Health Check

**Request**

```http
GET /health
```

**Response**

```json
{
  "ok": true
}
```

### Example: OCR Analysis

**Request**

```http
POST /api/ocr/analyze
Content-Type: multipart/form-data
```

Form field:

```text
file: product-label-image.jpg
```

The response includes extracted product information and a compliance summary when available.

---

## 12. Database Design

The application uses PostgreSQL with Prisma ORM.

Important database models include:

| Model | Responsibility |
|---|---|
| User | User account information |
| ComplianceResult | Stores compliance analysis results |
| ComplianceField | Stores extracted and evaluated fields |
| AnalysisHistory | Tracks user analysis activities |
| ComplianceRule | Stores configurable validation rules |
| RuleViolation | Records identified violations |
| RuleEvaluation | Stores rule evaluation results |
| ComplianceCategory | Organizes compliance rule categories |
| ComplianceReport | Stores final compliance reports |

The schema uses relational associations to connect users, analysis results, rules, evaluations, and reports.

---

## 13. Security and Data Handling

The backend incorporates several security and application management mechanisms:

- JWT-based authentication.
- Password hashing with bcryptjs.
- Helmet security middleware.
- CORS configuration.
- Express rate limiting.
- Request validation using Celebrate.
- Environment-based secret management.
- PostgreSQL database integration.

Uploaded files are processed using temporary storage. Permanent cloud storage can be configured through AWS S3.

---

## 14. Limitations

The current implementation has certain limitations:

1. OCR accuracy depends on image quality, lighting, text clarity, and label orientation.
2. Extracted information may require manual verification.
3. Compliance results depend on the completeness and accuracy of configured rules.
4. Some external integrations require API credentials.
5. Website crawling may be affected by website restrictions and dynamic content.
6. Automated results should not be treated as official legal approval or certification.
7. Cloud deployment requires additional configuration for OCR binaries, image processing, and external services.

---

## 15. Future Enhancements

The project can be extended with the following improvements:

- Improved OCR accuracy using advanced vision models.
- Support for additional Indian languages.
- More comprehensive and regularly updated legal rule databases.
- Product-category-specific compliance validation.
- Batch processing of multiple product labels.
- Downloadable PDF compliance reports.
- Improved AI-assisted product information extraction.
- Advanced analytics and compliance dashboards.
- Integration with additional e-commerce platforms.
- Audit trails and compliance history.
- Production-grade deployment and monitoring.

---

## 16. References

1. [Legal Metrology Act, 2009 – Government of India](https://legislative.gov.in/sites/default/files/A2009-01.pdf)
2. [Legal Metrology (Packaged Commodities) Rules, 2011 – Department of Consumer Affairs](https://consumeraffairs.nic.in/)
3. [Prisma Documentation](https://www.prisma.io/docs)
4. [Node.js Documentation](https://nodejs.org/docs/latest/api/)
5. [Express.js Documentation](https://expressjs.com/)
6. [Tesseract.js Documentation](https://tesseract.projectnaptha.com/)
7. [PostgreSQL Documentation](https://www.postgresql.org/docs/)
8. [Vercel Documentation](https://vercel.com/docs)

---

## 17. Author

**Developed by:** Rishi Saw

**Project:** ScanSure – Automated Legal Metrology Compliance Checker

**GitHub Repository:**  
https://github.com/Rishi-saw/Automated-legal-metrology-compliance-checker

---

## 18. Project Disclaimer

ScanSure is an academic and technical project intended to assist with preliminary product label compliance assessment. It does not replace professional legal advice, regulatory inspection, or official certification. All compliance decisions should be verified against the latest applicable laws, rules, amendments, and official notifications.

---

⭐ If you find this project interesting, consider exploring the repository and its implementation.
