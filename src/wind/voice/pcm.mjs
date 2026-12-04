export const windSampleRate = 16_000;

export function encodeWindWave(blocks, sourceRate) {
  const count = blocks.reduce((sum, block) => sum + block.length, 0);
  const samples = new Float32Array(count);
  let offset = 0;
  for (const block of blocks) {
    samples.set(block, offset);
    offset += block.length;
  }
  const stride = sourceRate / windSampleRate;
  const frames = Math.min(12 * windSampleRate, Math.floor(samples.length / stride));
  const wave = new ArrayBuffer(44 + 2 * frames);
  const header = new DataView(wave);
  const stamp = (index, word) => Array.from(word, (letter, i) => header.setUint8(index + i, letter.charCodeAt(0)));
  stamp(0, "RIFF"); header.setUint32(4, wave.byteLength - 8, true);
  stamp(8, "WAVEfmt "); header.setUint32(16, 16, true); header.setUint16(20, 1, true); header.setUint16(22, 1, true);
  header.setUint32(24, windSampleRate, true); header.setUint32(28, windSampleRate * 2, true);
  header.setUint16(32, 2, true); header.setUint16(34, 16, true);
  stamp(36, "data"); header.setUint32(40, frames * 2, true);
  for (let frame = 0; frame < frames; frame++) {
    const start = Math.floor(frame * stride);
    const end = Math.max(start + 1, Math.floor((frame + 1) * stride));
    let sum = 0;
    for (let index = start; index < end; index++) sum += samples[index];
    const value = Math.max(-1, Math.min(1, sum / (end - start)));
    header.setInt16(44 + frame * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true);
  }
  return wave;
}
