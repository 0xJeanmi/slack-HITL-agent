import { NextRequest, NextResponse } from 'next/server';
import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { store } from '@/lib/store';
import { AGENT_INSTRUCTIONS } from '@/lib/agent/instructions';
import { sendApprovalMessage } from '@/lib/slack/messages';
import type { Message, ApprovalRequest } from '@/lib/types';

// POST /api/agent
// Main endpoint for chat interactions
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, conversationId } = body;

    if (!message || !conversationId) {
      return NextResponse.json(
        { error: 'Missing message or conversationId' },
        { status: 400 }
      );
    }

    // Get or create conversation
    let conversation = store.getConversation(conversationId);
    if (!conversation) {
      conversation = store.createConversation(conversationId);
    }

    // Check if we're waiting for approval
    if (conversation.pendingApproval) {
      return NextResponse.json({
        response: "I'm still waiting for approval on your previous request. " +
                  "Our team is reviewing it and you'll hear back soon!",
        status: 'pending',
        conversationId,
      });
    }

    // Add user message to history
    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: message,
      timestamp: new Date(),
    };
    conversation.messages.push(userMessage);

    // Build messages for the LLM
    const llmMessages = [
      { role: 'system' as const, content: AGENT_INSTRUCTIONS },
      ...conversation.messages.map(m => ({
        role: m.role as 'user' | 'assistant' | 'system',
        content: m.content,
      })),
    ];

    // First, analyze what the user wants
    const analysisResult = await generateText({
      model: openai('gpt-5.1'),
      messages: llmMessages,
      system: `${AGENT_INSTRUCTIONS}
      
Analyze this request. If it requires approval (refunds over $100, any cancellation, or account deletion), 
respond with [NEEDS_APPROVAL:type:reason:amount] at the start of your message.
Types: refund, cancellation, deletion, other
Amount should be a number or 0 if not applicable.

Example: [NEEDS_APPROVAL:refund:Refund request over $100:150] I'd be happy to help with that refund...`,
    });

    let responseText = analysisResult.text;
    let needsApproval = false;
    let approvalType: ApprovalRequest['type'] = 'other';
    let approvalReason = '';
    let amount: number | undefined;

    // Check if approval is needed
    const approvalMatch = responseText.match(/\[NEEDS_APPROVAL:(\w+):([^:]+):(\d+(?:\.\d+)?)\]/);
    if (approvalMatch) {
      needsApproval = true;
      approvalType = approvalMatch[1] as ApprovalRequest['type'];
      approvalReason = approvalMatch[2];
      amount = parseFloat(approvalMatch[3]) || undefined;
      // Remove the tag from the response
      responseText = responseText.replace(/\[NEEDS_APPROVAL:[^\]]+\]\s*/g, '').trim();
    }

    if (needsApproval) {
      const workflowRunId = crypto.randomUUID();
      
      const approvalRequest: ApprovalRequest = {
        workflowRunId,
        conversationId,
        type: approvalType,
        description: approvalReason,
        amount: amount && amount > 0 ? amount : undefined,
        userMessage: message,
      };

      // Store the pending approval
      store.addPendingApproval(approvalRequest);
      store.updateConversation(conversationId, { 
        pendingApproval: true,
        workflowRunId,
      });

      // Send to Slack
      try {
        await sendApprovalMessage({ request: approvalRequest });
      } catch (slackError) {
        console.error('Failed to send Slack message:', slackError);
        // Continue anyway - maybe Slack isn't configured
      }

      // Add assistant message about pending approval
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: responseText || "I've submitted your request for review. Our team will take a look shortly!",
        timestamp: new Date(),
        status: 'pending',
      };
      conversation.messages.push(assistantMessage);
      store.updateConversation(conversationId, { messages: conversation.messages });

      return NextResponse.json({
        response: assistantMessage.content,
        status: 'pending_approval',
        conversationId,
        workflowRunId,
      });
    }

    // No approval needed - just respond
    const assistantMessage: Message = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: responseText,
      timestamp: new Date(),
    };
    conversation.messages.push(assistantMessage);
    store.updateConversation(conversationId, { messages: conversation.messages });

    return NextResponse.json({
      response: responseText,
      status: 'completed',
      conversationId,
    });

  } catch (error) {
    console.error('Agent error:', error);
    return NextResponse.json(
      { error: 'Something went wrong processing your request' },
      { status: 500 }
    );
  }
}

// GET /api/agent?conversationId=xxx
// Get conversation status (for polling)
export async function GET(request: NextRequest) {
  const conversationId = request.nextUrl.searchParams.get('conversationId');
  
  if (!conversationId) {
    return NextResponse.json({ error: 'Missing conversationId' }, { status: 400 });
  }

  const conversation = store.getConversation(conversationId);
  if (!conversation) {
    return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  }

  return NextResponse.json({
    conversationId,
    pendingApproval: conversation.pendingApproval || false,
    messageCount: conversation.messages.length,
    lastMessage: conversation.messages[conversation.messages.length - 1],
  });
}
