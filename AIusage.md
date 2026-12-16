# AI usage

How AI is used in this project. All clinic data is fictional.

## In the product

- The "Ask the clinic" chat box on the home page calls the Anthropic API through `app/api/chat/route.ts`. The receptionist's system prompt is in `lib/prompts/receptionist.ts`.
- The bot answers only about opening hours, services and listed prices, location and how to book. It gives no medical advice, tells people to call 000 in an emergency, and cannot book appointments.
- Test conversations for the chat are recorded in `PROMPTS.md`.
- The API key (`ANTHROPIC_API_KEY`) is read server-side from `.env.local` or the host's environment variables. It is never committed.

## In development

- Claude Code is used as a coding assistant in this repository. Project guidance for it is in `CLAUDE.md`.
- Commits that include Claude's changes carry a `Co-Authored-By` line or say so in the message.
- Claude-assisted changes include the booking API routes (`app/api/availability`, `app/api/book`, `lib/booking.ts`), the home page "Book now" button and the FAQ accordion (`components/FaqAccordion.tsx`).

## Rules for AI-assisted work

- Fictional data only.
- Never commit secrets or `.env*` files.
- Ask before adding a new package.
## Changes I rejected or fixed
-changed answer of Can you give dental advice online? from one of our dentists to our team.
# Prompt for meet the team
- add a 'Meet the team' section to sb-clinic: 3 fictional dentists, each with name, role, short bio and a photo placeholder, responsive and styled with Tailwind.
- AI changed components/HowItWorks.tsx components/ServiceCard.tsx components/TeamSection.tsx app/page.tsx
- I changed the placeholder size as in the 1st draft it was way huge
- learnt planning with ai and inspecting from a pr preview 