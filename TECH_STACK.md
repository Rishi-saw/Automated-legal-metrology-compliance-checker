# 📚 **Compliance Checker - Complete Tech Stack**

## 🏗️ **Architecture Overview**
**Full-Stack Web Application** with AI-powered OCR and Legal Compliance Checking

---

## 🖥️ **Backend Stack**

### **Core Framework**
- **Node.js** `>=18.18` - Runtime environment
- **Express.js** `^4.19.2` - Web application framework
- **ES Modules** - Modern JavaScript module system

### **Database & ORM**
- **SQLite** - Primary database (development)
- **PostgreSQL** `16-alpine` - Production database (Docker)
- **Prisma ORM** `^5.18.0` - Database toolkit and query builder
- **Redis** `7-alpine` - Caching and session storage

### **AI & Machine Learning**
- **Tesseract.js** `^5.1.0` - OCR (Optical Character Recognition)
- **Google Cloud Vision API** `^4.3.3` - Advanced OCR service
- **OpenAI API** `^4.58.1` - GPT-4 for intelligent text extraction
- **Sharp** `^0.33.5` - Image processing and optimization

### **Web Automation**
- **Playwright** `^1.47.2` - Browser automation for web scraping

### **Security & Authentication**
- **bcryptjs** `^2.4.3` - Password hashing
- **jsonwebtoken** `^9.0.2` - JWT token authentication
- **Helmet** `^7.1.0` - Security headers
- **express-rate-limit** `^7.4.0` - Rate limiting
- **CORS** `^2.8.5` - Cross-origin resource sharing

### **File & Cloud Storage**
- **AWS S3 SDK** `^3.654.0` - Cloud file storage
- **Multer** `^1.4.5-lts.1` - File upload handling
- **mime-types** `^2.1.35` - MIME type detection

### **Validation & Logging**
- **Celebrate** `^15.0.3` - Request validation (Joi wrapper)
- **Pino** `^9.4.0` - High-performance logging
- **pino-pretty** `^11.2.2` - Pretty logging for development
- **Morgan** `^1.10.0` - HTTP request logger

### **Utilities**
- **dotenv** `^16.4.5` - Environment variable management
- **node-fetch** `^3.3.2` - HTTP client
- **form-data** `^4.0.4` - Form data handling
- **ioredis** `^5.4.1` - Redis client

---

## 🎨 **Frontend Stack**

### **Framework & Runtime**
- **Next.js** `14.2.16` - React-based full-stack framework
- **React** `^18` - UI library
- **React DOM** `^18` - React rendering
- **TypeScript** `^5` - Type-safe JavaScript

### **Styling & UI Components**
- **Tailwind CSS** `^4.1.9` - Utility-first CSS framework
- **PostCSS** `^8.5` - CSS post-processor
- **tailwindcss-animate** `^1.0.7` - Animation utilities
- **tw-animate-css** `1.3.3` - Additional animations

### **UI Component Library**
**Radix UI Primitives** (Complete set):
- `@radix-ui/react-accordion` `1.2.2`
- `@radix-ui/react-alert-dialog` `1.1.4`
- `@radix-ui/react-avatar` `1.1.2`
- `@radix-ui/react-checkbox` `1.1.3`
- `@radix-ui/react-dialog` `1.1.4`
- `@radix-ui/react-dropdown-menu` `2.1.4`
- `@radix-ui/react-select` `2.1.4`
- `@radix-ui/react-tabs` `1.1.2`
- `@radix-ui/react-toast` `1.2.4`
- And 15+ more Radix components

### **Forms & Validation**
- **React Hook Form** `^7.60.0` - Form state management
- **@hookform/resolvers** `^3.10.0` - Form validation resolvers
- **Zod** `3.25.67` - Schema validation

### **Charts & Data Visualization**
- **Recharts** `2.15.4` - Composable charting library

### **UI Enhancement Libraries**
- **Lucide React** `^0.454.0` - Icon library
- **class-variance-authority** `^0.7.1` - CSS variant management
- **clsx** `^2.1.1` - Conditional CSS classes
- **tailwind-merge** `^2.5.5` - Tailwind class merging
- **cmdk** `1.0.4` - Command palette component
- **vaul** `^0.9.9` - Drawer component
- **sonner** `^1.7.4` - Toast notifications

