const https = require('https');
const log = require('./lib/logger');

// Deepgram TTS REST endpoint for generating speech from text.
// Docs: https://developers.deepgram.com/docs/text-to-speech

function selectVoice(persona_sex, persona_age) {
  try {
    const sex = typeof persona_sex === 'string' ? persona_sex.toLowerCase().trim() : '';
    const ageMatch = typeof persona_age === 'string' ? persona_age.match(/\d+/) : null;
    const age = ageMatch ? parseInt(ageMatch[0], 10) : 35;

    if (sex === 'female') {
      if (age <= 30) return 'aura-stella-en';
      if (age <= 50) return 'aura-asteria-en';
      return 'aura-hera-en';
    }
    if (sex === 'male') {
      if (age <= 30) return 'aura-orpheus-en';
      if (age <= 50) return 'aura-orion-en';
      return 'aura-zeus-en';
    }
    return 'aura-asteria-en';
  } catch (_) {
    return 'aura-asteria-en';
  }
}

const DEEPGRAM_TTS_URL = 'api.deepgram.com';
const DEEPGRAM_TTS_PATH = '/v1/speak';

class TtsClient {
  constructor(apiKey) {
    this.apiKey = apiKey;
  }

  async generateSpeech(text, options = {}) {
    if (!text || typeof text !== 'string') {
      throw new Error('TTS requires valid text input');
    }

    const model = options.model || 'aura-asteria-en'; // Natural-sounding female voice
    const encoding = options.encoding || 'linear16'; // PCM16 for browser Web Audio API
    const sampleRate = options.sampleRate || 16000;
    const container = options.container || 'none'; // Raw audio bytes

    return new Promise((resolve, reject) => {
      const queryParams = new URLSearchParams({
        model,
        encoding,
        sample_rate: sampleRate,
        container,
      });

      const requestOptions = {
        hostname: DEEPGRAM_TTS_URL,
        path: `${DEEPGRAM_TTS_PATH}?${queryParams.toString()}`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Token ${this.apiKey}`,
        },
      };

      const timeoutMs = 15000;

      log.info(`[tts] Generating speech for text: "${text.slice(0, 60)}${text.length > 60 ? '...' : ''}"`);

      const req = https.request(requestOptions, (res) => {
        if (res.statusCode !== 200) {
          let errorBody = '';
          res.on('data', (chunk) => {
            errorBody += chunk.toString();
          });
          res.on('end', () => {
            reject(new Error(`TTS request failed (${res.statusCode}): ${errorBody}`));
          });
          return;
        }

        const chunks = [];
        let totalBytes = 0;

        res.on('data', (chunk) => {
          chunks.push(chunk);
          totalBytes += chunk.length;
        });

        res.on('end', () => {
          const audioBuffer = Buffer.concat(chunks);
          log.info(`[tts] Generated ${totalBytes} bytes of audio`);
          resolve(audioBuffer);
        });

        res.on('error', (err) => {
          reject(err);
        });
      });

      req.setTimeout(timeoutMs, () => {
        req.destroy(new Error(`TTS request timed out after ${timeoutMs} ms`));
      });

      req.on('error', (err) => {
        reject(err);
      });

      req.write(JSON.stringify({ text }));
      req.end();
    });
  }
}

module.exports = { TtsClient, selectVoice };
