# Sales Voice Agent

Foundation setup for the real-time sales training voice agent.

## What is included
- Backend: Express HTTP server on port 3001 with WebSocket (ws) attached and CORS enabled.
- Frontend: Next.js App Router page that connects to the WebSocket and shows connection status.
- Health check: `GET /health` on the backend for quick verification.
- Lightweight ping/pong between frontend and backend to keep the connection warm and log round-trip time.
- Audio pipeline design (see AUDIO_PIPELINE.md) with placeholder message types; no audio implemented yet.
 - User mic capture and streaming (frontend → backend only): AudioWorklet-based PCM16 chunks sent over WebSocket.

## Prerequisites
- Node.js 18+
- Two terminals (one for backend, one for frontend)

## Setup and run
1. **Backend**
   ```bash
   cd backend
   npm install
   npm run dev
   ```
   - Expected logs: `[http] Listening on http://localhost:3001` and `[ws] Client connected...` when the frontend loads.

2. **Frontend**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   - Open http://localhost:3000 in the browser.
   - The page should move from "Connecting..." to "Connected to agent" once the WebSocket handshake completes.

## Backend environment (`backend/.env`)
Never commit real keys. Placeholders only:
```bash
DEEPGRAM_API_KEY=<deepgram key>
SUPABASE_URL=<project url>
SUPABASE_SERVICE_ROLE_KEY=<service role key>

# LLM (any OpenAI-compatible chat/completions endpoint)
LLM_API_KEY=<llm key>
LLM_BASE_URL=https://api.openai.com/v1/chat/completions
LLM_PROVIDER=openai-compatible
# Alias — no dated snapshot available as of Dec 2026. Check the startup log's model id for drift; pin a dated id when OpenAI publishes one.
LLM_MODEL=gpt-6-luna
LLM_TIMEOUT_MS=20000                 # per request, default 20000

# reasoning_effort per call type (sent only to gpt-5 / gpt-6 models). Defaults shown.
LLM_EFFORT_CONVERSATION=none         # customer replies
LLM_EFFORT_COACH=none                # coach hints
LLM_EFFORT_POLISH=low                # /api/scenarios/polish
LLM_EFFORT_FEEDBACK=low              # end-of-call feedback (JSON)
```
- Requests use `max_completion_tokens`. For models whose name starts with `gpt-5` or `gpt-6`, `temperature` is omitted and `reasoning_effort` is sent; other models keep `temperature` and never receive `reasoning_effort`.
- The first LLM response logs the model id the provider actually used; a warning is logged if it differs from `LLM_MODEL`.

### Rate limiting (optional)
```bash
RATE_LIMIT_WINDOW_MS=900000          # window for every limiter, default 900000 (15 min)
RATE_LIMIT_API_MAX=600               # all /api/* requests per user per window, default 600
RATE_LIMIT_AUTH_MAX=20               # /api/auth/* per IP per window, default 20
RATE_LIMIT_HEAVY_MAX=30              # /api/analytics and /api/report per user per window, default 30
```
- `/api/*` and heavy limits are keyed by the authenticated user id (valid `Authorization: Bearer` token); requests without a valid token fall back to the client IP. The auth limiter stays IP-keyed.
- `GET /health` and `GET /api/health` are exempt.
- Responses carry standard `RateLimit-*` headers; a rejected request returns HTTP 429 with `Retry-After` (seconds). These headers are exposed to the browser through CORS and the frontend retries 429s (up to 3 times, honoring `Retry-After`).

## Notes
- The backend sends a simple `agent_connected` JSON message on each WebSocket connection.
- Future work (not implemented here): audio capture, speech-to-text, AI responses, reconnection/backoff strategies.
