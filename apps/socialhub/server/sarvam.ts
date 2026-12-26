import {ProviderError} from './errors.ts';

/**
 * Sarvam speech: Bulbul text-to-speech and Saaras speech-to-text for the 11 Indian
 * languages the API supports (Malayalam-first here).
 *
 * Docs: https://docs.sarvam.ai/api-reference/text-to-speech/convert and
 *       https://docs.sarvam.ai/api-reference/speech-to-text/transcribe
 * Auth: `api-subscription-key: <SARVAM_API_KEY>`.
 */

export const SARVAM_LANGUAGES = ['ml-IN', 'hi-IN', 'en-IN', 'ta-IN', 'te-IN', 'kn-IN', 'bn-IN', 'gu-IN', 'mr-IN', 'od-IN', 'pa-IN'] as const;
export type SarvamLanguage = (typeof SARVAM_LANGUAGES)[number];

export const SARVAM_TTS_MODELS = ['bulbul:v3', 'bulbul:v4-flash'] as const;
export const SARVAM_STT_MODELS = ['saaras:v4'] as const;
export const SARVAM_MAX_TTS_CHARS = 2500;

const DEFAULT_BASE = 'https://api.sarvam.ai';
const MIME_BY_CODEC: Record<string, string> = {mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac', aac: 'audio/aac', opus: 'audio/opus', linear16: 'audio/L16', mulaw: 'audio/basic', alaw: 'audio/x-alaw-basic'};

export interface SarvamOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export interface TtsInput {
  text: string;
  languageCode?: SarvamLanguage;
  speaker?: string;
  pace?: number;
  pitch?: number;
  codec?: 'mp3' | 'wav' | 'flac' | 'aac' | 'opus';
  model?: (typeof SARVAM_TTS_MODELS)[number];
  sampleRate?: number;
}

export interface SttInput {
  audio: Buffer;
  mime: string;
  filename?: string;
  languageCode?: SarvamLanguage;
  mode?: 'transcribe' | 'translate' | 'verbatim' | 'translit' | 'codemix';
  model?: (typeof SARVAM_STT_MODELS)[number];
  /** Ask for segment timestamps so subtitles can be built from the transcript. */
  timestamps?: 'segment' | 'word';
}

export interface SubtitleSegment {
  text: string;
  start: number;
  end: number;
}

/** SRT timecode: HH:MM:SS,mmm */
export function srtTime(seconds: number): string {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor(ms / 60_000) % 60;
  const s = Math.floor(ms / 1000) % 60;
  const rest = ms % 1000;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':') + ',' + String(rest).padStart(3, '0');
}

/** Builds a SubRip file from timestamped segments. */
export function toSrt(segments: SubtitleSegment[]): string {
  return segments
    .map((seg, index) => `${index + 1}\n${srtTime(seg.start)} --> ${srtTime(seg.end)}\n${seg.text.trim()}\n`)
    .join('\n');
}

function toProviderError(status: number, json: any, text: string): ProviderError {
  const message = String(json?.error?.message ?? json?.message ?? text.slice(0, 200) ?? 'Sarvam request failed');
  const code = String(json?.error?.code ?? '');
  if (status === 402 || code.includes('insufficient_quota')) return new ProviderError(402, 'Sarvam quota exhausted: ' + message, {code: 'quota'});
  if (status === 403) return new ProviderError(403, 'Sarvam rejected the API key: ' + message, {code: 'unauthorized'});
  if (status === 429) return new ProviderError(429, 'Sarvam rate limit: ' + message, {code: 'rate_limited'});
  if (status === 400 || status === 422) return new ProviderError(status, message, {code: 'validation'});
  return new ProviderError(502, message, {code: 'upstream'});
}

