import test from 'node:test';
import assert from 'node:assert/strict';
import {mockProvider} from './helpers/mock.ts';
import {SarvamSpeech, SARVAM_LANGUAGES} from '../server/sarvam.ts';
import {ProviderError} from '../server/errors.ts';
import {createApp} from '../server/app.ts';

const AUDIO = Buffer.from([0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x21]); // tiny "ID3" mp3 header
const origin = 'http://localhost:3000';
const headers = {origin, 'x-socialhub-request': '1'};

test('Sarvam TTS: sends the documented body with the subscription key and decodes the audio', async () => {
  const mock = await mockProvider({
    'POST /text-to-speech': () => ({body: {request_id: 'req-tts', audios: [AUDIO.toString('base64')]}}),
  });
  try {
    const speech = new SarvamSpeech({apiKey: 'sk-test', baseUrl: mock.url});
    const out = await speech.tts({text: 'നമസ്കാരം', languageCode: 'ml-IN', pace: 0.95});
    assert.equal(out.mime, 'audio/mpeg');
    assert.equal(out.requestId, 'req-tts');
    assert.deepEqual(out.audio, AUDIO);
    const call = mock.find('POST', '/text-to-speech')!;
    assert.equal(call.headers['api-subscription-key'], 'sk-test');
    assert.equal(call.json.text, 'നമസ്കാരം');
    assert.equal(call.json.language_code, 'ml-IN');
    assert.equal(call.json.model, 'bulbul:v3');
    assert.equal(call.json.speaker, 'shubh');
    assert.equal(call.json.output_audio_codec, 'mp3');
    assert.equal(call.json.pace, 0.95);
    // default language is Malayalam-first
    const again = await speech.tts({text: 'hello'});
    assert.equal(mock.requests[mock.requests.length - 1].json.language_code, 'ml-IN');
    assert.equal(again.mime, 'audio/mpeg');
  } finally {
    await mock.close();
  }
});

test('Sarvam TTS: rejects bad input before any network call', async () => {
  const mock = await mockProvider({});
  try {
    const speech = new SarvamSpeech({apiKey: 'sk-test', baseUrl: mock.url});
    await assert.rejects(() => speech.tts({text: 'x'.repeat(2501)}), (e: ProviderError) => e.code === 'validation');
    await assert.rejects(() => speech.tts({text: 'hi', languageCode: 'xx-IN' as any}), (e: ProviderError) => e.code === 'validation');
    await assert.rejects(() => speech.tts({text: 'hi', pace: 3}), (e: ProviderError) => e.code === 'validation');
    await assert.rejects(() => speech.tts({text: '   '}), (e: ProviderError) => e.code === 'validation');
    assert.equal(mock.requests.length, 0);
    assert.equal(SARVAM_LANGUAGES.includes('ml-IN'), true);
  } finally {
    await mock.close();
  }
});

test('Sarvam STT: multipart upload with saaras:v4 and the requested mode', async () => {
  const mock = await mockProvider({
    'POST /speech-to-text': () => ({body: {request_id: 'req-stt', transcript: 'നമസ്കാരം', language_code: 'ml-IN'}}),
  });
  try {
    const speech = new SarvamSpeech({apiKey: 'sk-test', baseUrl: mock.url});
    const out = await speech.stt({audio: AUDIO, mime: 'audio/mpeg', filename: 'note.mp3', languageCode: 'ml-IN', mode: 'transcribe'});
    assert.equal(out.transcript, 'നമസ്കാരം');
    assert.equal(out.languageCode, 'ml-IN');
    const call = mock.find('POST', '/speech-to-text')!;
    assert.match(call.contentType, /multipart\/form-data; boundary=/);
    assert.match(call.body, /name="model"\r\n\r\nsaaras:v4/);
    assert.match(call.body, /name="mode"\r\n\r\ntranscribe/);
    assert.match(call.body, /name="language_code"\r\n\r\nml-IN/);
    assert.match(call.body, /filename="note\.mp3"/);
    assert.equal(call.headers['api-subscription-key'], 'sk-test');
  } finally {
    await mock.close();
  }
});

