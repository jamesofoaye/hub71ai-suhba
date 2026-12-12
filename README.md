# Suhba · صُحبة

A newcomer platform for moving to, settling in and building a future in Abu Dhabi. Independent hackathon project; no affiliation or endorsement by Experience Abu Dhabi, creators, employers or government authorities.

## Why Suhba exists

Moving to Abu Dhabi means making connected decisions about housing, driving, schools, work and everyday life. Useful lived experiences are scattered across social platforms. Advice may be stale or written for different circumstances, and an interesting story rarely tells you what to do next.

**Suhba helps newcomers discover, decide and do.** Students, parents, professionals and founders can combine goals rather than enter a fixed demographic track. Find relevant real experiences, keep the original creator link, compare personal accounts with official sources, save evidence and plan your next action. Resolve an unresolved question through an opt-in in-app helper, contribute an outcome lesson, or build a work sample for a career opportunity.

For example: save a creator’s driving-licence journey, check the official licensing source, record what is still unknown for your situation and draft a precise inquiry. You retain the context and the evidence rather than treating somebody else’s outcome as a promise.

## What works today

- Search and filter 50 curated source links, including creator accounts and official tourism/guidance, with attribution, review depth, source status and uncertainty.
- Save collections and private goal workspaces with evidence, actions, prerequisites, deadlines, inquiry drafts and evidence-backed confirmation.
- Compare deterministic cash/time scenarios using your own facts or labelled assumptions; unknown values stay unknown.
- Create bounded sample-challenge work artifacts, map requirements, upload private evidence and request actual collaborator review.
- Use opt-in helper profiles and in-app ask/reply/resolution workflows; share selected workspaces through controlled viewer/editor invitations.
- Submit/correct/withdraw sources through moderation, export owned records and restore recoverable trash.
- Review source-grounded AI proposals for goals, precise asks and work-sample feedback, then apply selected changes to an editable draft. The server integration is built; a successful live provider call still needs verification after secure credential setup.

The difference is the connected journey from lived experience to an evidenced next step. This is a curated source collection, not exclusive owned creator data. Editorial summaries link to original publishers; media is not copied. Official sources do not imply an official partnership or establish personal eligibility. No live helper network, job guarantee or fabricated testimonial is claimed. AI availability is shown honestly: a configured credential alone does not establish a live connection.

## Vercel deployment and local development

This branch targets **Next.js on Vercel**, not the original Cloudflare/ChatGPT Sites runtime. See [Vercel setup](docs/vercel-deployment.md) for required credentials, migration commands, OAuth callbacks, and verification limits. Earlier Sites verification in the delivery notes is historical, not evidence that these new integrations have been configured.

`npm ci`, then `npm run dev` starts Next.js locally. Without credentials, public discovery uses the checked-in editorial catalogue; private routes remain locked. To enable private workspaces, configure `.env.local` from `.env.example` privately and run `npm run db:migrate` against a new libSQL database. `npm run build` produces Next.js artifacts for Vercel; `npm start` serves that build. `npm test` runs the public regression tests. `npx tsc --noEmit` checks types.

## Actual architecture

Next.js Route Handlers + remote libSQL parameterized statements, private Vercel Blob evidence storage, and Auth.js GitHub OAuth sessions. D1/R2 and ChatGPT Sites identities are not used by the Vercel runtime. Ownership/membership checks protect every workspace/evidence route. Private notes and profile data are excluded from collaborator reads. Invitation codes are one use, expire after 24 hours and can be invalidated by owner revocation. Trash is recoverable; permanent erasure is not implemented.

Public browsing exposes curated source records only. Personal workspaces require sign-in. Helpers/asks/outcome anecdotes are opt-in and available to signed-in users; public ask projections exclude conversations. No external messages are sent. No platform scraping, fabricated availability, testimonials, prices or creators.

Discovery contains original editorial summaries and attributed original links. Review depth, unknown publication dates, separate editorial-check dates, commercial promotion and source conflicts remain visible. Opening a creator story explicitly loads its approved native TikTok, Instagram or YouTube embed. The active story has one mounted embed and removes it on switching or closing. The rail presents source position, keyboard navigation, mobile swipes, saving and original links. All 15 story sources use safe provider adapters; browser playback, login, embedding and removal restrictions still apply. One TikTok player and one Instagram photo/carousel post were individually verified in-app. A YouTube player thumbnail and an Instagram reel embed with an original-platform fallback were observed; those observations do not establish playback of every post. Instagram automated API/oEmbed access is not connected.

AI sends only the text explicitly entered in its panel and up to six selected source summaries to OpenAI. It does not automatically include profile fields, private notes, files or workspace contents. Server-only credentials, strict structured results and selected-source validation protect the integration. Calculations remain deterministic. [AI handling and limits](docs/ai-safety.md) explains the bounds and remaining live verification.

## Delivery state

See [acceptance ledger](docs/acceptance-ledger.md) for exact verification and blockers. The prior published baseline was `26967039162050f0ccc42189785b1496526ecff6`; this source adds validated AI proposals, automatic story embeds, creator profile links and Save/Apply locking. The native deployment and GitHub commit identify the published revision. The OpenAI Developers plugin is unavailable under workspace administration. The approved alternative uses the owner's personal OpenAI account and the Site's native secret-variable screen. Native metadata confirmed `OPENAI_API_KEY` configured as a secret at 10:46 UTC; its value was not read, exposed or requested in chat. A deployed model call and account usage are still unverified.

## Visual attribution

The editorial redesign takes structural inspiration from [Visit Abu Dhabi](https://visitabudhabi.ae/en): spacious typography, destination photography, simple navigation and dark teal accents. Suhba retains its own identity. [Photo licences and credits](public/images/CREDITS.md) are also visible in the application footer.