### **Utilities & Enhancements**
- **next-themes** `^0.4.6` - Theme switching
- **date-fns** `4.1.0` - Date manipulation
- **react-day-picker** `9.8.0` - Date picker
- **react-dropzone** `latest` - File drag & drop
- **embla-carousel-react** `8.5.1` - Carousel component
- **react-resizable-panels** `^2.1.7` - Resizable layouts
- **input-otp** `1.4.1` - OTP input component

### **Fonts & Analytics**
- **Geist** `latest` - Modern font family
- **@vercel/analytics** `latest` - Web analytics

---

## 🐳 **DevOps & Infrastructure**

### **Containerization**
- **Docker** - Containerization platform
- **Docker Compose** `v3.9` - Multi-container orchestration

### **Container Images**
- **PostgreSQL** `16-alpine` - Production database
- **Redis** `7-alpine` - Caching layer

### **Development Tools**
- **Nodemon** `^3.1.4` - Development auto-reload
- **Prisma CLI** `^5.18.0` - Database management

---

## ⚖️ **Legal & Compliance**

### **Regulatory Framework**
- **Legal Metrology Act 2009** - Indian compliance law
- **Legal Metrology Rules 2011** - Implementation rules
- **Food Safety Standards** - Additional regulations

### **Compliance Categories**
- **Mandatory Labeling** - Essential product information
- **Quantity Declaration** - Net weight/volume requirements  
- **Price Declaration** - MRP and pricing rules
- **Origin Declaration** - Country of origin requirements
- **Date Marking** - Manufacturing/expiry dates
- **Manufacturer Information** - Company details

---

## 🔧 **Development Environment**

### **Package Managers**
- **npm** - Node.js package management
- **Node.js** `>=18.18` - Minimum runtime version

### **Database Management**
- **Prisma Migrate** - Database migrations
- **Prisma Studio** - Database GUI (available)
- **Database Seeding** - Initial data population

### **Environment Configuration**
- **Development**: SQLite + local services
- **Production**: PostgreSQL + Redis (Docker)
- **Environment Variables**: `.env` configuration

---

## 🚀 **Key Features Powered by Tech Stack**

### **AI-Powered OCR Pipeline**
1. **Image Upload** → Multer + Sharp
2. **OCR Processing** → Tesseract.js + Google Vision
3. **Text Enhancement** → OpenAI GPT-4
4. **Data Extraction** → Custom algorithms

### **Compliance Engine**
1. **Rule Evaluation** → Prisma + Custom logic
2. **Legal Validation** → Pattern matching + AI
3. **Violation Detection** → Multi-tier rule system
4. **Report Generation** → Structured compliance reports

### **Web Scraping & Analysis**
1. **Browser Automation** → Playwright
2. **Content Extraction** → Custom parsers
3. **Data Processing** → Node.js streams

### **Modern UI/UX**
1. **Responsive Design** → Tailwind CSS
2. **Interactive Components** → Radix UI
3. **Real-time Updates** → React state management
4. **Professional Themes** → Custom design system

---

## 📊 **Performance & Scalability**

### **Caching Strategy**
- **Redis** for session and API caching
- **Sharp** for optimized image processing
- **Next.js** built-in caching

### **Database Optimization**
- **Prisma** query optimization
- **Database indexing** on critical fields
- **Connection pooling** for production

### **Security Measures**
- **JWT authentication** with secure tokens
- **bcrypt hashing** for passwords
- **Helmet.js** security headers
- **Rate limiting** for API protection
- **Input validation** with Celebrate/Joi

---

## 🎯 **Project Scale**
- **Backend Dependencies**: 22 production packages
- **Frontend Dependencies**: 45+ UI/UX packages  
- **Development Tools**: 5 dev dependencies
- **Docker Services**: 2 containerized services
- **Database Models**: 11 Prisma models
- **API Routes**: 15+ endpoint groups

This tech stack represents a **modern, scalable, and AI-powered** compliance checking system built with industry best practices and cutting-edge technologies.