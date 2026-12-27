import { env } from '../config/env.js';
import { ProviderError } from './ProviderError.js';

const TIMEOUT_MS = 10_000;

/**
 * Sends one message. https://core.telegram.org/bots/api#sendmessage
 *
 * Unlike getJson(), it never repeats the request by itself. After a timeout nobody knows
 * whether the message has arrived, and a blind retry would send it twice. The queue in
 * telegramService.js decides about the next attempt.
 *
 * The error has canRetry and, when Telegram asks for a pause, retryAfterSeconds.
 * The token is a part of the address, so the address never gets into an error or a log.
 */
export async function sendTelegramMessage(chatId, text) {
  let response;
  let body;
  try {
    response = await fetch(
      `${env.telegram.apiUrl}/bot${env.telegram.token}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    );
    body = await response.json();
  } catch {
    // The original error is left out on purpose: it could contain the address
    throw Object.assign(new ProviderError('UNREACHABLE', 'Telegram is not reachable'), {
      canRetry: true,
    });
  }
  if (body.ok === true) {
    return;
  }

  const isTemporary = response.status === 429 || response.status >= 500;
  const message = isTemporary
    ? 'Telegram asks to wait'
    : 'Telegram refused the message. Check the token, the chat ID and that the bot is in the chat';
  throw Object.assign(
    new ProviderError(isTemporary ? 'RATE_LIMITED' : 'REQUEST_REJECTED', message),
    { canRetry: isTemporary, retryAfterSeconds: body.parameters?.retry_after },
  );
}
