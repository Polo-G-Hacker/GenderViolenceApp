/**
 * Talks to Cloudinary, where photos and videos are kept.
 * Docs: https://cloudinary.com/documentation/image_upload_api_reference
 * The phone sends its file straight to Cloudinary with a signature made here,
 * so the API secret never leaves the backend and files never touch the server's disk.
 */
import { createHash } from 'node:crypto';

/** Longest video kept, in seconds. Same limit as the app. */
export const MAX_VIDEO_SECONDS = 30;

/**
 * Applied by Cloudinary BEFORE the file is stored: a smaller file, without hidden data (GPS position,
 * phone model). Never remove `fl_force_strip`: without it the stored photo keeps the GPS position.
 * A format that is not in `allowed_formats` (e.g. an iPhone's HEIC) is converted to `format`.
 */
const INCOMING = {
  image: { allowed_formats: 'jpg,png', format: 'jpg', transformation: 'c_limit,fl_force_strip,h_1600,q_auto,w_1600' },
  video: {
    allowed_formats: 'mp4',
    format: 'mp4',
    transformation: `c_limit,du_${MAX_VIDEO_SECONDS},fl_force_strip,h_1280,q_auto,vc_h264,w_1280`,
  },
};

const TIMEOUT_MS = 10_000;

export function createCloudinaryService({ cloudName, apiKey, apiSecret, fetch = globalThis.fetch, now = () => new Date() }) {
  const api = `https://api.cloudinary.com/v1_1/${cloudName}`;

  /** What the phone needs to upload one file. Cloudinary refuses it after one hour, or if a field is changed. */
  function signUpload({ kind, publicId }) {
    return { url: `${api}/${kind}/upload`, fields: signed({ ...INCOMING[kind], overwrite: 'false', public_id: publicId }) };
  }

  /** The stored file, as Cloudinary describes it (never as the app describes it), or null if there is none. */
  async function describe({ kind, publicId }) {
    const path = `${api}/resources/${kind}/upload/${publicId}?media_metadata=true`; // for the length of a video
    const response = await fetch(path, {
      headers: { authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404) return null;
    const file = await answer(response);
    return {
      url: file.secure_url,
      width: file.width ?? null,
      height: file.height ?? null,
      seconds: file.duration ? Math.round(file.duration) : null,
    };
  }

  /** Deletes the file, also from Cloudinary's copies around the world. A file already gone is fine. */
  async function destroy({ kind, publicId }) {
    const response = await fetch(`${api}/${kind}/destroy`, {
      method: 'POST',
      body: new URLSearchParams(signed({ invalidate: 'true', public_id: publicId })),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const { result } = await answer(response);
    if (result !== 'ok' && result !== 'not found') throw new Error(`Cloudinary did not delete ${publicId}: ${result}`);
  }

  /** Signature: every field in alphabetical order, then the secret, hashed. */
  function signed(fields) {
    const all = { ...fields, timestamp: String(Math.floor(now().getTime() / 1000)) };
    const text = Object.keys(all).sort().map((name) => `${name}=${all[name]}`).join('&');
    const signature = createHash('sha256').update(text + apiSecret).digest('hex');
    return { ...all, api_key: apiKey, signature };
  }

  return { signUpload, describe, destroy };
}

/** A small picture of the file for the feed: a lighter photo, or the first image of a video. */
export function previewUrl({ kind, url }) {
  const small = url.replace('/upload/', kind === 'video' ? '/upload/c_limit,f_jpg,q_auto,so_0,w_800/' : '/upload/c_limit,q_auto,w_800/');
  return kind === 'video' ? small.replace(/\.\w+$/, '.jpg') : small;
}

async function answer(response) {
  if (response.ok) return response.json();
  throw new Error(`Cloudinary refused the request (HTTP ${response.status}): ${await response.text()}`);
}
