import { chatModels, defaultChatModel } from '../src/siteConfig';

const allowedTextModels = new Set([...chatModels.map(model => model.id), 'gemini-flash-latest']);

/** Public callers may select only the site's configured text models. */
export function safeTextModel(value: unknown): string {
  return typeof value === 'string' && allowedTextModels.has(value) ? value : defaultChatModel;
}

/** Never serialize SDK error bodies or caller-controlled values into logs. */
export function providerErrorDetails(error: unknown): { status?: number } {
  try {
    const status = (error as { status?: unknown } | null)?.status;
    return typeof status === 'number' && Number.isInteger(status) && status >= 400 && status <= 599
      ? { status } : {};
  } catch {
    return {};
  }
}

export function sendProviderError(res: import('express').Response, error: unknown, message: string) {
  const { status } = providerErrorDetails(error);
  return res.status(status === 429 ? 429 : 502).json({ error: message });
}

/** Distinguish an observed provider/server deadline from unavailable capacity. */
export function chatProviderFailure(error:unknown,deadlineAborted:boolean) {
  const {status:providerStatus}=providerErrorDetails(error);
  if(providerStatus===429)return {status:429,code:"CHAT_MODEL_QUOTA",providerStatus};
  if(deadlineAborted||providerStatus===504)return {status:504,code:"CHAT_TIMEOUT",providerStatus};
  return {status:503,code:"CHAT_MODEL_UNAVAILABLE",providerStatus};
}
