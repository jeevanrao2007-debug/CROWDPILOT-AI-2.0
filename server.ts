import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import compression from "compression";
import { stadiumRouter } from "./server/app/api/stadiumRouter.js";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 8080);
  const isProduction = process.env.NODE_ENV === "production";
  const HOST = process.env.HOST || (isProduction ? "0.0.0.0" : "127.0.0.1");

  // ---------------------------------------------------------------------------
  // Security Hardening
  // ---------------------------------------------------------------------------

  // Disable server fingerprinting
  app.disable("x-powered-by");

  // Dynamic CSP configurations based on environment
  const scriptSources = isProduction
    ? ["'self'"]
    : ["'self'", "'unsafe-inline'", "'unsafe-eval'"]; // Unsafe directives allowed ONLY for Dev Vite HMR
  const connectSources = isProduction
    ? ["'self'"]
    : ["'self'", "wss:", "ws:"]; // Websockets allowed ONLY for Dev Vite HMR

  // Helmet: Comprehensive secure HTTP headers (CSP, HSTS, XSS filter, frameguard, etc.)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: scriptSources,
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          imgSrc: ["'self'", "data:", "blob:"],
          connectSrc: connectSources,
        }
      },
      crossOriginEmbedderPolicy: false, // Allow embedding assets (map SVGs, etc.)
      referrerPolicy: { policy: "no-referrer" },
      hsts: {
        maxAge: 31536000, // 1 year HSTS duration
        includeSubDomains: true,
        preload: true,
      },
      frameguard: { action: "deny" } // Explicitly block framing to prevent clickjacking
    })
  );

  // Additional explicit baseline headers
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });

  // ---------------------------------------------------------------------------
  // Rate Limiting
  // ---------------------------------------------------------------------------

  // Global API rate limiter: 200 requests per 15 minutes per IP
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: "Too many requests from this IP. Please try again in 15 minutes."
    }
  });

  // AI-endpoint specific limiter: 30 AI requests per 15 minutes per IP (prevents Gemini cost abuse)
  const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: "AI request limit reached. Please wait 15 minutes before making more AI analysis requests."
    }
  });

  app.use("/api/", apiLimiter);
  app.use("/api/stadium/analyze-gate", aiLimiter);
  app.use("/api/stadium/copilot", aiLimiter);
  app.use("/api/stadium/generate-announcement", aiLimiter);
  app.use("/api/stadium/navigate", aiLimiter);

  // ---------------------------------------------------------------------------
  // Body Parsing (Enforce strict size limits)
  // ---------------------------------------------------------------------------

  app.use(express.json({ limit: "64kb" }));
  app.use(express.urlencoded({ extended: true, limit: "64kb" }));

  // ---------------------------------------------------------------------------
  // Compression (Gzip / Brotli for all responses)
  // ---------------------------------------------------------------------------

  app.use(compression());

  // ---------------------------------------------------------------------------
  // API Routes
  // ---------------------------------------------------------------------------

  app.use("/api/stadium", stadiumRouter);

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      service: "CrowdPilot AI Backend API",
      version: "1.0.0",
      environment: isProduction ? "production" : "development"
    });
  });

  // ---------------------------------------------------------------------------
  // Frontend Serving
  // ---------------------------------------------------------------------------

  if (!isProduction) {
    console.log("Starting server in DEVELOPMENT mode (mounting Vite middleware)...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting server in PRODUCTION mode (serving compiled assets)...");
    const distPath = path.join(process.cwd(), "dist");

    app.use(express.static(distPath, {
      index: false,
      maxAge: "1h",
      setHeaders: (res) => {
        res.setHeader("Cache-Control", "public, max-age=3600");
      }
    }));

    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // ---------------------------------------------------------------------------
  // Global Error Handler (Prevents stack traces and info leaks)
  // ---------------------------------------------------------------------------

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error("Unhandled Error:", err);
    
    let status = 500;
    let message = "An internal server error occurred.";
    
    if (err instanceof Error) {
      message = err.message;
    } else if (typeof err === "string") {
      message = err;
    }
    
    if (typeof err === "object" && err !== null) {
      if ("status" in err && typeof (err as { status: unknown }).status === "number") {
        status = (err as { status: number }).status;
      } else if ("statusCode" in err && typeof (err as { statusCode: unknown }).statusCode === "number") {
        status = (err as { statusCode: number }).statusCode;
      }
    }
    
    // Hide stack traces and server internals for 5xx errors in production
    const safeMessage = isProduction && status >= 500
      ? "An unexpected server error occurred."
      : message;
      
    res.status(status).json({
      success: false,
      error: safeMessage
    });
  });

  // ---------------------------------------------------------------------------
  // Start Server
  // ---------------------------------------------------------------------------

  app.listen(PORT, HOST, () => {
    console.log("=========================================");
    console.log("CrowdPilot AI Server is running");
    console.log(`Local Address: http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
    console.log(`Security:      helmet + rate-limit + compression enabled`);
    console.log(`Environment:   ${isProduction ? "production" : "development"}`);
    console.log("=========================================");
  });
}

startServer().catch((error) => {
  console.error("Failed to start CrowdPilot AI Server:", error);
  process.exitCode = 1;
});
