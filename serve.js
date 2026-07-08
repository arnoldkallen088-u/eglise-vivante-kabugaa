import express from "express";
import path from "path";
import { createProxyMiddleware } from "http-proxy-middleware";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 5000;
const API_PORT = process.env.API_PORT || 3000;
const API_URL = process.env.API_URL || `http://localhost:${API_PORT}`;

// Security headers
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

// Proxy API calls to the backend server
const apiProxy = createProxyMiddleware({
  target: API_URL,
  changeOrigin: true,
  pathFilter: "/api/",
});

app.use("/api/", apiProxy);

// Proxy uploads to backend
app.use("/uploads/", createProxyMiddleware({
  target: API_URL,
  changeOrigin: true,
}));

// Serve static files from dist/ (native module version for HTTP serving)
app.use(express.static(path.join(__dirname, "dist"), {
  maxAge: "1h",
  setHeaders: (res, filePath) => {
    if (filePath.endsWith("index.html")) {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    }
    if (filePath.match(/\.(js|css|png|jpg|jpeg|svg|webp|woff2?)$/)) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    }
  },
}));

// SPA fallback - serve dist/index.html for all non-file routes
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "dist", "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`\n  Standalone server running at:`);
  console.log(`  → http://localhost:${PORT}`);
  console.log(`  (Open this URL in your browser)\n`);
  console.log(`  API proxy: /api/* → ${API_URL}`);
  console.log(`  To open index.html directly from file system (no API support):`);
  console.log(`  → file://${path.join(__dirname, "index.html")}\n`);
  console.log(`  Note: API features require the backend server on port ${API_PORT}.`);
  console.log(`  Start it with: npm run dev (in another terminal)\n`);
});
