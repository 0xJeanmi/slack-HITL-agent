# Slack HITL Agent

AI-powered customer support agent with Slack-based human-in-the-loop approval workflow.

![Next.js](https://img.shields.io/badge/Next.js-15-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-black)

## Overview

This project demonstrates a customer support agent that can:
- Answer general questions instantly
- Process refunds (requires approval if > $100)
- Handle subscription cancellations (always requires approval)
- Pause and wait for human approval via Slack

When approval is needed, the workflow sends a message to Slack with Approve/Reject buttons. The agent waits until a human responds, then continues with the appropriate action.

Just for fun, do not use in production enviroments.

## Tech Stack

- **Next.js 15** - React framework with App Router
- **Vercel Workflow SDK** - Durable workflow execution
- **OpenAI GPT-5.1** - Language model for the agent
- **Slack Web API** - Human-in-the-loop integration
- **Tailwind CSS** - Styling

## Quick Start

### 1. Clone and Install

```bash
git clone https://github.com/0xJeanmi/slack-HITL-agent.git
cd slack-HITL-agent
npm install
```

### 2. Set Up Environment

```bash
cp .env.example .env.local
```

Fill in your `.env.local`:

```env
OPENAI_API_KEY=sk-...
SLACK_BOT_TOKEN=xoxb-...
SLACK_SIGNING_SECRET=...
SLACK_CHANNEL_ID=C...
```

### 3. Set Up Slack App

See [Slack Setup Guide](#slack-setup-guide) below.

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Slack Setup Guide

### Create the App

1. Go to [api.slack.com/apps](https://api.slack.com/apps)
2. Click **Create New App** → **From scratch**
3. Name: `Support Agent`
4. Select your workspace

### Configure Permissions

Go to **OAuth & Permissions** and add these Bot Token Scopes:
- `chat:write`
- `chat:write.public`

### Enable Interactivity

Go to **Interactivity & Shortcuts**:
1. Toggle **ON**
2. Request URL: `https://YOUR_VERCEL_URL/api/slack/actions`

> For local development, use a tunnel like [ngrok](https://ngrok.com):
> ```bash
> ngrok http 3000
> ```
> Then use the ngrok URL as your Request URL.

### Install to Workspace

1. Go to **Install App**
2. Click **Install to Workspace**
3. Copy the **Bot User OAuth Token** (starts with `xoxb-`)

### Get Channel ID

1. Create a channel like `#support-approvals`
2. Invite the bot: `/invite @Support Agent`  
3. Right-click the channel → **Copy link**
4. The ID is the last part of the URL (starts with `C`)

## Project Structure

```
src/
├── app/
│   ├── page.tsx              # Chat UI
│   ├── layout.tsx            # Root layout
│   ├── globals.css           # Premium dark theme
│   └── api/
│       ├── agent/route.ts    # Main chat endpoint
│       └── slack/actions/    # Slack webhook handler
└── lib/
    ├── agent/
    │   ├── instructions.ts   # Plain-text agent instructions  
    │   ├── tools.ts          # Available tools
    │   └── workflow.ts       # Workflow helpers
    ├── slack/
    │   ├── client.ts         # Slack API client
    │   └── messages.ts       # Message builders
    ├── store.ts              # In-memory storage
    └── types.ts              # TypeScript types
```

## How It Works

1. **User sends message** → Chat UI calls `/api/agent`
2. **Agent analyzes request** → Uses GPT-5.1 with instructions
3. **Needs approval?**
   - **No** → Returns response immediately
   - **Yes** → Sends Slack message, marks as pending
4. **Human clicks button** → Slack calls `/api/slack/actions`  
5. **Webhook resolves** → Updates conversation, user sees result

## Plain-Text Instructions

The agent behavior is defined in `src/lib/agent/instructions.ts`:

```typescript
export const AGENT_INSTRUCTIONS = `
You are a helpful customer support agent...

APPROVAL REQUIREMENTS:
- Refunds over $100
- ANY subscription cancellation
- Account deletion requests
...
`;
```

## Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/0xJeanmi/slack-HITL-agent.git)

After deploying:
1. Add environment variables in Vercel dashboard
2. Update Slack Interactivity URL to your Vercel domain

## License

MIT