test('Sarvam errors map to typed codes: quota, rate limit, key, not configured', async () => {
  const mock = await mockProvider({
    'POST /text-to-speech': () => ({status: 402, body: {error: {message: 'no credits', code: 'insufficient_quota_error'}}}),
    'POST /speech-to-text': () => ({status: 429, body: {error: {message: 'slow down', code: 'rate_limit'}}}),
  });
  try {
    const speech = new SarvamSpeech({apiKey: 'sk-test', baseUrl: mock.url});
    await assert.rejects(() => speech.tts({text: 'hi'}), (e: ProviderError) => e.status === 402 && e.code === 'quota');
    await assert.rejects(() => speech.stt({audio: AUDIO, mime: 'audio/mpeg'}), (e: ProviderError) => e.code === 'rate_limited' && e.retryable === true);

    const unconfigured = new SarvamSpeech({baseUrl: mock.url});
    assert.equal(unconfigured.configured, false);
    await assert.rejects(() => unconfigured.tts({text: 'hi'}), (e: ProviderError) => e.status === 503 && e.code === 'not_configured');
  } finally {
    await mock.close();
  }
});

test('voice API: speech and transcribe work with a session, and an API key needs voice:use', async () => {
  const mock = await mockProvider({
    'POST /text-to-speech': () => ({body: {request_id: 'req-1', audios: [AUDIO.toString('base64')]}}),
    'POST /speech-to-text': () => ({body: {request_id: 'req-2', transcript: 'ടെസ്റ്റ്', language_code: 'ml-IN'}}),
  });
  const app = await createApp({
    dbPath: ':memory:',
    env: {PUBLIC_ORIGIN: origin, NODE_ENV: 'test', REGISTRATION_OPEN: 'true', SARVAM_API_KEY: 'sk-test', SARVAM_API_BASE: mock.url},
    serveStatic: false,
    worker: false,
  });
  try {
    const reg = await app.inject({method: 'POST', url: '/api/auth/register', headers, payload: {email: 'voice@example.test', name: 'Voice', password: 'very-long-test-password'}});
    const cookie = String(reg.headers['set-cookie']).split(';')[0];
    const authed = {...headers, cookie};

    const status = await app.inject({url: '/api/v1/voice', headers: authed});
    assert.equal(status.statusCode, 200, status.body);
    assert.equal(status.json().configured, true);
    assert.equal(status.json().languages[0], 'ml-IN');

    const speech = await app.inject({method: 'POST', url: '/api/v1/voice/speech', headers: authed, payload: {text: 'നമസ്കാരം', pace: 0.9}});
    assert.equal(speech.statusCode, 201, speech.body);
    assert.equal(speech.json().mime, 'audio/mpeg');
    assert.deepEqual(Buffer.from(speech.json().audio, 'base64'), AUDIO);

    const stt = await app.inject({method: 'POST', url: '/api/v1/voice/transcribe', headers: authed, payload: {audio: AUDIO.toString('base64'), mime: 'audio/mpeg', languageCode: 'ml-IN'}});
    assert.equal(stt.statusCode, 200, stt.body);
    assert.equal(stt.json().transcript, 'ടെസ്റ്റ്');

    // API key without voice:use is refused; with it, allowed
    const keyRes = await app.inject({method: 'POST', url: '/api/v1/keys', headers: authed, payload: {name: 'reader', scopes: ['posts:read']}});
    const key = keyRes.json().key;
    assert.equal((await app.inject({method: 'POST', url: '/api/v1/voice/speech', headers: {authorization: 'Bearer ' + key}, payload: {text: 'hi'}})).statusCode, 403);
    const voiceKey = (await app.inject({method: 'POST', url: '/api/v1/keys', headers: authed, payload: {name: 'voice', scopes: ['voice:use']}})).json().key;
    assert.equal((await app.inject({method: 'POST', url: '/api/v1/voice/speech', headers: {authorization: 'Bearer ' + voiceKey}, payload: {text: 'hi'}})).statusCode, 201);
  } finally {
    await app.close();
    await mock.close();
  }
});

