# GTA 6 Co-Pilot — Vice Tactical Field Companion

A second-screen **GTA 6** mission assistant powered by **Gemini 4 Hydrogen** (`gemini-4-hydrogen`, Google AI Studio Free Tier), designed for playing on the couch with friends.

## Features
- **Snap TV / Upload Screenshot / Upload Video Clip:** Point your phone camera at the TV, drop/paste (`Ctrl+V`) a screenshot, grab a live Remote Play window, or upload a gameplay video clip (extracts 5 crisp keyframes automatically in the browser).
- **Tap-to-Circle Annotator:** Circle any minimap blip, locked door, or HUD icon directly on the frame so Gemini knows exactly what you’re pointing at.
- **Spoiler Shield:** Switch between **Nudge Only**, **Step-by-Step**, and **100% / Gold Medal**.
- **Platform Button Prompts:** Tailors callouts to **PS5**, **Xbox**, or **PC** controls.
- **Hands-Free Voice Callout:** Automatically reads the immediate next move aloud so you never have to drop the controller.
- **Squad Copy & Mission Log:** Save recent briefings locally and copy crisp summaries straight into WhatsApp/Discord.

## Free Setup on Vercel (1-Click)
1. Grab a free **\$0 (no credit card)** API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Import `ysprem/gta6-copilot` at [vercel.com/new](https://vercel.com/new).
3. Under **Environment Variables**, add:
   - `GEMINI_API_KEY` = your Google AI Studio key
4. Click **Deploy** — now you and all your friends can open the live URL without entering any key! *(You can also paste a key inside the app’s **API Key** drawer if running locally.)*

## Local Development
```bash
npm install
npm run dev
```

## Verify
```bash
npm test
npm run lint
npm run build
```
