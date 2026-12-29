/**
 * Photos and videos: choosing them on the phone and sending them.
 * The backend signs each upload (/media/uploads), then the file goes straight from the phone to Cloudinary.
 * Cloudinary's address and signature come from the backend: no key is in the app.
 */
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { VIDEO_SECONDS_MAX } from '@/constants/posts';
import { ApiError, postJson } from '@/services/api-client';

export type MediaKind = 'image' | 'video';

/** A file in the form: just chosen on this phone, or already in the post being edited. */
export type MediaDraft = {
  key: string;
  kind: MediaKind;
  /** The picture to show. Nothing for a video from the phone. */
  previewUri?: string;
  seconds: number | null;
  /** Size in MB, if it is heavy enough to warn about it. */
  heavyMb?: number;
  /** On this phone. Nothing if the file is already in the post. */
  local?: { uri: string; name: string; type: string; file?: File };
  /** Its id, once it has been sent. */
  uploadedId?: string;
};

/** Limits of our Cloudinary plan. */
const IMAGE_MB_MAX = 10;
const IMAGE_PIXELS_MAX = 25_000_000;
/** Cloudinary's free plan refuses to convert heavier videos (it accepts files up to 100 MB otherwise). */
const VIDEO_MB_MAX = 40;
/** Above this, people are told that sending can take long and use a lot of data. */
const HEAVY_MB = 15;
/**
 * Give up when nothing moved for this long. There is no limit on the total time:
 * a video can need 10 minutes on a slow connection. Cloudinary also needs a moment after the last byte.
 */
const STALLED_MS = 2 * 60_000;

/** `quality` below 1 makes photos lighter to send. */
const OPTIONS = { quality: 0.7, videoMaxDuration: VIDEO_SECONDS_MAX } as const;

/** Code of the error when Cloudinary doesn't accept a file (damaged, unknown format...). */
export const UPLOAD_REFUSED = 'UPLOAD_REFUSED';

/** Code of the error after `signal` was aborted. */
export const UPLOAD_CANCELLED = 'UPLOAD_CANCELLED';

type Picked = { drafts: MediaDraft[]; error?: string };

export async function chooseFromGallery(limit: number): Promise<Picked> {
  // iPhones otherwise ask after the video was chosen (Expo guide). The choice still works if refused.
  if (Platform.OS === 'ios') await ImagePicker.requestMediaLibraryPermissionsAsync();
  const result = await ImagePicker.launchImageLibraryAsync({
    ...OPTIONS,
    mediaTypes: ['images', 'videos'],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    orderedSelection: true,
  });
  return check(result, limit);
}

export async function openCamera(kind: MediaKind): Promise<Picked> {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) return { drafts: [], error: 'Allow the camera for SafeVoice in the settings of your phone.' };
  const result = await ImagePicker.launchCameraAsync({ ...OPTIONS, mediaTypes: [kind === 'video' ? 'videos' : 'images'] });
  return check(result, 1);
}

function check(result: ImagePicker.ImagePickerResult, limit: number): Picked {
  if (result.canceled) return { drafts: [] };
  const errors = new Set<string>();
  const drafts: MediaDraft[] = [];
  for (const asset of result.assets.slice(0, limit)) {
    const problem = problemWith(asset);
    if (problem) errors.add(problem);
    else drafts.push(toDraft(asset));
  }
  if (result.assets.length > limit) errors.add(`Only ${limit} more could be added.`);
  return { drafts, error: errors.size > 0 ? [...errors].join(' ') : undefined };
}

