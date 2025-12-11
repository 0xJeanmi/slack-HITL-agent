import { WebClient } from '@slack/web-api';

// Singleton client - reuse across requests
let client: WebClient | null = null;

export function getSlackClient(): WebClient {
  if (!client) {
    const token = process.env.SLACK_BOT_TOKEN;
    if (!token) {
      throw new Error('Missing SLACK_BOT_TOKEN env var');
    }
    client = new WebClient(token);
  }
  return client;
}

// Get the channel ID for approval messages
export function getApprovalChannel(): string {
  const channelId = process.env.SLACK_CHANNEL_ID;
  if (!channelId) {
    throw new Error('Missing SLACK_CHANNEL_ID env var');
  }
  return channelId;
}
