// Notification sound + spoken announcement. Browser APIs only, no audio files.
//   - chime(): two short tones with the Web Audio API
//   - speak(): the browser's text-to-speech (SpeechSynthesis)
// Browsers block sound until the user clicks the page once, so the display
// has a "turn on sound" button.

let audioContext = null;
let enabled = false;

export const isSoundOn = () => enabled;

export function setSound(on) {
    enabled = on;
    if (on) {
        audioContext ??= new AudioContext();
        audioContext.resume();
    } else if ("speechSynthesis" in window) {
        speechSynthesis.cancel();
    }
}

function tone(frequency, startAt, duration) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(0.4, startAt + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration);
}

export function chime() {
    if (!enabled || !audioContext) return;
    const now = audioContext.currentTime;
    tone(880, now, 0.45);        // "ding"
    tone(660, now + 0.4, 0.6);   // "dong"
}

function speak(text) {
    if (!enabled || !("speechSynthesis" in window)) return;
    speechSynthesis.cancel(); // do not queue up old announcements
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    speechSynthesis.speak(utterance);
}

export function announce(appointment) {
    chime();
    setTimeout(() => {
        speak(`Appointment number ${appointment.appointmentNo}. ${appointment.patientName}, please go to the doctor.`);
    }, 1100);
}
