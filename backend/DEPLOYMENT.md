# Deployment Guide

This guide covers deploying the Compliance Checker application to a production environment.

## Prerequisites

- Node.js >= 18.18
- PostgreSQL 16+
- Redis 7+
- Docker and Docker Compose (optional)
- AWS S3 bucket (for file storage)
- OpenAI API key (for AI features)

## Environment Setup

1. **Copy environment template**
```bash
cp .env.sample .env
```

2. **Configure environment variables**

Edit the `.env` file and update the following required values:

- `JWT_SECRET`: Generate a long random string
- `DATABASE_URL`: PostgreSQL connection string
- `REDIS_URL`: Redis connection string
- `AWS_ACCESS_KEY_ID`: AWS credentials
- `AWS_SECRET_ACCESS_KEY`: AWS credentials
- `AWS_S3_BUCKET`: Your S3 bucket name
- `OPENAI_API_KEY`: OpenAI API key

### Optional Configuration

- `SUPABASE_URL`: For Supabase integration (optional)
- `SUPABASE_ANON_KEY`: Supabase anonymous key
- `GOOGLE_APPLICATION_CREDENTIALS`: Path to Google Cloud credentials (if using Google Vision)

## Database Setup

### Option 1: Using Docker Compose (Recommended for Development)

```bash
docker-compose up -d
```

This starts PostgreSQL and Redis containers.

### Option 2: Manual Setup

Install and configure PostgreSQL and Redis manually.

## Backend Deployment

### 1. Install Dependencies

```bash
npm install
```

### 2. Run Database Migrations

```bash
npm run migrate:deploy
```

### 3. Seed Initial Data

```bash
npm run seed
npm run seed:rules
```

### 4. Start the Server

For production:
```bash
npm start
```

For development:
```bash
npm run dev
```

The backend server runs on port 4000 by default.

## Frontend Deployment

### 1. Install Dependencies

```bash
cd frontend
npm install
```

### 2. Build the Application

```bash
npm run build
```

### 3. Start the Production Server

```bash
npm start
```

The frontend runs on port 3000 by default.

## Production Deployment

### Using PM2 (Recommended)

1. Install PM2 globally
```bash
npm install -g pm2
```

2. Start backend with PM2
```bash
cd /path/to/project
pm2 start src/server.js --name compliance-backend
```

3. Start frontend with PM2
```bash
cd /path/to/project/frontend
pm2 start npm --name compliance-frontend -- start
```

4. Save PM2 configuration
```bash
pm2 save
pm2 startup
```

### Using Docker (Alternative)

Create a `Dockerfile` in the project root:

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run migrate:deploy

EXPOSE 4000

CMD ["npm", "start"]
```

Build and run:
```bash
docker build -t compliance-checker .
docker run -p 4000:4000 --env-file .env compliance-checker
```

## Environment Variables Reference

| Variable | Required | Description |
|----------|----------|------------|
| `NODE_ENV` | Yes | Set to `production` |
| `PORT` | No | Server port (default: 4000) |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Secret for JWT token signing |
| `JWT_EXPIRES_IN` | No | JWT expiration time (default: 7d) |
| `REDIS_URL` | Yes | Redis connection string |
| `AWS_REGION` | Yes | AWS region for S3 |
| `AWS_S3_BUCKET` | Yes | S3 bucket name |
| `AWS_ACCESS_KEY_ID` | Yes | AWS access key |
| `AWS_SECRET_ACCESS_KEY` | Yes | AWS secret key |
| `OPENAI_API_KEY` | Yes | OpenAI API key |
| `OCR_PROVIDER` | No | OCR provider: `tesseract` or `google` |
| `CRAWLER_USER_AGENT` | No | User agent for web crawler |

## Health Checks

The backend provides health check endpoints:

```bash
curl http://localhost:4000/health
```

## Security Considerations

1. **Never commit `.env` files**
2. **Use strong JWT secrets**
3. **Enable HTTPS in production**
4. **Configure CORS properly**
5. **Set up proper firewall rules**
6. **Use environment-specific secrets**

## Troubleshooting

### Database Connection Issues

- Verify PostgreSQL is running
- Check `DATABASE_URL` format
- Ensure database exists

### Redis Connection Issues

- Verify Redis is running
- Check `REDIS_URL` format
- Ensure Redis is accessible

### S3 Upload Issues

- Verify AWS credentials
- Check bucket permissions
- Ensure bucket exists

### OCR Issues

- Verify Tesseract.js is installed (bundled by default)
- For Google Vision: ensure credentials are configured

## Support

For issues or questions, please refer to:
- `README.md` - Project overview
- `COMPLIANCE_ENGINE_DOCUMENTATION.md` - Technical documentation
- `QUICK_START.md` - Quick start guide

