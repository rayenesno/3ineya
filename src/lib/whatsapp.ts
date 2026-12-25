import type { Lang } from './types';

export function openWhatsapp(phone: string, message: string): void {
  const digits = phone.replace(/[^\d]/g, '');
  const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank');
}

export function speakReport(text: string, lang: Lang): boolean {
  if (!('speechSynthesis' in window)) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang === 'ar' ? 'ar-TN' : 'fr-FR';
  utter.rate = 0.95;
  const voices = synth.getVoices();
  const match = voices.find((v) => v.lang.startsWith(lang === 'ar' ? 'ar' : 'fr'));
  if (match) utter.voice = match;
  synth.speak(utter);
  return true;
}

export function stopSpeaking(): void {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}
