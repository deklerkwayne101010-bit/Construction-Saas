# Performance Optimization Guide

This guide provides comprehensive performance optimization recommendations for the Construction SaaS application.

## 🚀 Quick Wins (Immediate Impact)

### 1. Database Optimizations

#### Query Optimization
```sql
-- Add these indexes for better performance
CREATE INDEX CONCURRENTLY idx_inspections_project_status ON inspections(project_id, status);
CREATE INDEX CONCURRENTLY idx_estimates_client_status ON estimates(client_id, status);
CREATE INDEX CONCURRENTLY idx_tasks_schedule_priority ON tasks(schedule_id, priority);
CREATE INDEX CONCURRENTLY idx_invoices_due_date ON invoices(due_date);
```

#### Connection Pooling
```javascript
// lib/prisma.ts - Optimize connection pooling
export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
});

// For production, use connection pooling
if (process.env.NODE_ENV === 'production') {
  globalThis.prisma = prisma;
}
```

### 2. API Optimizations

#### Response Compression
```javascript
// next.config.ts
const nextConfig = {
  compress: true,
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-icons'],
  },
};

export default nextConfig;
```

#### Caching Strategy
```javascript
// lib/cache.ts
import { LRUCache } from 'lru-cache';

export const cache = new LRUCache({
  max: 500,
  ttl: 1000 * 60 * 5, // 5 minutes
});

// API route caching
export async function getCachedData(key: string, fetcher: () => Promise<any>) {
  const cached = cache.get(key);
  if (cached) return cached;

  const data = await fetcher();
  cache.set(key, data);
  return data;
}
```

### 3. Frontend Optimizations

#### Image Optimization
```javascript
// components/OptimizedImage.tsx
import Image from 'next/image';
import { useState } from 'react';

export default function OptimizedImage({ src, alt, ...props }) {
  const [isLoading, setIsLoading] = useState(true);

  return (
    <div className="relative">
      {isLoading && <div className="absolute inset-0 bg-gray-200 animate-pulse" />}
      <Image
        src={src}
        alt={alt}
        {...props}
        onLoad={() => setIsLoading(false)}
        placeholder="blur"
        blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ..."
      />
    </div>
  );
}
```

#### Bundle Splitting
```javascript
// Dynamic imports for heavy components
const HeavyComponent = dynamic(() => import('../components/HeavyComponent'), {
  loading: () => <div>Loading...</div>,
  ssr: false,
});
```

## 🔧 Advanced Optimizations

### 1. Database Performance

#### Query Optimization Techniques
```sql
-- Use EXPLAIN ANALYZE to identify slow queries
EXPLAIN ANALYZE SELECT * FROM inspections WHERE project_id = $1;

-- Optimize with proper indexing
CREATE INDEX idx_inspections_composite ON inspections(project_id, status, created_at DESC);

-- Use partial indexes for common filters
CREATE INDEX idx_active_projects ON projects(status) WHERE status = 'ACTIVE';
```

#### Connection Optimization
```javascript
// lib/prisma-optimized.ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['query'],
    datasources: {
      db: {
        url: process.env.DATABASE_URL,
      },
    },
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
```

### 2. Caching Strategies

#### Redis Implementation
```javascript
// lib/redis.ts
import { Redis } from 'ioredis';

export const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

// Cache wrapper
export async function cached<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl: number = 300
): Promise<T> {
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  const data = await fetcher();
  await redis.setex(key, ttl, JSON.stringify(data));
  return data;
}
```

#### API Response Caching
```javascript
// pages/api/companies.ts
import { cached } from '../../lib/redis';

export default async function handler(req, res) {
  const data = await cached('companies', async () => {
    return prisma.company.findMany({
      include: {
        users: true,
        projects: true,
      },
    });
  });

  res.status(200).json(data);
}
```

### 3. Frontend Performance

#### Code Splitting Strategy
```javascript
// lib/dynamic-imports.ts
import dynamic from 'next/dynamic';

// Lazy load heavy components
export const InspectionForm = dynamic(() => import('../components/InspectionForm'), {
  loading: () => <div>Loading inspection form...</div>,
});

export const EstimateGenerator = dynamic(() => import('../components/EstimateGenerator'), {
  loading: () => <div>Generating estimate...</div>,
  ssr: false, // Disable SSR for heavy components
});
```

#### Service Worker for Caching
```javascript
// public/sw.js
const CACHE_NAME = 'construction-saas-v1';
const STATIC_CACHE = 'static-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return cache.addAll([
        '/',
        '/manifest.json',
        '/offline.html',
      ]);
    })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});
```

### 4. Image and Asset Optimization

