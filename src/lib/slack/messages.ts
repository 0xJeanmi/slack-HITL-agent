import { getSlackClient, getApprovalChannel } from './client';
import type { ApprovalRequest } from '../types';

interface SendApprovalOptions {
  request: ApprovalRequest;
}

// Send an approval request to Slack with Approve/Reject buttons
export async function sendApprovalMessage({ request }: SendApprovalOptions) {
  const client = getSlackClient();
  const channel = getApprovalChannel();

  // Build a nice looking message with all the context
  const amountText = request.amount ? `\n*Amount:* $${request.amount.toFixed(2)}` : '';
  
  const result = await client.chat.postMessage({
    channel,
    text: `Approval needed: ${request.description}`, // fallback for notifications
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: '🔔 Approval Required',
          emoji: true,
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*Type:* ${formatRequestType(request.type)}${amountText}\n*Details:* ${request.description}`,
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*Customer said:*\n> ${request.userMessage}`,
        },
      },
      {
        type: 'divider',
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: {
              type: 'plain_text',
              text: '✅ Approve',
              emoji: true,
            },
            style: 'primary',
            action_id: 'approve_request',
            value: request.workflowRunId,
          },
          {
            type: 'button',
            text: {
              type: 'plain_text',
              text: '❌ Reject',
              emoji: true,
            },
            style: 'danger',
            action_id: 'reject_request',
            value: request.workflowRunId,
          },
        ],
      },
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: `Workflow ID: \`${request.workflowRunId.slice(0, 8)}...\``,
          },
        ],
      },
    ],
  });

  return result;
}

// Update the message after a decision is made
export async function updateApprovalMessage(
  responseUrl: string,
  approved: boolean,
  approvedBy: string
) {
  const status = approved ? '✅ Approved' : '❌ Rejected';
  const color = approved ? '#22c55e' : '#ef4444';

  // Use response_url to update the original message
  await fetch(responseUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      replace_original: true,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*${status}* by <@${approvedBy}>`,
          },
        },
      ],
      attachments: [
        {
          color,
          text: approved 
            ? 'This request has been approved and processed.'
            : 'This request was rejected.',
        },
      ],
    }),
  });
}

function formatRequestType(type: ApprovalRequest['type']): string {
  const labels: Record<ApprovalRequest['type'], string> = {
    refund: '💰 Refund Request',
    cancellation: '🚫 Subscription Cancellation',
    deletion: '⚠️ Account Deletion',
    other: '📋 Other Request',
  };
  return labels[type];
}
