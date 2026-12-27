// A photo and a voice small enough to travel inside one transaction.
import type { Picture } from './sealing.ts';

const shrink = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));

const picture = (file: Blob) =>
  createImageBitmap(file).catch(() => {
    throw new Error('This file is not a picture the browser can open.');
  });

/** Throws if the file is no picture. */
export const checkPhoto = async (file: Blob): Promise<void> => (await picture(file)).close();

/** Makes a photo smaller, first in quality and then in size, until it takes at most `limit` bytes. */
export async function preparePhoto(file: Blob, limit: number): Promise<Picture> {
  const whole = await picture(file);
  const canvas = document.createElement('canvas');
  for (const longest of [1600, 1280, 1000, 800, 640]) {
    const scale = Math.min(1, longest / Math.max(whole.width, whole.height));
    canvas.width = Math.round(whole.width * scale);
    canvas.height = Math.round(whole.height * scale);
    canvas.getContext('2d')!.drawImage(whole, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.84, 0.72, 0.6]) {
      // A browser that cannot write WebP gives a PNG instead, which is far too big for a photo.
      let small = await shrink(canvas, 'image/webp', quality);
      if (small?.type !== 'image/webp') small = await shrink(canvas, 'image/jpeg', quality);
      if (small && small.size <= limit) return { type: small.type, bytes: new Uint8Array(await small.arrayBuffer()) };
    }
  }
  throw new Error('This photo could not be made small enough. Try another one.');
}

export const LONGEST_VOICE = 30;

/** Starts recording. `stop` gives the recording, which ends by itself after half a minute. */
export async function recordVoice(ended: () => void): Promise<{ stop: () => Promise<Picture> }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, channelCount: 1 } }).catch(() => {
    throw new Error('The browser was not allowed to use the microphone.');
  });
  const type = ['audio/webm;codecs=opus', 'audio/mp4'].find((candidate) => MediaRecorder.isTypeSupported(candidate));
  const recorder = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 14_000 });
  const pieces: Blob[] = [];
  recorder.ondataavailable = (event) => pieces.push(event.data);
  const done = new Promise<Picture>((finish) => {
    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      const whole = new Blob(pieces, { type: recorder.mimeType });
      finish({ type: whole.type.split(';')[0]!, bytes: new Uint8Array(await whole.arrayBuffer()) });
    };
  });
  recorder.start();
  const limit = setTimeout(ended, LONGEST_VOICE * 1000);
  return {
    stop: () => {
      clearTimeout(limit);
      if (recorder.state !== 'inactive') recorder.stop();
      return done;
    },
  };
}

export const SAFE_MEDIA = /^(image\/(webp|jpeg|png)|audio\/(webm|mp4|ogg))$/;

/** An address for a picture or a recording. Letters come from strangers, so anything that is not one of these is ignored. */
export const mediaUrl = (media: Picture | undefined): string =>
  media && SAFE_MEDIA.test(media.type) ? URL.createObjectURL(new Blob([new Uint8Array(media.bytes)], { type: media.type })) : '';
