import { pool } from '../config/database.js';
import { env } from '../config/env.js';
import { sendTelegramMessage } from '../integrations/telegramClient.js';
import { findIntegrationByProvider } from '../repositories/integrationRepository.js';
import { setConnectionStatus } from '../repositories/syncRepository.js';
import * as telegramRepository from '../repositories/telegramRepository.js';
import { AppError } from '../utils/AppError.js';

/** Telegram allows about 20 messages a minute in one group. The rest waits a minute. */
const MESSAGES_PER_RUN = 15;
const MAX_ATTEMPTS = 5;

/** Returns the chat, or null while Telegram is off or not configured. */
async function getActiveChat() {
  const { id, isEnabled, config } = await findIntegrationByProvider('telegram');
  return isEnabled && env.telegram.token && config.chatId
    ? { integrationId: id, chatId: config.chatId }
    : null;
}

/**
 * Prepares messages inside the transaction that saves the alerts.
 * messages: [{ dedupeKey, topic, body }]
 */
export async function queueMessages(client, messages) {
  if (messages.length === 0 || !(await getActiveChat())) {
    return 0;
  }
  return telegramRepository.enqueueMessages(
    client,
    messages,
    env.telegram.cooldownMinutes,
  );
}

/** One message at a time. Returns how many were delivered. */
export async function sendPendingMessages() {
  const chat = await getActiveChat();
  if (!chat) {
    return 0;
  }
  await telegramRepository.dropOldMessages();
  const messages = await telegramRepository.claimMessages(MESSAGES_PER_RUN);

  let sentCount = 0;
  for (const message of messages) {
    try {
      await sendTelegramMessage(chat.chatId, message.body);
      await telegramRepository.markSent(message.id);
      sentCount += 1;
    } catch (error) {
      if (!error.canRetry || message.attempts >= MAX_ATTEMPTS) {
        await telegramRepository.markFailed(message.id);
      } else {
        // 1, 2, 4 and 8 minutes, unless Telegram names its own time
        const seconds = error.retryAfterSeconds ?? 60 * 2 ** (message.attempts - 1);
        await telegramRepository.postponeMessage(message.id, seconds);
      }
      await setConnectionStatus(pool, chat.integrationId, 'unavailable');
      // The next message would most likely meet the same problem. It returns to the
      // queue by itself, see claimMessages().
      throw error;
    }
  }
  if (sentCount > 0) {
    await setConnectionStatus(pool, chat.integrationId, 'connected');
  }
  return sentCount;
}

/** The button "Send test". Works before the switch is on, to check the settings first. */
export async function sendTestMessage({ id, config }) {
  if (!env.telegram.token || !config.chatId) {
    await setConnectionStatus(pool, id, 'not_configured');
    throw new AppError(
      409,
      'NOT_CONFIGURED',
      'Set TELEGRAM_BOT_TOKEN in the environment of the server and a chat ID here',
    );
  }
  try {
    await sendTelegramMessage(config.chatId, 'UNDERCORE: this is a test message');
  } catch (error) {
    await setConnectionStatus(pool, id, 'unavailable');
    throw error;
  }
  await setConnectionStatus(pool, id, 'connected');
}
