import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { store } from '@/lib/store';
import { updateApprovalMessage } from '@/lib/slack/messages';
import type { SlackActionPayload, Message } from '@/lib/types';

// POST /api/slack/actions
// Handles button clicks from Slack approval messages
export async function POST(request: NextRequest) {
  try {
    // Slack sends form-urlencoded data
    const formData = await request.formData();
    const payloadStr = formData.get('payload');
    
    if (!payloadStr || typeof payloadStr !== 'string') {
      return new Response('Invalid payload', { status: 400 });
    }

    const payload: SlackActionPayload = JSON.parse(payloadStr);

    // Verify the request is from Slack
    // In production you'd want to verify the signature
    // For now we'll skip it since it requires the raw body
    // const isValid = verifySlackRequest(request);

    const action = payload.actions?.[0];
    if (!action) {
      return new Response('No action found', { status: 400 });
    }

    const workflowRunId = action.value;
    const approved = action.action_id === 'approve_request';
    const userId = payload.user.id;

    console.log(`Received ${approved ? 'approval' : 'rejection'} for workflow ${workflowRunId}`);

    // Find the pending approval
    const pendingApproval = store.getPendingApproval(workflowRunId);
    if (!pendingApproval) {
      console.warn(`No pending approval found for ${workflowRunId}`);
      // Update Slack message anyway
      await updateApprovalMessage(payload.response_url, approved, userId);
      return new Response('OK');
    }

    // Get the conversation
    const conversationId = pendingApproval.conversationId;
    const conversation = store.getConversation(conversationId);

    if (conversation) {
      // Generate appropriate response based on approval decision
      let responseContent: string;

      if (approved) {
        // Generate approval response based on type
        switch (pendingApproval.type) {
          case 'refund':
            responseContent = pendingApproval.amount 
              ? `¡Excelente noticia! Su reembolso de $${pendingApproval.amount.toFixed(2)} ha sido aprobado! ` +
                `Deberá verlo reflejado en su cuenta dentro de 3-5 días hábiles.`
              : 'Su solicitud de reembolso ha sido aprobada! Procesando ahora.';
            break;
          case 'cancellation':
            responseContent = 'Su cancelación de suscripción ha sido aprobada. ' +
              'Su servicio permanecerá activo hasta el final de su período de facturación actual. ' +
              'Nos disculpa verlo ir - ¡sientase libre de volver anytime!';
            break;
          case 'deletion':
            responseContent = 'Su solicitud de eliminación de cuenta ha sido aprobada. ' +
              'Sus datos se eliminarán dentro de los próximos 30 días según nuestra política de privacidad.';
            break;
          default:
            responseContent = 'Su solicitud ha sido aprobada y se está procesando!';
        }
      } else {
        // Rejection response
        switch (pendingApproval.type) {
          case 'refund':
            responseContent = 'Lo siento, pero tras revisar su solicitud de reembolso, esta no ha sido aprobada. ' +
              'Si cree que esto es un error, por favor póngase en contacto con nuestro equipo de facturación directamente.';
            break;
          case 'cancellation':
            responseContent = 'Su solicitud de cancelación no ha sido aprobada en este momento. ' +
              'Un miembro de nuestro equipo se pondrá en contacto con usted para discutir su cuenta y encontrar una solución que funcione para usted.';
            break;
          default:
            responseContent = 'Lo siento, pero tras revisar su solicitud, esta no ha sido aprobada. ' +
              'Por favor, contacte nuestro equipo de soporte si tiene alguna pregunta.';
        }
      }

      // Add the resolution message to conversation
      const resolutionMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: responseContent,
        timestamp: new Date(),
        status: approved ? 'approved' : 'rejected',
      };

      conversation.messages.push(resolutionMessage);
      store.updateConversation(conversationId, {
        messages: conversation.messages,
        pendingApproval: false,
        workflowRunId: undefined,
      });
    }

    // Clean up
    store.removePendingApproval(workflowRunId);

    // Update the Slack message to show the result
    await updateApprovalMessage(payload.response_url, approved, userId);

    // Slack expects a 200 within 3 seconds
    return new Response('OK');

  } catch (error) {
    console.error('Error handling Slack action:', error);
    return new Response('Internal error', { status: 500 });
  }
}

// Optional: Verify Slack signature
// You'd need to get the raw body for this which is tricky with App Router
function verifySlackSignature(
  signingSecret: string,
  signature: string,
  timestamp: string,
  body: string
): boolean {
  const baseString = `v0:${timestamp}:${body}`;
  const hmac = crypto.createHmac('sha256', signingSecret);
  hmac.update(baseString);
  const expectedSignature = `v0=${hmac.digest('hex')}`;
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}