function problemWith(asset: ImagePicker.ImagePickerAsset) {
  const megabytes = (asset.fileSize ?? 0) / 1_000_000;
  if (asset.type === 'video') {
    // Half a second of tolerance: a "30 s" recording often lasts 30.2 s.
    if ((milliseconds(asset) ?? 0) > VIDEO_SECONDS_MAX * 1000 + 500) return `Choose a video of ${VIDEO_SECONDS_MAX} seconds or less.`;
    return megabytes > VIDEO_MB_MAX ? `This video is over ${VIDEO_MB_MAX} MB. Choose a shorter one, or record it in a lower quality.` : undefined;
  }
  const tooLarge = megabytes > IMAGE_MB_MAX || asset.width * asset.height > IMAGE_PIXELS_MAX;
  return tooLarge ? 'This photo is too large. Choose another one.' : undefined;
}

/** In a browser the picker gives seconds instead of milliseconds. */
function milliseconds({ duration }: ImagePicker.ImagePickerAsset) {
  return duration && Platform.OS === 'web' ? duration * 1000 : duration;
}

function secondsOf(asset: ImagePicker.ImagePickerAsset) {
  const duration = milliseconds(asset);
  return duration ? Math.round(duration / 1000) : null;
}

let nextKey = 1;

function toDraft(asset: ImagePicker.ImagePickerAsset): MediaDraft {
  const kind: MediaKind = asset.type === 'video' ? 'video' : 'image';
  const megabytes = Math.round((asset.fileSize ?? 0) / 1_000_000);
  return {
    key: `new-${nextKey++}`,
    kind,
    previewUri: kind === 'image' ? asset.uri : undefined,
    seconds: secondsOf(asset),
    heavyMb: megabytes >= HEAVY_MB ? megabytes : undefined,
    local: {
      uri: asset.uri,
      name: kind === 'video' ? 'video.mp4' : 'photo.jpg', // never the real file name: it can tell a date or a person
      type: asset.mimeType ?? (kind === 'video' ? 'video/mp4' : 'image/jpeg'),
      file: asset.file,
    },
  };
}

type SignedUpload = { id: string; url: string; fields: Record<string, string> };

/** Sends one file. Returns the id to put in `media` when the post is shared. */
export async function uploadMedia(
  draft: MediaDraft,
  onProgress: (share: number) => void,
  signal: AbortSignal,
): Promise<string> {
  if (!draft.local) throw new Error('This file is already in the post.');
  const { id, url, fields } = await postJson<SignedUpload>('/media/uploads', { kind: draft.kind }, { auth: true });

  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  const { file, ...local } = draft.local;
  // React Native reads the file from `uri` while sending. A browser needs the file itself.
  if (file) form.append('file', file, local.name);
  else form.append('file', local as unknown as Blob);

  await sendForm(url, form, onProgress, signal);
  return id;
}

const NOT_SENT = "Your photo or video wasn't sent. Check your connection and try again.";

/** XMLHttpRequest, because fetch can't tell how much was sent. */
function sendForm(url: string, form: FormData, onProgress: (share: number) => void, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    let timer: ReturnType<typeof setTimeout>;
    const cancel = () => stop('Cancelled.', UPLOAD_CANCELLED);
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    };
    const fail = (message: string, code: string) => {
      finish();
      reject(new ApiError(message, code, request.status));
    };
    const stop = (message: string, code: string) => {
      fail(message, code); // first, so that the answer of abort() is ignored
      request.abort();
    };
    const offline = () => fail(NOT_SENT, 'NETWORK');
    const stillMoving = () => {
      clearTimeout(timer);
      timer = setTimeout(() => stop(NOT_SENT, 'NETWORK'), STALLED_MS);
    };

    if (signal.aborted) return cancel();
    signal.addEventListener('abort', cancel);
    request.open('POST', url);
    request.upload.onprogress = ({ loaded, total }) => {
      stillMoving();
      onProgress(total > 0 ? loaded / total : 0);
    };
    request.onload = () => {
      finish();
      if (request.status >= 200 && request.status < 300) return resolve();
      console.warn('Cloudinary refused a file:', request.status, request.responseText);
      fail("This photo or video couldn't be added.", UPLOAD_REFUSED);
    };
    request.onerror = offline;
    stillMoving();
    request.send(form);
  });
}
