import { api, send } from './api-client';
import type { Preferences, User } from './api-contract';

type PushConfig = { enabled: boolean; public_key: string | null; subscribed: boolean };

export function updateAccountProfile(body: Record<string, unknown>) {
  return send<User>('/account', 'PATCH', body);
}

export function updateAccountPreference(key: keyof Preferences, value: Preferences[keyof Preferences]) {
  return send<User>('/account/preferences', 'PATCH', { [key]: value });
}

export function requestAccountMfaChange(enabled: boolean, currentPassword: string) {
  return send<{ challenge_id: string; email_hint: string }>('/account/mfa/challenge', 'POST', {
    action: enabled ? 'disable' : 'enable',
    current_password: currentPassword,
  });
}

export function confirmAccountMfaChange(challengeId: string, code: string) {
  return send<{ enabled: boolean }>('/account/mfa/confirm', 'POST', {
    challenge_id: challengeId,
    code,
  });
}

export function readAccountAvatar(
  file: File | null,
  onData: (dataUrl: string) => void,
  onError: (message: string) => void,
) {
  if (!file) return;
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 250000) {
    onError('Escolha uma imagem PNG, JPEG ou WebP de até 250 KB.');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => onData(String(reader.result));
  reader.readAsDataURL(file);
}

function vapidKeyBytes(value: string): ArrayBuffer {
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const decoded = atob(value.replace(/-/g, '+').replace(/_/g, '/') + padding);
  const bytes = new Uint8Array(decoded.length);
  for (let index = 0; index < decoded.length; index += 1) bytes[index] = decoded.charCodeAt(index);
  return bytes.buffer;
}

/** Performs the same browser registration and API subscription sequence in every product. */
export async function changePushSubscription(enabled: boolean) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || typeof Notification === 'undefined')
    throw new Error('Este navegador não oferece notificações push.');
  if (!window.isSecureContext) throw new Error('Notificações push exigem HTTPS ou localhost.');
  if (enabled) {
    const config = await api<PushConfig>('/notifications/push/config');
    if (!config.enabled || !config.public_key) throw new Error('O serviço push ainda não está configurado neste ambiente.');
    const registration = await navigator.serviceWorker.register('/push-worker.js', { scope: '/' });
    const existing = await registration.pushManager.getSubscription();
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('Permissão de notificações não concedida pelo navegador.');
    const subscription = existing || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKeyBytes(config.public_key) });
    await send('/notifications/push/subscription', 'PUT', subscription.toJSON());
    return true;
  }
  const registration = await navigator.serviceWorker.getRegistration('/');
  const existing = await registration?.pushManager.getSubscription();
  if (existing) {
    await send('/notifications/push/subscription', 'DELETE', { endpoint: existing.endpoint });
    await existing.unsubscribe();
  }
  return false;
}
