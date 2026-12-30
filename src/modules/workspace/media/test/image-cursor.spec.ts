import { decodeImageCursor, encodeImageCursor } from '../utils/image-cursor.js';

const folderId = '11111111-1111-4111-8111-111111111111';
const id = '22222222-2222-4222-8222-222222222222';
const byDate = {
  v: 1,
  folderId,
  sort: 'date-desc',
  value: '2026-12-31T00:00:00.123Z',
  id,
} as const;
const invalid = expect.objectContaining({
  response: expect.objectContaining({ code: 'MEDIA_INVALID_CURSOR' }),
});

describe('image cursor', () => {
  it('returns what was encoded, including names outside ASCII', () => {
    expect(
      decodeImageCursor(encodeImageCursor(byDate), folderId, 'date-desc'),
    ).toEqual(byDate);
    const byName = {
      ...byDate,
      sort: 'name-asc',
      value: '図 "a".png',
    } as const;
    expect(
      decodeImageCursor(encodeImageCursor(byName), folderId, 'name-asc'),
    ).toEqual(byName);
  });

  it('rejects another folder or another sort', () => {
    const token = encodeImageCursor(byDate);
    expect(() => decodeImageCursor(token, id, 'date-desc')).toThrow(invalid);
    expect(() => decodeImageCursor(token, folderId, 'date-asc')).toThrow(
      invalid,
    );
    expect(() => decodeImageCursor(token, folderId, 'name-asc')).toThrow(
      invalid,
    );
  });

  it.each([
    '',
    'abc',
    '%%%',
    Buffer.from('null').toString('base64url'),
    encodeImageCursor({ ...byDate, id: 'x' }),
    encodeImageCursor({ ...byDate, value: 'yesterday' }),
    encodeImageCursor({ ...byDate, value: 5 as never }),
    encodeImageCursor({ ...byDate, v: 2 as never }),
    `${encodeImageCursor(byDate)}=`,
  ])('rejects %j', (token) => {
    expect(() => decodeImageCursor(token, folderId, 'date-desc')).toThrow(
      invalid,
    );
  });
});
