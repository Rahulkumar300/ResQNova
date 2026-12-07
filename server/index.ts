import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "node:path";
import fs from "node:fs";
import { initializeDatabase } from "./db.ts";
import { seedDatabaseIfEmpty } from "./seed.ts";
import { router as apiRouter } from "./routes/api.ts";

initializeDatabase();
seedDatabaseIfEmpty();

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: false,
  })
);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: true }));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please slow down and try again." },
});

app.use("/api", apiLimiter);
app.use("/uploads", express.static(path.resolve(process.cwd(), "server", "uploads")));
app.use("/api", apiRouter);

// Serve built frontend in production if dist/ exists
const distDir = path.resolve(process.cwd(), "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) {
      return next();
    }
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Server error:", err.message);
  res.status(400).json({ error: err.message || "Unexpected server error." });
});

app.listen(PORT, () => {
  console.log(`ResQNova 2.0 API server listening on http://localhost:${PORT}`);
});
