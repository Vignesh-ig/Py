# Py — Galaxy.ai Workflow Builder Clone

Pixel-perfect LLM workflow builder built with Next.js, React Flow, Clerk, Trigger.dev, Gemini, and PostgreSQL.

## Setup

1. **Install dependencies**

```bash
npm install
```

2. **Configure environment**

Copy `.env.example` to `.env` and fill in all values.

3. **Database**

```bash
npx prisma db push
npx prisma generate
```

4. **Trigger.dev**

```bash
npx trigger.dev@latest dev
```

In a separate terminal:

```bash
npm run dev
```

5. **Deploy Trigger.dev tasks (production)**

```bash
npx trigger.dev@latest deploy
```

## Pages

- `/sign-in` / `/sign-up` — Clerk authentication
- `/dashboard` — workflow list (create, open, rename, delete)
- `/canvas/[workflowId]` — workflow builder

Unauthenticated users are redirected to Clerk sign-in.

## Sample Workflow

On first login, a pre-built **Sample Trial Workflow** is created automatically with all 7 nodes wired per the spec.

## Tech Stack

Next.js (App Router) · TypeScript (strict) · PostgreSQL (Neon) · Prisma · Clerk · React Flow · Trigger.dev · Transloadit · FFmpeg · Tailwind · Zustand · Zod · Google Gemini · Lucide React

## Submission

- Live demo: deploy to Vercel with env vars configured
- Trigger.dev: deploy tasks and set `TRIGGER_SECRET_KEY` on Vercel
- FFmpeg: available on Trigger.dev workers; set `FFMPEG_PATH=ffmpeg` if needed
