import { send } from './api-client';
import type { CardAttachment } from './api-contract';

const fileData = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
  reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
  reader.readAsDataURL(file);
});

/** Uploads description attachments using the shared card endpoint and existing size limits. */
export async function uploadCardDescriptionFiles(cardId: string, files: File[]): Promise<CardAttachment[]> {
  if (files.length > 10) throw new Error('Envie no máximo 10 anexos por vez.');
  const oversized=files.find(file=>file.size>10_000_000);
  if(oversized)throw new Error(`O arquivo ${oversized.name} excede o limite de 10 MB.`);
  return Promise.all(files.map(async file => {
    const attachment = await send<{ id: string }>(`/cards/${cardId}/attachments`, 'POST', {
      name: file.name || 'anexo',
      mime_type: file.type || 'application/octet-stream',
      data: await fileData(file),
    });
    return { id: attachment.id, name: file.name || 'anexo', mime_type: file.type || 'application/octet-stream', size_bytes: file.size, created_at: new Date().toISOString() };
  }));
}
