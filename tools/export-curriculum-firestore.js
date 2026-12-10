/**
 * Xuất dữ liệu giáo trình từ Firestore ra file JSON (định dạng vht-curriculum).
 * Dùng cho gen.py để tạo MP3 Edge TTS.
 *
 * Cách dùng (cần GOOGLE_APPLICATION_CREDENTIALS hoặc firebase login):
 *   node tools/export-curriculum-firestore.js [curId1 curId2 ...]
 *   node tools/export-curriculum-firestore.js          ← xuất tất cả
 *
 * Nếu dùng firebase-admin từ functions/:
 *   set GOOGLE_APPLICATION_CREDENTIALS=path/to/serviceAccount.json
 *   node tools/export-curriculum-firestore.js
 */
const path = require('path');
const fs = require('fs');

// Dùng firebase-admin từ functions/node_modules
const admin = require(path.resolve(__dirname, '../functions/node_modules/firebase-admin'));

if (!admin.apps.length) {
    // Thử dùng Application Default Credentials (ADC) từ gcloud / firebase CLI
    admin.initializeApp({
        credential: admin.credential.applicationDefault(),
        projectId: 'vuihoctienghan2027',
    });
}

const db = admin.firestore();

async function exportCurriculum(curId) {
    const curRef = db.collection('curricula').doc(curId);
    const curDoc = await curRef.get();
    if (!curDoc.exists) { console.error('Không tìm thấy giáo trình:', curId); return null; }
    const curData = curDoc.data();
    console.log(`Xuất giáo trình: ${curData.title || curId}`);

    // Lấy tất cả bài học
    const lessonsSnap = await curRef.collection('lessons').get();
    const lessonMap = {};
    lessonsSnap.docs.forEach(d => { lessonMap[d.id] = { id: d.id, ...d.data() }; });

    // Sắp xếp theo thứ tự trong units
    const units = (curData.units || []);
    const lessons = units.map(u => lessonMap[u.id]).filter(Boolean);

    return {
        format: 'vht-curriculum',
        formatVersion: 1,
        exportedAt: new Date().toISOString(),
        id: curId,
        title: curData.title || curId,
        level: curData.level || '',
        lessons: lessons.map(l => ({
            id: l.id,
            title: l.title || '',
            words: (l.words || []),
            grammar: (l.grammar || []),
            dialogues: (l.dialogues || []),
            listening: (l.listening || []),
        })),
    };
}

async function main() {
    const args = process.argv.slice(2);
    let curIds = args;

    if (!curIds.length) {
        // Lấy tất cả
        const snap = await db.collection('curricula').get();
        curIds = snap.docs.map(d => d.id);
        console.log(`Tìm thấy ${curIds.length} giáo trình:`, curIds);
    }

    for (const id of curIds) {
        const data = await exportCurriculum(id);
        if (!data) continue;
        const safe = (data.title || id).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
        const outFile = path.resolve(__dirname, `../giao-trinh-${safe}.json`);
        fs.writeFileSync(outFile, JSON.stringify(data, null, 2), 'utf8');
        console.log(`Đã ghi: ${outFile} (${data.lessons.length} bài)`);
    }
    process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
