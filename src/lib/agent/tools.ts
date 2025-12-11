// Agent tools - these are the actions our support agent can take
// Each tool is a function the LLM can call based on the conversation

import { z } from 'zod';

// Tool definitions with their parameter schemas
// Using Zod for runtime validation

export const tools = {
  getAccountInfo: {
    description: 'Get information about the customer\'s account including plan, balance, and status',
    parameters: z.object({}),
    execute: async () => {
      // In a real app this would hit your database
      // For the demo we return mock data
      return {
        customerId: 'cust_demo123',
        email: 'demo@example.com',
        plan: 'Pro',
        monthlyRate: 49.99,
        balance: 0,
        memberSince: '2023-06-15',
        status: 'active',
      };
    },
  },

  processRefund: {
    description: 'Process a refund for the customer. Refunds over $100 require approval.',
    parameters: z.object({
      amount: z.number().positive().describe('The refund amount in dollars'),
      reason: z.string().describe('Reason for the refund'),
    }),
    execute: async (params: { amount: number; reason: string }) => {
      // This would actually process the refund in production
      console.log(`Processing refund: $${params.amount} - ${params.reason}`);
      return {
        success: true,
        refundId: `ref_${Date.now()}`,
        amount: params.amount,
        estimatedDays: 3,
      };
    },
  },

  cancelSubscription: {
    description: 'Cancel the customer\'s subscription. Always requires approval.',
    parameters: z.object({
      reason: z.string().describe('Why the customer wants to cancel'),
      feedback: z.string().optional().describe('Any additional feedback from the customer'),
    }),
    execute: async (params: { reason: string; feedback?: string }) => {
      console.log(`Cancelling subscription: ${params.reason}`);
      return {
        success: true,
        effectiveDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        message: 'Subscription will remain active until the end of the billing period',
      };
    },
  },

  requestHumanApproval: {
    description: 'Request approval from a human supervisor for sensitive operations',
    parameters: z.object({
      type: z.enum(['refund', 'cancellation', 'deletion', 'other']),
      description: z.string().describe('What needs to be approved'),
      amount: z.number().optional().describe('Amount if applicable'),
    }),
    // This one is special - it triggers the Slack flow
    // The actual execution happens in the workflow
    execute: async () => {
      // Placeholder - workflow handles this
      return { pending: true };
    },
  },
};

// Helper to check if an action requires approval
export function requiresApproval(action: string, params: Record<string, unknown>): boolean {
  if (action === 'cancelSubscription') return true;
  if (action === 'processRefund' && typeof params.amount === 'number' && params.amount > 100) {
    return true;
  }
  return false;
}
