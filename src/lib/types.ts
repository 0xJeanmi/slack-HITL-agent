// Shared types across the application

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  status?: 'pending' | 'approved' | 'rejected';
}

export interface Conversation {
  id: string;
  messages: Message[];
  workflowRunId?: string;
  pendingApproval?: boolean;
}

export interface ApprovalRequest {
  workflowRunId: string;
  conversationId: string;
  type: 'refund' | 'cancellation' | 'deletion' | 'other';
  description: string;
  amount?: number;
  userMessage: string;
}

export interface ApprovalDecision {
  approved: boolean;
  approvedBy?: string;
  comment?: string;
  decidedAt: Date;
}

// Slack payload when user clicks a button
export interface SlackActionPayload {
  type: string;
  user: {
    id: string;
    username: string;
  };
  actions: Array<{
    action_id: string;
    value: string;
  }>;
  response_url: string;
  message: {
    ts: string;
  };
  channel: {
    id: string;
  };
}
