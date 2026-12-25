# Lumen — find your direction, not just your next job

A voice-first career exploration demo for a 15-minute classroom trial. A student talks (or types) with an AI coach for about seven minutes, checks a summary of what the coach understood, then explores a career compatibility map with reasons, trade-offs and small next steps.

This is an exploration tool. It is not a psychological assessment, a hiring tool, or a validated aptitude test.

## Run it

Requires Node.js 20 or newer. An Anthropic API key in `.env.local` is optional: without one, Lumen asks each person for their own key (see "Bring your own key").

```bash
npm install
cp .env.example .env.local   # then put your key in .env.local
npm run dev
```

Open http://localhost:3000 in **Chrome or Safari**.

If `ANTHROPIC_API_KEY` is already exported in your shell, you can skip the `.env.local` step.

Other commands: `npm run build` (production build), `npm run start` (serve the build), `npm run typecheck`.

## Environment variables

| Name | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | No | Your own key, for running Lumen on your computer. Used only on the server, never sent to the browser. Ignored on Vercel (see below). |
| `LUMEN_SHARE_SERVER_KEY` | No | Set to `true` only if you deliberately want a Vercel deployment to use `ANTHROPIC_API_KEY` for every visitor. Leave unset to keep your key private. |
| `LUMEN_SERVER_VOICE` | No | Set to `true` to try the Kokoro voice on Vercel. Off by default there (the model is too large); the browser's voice is used instead. |
| `CAREER_MODEL` | No | Claude model ID. Defaults to `claude-opus-5-5`. |
| `COACH_VOICE` | No | Kokoro voice name. Defaults to `af_heart`. Other female voices: `af_bella`, `af_nicole`, `af_sarah`, `af_aoede`, `af_kore`, `af_nova`, `af_sky`. |
| `COACH_VOICE_SPEED` | No | Speaking pace. Defaults to `1.15` (1 is the voice's normal pace). |

Without a key, Lumen asks for one before starting, and "See a sample first" still works with labelled made-up data.

## Bring your own key

When the server has no key of its own (always the case on Vercel), each visitor connects their own AI before starting:

- **Anthropic (Claude):** paste an API key. Optionally a model ID (defaults to `claude-opus-5-5`). Everything works, including reading a LinkedIn PDF.
- **OpenAI-compatible:** paste an API key, a base URL (e.g. `https://api.openai.com/v1`, `https://openrouter.ai/api/v1`, `https://api.groq.com/openai/v1`) and a model name. Everything works except reading a LinkedIn PDF; pasting the skills text works instead. Results depend on the model: pick one that supports JSON output.

The key is held only in that browser tab's memory (refresh forgets it). It's sent in request headers to this site's own `/api` routes, which use it for that one request to the visitor's provider. It isn't stored or logged. Lumen checks it with one tiny request when they press Connect. On the deployed site, private and local addresses are blocked as base URLs.

## Deploy on Vercel (free)

1. Push the repo to GitHub (it can stay private).
2. Sign in at vercel.com with GitHub, choose **Add New → Project**, import the repo, and press **Deploy**. No settings or environment variables are needed.
3. Every push to `main` redeploys automatically.

Do not add `ANTHROPIC_API_KEY` in Vercel unless you want visitors to use it; even then it's ignored unless `LUMEN_SHARE_SERVER_KEY=true`. The username list lives in temporary storage there, so names may be reused after a while.

**Voice on Vercel.** The server doesn't run the voice model there. Instead, on desktop browsers, the same Kokoro model (8-bit), Heart voice, speed and pause trimming run in the visitor's browser, in a Web Worker (`lib/kokoro.worker.ts`, shared settings in `lib/voiceAudio.ts`). The first visit downloads about 88 MB of model files from Hugging Face and the speech runtime from jsDelivr; the browser keeps them for later visits. Until the model is ready, and on phones and tablets or if anything fails, the browser's built-in voice is used. The text being spoken never leaves the browser.

## The flow

1. **Welcome** – what this is, privacy notice, start or view a sample.
2. **Conversation** – the coach speaks first and asks one question at a time across eight topics (interests, strengths, dislikes, work environment, values, financial trade-offs, sustainability, life vision). Skip a question, finish early, mute the voice, or view the transcript at any point.
3. **What I heard** – an editable summary. Fix, remove or add items, or write a correction in plain words.
4. **What matters most** – one last question: which of the seven kinds of fit (each explained in a line) the student least wants to compromise on. It steers which careers are suggested and is highlighted on the map.
5. **Career map** – five to seven roles rated on seven kinds of fit (Strong / Good / Mixed / Low / Unknown). Tap a role for the reasoning, evidence, trade-offs, unknowns, skills to explore and next steps. "Adjust my profile" goes back to step 3 and regenerates.
   Each role also has a **LinkedIn** block: links to real job posts (entry-level or all, with an optional location), and a link to people in that role. The roadmap links each skill to LinkedIn Learning search.
6. **Feedback** – four quick questions. Refreshing the page starts over as a new person.

## Voice

- **Speaking to the app:** tap the mic. It uses the browser's built-in speech recognition, so the words appear in the text box and can be edited before sending. Chrome sends the audio to Google for transcription and Safari to Apple; the app itself never stores audio. Firefox doesn't support this, so type instead.
- **Your own dictation tool:** the answer box is a normal text field, so macOS dictation (press Fn twice) and Wispr Flow work in it without any setup.
- **The coach's voice:** a natural-sounding female voice from Kokoro, an open-source voice model that runs on this computer. No account or key is needed and nothing is sent anywhere. The model (about 90 MB) downloads once, the first time the app runs after `npm install`, which can take a few minutes; until it is ready, and if it ever fails, the app falls back to the computer's built-in voice. Expect roughly a second between the coach's reply appearing and the voice starting.
- The mic pauses while the coach is talking, and reopens afterwards if you chose to speak.

## Privacy

- No login and no database. The session lives only in memory, so refreshing the page (or "Start over") starts fresh as a new person. A downloaded plan file is how someone picks up where they left off.
- The one exception is usernames: `data/usernames.json` keeps each username and a hash of its secret (nothing else) so no two people share one. On hosts that wipe local files this list won't last; use a small database there.
- Conversation text is sent to Anthropic's API (or the visitor's chosen OpenAI-compatible provider) to generate replies, the profile and the career map. The server does not log transcripts or keys.
- Feedback answers stay on screen unless the participant copies them.
- City suggestions in the lifestyle simulator come from Open-Meteo's free geocoding search (no key). Only the typed city text is sent, through this server. If it can't be reached, people can still type a city.
- LinkedIn is reached by plain links only (`lib/linkedin.ts`). They open LinkedIn's own search pages in a new tab; the role name and any location typed are in the link. The app uses no LinkedIn API, reads nothing back from LinkedIn, never posts or sends messages, and is not affiliated with LinkedIn.
- Simulator estimates (take-home pay, living costs, commute) are rough AI estimates from Claude, labelled as such, never live data. Home and work areas are optional and neighbourhood-level only.