#### WebP Conversion
```javascript
// lib/image-optimization.ts
import sharp from 'sharp';

export async function optimizeImage(buffer: Buffer, quality: number = 80) {
  return sharp(buffer)
    .webp({ quality })
    .toBuffer();
}
```

#### Lazy Loading Images
```javascript
// components/LazyImage.tsx
import { useState, useRef, useEffect } from 'react';

export default function LazyImage({ src, alt, ...props }) {
  const [isIntersecting, setIsIntersecting] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsIntersecting(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="min-h-[200px]">
      {isIntersecting ? (
        <img src={src} alt={alt} {...props} />
      ) : (
        <div className="bg-gray-200 animate-pulse w-full h-full" />
      )}
    </div>
  );
}
```

## 📊 Monitoring and Metrics

### Performance Monitoring
```javascript
// lib/performance.ts
export function measurePerformance(name: string, fn: () => Promise<any>) {
  const start = performance.now();
  return fn().finally(() => {
    const end = performance.now();
    console.log(`${name} took ${end - start} milliseconds`);
  });
}

// Web Vitals tracking
export function trackWebVitals() {
  if (typeof window !== 'undefined') {
    import('web-vitals').then(({ getCLS, getFID, getFCP, getLCP, getTTFB }) => {
      getCLS(console.log);
      getFID(console.log);
      getFCP(console.log);
      getLCP(console.log);
      getTTFB(console.log);
    });
  }
}
```

### Database Monitoring
```sql
-- Query performance monitoring
SELECT
  query,
  calls,
  total_time,
  mean_time,
  rows
FROM pg_stat_statements
ORDER BY total_time DESC
LIMIT 10;

-- Index usage analysis
SELECT
  schemaname,
  tablename,
  attname,
  n_distinct,
  correlation
FROM pg_stats
WHERE schemaname = 'public'
ORDER BY n_distinct DESC;
```

## 🚀 Production Optimizations

### Build Optimizations
```javascript
// next.config.js
module.exports = {
  swcMinify: true,
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  experimental: {
    optimizeCss: true,
    scrollRestoration: true,
  },
  images: {
    formats: ['image/webp', 'image/avif'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
};
```

### CDN Configuration
```javascript
// lib/cdn.ts
export function getCDNUrl(path: string) {
  const CDN_BASE = process.env.CDN_URL || '';
  return CDN_BASE ? `${CDN_BASE}${path}` : path;
}
```

## 🔍 Performance Checklist

### Database
- [ ] All queries use appropriate indexes
- [ ] Connection pooling is configured
- [ ] Database queries are optimized
- [ ] Caching is implemented for read-heavy operations

### API
- [ ] Response compression is enabled
- [ ] API responses are paginated
- [ ] Rate limiting is implemented
- [ ] Caching headers are set appropriately

### Frontend
- [ ] Images are optimized and lazy loaded
- [ ] Bundle size is minimized
- [ ] Code splitting is implemented
- [ ] Service worker is configured

### Infrastructure
- [ ] CDN is configured for static assets
- [ ] SSL/TLS is properly configured
- [ ] Monitoring and alerting is set up
- [ ] Backup strategy is implemented

## 📈 Performance Benchmarks

### Target Metrics
- **First Contentful Paint (FCP)**: < 1.5 seconds
- **Largest Contentful Paint (LCP)**: < 2.5 seconds
- **First Input Delay (FID)**: < 100 milliseconds
- **Cumulative Layout Shift (CLS)**: < 0.1
- **API Response Time**: < 200 milliseconds
- **Database Query Time**: < 50 milliseconds

### Monitoring Tools
- **Lighthouse**: Automated performance audits
- **WebPageTest**: Real user monitoring
- **Sentry**: Error tracking and performance monitoring
- **DataDog/New Relic**: Application performance monitoring

## 🎯 Action Plan

### Phase 1: Quick Wins (Week 1)
1. Add database indexes
2. Implement response compression
3. Optimize images
4. Set up basic caching

### Phase 2: Advanced Optimizations (Week 2-3)
1. Implement Redis caching
2. Code splitting and lazy loading
3. Service worker implementation
4. Database query optimization

### Phase 3: Monitoring & Maintenance (Ongoing)
1. Set up performance monitoring
2. Regular performance audits
3. Continuous optimization
4. User experience improvements

## 📚 Additional Resources

- [Next.js Performance Documentation](https://nextjs.org/docs/advanced-features/measuring-performance)
- [Prisma Performance Guide](https://www.prisma.io/docs/guides/performance-and-optimization)
- [Web Vitals](https://web.dev/vitals/)
- [PageSpeed Insights](https://pagespeed.web.dev/)

Remember: Performance optimization is an ongoing process. Regularly monitor your application and adjust strategies based on real user data and performance metrics.