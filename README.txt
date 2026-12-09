TRUTHSCAN AI — GOOGLE FACT CHECK API SETUP

Your provided key is stored in the server-side .env file. It is not embedded in public/index.html.

REQUIREMENTS
- Node.js 18 or newer
- Google Fact Check Tools API enabled for the Google Cloud project that owns this key
- The key must be allowed to call the Fact Check Tools API

RUN LOCALLY
1. Extract this ZIP.
2. Open a terminal in this folder.
3. Run: npm install
4. Run: npm start
5. Open: http://localhost:3000

DEPLOYMENT
Deploy this as a Node.js server. Set GOOGLE_API_KEY as a private environment variable in your hosting provider. Do not upload .env to a public repository or expose the key in browser JavaScript. The .gitignore file excludes .env and node_modules.

LIMITATIONS
This integration searches Google's published fact-check reviews. It does not automatically scan YouTube, Instagram, Facebook, or private WhatsApp messages. No matching result is labelled Unverified; it is not treated as proof of truth. Publisher ratings are displayed as supplied by the publisher.
