// Kiểm tra giọng đọc: node test-giong.js
import fs from 'node:fs';
console.log('Node', process.version, '·', process.platform);
async function edge() {
  const m = await import('msedge-tts');
  const { MsEdgeTTS, OUTPUT_FORMAT } = m.MsEdgeTTS ? m : m.default;
  const c = new MsEdgeTTS({ connectionTimeoutMs: 8000, synthesisTimeoutMs: 15000 });
  await c.setMetadata('vi-VN-NamMinhNeural', OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const { audioStream } = c.toStream('Xin chào cả lớp', {});
  const chunks = [];
  await new Promise((res, rej) => { audioStream.on('data', (d) => chunks.push(d)); audioStream.on('end', res); audioStream.on('close', res); audioStream.on('error', rej); setTimeout(() => rej(new Error('quá thời gian chờ')), 15000); });
  const b = Buffer.concat(chunks); c.close();
  if (b.length < 500) throw new Error('âm thanh rỗng');
  fs.writeFileSync('thu-giong-edge.mp3', b); return b.length;
}
async function google() {
  const r = await fetch('https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=vi&q=' + encodeURIComponent('Xin chào cả lớp'), { headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://translate.google.com/' }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const b = Buffer.from(await r.arrayBuffer()); fs.writeFileSync('thu-giong-google.mp3', b); return b.length;
}
for (const [name, fn] of [['Microsoft Edge', edge], ['Google Dịch', google]]) {
  try { console.log(`✅ ${name}: OK (${await fn()} byte) — đã lưu file nghe thử`); }
  catch (e) { console.log(`❌ ${name}: ${e?.message || e}${e?.cause ? ' / ' + (e.cause.code || e.cause.message) : ''}`); }
}
process.exit(0);