export class SarvamSpeech {
  private readonly apiKey?: string;
  private readonly baseUrl: string;
  private readonly fetcher: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: SarvamOptions = {}) {
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE).replace(/\/$/, '');
    this.fetcher = options.fetch ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 60_000;
  }

  get configured(): boolean {
    return Boolean(this.apiKey);
  }

  private async call(path: string, init: {headers?: Record<string, string>; body: BodyInit}): Promise<any> {
    if (!this.apiKey) throw new ProviderError(503, 'Sarvam is not configured: set SARVAM_API_KEY on the server', {code: 'not_configured'});
    let response: Response;
    try {
      response = await this.fetcher(this.baseUrl + path, {
        method: 'POST',
        ...init,
        headers: {'api-subscription-key': this.apiKey, ...(init.headers ?? {})},
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error: any) {
      throw new ProviderError(502, error?.name === 'TimeoutError' ? 'Sarvam timed out' : 'Sarvam is unreachable', {code: 'network'});
    }
    const text = await response.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!response.ok) throw toProviderError(response.status, json, text);
    if (!json) throw new ProviderError(502, 'Sarvam returned an invalid response', {code: 'upstream'});
    return json;
  }

  /** Text → speech. Returns the decoded audio bytes. */
  async tts(input: TtsInput): Promise<{audio: Buffer; mime: string; requestId: string | null}> {
    const text = input.text?.trim();
    if (!text) throw new ProviderError(400, 'Text is required', {code: 'validation'});
    if (text.length > SARVAM_MAX_TTS_CHARS) throw new ProviderError(400, `Sarvam accepts at most ${SARVAM_MAX_TTS_CHARS} characters per request`, {code: 'validation'});
    const languageCode = input.languageCode ?? 'ml-IN';
    if (!SARVAM_LANGUAGES.includes(languageCode)) throw new ProviderError(400, 'Unsupported Sarvam language: ' + languageCode, {code: 'validation'});
    if (input.pace !== undefined && (input.pace < 0.5 || input.pace > 2)) throw new ProviderError(400, 'pace must be between 0.5 and 2', {code: 'validation'});
    if (input.pitch !== undefined && (input.pitch < -0.5 || input.pitch > 0.5)) throw new ProviderError(400, 'pitch must be between -0.5 and 0.5', {code: 'validation'});

    const codec = input.codec ?? 'mp3';
    const body: Record<string, unknown> = {
      text,
      language_code: languageCode,
      model: input.model ?? 'bulbul:v3',
      speaker: input.speaker ?? 'shubh',
      output_audio_codec: codec,
    };
    if (input.pace !== undefined) body.pace = input.pace;
    if (input.pitch !== undefined) body.pitch = input.pitch;
    if (input.sampleRate !== undefined) body.speech_sample_rate = input.sampleRate;

    const json = await this.call('/text-to-speech', {headers: {'content-type': 'application/json'}, body: JSON.stringify(body)});
    const parts: string[] = Array.isArray(json?.audios) ? json.audios : [];
    if (!parts.length || parts.some((p) => typeof p !== 'string')) throw new ProviderError(502, 'Sarvam returned no audio', {code: 'upstream'});
    return {audio: Buffer.concat(parts.map((p) => Buffer.from(p, 'base64'))), mime: MIME_BY_CODEC[codec] ?? 'application/octet-stream', requestId: json.request_id ?? null};
  }

  /** Speech → text (≤ 30 s per request on the REST endpoint). */
  async stt(input: SttInput): Promise<{transcript: string; languageCode: string | null; requestId: string | null; segments: SubtitleSegment[]}> {
    if (!input.audio?.length) throw new ProviderError(400, 'Audio is required', {code: 'validation'});
    if (input.audio.length > 8 * 1024 * 1024) throw new ProviderError(400, 'Audio is too large for the REST endpoint (8 MiB)', {code: 'validation'});
    if (input.languageCode && !SARVAM_LANGUAGES.includes(input.languageCode)) throw new ProviderError(400, 'Unsupported Sarvam language: ' + input.languageCode, {code: 'validation'});

    const form = new FormData();
    form.set('file', new Blob([new Uint8Array(input.audio)], {type: input.mime}), input.filename ?? 'audio' + (input.mime.includes('wav') ? '.wav' : input.mime.includes('mpeg') ? '.mp3' : '.webm'));
    form.set('model', input.model ?? 'saaras:v4');
    form.set('mode', input.mode ?? 'transcribe');
    if (input.languageCode) form.set('language_code', input.languageCode);
    if (input.timestamps) form.set('timestamp_granularity', input.timestamps);

    const json = await this.call('/speech-to-text', {body: form});
    if (typeof json?.transcript !== 'string') throw new ProviderError(502, 'Sarvam returned no transcript', {code: 'upstream'});
    const raw = Array.isArray(json.segments) ? json.segments : Array.isArray(json.words) ? json.words : [];
    const segments: SubtitleSegment[] = raw
      .filter((x: any) => typeof x?.text === 'string' && Number.isFinite(Number(x.start)) && Number.isFinite(Number(x.end)))
      .map((x: any) => ({text: String(x.text), start: Number(x.start), end: Number(x.end)}));
    return {transcript: json.transcript, languageCode: json.language_code ?? null, requestId: json.request_id ?? null, segments};
  }
}
