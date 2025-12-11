// In-memory store for conversations and pending approvals
// Good enough for this demo - would use Redis/DB in production

import type { Conversation, ApprovalRequest } from './types';

// Simple in-memory storage
const conversations = new Map<string, Conversation>();
const pendingApprovals = new Map<string, ApprovalRequest>();

// We need to track which workflow run corresponds to which conversation
// so we can resume the right one when Slack sends the approval
const workflowToConversation = new Map<string, string>();

export const store = {
  // Conversation methods
  getConversation(id: string): Conversation | undefined {
    return conversations.get(id);
  },

  createConversation(id: string): Conversation {
    const convo: Conversation = {
      id,
      messages: [],
    };
    conversations.set(id, convo);
    return convo;
  },

  updateConversation(id: string, updates: Partial<Conversation>): void {
    const existing = conversations.get(id);
    if (existing) {
      conversations.set(id, { ...existing, ...updates });
    }
  },

  // Approval tracking
  addPendingApproval(approval: ApprovalRequest): void {
    pendingApprovals.set(approval.workflowRunId, approval);
    workflowToConversation.set(approval.workflowRunId, approval.conversationId);
  },

  getPendingApproval(workflowRunId: string): ApprovalRequest | undefined {
    return pendingApprovals.get(workflowRunId);
  },

  removePendingApproval(workflowRunId: string): void {
    pendingApprovals.delete(workflowRunId);
  },

  getConversationByWorkflow(workflowRunId: string): string | undefined {
    return workflowToConversation.get(workflowRunId);
  },
};
