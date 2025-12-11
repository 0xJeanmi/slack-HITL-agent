// Support agent workflow definitions
// Uses Vercel Workflow SDK for durable execution

// Note: The actual workflow execution is handled differently based on deployment.
// In local dev, we use a simplified flow. In production on Vercel, the full
// durable workflow with hooks would be used.

import type { ApprovalRequest, ApprovalDecision } from '../types';

// These would be used with the full Workflow SDK in production
// For now we export the types and flow logic that our API routes use

export interface WorkflowInput {
  conversationId: string;
  message: string;
  history: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;
}

export interface WorkflowOutput {
  response: string;
  status: 'completed' | 'pending_approval' | 'rejected';
  workflowRunId?: string;
}

// The approval flow is handled by:
// 1. /api/agent - detects need for approval, sends Slack message, marks as pending
// 2. /api/slack/actions - receives button click, resolves the pending state
// 
// In a full Workflow SDK setup, we'd use defineHook() and await the hook.
// That requires the Vercel Workflow infrastructure to be running.

export function requiresHumanApproval(intent: string, amount?: number): boolean {
  // Cancellations always need approval
  if (intent.toLowerCase().includes('cancel')) return true;
  
  // Refunds over $100 need approval
  if (intent.toLowerCase().includes('refund') && amount && amount > 100) return true;
  
  // Account deletion needs approval
  if (intent.toLowerCase().includes('delet')) return true;
  
  return false;
}

export function getApprovalType(intent: string): ApprovalRequest['type'] {
  if (intent.toLowerCase().includes('refund')) return 'refund';
  if (intent.toLowerCase().includes('cancel')) return 'cancellation';
  if (intent.toLowerCase().includes('delet')) return 'deletion';
  return 'other';
}
