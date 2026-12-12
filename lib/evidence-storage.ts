import { put, get, del } from '@vercel/blob';

const pathname = (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('Evidence storage key is invalid');
  return `evidence/${id}`;
};

// Only server-side, authorized file routes call this adapter. Never return Blob URLs.
export function bucket() {
  return {
    async put(id: string, bytes: ArrayBuffer, options: { httpMetadata: { contentType: string } }) {
      try {
        await put(pathname(id), bytes, {
          access: 'private', addRandomSuffix: false,
          contentType: options.httpMetadata.contentType,
        });
      } catch { throw new Error('Evidence storage upload failed'); }
    },
    async get(id: string) {
      try {
        const value = await get(pathname(id), { access: 'private', useCache: false });
        return value?.statusCode === 200 ? { body: value.stream } : null;
      } catch { throw new Error('Evidence storage download failed'); }
    },
    async delete(id: string) {
      try { await del(pathname(id)); }
      catch { throw new Error('Evidence storage deletion failed'); }
    },
  };
}
