# LogicX

A small cross-platform AI chat app with a Node.js API. The mobile app is built with Expo / React Native; the backend calls Google's Gemini Interactions API. The Gemini key is stored only as a secret environment variable on the server and is never shipped in the app.

## Free-tier deployment

1. Connect the private GitHub repository to Render using the Git deployment credentials in Render account settings.
2. Create a Blueprint from this repository and select the free web-service plan only.
3. Set `GEMINI_API_KEY` as a secret environment variable in Render. Do not commit the key.
4. Set `GEMINI_MODEL=gemini-3.5-flash-lite` and `MAX_DAILY_GEMINI_REQUESTS=50`.
5. Render generates an HTTPS URL for the service. Check `/health` and `/api/status`.
6. The mobile app already points to `https://logicx-api-ift9.onrender.com`; override `EXPO_PUBLIC_LOGICX_API_URL` only when you use a different backend URL.

The free Render service may sleep after inactivity and can take time to wake up. It does not include persistent storage. The server keeps request-limit counters in memory, so those counters reset when the service restarts. Keep the Google AI project on a free-only quota/billing setup and verify Google's current free-tier limits before sharing the app.

## Local development

- Install Node.js 22.13 or newer.
- In the repository root, install dependencies and run `npm start`.
- In `server/`, install dependencies and run `npm start`.
- Create a local `.env` in the repository root with `GEMINI_API_KEY` and never commit it.
- Set `EXPO_PUBLIC_LOGICX_API_URL` for the Expo client.

## Important limits

This is an early MVP, not a feature-complete replacement for ChatGPT or Gemini. Live web search, image generation, voice, file analysis, user accounts, and cloud-synced chat history are not implemented. The server currently uses in-memory limits, not durable abuse prevention. Before a public release, add stronger abuse protection and test the app thoroughly.

## Privacy and release

The privacy page at `/privacy` is a template and must be completed and reviewed before any public release. The app forwards chat messages to Google's Gemini service. Store publication requires separate Apple and Google developer account steps and may have fees; this repository does not submit apps to either store.
