import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { StorageService } from '../storage.service.js';

const remove = vi.fn();
const from = vi.fn((bucket: string) => ({
  remove,
  getPublicUrl: (path: string) => ({
    data: { publicUrl: `https://cdn.test/${bucket}/${path}` },
  }),
}));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ storage: { from } }),
}));

describe('StorageService', () => {
  const service = new StorageService({
    get: () => 'configured',
  } as unknown as ConfigService);
  const error = vi.spyOn(Logger.prototype, 'error').mockReturnValue();

  beforeEach(() => vi.clearAllMocks());

  it('removes several objects in one call', async () => {
    remove.mockResolvedValue({ data: [], error: null });
    await service.removeAll('media', ['a', 'b']);
    expect(from).toHaveBeenCalledWith('media');
    expect(remove).toHaveBeenCalledExactlyOnceWith(['a', 'b']);
  });

  it('answers 503 and logs the paths when removal fails', async () => {
    remove.mockResolvedValue({ data: null, error: { message: 'down' } });
    await expect(service.removeAll('media', ['a', 'b'])).rejects.toMatchObject({
      status: 503,
      response: { code: 'STORAGE_UNAVAILABLE' },
    });
    expect(error).toHaveBeenCalledWith(expect.stringContaining('a, b'));
  });

  it('keeps remove() best effort', async () => {
    vi.spyOn(Logger.prototype, 'warn').mockReturnValue();
    remove.mockResolvedValue({ data: null, error: { message: 'down' } });
    await expect(service.remove('avatars', 'a')).resolves.toBeUndefined();
  });

  it('builds the public link of an object', () => {
    expect(service.publicUrl('media', 't/f/x.png')).toBe(
      'https://cdn.test/media/t/f/x.png',
    );
  });
});
