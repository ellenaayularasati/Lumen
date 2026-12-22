# Innovation Project — Coding Agent Handover

## Mission and context
Build a voice-first AI career and life navigation prototype for an undergraduate entrepreneurship class. Participants have only 15 minutes to try it. The core promise is **Find your direction, not just your next job.** Help students who do not yet know which career to pursue discover paths that fit their interests, skills, values, financial needs and desired lifestyle. This is a career exploration tool, not a psychologist, hiring assessment, or validated aptitude test.

## Product decisions and scope
- Start as a standalone application; possible official LinkedIn integration or licensing/acquisition is a future strategy, not a dependency or guaranteed outcome.
- Target university students first; fresh graduates and career changers later.
- Two demo features only: (1) voice-first conversational self-discovery with an adaptive AI coach; (2) personalized career compatibility heatmap with explanations, trade-offs and small next steps.
- No login, live jobs integration, paid course purchasing, personality typing, or automatic applications required for demo. Keep the experience fast, responsive and easy to reset.
- The project owner mentioned Wispr Flow or Granola as inspiration/options for a natural spoken experience. Neither integration is confirmed. Verify APIs, permissions and capabilities before choosing; do not assume either provides an embeddable real-time speech agent. A browser mic + speech-to-text + text-to-speech pipeline or a realtime voice API is a practical alternative. Always provide text input/output fallback.
- Stack is not prescribed by the user. Suggested default if no repository exists: TypeScript/Next.js, server-side LLM calls, simple session state, and a responsive web interface. Inspect existing repository first; adapt rather than replacing working code. Keep credentials server-side, provide .env.example and README. Do not require proprietary integrations for the demo.

## Demo experience (15 minutes)
| Time | Activity |
|---|---|
| 0–1 min | Introduce the app and obtain mic consent; explain exploration, not diagnosis. |
| 1–8 min | Speak with the coach; target 5–7 minutes, 8 conversational checkpoints, skip already covered topics, at most 1–2 targeted follow-ups. |
| 8–13 min | View 5–7 career options in heatmap; click a role for reasons, concerns and next steps; optionally correct a preference and regenerate. |
| 13–15 min | Collect feedback: useful? surprising? accurate? what would you explore? |

Desired experience: “I don't know what career I want” → “This understands what matters to me” → “I hadn't considered that career” → “I know what I can try next.”

## Core feature requirements
### 1. Conversational discovery
- Landing screen with Start conversation, mic/text choice, concise privacy and exploratory-use notice.
- Show listening, transcribing, thinking and speaking states; mic on/off, mute playback, stop/interrupt, retry, and editable transcript or text fallback. Avoid listening while assistant audio plays unless supported echo cancellation/barge-in is implemented.
- Ask one question per turn; use user's words in transitions without inventing facts. Do not force multiple-choice or recite a questionnaire. Track covered checkpoints and allow skipping.
- Optional input of major, coursework, certificates and projects when relevant to skills; do not force long forms. Distinguish self-reported strengths from demonstrated experience.
- Show lightweight progress and allow finish early. Keep questions brief and responses concise. If user has no answer, mark unknown and proceed.
- Preserve user corrections; let them review the summarized profile and generate or regenerate results.

### 2. Career compatibility heatmap
- Compare 5–7 plausible roles (include a credible less-obvious option if supported, not novelty for its own sake). Rows = roles; columns = Interest fit, Skill fit, Values fit, Financial fit, Work environment fit, Lifestyle fit, Life vision fit.
- Color-coded cells with labels and accessible legend; use Strong / Good / Mixed / Low / Unknown. Optional numerical estimates only if clearly labeled heuristic and supported; avoid false precision. Never treat a score as probability of success or employability.
- Show why each role fits, evidence from conversation, potential conflicts, missing information, skills to explore, and 2–3 small next steps. Include role-specific caveats: income, workload and environment vary by employer, region and seniority.
- Let users click/tap rows for detail; compare roles; correct assumptions and update heatmap. Mobile-friendly, keyboard accessible, not color-only.
- No live salary/course claims unless verified data is available; use generic exploratory next steps or clearly labeled estimates. If financial data is missing, mark unknown or give conditional reasoning, not invented wages.

## Eight conversational checkpoints — canonical wording
Opening: “Hey! I'm here to help you explore careers that fit your strengths and the life you want. There are no wrong answers, and it's fine if you're still figuring things out. Let's get started.”

