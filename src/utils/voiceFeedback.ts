let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => undefined);
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playToneSequence(freqs: number[], durationSec: number, type: OscillatorType, volume: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + i * (durationSec * 0.72));
      gain.gain.setValueAtTime(0.001, now + i * (durationSec * 0.72));
      gain.gain.exponentialRampToValueAtTime(volume, now + i * (durationSec * 0.72) + 0.02);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + i * (durationSec * 0.72) + durationSec
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * (durationSec * 0.72));
      osc.stop(now + i * (durationSec * 0.72) + durationSec + 0.02);
    });
  } catch {
    // Ignore audio context autoplay errors
  }
}

function speakSinhalaPhrase(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    // Only interrupt previous phrase right before speaking a brand-new phrase
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }
    const utter = new SpeechSynthesisUtterance(text);
    const voices = synth.getVoices ? synth.getVoices() : [];
    const siVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('si')) ||
      voices.find((v) => v.name.toLowerCase().includes('sinhala'));
    if (siVoice) {
      utter.voice = siVoice;
      utter.lang = siVoice.lang;
    } else {
      utter.lang = 'si-LK';
    }
    utter.rate = 1.02;
    utter.pitch = 1.04;
    utter.volume = 1;
    synth.speak(utter);
  } catch {
    // Graceful fallback if TTS is blocked or unsupported
  }
}

export function playAnswerVoiceFeedback(isCorrect: boolean, muted: boolean): void {
  if (muted) return;
  if (isCorrect) {
    playToneSequence([523.25, 659.25, 783.99], 0.16, 'sine', 0.18);
    speakSinhalaPhrase('ලකුණු 10 හිමිවේ');
  } else {
    playToneSequence([246.94, 196.0], 0.18, 'triangle', 0.16);
    speakSinhalaPhrase('ලකුණු නොලැබේ');
  }
}

export function playNoticeVoice(text: string, muted: boolean): void {
  if (muted) return;
  playToneSequence([523.25, 659.25, 1046.5], 0.22, 'sine', 0.16);
  speakSinhalaPhrase(text);
}

export function stopVoiceFeedback(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}
