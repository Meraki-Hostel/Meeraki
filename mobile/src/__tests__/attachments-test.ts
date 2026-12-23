import { MAX_ATTACHMENTS, addAttachment, checkVideo, isVideo, videoMimeType } from '@/lib/attachments';

const MB = 1024 * 1024;

test('recognises MP4 and QuickTime from the reported type', () => {
  expect(videoMimeType({ mimeType: 'video/mp4' })).toBe('video/mp4');
  expect(videoMimeType({ mimeType: 'video/quicktime' })).toBe('video/quicktime');
  expect(videoMimeType({ mimeType: 'VIDEO/MP4' })).toBe('video/mp4');
});

test('falls back to the extension when the type is missing or generic', () => {
  expect(videoMimeType({ mimeType: null, fileName: 'clip.mp4' })).toBe('video/mp4');
  expect(videoMimeType({ mimeType: undefined, fileName: 'IMG_0001.MOV' })).toBe('video/quicktime');
  expect(videoMimeType({ mimeType: 'application/octet-stream', fileName: 'a.Mp4' })).toBe('video/mp4');
  expect(videoMimeType({ mimeType: '', fileName: null, uri: 'file:///cache/ImagePicker/abc.MOV' })).toBe('video/quicktime');
});

test('rejects unsupported formats, even with a friendly extension', () => {
  expect(videoMimeType({ mimeType: 'video/webm', fileName: 'x.webm' })).toBeNull();
  expect(videoMimeType({ mimeType: 'video/x-matroska', fileName: 'x.mp4' })).toBeNull();
  expect(videoMimeType({ mimeType: null, fileName: 'x.mkv' })).toBeNull();
  expect(videoMimeType({ mimeType: null, fileName: 'x.avi' })).toBeNull();
  expect(videoMimeType({ mimeType: 'image/jpeg', fileName: 'x.mp4' })).toBeNull();
});

test('missing metadata is handled safely', () => {
  expect(videoMimeType({})).toBeNull();
  expect(videoMimeType({ mimeType: null, fileName: null, uri: null })).toBeNull();
  expect(videoMimeType({ fileName: 'noextension' })).toBeNull();
  expect(isVideo(null)).toBe(false);
  expect(isVideo(undefined)).toBe(false);
  expect(isVideo('video/quicktime')).toBe(true);
  expect(isVideo('image/jpeg')).toBe(false);
});

test('accepts a video within the limit', () => {
  expect(checkVideo('video/mp4', 4 * MB, 5)).toBeNull();
  expect(checkVideo('video/quicktime', 5 * MB, 5)).toBeNull();
});

test('rejects a video above the limit with the actual size and the limit', () => {
  expect(checkVideo('video/mp4', 12.4 * MB, 5)).toBe('This video is 12.4 MB; the limit is 5 MB.');
});

test('rejects unsupported types and unreadable sizes', () => {
  expect(checkVideo(null, MB, 5)).toMatch(/MP4 or MOV/);
  expect(checkVideo('video/webm', MB, 5)).toMatch(/MP4 or MOV/);
  expect(checkVideo('video/mp4', 0, 5)).toMatch(/read/);
  expect(checkVideo('video/mp4', null, 5)).toMatch(/read/);
  expect(checkVideo('video/mp4', NaN, 5)).toMatch(/read/);
});

test('skips the size check when the limit is unknown', () => {
  expect(checkVideo('video/mp4', 500 * MB)).toBeNull();
  expect(checkVideo('video/mp4', 500 * MB, null)).toBeNull();
  expect(checkVideo('video/mp4', 500 * MB, undefined)).toBeNull();
});

test('allows at most three attachments across photos and videos', () => {
  const f = (n: number) => ({ uri: `file:///${n}` });
  let list: { uri: string }[] = [];
  for (let i = 1; i <= 5; i++) list = addAttachment(list, f(i));
  expect(MAX_ATTACHMENTS).toBe(3);
  expect(list.map((x) => x.uri)).toEqual(['file:///1', 'file:///2', 'file:///3']);
});

test('adding the same file twice keeps one copy', () => {
  const a = { uri: 'file:///a' };
  expect(addAttachment(addAttachment([], a), a)).toHaveLength(1);
});