1. **Interests:** “Can you tell me about something you've done recently that you genuinely enjoyed? What was it about that experience that made you enjoy it?”
2. **Strengths:** “What do you think comes naturally to you? Maybe something that other people often ask you for help with, or something you're particularly proud of being able to do?”
3. **Dislikes:** “On the other hand, are there any activities or responsibilities that you find particularly draining, frustrating, or simply don't enjoy, even if you're good at them?”
4. **Work environment:** “Imagine you could design your ideal working day. What would you be doing, who would you be working with, and what would your surroundings look like?”
5. **Values:** “Beyond earning a living, what would you want your career to give you? What would make your work feel worthwhile?”
6. **Financial trade-offs:** “Imagine you're offered two jobs. One pays significantly more but takes up most of your time, while the other pays less but gives you more freedom outside of work. How would you decide between them, and why?”
7. **Sustainability:** “When things become demanding or stressful, what kinds of challenges motivate you to keep going, and what kinds tend to drain your energy?”
8. **Life vision:** “Now, imagine yourself ten years from today. Forget about job titles for a moment. What would your life look like if things turned out the way you hoped?”

Closing: “Thank you for sharing all of that with me. Based on what you've told me, I've identified several career paths that may align with your strengths, interests, values and the kind of life you want to build. Some of them might surprise you. Would you like to explore them together?”

These are checkpoints, not a mandatory script. Adapt wording, ask one conversational question at a time (split multi-part prompts if appropriate), and skip covered topics. Ask about degree/coursework/project experience if needed to ground skill fit. Do not ask for private relationship details or mental-health history.

## Example interaction
Coach: Can you tell me about something you've done recently that you genuinely enjoyed?
User: I enjoyed organizing an event for my university club.
Coach: What part did you enjoy most — coming up with ideas, coordinating the team, or something else?
User: Coming up with ideas and bringing people together.
Coach: It sounds like you enjoyed combining creativity with human connection. Are those also things that come naturally to you, or are there other strengths people recognize in you?

## Future roadmap (do not build now)
- Certificate/course/project portfolio; identify transferable skills and relevance to real internships/jobs.
- Budget-aware, cross-provider learning roadmap: skills, courses, certificates, projects, entry-level roles; ask available budget/time; recommend free or affordable alternatives.
- Continuous feedback after courses/projects: what users liked/disliked and why; adapt career suggestions.
- Longitudinal voluntary preference/life-event updates and career re-evaluation; avoid invasive questioning.
- Lifestyle simulator comparing take-home pay minus living costs, commuting, work hours, flexibility, location, growth and priorities; relocation suggestions backed by credible job and cost data, not promises.
- Job discovery and application tracking: low effort = manual checklist/mark applied/follow-up; medium = approved status sync; high = approved assisted application with explicit user review and consent. Do not scrape or automate LinkedIn without authorization.
- Personality/vocational-interest exploration only as optional reflection; avoid MBTI/attachment style as predictors of capability; consider validated vocational-interest instruments if appropriate.
- Potential business models: freemium, premium AI coaching, university licensing (promising but unvalidated), transparent education affiliate revenue, strategic licensing. University career centers may be distribution partners.

## Competitive positioning (hypotheses, not a verified feature audit)
LinkedIn already offers professional profiles/certificates, job search, job matching and skills insights, learning recommendations, career exploration/learning plans (some employer or subscription features), networking and application tools. Do not compete on these as core differentiators. Proposed differentiation: life-first values-based discovery, conversational reflection, multidimensional explainable heatmap, budget-aware cross-provider learning, post-learning preference updates, life-event adaptation, real-income and lifestyle comparison. Dedicated equivalents were not identified in earlier discussion, but absence is not proven; verify current official LinkedIn product documentation before presenting definitive claims. Other career tools may also offer these capabilities. Position as complementary rather than replacement.

## Safety, privacy and UX
- Career suggestions are advisory, user-controlled, not hiring decisions or psychological diagnoses. Never infer protected/sensitive traits, disability, mental health, attachment style, or capability from voice, accent or personality labels.
- Ask consent before recording; indicate active mic; minimize collection. Default to ephemeral sessions and no persistent raw audio. If using external speech/LLM services, disclose processing; do not promise zero retention unless verified. Allow reset/delete local session. Do not send secrets to client or log transcripts by default.
- If audio fails, continue via text. If LLM fails, retry gracefully; any sample/mock data must be labeled and never masquerade as personalized inference.

## Implementation order and acceptance criteria
1. Inspect repo; document stack and required environment variables. Build landing and conversation UI with text fallback first.
2. Implement structured conversation state and prompts (see PROMPTS.md); enforce schema validation, error handling and completion/skip behavior.
3. Implement speech input/output adapter with explicit mic consent, cancellation, and fallback. Use server-side APIs where secrets are involved.
4. Implement profile extraction, career generation and accessible heatmap; details panel and preference correction/regeneration.
5. Add demo reset, feedback, privacy notice and sample mode. Test with contrasting fictional profiles, vague answers, corrections, missing data, mic denial and provider failure. Run build/type checks and document actual setup/run commands.

Done when a new participant can complete a natural spoken or typed conversation, receive a grounded personalized heatmap, inspect explanations and next steps, and reset for the next participant within 15 minutes. No actual implementation has been performed in this handover; the coding agent must verify technical choices and dependencies.