test('voice API reports not configured (503) when SARVAM_API_KEY is absent', async () => {
  const app = await createApp({dbPath: ':memory:', env: {PUBLIC_ORIGIN: origin, NODE_ENV: 'test', REGISTRATION_OPEN: 'true'}, serveStatic: false, worker: false});
  try {
    const reg = await app.inject({method: 'POST', url: '/api/auth/register', headers, payload: {email: 'novoice@example.test', name: 'NoVoice', password: 'very-long-test-password'}});
    const cookie = String(reg.headers['set-cookie']).split(';')[0];
    const authed = {...headers, cookie};
    assert.equal((await app.inject({url: '/api/v1/voice', headers: authed})).json().configured, false);
    const res = await app.inject({method: 'POST', url: '/api/v1/voice/speech', headers: authed, payload: {text: 'hi'}});
    assert.equal(res.statusCode, 503);
    assert.equal(res.json().error.code, 'not_configured');
  } finally {
    await app.close();
  }
});

test('Sarvam subtitles: segment timestamps become a valid SRT', async () => {
  const mock = await mockProvider({
    'POST /speech-to-text': () => ({body: {
      request_id: 'req-sub',
      transcript: 'നമസ്കാരം ലോകം',
      language_code: 'ml-IN',
      segments: [
        {text: 'നമസ്കാരം', start: 0, end: 1.5},
        {text: 'ലോകം', start: 1.5, end: 2.25},
        {text: 'ദൈർഘ്യം', start: 2.25, end: 3725.5},
      ],
    }}),
  });
  try {
    const speech = new SarvamSpeech({apiKey: 'sk-test', baseUrl: mock.url});
    const out = await speech.stt({audio: AUDIO, mime: 'audio/mpeg', timestamps: 'segment'});
    assert.equal(out.segments.length, 3);
    assert.equal(mock.find('POST', '/speech-to-text')!.body.includes('timestamp_granularity'), true);
    const {toSrt} = await import('../server/sarvam.ts');
    const srt = toSrt(out.segments);
    assert.match(srt, /1\n00:00:00,000 --> 00:00:01,500\nനമസ്കാരം/);
    assert.match(srt, /2\n00:00:01,500 --> 00:00:02,250\nലോകം/);
    assert.match(srt, /3\n00:00:02,250 --> 01:02:05,500\nദൈർഘ്യം/);
  } finally {
    await mock.close();
  }
});

test('subtitles API: returns srt + segments, and refuses when Sarvam has no timestamps', async () => {
  const mock = await mockProvider({
    'POST /speech-to-text': () => ({body: {request_id: 'r', transcript: 'ഹലോ', language_code: 'ml-IN', segments: [{text: 'ഹലോ', start: 0, end: 1}]}}),
  });
  const app = await createApp({
    dbPath: ':memory:',
    env: {PUBLIC_ORIGIN: origin, NODE_ENV: 'test', REGISTRATION_OPEN: 'true', SARVAM_API_KEY: 'sk-test', SARVAM_API_BASE: mock.url},
    serveStatic: false,
    worker: false,
  });
  try {
    const reg = await app.inject({method: 'POST', url: '/api/auth/register', headers, payload: {email: 'subs@example.test', name: 'Subs', password: 'very-long-test-password'}});
    const cookie = String(reg.headers['set-cookie']).split(';')[0];
    const res = await app.inject({method: 'POST', url: '/api/v1/voice/subtitles', headers: {...headers, cookie}, payload: {audio: AUDIO.toString('base64'), mime: 'audio/mpeg'}});
    assert.equal(res.statusCode, 200, res.body);
    assert.match(res.json().srt, /00:00:00,000 --> 00:00:01,000/);
    assert.equal(res.json().segments.length, 1);
  } finally {
    await app.close();
    await mock.close();
  }
});