## How it's built

- Next.js (App Router), React, TypeScript, Tailwind CSS.
- `app/api/coach` – one conversation turn. `app/api/profile` – turns the transcript into a structured profile. `app/api/careers` – picks the careers, then rates each one in parallel to keep the wait short (about 20 seconds).
- `lib/prompts.ts` holds the prompts (adapted from `PROMPTS.md`); `lib/schemas.ts` holds the data shapes, which every AI response is validated against.
- `components/` holds the screens; `hooks/` holds dictation, read-aloud and session state.
- `lib/sample.ts` is the made-up sample shown by "See a sample first".

## Known limits

- Voice input needs Chrome or Safari and an internet connection.
- The voice is generated on this computer, so a slower machine means a longer wait before each reply is spoken.
- Career suggestions come from the AI model's general knowledge. No salary, job-market or course data is connected, so the app deliberately avoids figures and marks things "Unknown" when it can't tell.
- Each participant uses a small amount of Anthropic API credit.
- LinkedIn links are search links, not live data: the app can't tell how many results a search has or whether any exist. LinkedIn's people search needs the student to be signed in, and LinkedIn can change its link format.
- No accounts, live jobs data or job applications are built. LinkedIn has no public job-search API and no official MCP server, so a deeper integration would need LinkedIn partner access.
