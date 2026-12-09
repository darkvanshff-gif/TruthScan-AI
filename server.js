const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
require("dotenv").config();

const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.GOOGLE_API_KEY;
const PUBLIC_DIR = path.join(__dirname, "public");

function send(res, status, data, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "X-Content-Type-Options": "nosniff" });
  res.end(type.startsWith("application/json") ? JSON.stringify(data) : data);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 1_000_000) reject(new Error("Request too large"));
    });
    req.on("end", () => {
      try { resolve(JSON.parse(body || "{}")); } catch { reject(new Error("Invalid JSON")); }
    });
    req.on("error", reject);
  });
}
function verdictFrom(text) {
  const s = String(text || "").toLowerCase();
  if (/\b(false|fake|incorrect|pants on fire|hoax)\b/.test(s)) return "False";
  if (/\b(misleading|out of context|partly false|partially false)\b/.test(s)) return "Misleading";
  if (/\b(true|correct|accurate)\b/.test(s)) return "True";
  return "Unverified";
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (req.method === "POST" && url.pathname === "/api/verify") {
    try {
      if (!API_KEY) return send(res, 500, { error: "Server is missing GOOGLE_API_KEY. Add it to your .env file and restart." });
      const body = await readBody(req);
      const claim = String(body.claim || "").trim();
      if (claim.length < 8) return send(res, 400, { error: "Enter a claim with at least 8 characters." });

      const endpoint = new URL("https://factchecktools.googleapis.com/v1alpha1/claims:search");
      endpoint.searchParams.set("query", claim);
      endpoint.searchParams.set("key", API_KEY);
      endpoint.searchParams.set("pageSize", "10");

      const upstream = await fetch(endpoint, { headers: { "Accept": "application/json" } });
      const payload = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const message = payload?.error?.message || `Google Fact Check API returned ${upstream.status}`;
        return send(res, upstream.status, { error: message });
      }

      const raw = Array.isArray(payload.claims) ? payload.claims : [];
      const matches = raw.flatMap(item => {
        const reviews = Array.isArray(item.claimReview) ? item.claimReview : [];
        return reviews.map(review => ({
          publisher: review.publisher?.name || "Unknown publisher",
          claim: item.text || claim,
          rating: review.textualRating || "No rating supplied",
          date: review.reviewDate || "Date not supplied",
          url: review.url || ""
        })).filter(m => m.url);
      });

      const ratings = matches.map(m => m.rating);
      const distinct = [...new Set(ratings)];
      let verdict = "Unverified";
      if (matches.length && distinct.length === 1) verdict = verdictFrom(distinct[0]);
      else if (matches.length && distinct.length > 1) verdict = "Mixed / conflicting ratings";

      const summary = matches.length
        ? `Found ${matches.length} published fact-check review(s). Read the original sources and check whether they address the same claim, date, and context.`
        : "No matching published fact-check was returned by Google. This does not prove the claim is true or false.";

      return send(res, 200, {
        verdict,
        summary,
        matches,
        notices: [
          "Google's Fact Check API searches published fact-check reviews; it does not independently prove a claim.",
          "Different publishers may use different rating labels. Review each source before sharing."
        ]
      });
    } catch (err) {
      return send(res, 500, { error: err.message || "Verification failed." });
    }
  }

  // Serve the website files.
  const requested = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname).replace(/^\/+/, "");
  const file = path.resolve(PUBLIC_DIR, requested);
  if (!file.startsWith(PUBLIC_DIR + path.sep) && file !== path.join(PUBLIC_DIR, "index.html")) {
    return send(res, 403, { error: "Forbidden" });
  }
  fs.readFile(file, (err, content) => {
    if (err) return send(res, 404, "Not found", "text/plain; charset=utf-8");
    const ext = path.extname(file);
    const type = ext === ".html" ? "text/html; charset=utf-8" : ext === ".css" ? "text/css" : ext === ".js" ? "text/javascript" : "application/octet-stream";
    send(res, 200, content, type);
  });
});

server.listen(PORT, () => console.log(`TruthScan AI running at http://localhost:${PORT}`));
