// Lời nhắc dán vào Gemini. Kết quả trả về dán lại ở "Nhập bài tập (JSON)" và "Nhập nhanh" (xem pasted.js)
const wordText = (words) => words.map((w, i) => `${i + 1}. ${w.word} — ${w.meaning || ''}`
  + (w.ex_kr ? `\n   Ví dụ: ${w.ex_kr}${w.ex_vn ? ` — ${w.ex_vn}` : ''}` : '') + (w.definition ? `\n   Định nghĩa: ${w.definition}` : '')).join('\n') || '(Chưa có từ vựng nào)';
const grammarText = (grammar) => grammar.map((g, i) => [`${i + 1}. ${g.title}`, ...g.text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => `   ${l}`)].join('\n')).join('\n') || '(Chưa có ngữ pháp nào)';

// words: từ của bài; grammar: [{ title, text }]
export const exercisePrompt = ({ lesson, folder, words, grammar }) => `Bạn là giáo viên tiếng Hàn chuyên luyện thi TOPIK cho học viên Việt Nam.
Hãy tạo một bộ BÀI TẬP luyện tập dựa ĐÚNG vào danh sách TỪ VỰNG và NGỮ PHÁP dưới đây của buổi học.

📌 Bài học: ${lesson}
📂 Thư mục: ${folder}

════════════════════════════════════
A. TỪ VỰNG CẦN ÔN LUYỆN (${words.length} từ)
════════════════════════════════════
${wordText(words)}

════════════════════════════════════
B. NGỮ PHÁP CẦN ÔN LUYỆN (${grammar.length} mục)
════════════════════════════════════
${grammarText(grammar)}

════════════════════════════════════
YÊU CẦU TẠO BÀI TẬP
════════════════════════════════════
Hãy soạn bài tập đa dạng, chỉ dùng các từ vựng và ngữ pháp đã liệt kê ở trên, gồm các dạng:
1. Trắc nghiệm chọn từ/ngữ pháp đúng (4 lựa chọn) → type "mc".
2. Điền từ/ngữ pháp vào chỗ trống → type "fill".
3. Câu đúng / sai → type "tf".
4. Nối cặp tương ứng → type "match".
5. Dịch câu → type "translate": ĐÚNG 5 câu dịch Việt → Hàn ("direction": "vi2kr") và ĐÚNG 5 câu dịch Hàn → Việt ("direction": "kr2vi"), tổng cộng 10 câu dịch.

Mỗi câu đều kèm trường "explain" (giải thích ngữ pháp/đáp án ngắn bằng tiếng Việt).

⚠️ QUAN TRỌNG: Xuất kết quả DƯỚI DẠNG MỘT MẢNG JSON DUY NHẤT (chỉ mảng [...], không lời dẫn), theo đúng cấu trúc mẫu:
[
  { "type": "mc", "question": "...", "options": ["...", "...", "...", "..."], "answer": 1, "explain": "..." },
  { "type": "tf", "question": "...", "answer": "t", "explain": "..." },
  { "type": "fill", "question": "...", "answer": "...", "explain": "..." },
  { "type": "match", "question": "Nối ...", "pairs": [ { "left": "...", "right": "..." } ], "explain": "..." },
  { "type": "translate", "direction": "vi2kr", "question": "Dịch sang tiếng Hàn: ...", "answer": "...", "explain": "..." },
  { "type": "translate", "direction": "kr2vi", "question": "Dịch sang tiếng Việt: ...", "answer": "...", "explain": "..." }
]
Lưu ý: "answer" của mc là số thứ tự đáp án đúng (bắt đầu từ 1); của tf là "t" hoặc "f"; của fill/translate là chuỗi đáp án. JSON phải hợp lệ (không thêm chú thích ngoài mảng).`;

export const GRAMMAR_PROMPT = `Bạn là chuyên gia sư phạm tiếng Hàn và giảng viên biên soạn giáo trình TOPIK. Bạn đang soạn tài liệu học ngữ pháp chuyên sâu cho học viên Việt Nam tự học trên web, do đó nội dung giải thích phải thật CẶN KẼ, TẬN TÂM, CHI TIẾT TỪNG NGÓC NGÁCH, tránh viết sơ sài 1-2 câu.

Hãy biên soạn bài giảng chi tiết và bài tập kiểm tra cho danh sách cấu trúc ngữ pháp sau:
[Điền danh sách ngữ pháp vào đây, ví dụ:
1. -(으)ㅂ시다
2. 께서
3. -아/어서]

=== NGUYÊN TẮC ĐỊNH DẠNG JSON NGHIÊM NGẶT ===
1. Xuất ra DUY NHẤT một mảng JSON (JSON Array [...]) hợp lệ.
2. TUYỆT ĐỐI KHÔNG dùng thẻ HTML (không dùng <div>, <span>, <h3>, <table>...).
3. TUYỆT ĐỐI KHÔNG dùng ký tự escape \\' (dấu nháy đơn ' trong chuỗi JSON giữ nguyên dạng ', KHÔNG ĐƯỢC viết là \\').
4. Trong các trường văn bản dài ("meaning", "notes"), dùng ký hiệu \\n để xuống dòng giữa các gạch đầu dòng.
5. Mỗi gạch đầu dòng BẮT BUỘC có cấu trúc: - Tiêu đề ngắn: Nội dung giải thích chi tiết (phần trước dấu : sẽ được hệ thống tự động in đậm làm tiêu đề).
6. KHÔNG viết lời chào, lời dẫn hay giải thích ngoài mảng JSON — chỉ xuất duy nhất mảng JSON bắt đầu bằng [ và kết thúc bằng ].

=== CẤU TRÚC MỖI PHẦN TỬ TRONG MẢNG ===
[
  {
    "korean": "Tên cấu trúc (ví dụ: -(으)ㅂ시다)",
    "vietnamese": "Ý nghĩa ngắn gọn tiếng Việt (dưới 8 từ, ví dụ: Chúng ta hãy cùng...)",
    "level": 1, // Số nguyên từ 1 đến 6 (1: Sơ cấp 1, 2: Sơ cấp 2, 3: Trung cấp 3, 4: Trung cấp 4, 5: Cao cấp 5, 6: Cao cấp 6)

    "meaning": "- Khái niệm & Vị trí: Đứng sau từ loại nào, vị trí trong câu, tương đương với nghĩa nào trong tiếng Việt.\\n- Ngữ cảnh & Mục đích giao tiếp 1: Phân tích trường hợp dùng phổ biến nhất trong đời sống/giao tiếp.\\n- Ngữ cảnh & Mục đích giao tiếp 2: Tình huống giao tiếp mở rộng, mức độ trang trọng, lịch sự.\\n- Sắc thái biểu đạt: Tâm lý người nói, sự đồng lòng, tôn kính hay cảm xúc cấu trúc mang lại.",

    "rules": [
      {
        "condition": "Động từ CÓ patchim (trừ ㄹ)",
        "combine": "Gốc từ + 읍시다",
        "example": "먹다 -> 먹읍시다; 읽다 -> 읽읍시다"
      },
      {
        "condition": "Động từ KHÔNG có patchim",
        "combine": "Gốc từ + ㅂ시다",
        "example": "가다 -> 갑시다; 하다 -> 합시다"
      },
      {
        "condition": "Động từ CÓ patchim ㄹ (Bất quy tắc)",
        "combine": "Bỏ ㄹ + ㅂ시다",
        "example": "만들다 -> 만듭시다; 놀다 -> 놉시다"
      }
    ],

    "examples": [
      { "kr": "오늘 저녁에 같이 한국 음식을 먹읍시다.", "vi": "Tối nay chúng ta hãy cùng ăn món Hàn nhé." },
      { "kr": "시간이 없으니까 빨리 갑시다.", "vi": "Vì không có thời gian nên chúng ta hãy đi nhanh lên." },
      { "kr": "이번 주말에 산에 등산하러 갑시다.", "vi": "Cuối tuần này chúng ta cùng đi leo núi nhé." },
      { "kr": "우리 같이 한국어를 열심히 공부합시다.", "vi": "Chúng ta hãy cùng nhau học tiếng Hàn chăm chỉ nhé." }
    ],

    "notes": "- So sánh & Phân biệt: So sánh chi tiết với ngữ pháp dễ nhầm lẫn.\\n- Giới hạn ngữ pháp (Cấm kỵ): KHÔNG DÙNG trong trường hợp nào.\\n- Lỗi sai kinh điển của người Việt: Học viên Việt Nam hay mắc lỗi gì (kèm ví dụ sai ❌ và cách sửa đúng ⭕).\\n- Mẹo ghi nhớ: Cách liên tưởng hoặc quy tắc vàng giúp nhớ lâu.",

    "quiz": [
      {
        "type": "mc",
        "question": "Câu 1: Chia động từ '듣다' (Nghe) với đuôi rủ rê -(으)ㅂ시다:",
        "options": ["듣읍시다", "들읍시다", "듣ㅂ시다", "들ㅂ시다"],
        "answer": 2,
        "explain": "듣다 có patchim ㄷ bất quy tắc -> 들 + 읍시다 = 들읍시다."
      },
      {
        "type": "fill",
        "question": "Câu 2: Điền dạng đúng của 팔다 (bán) vào chỗ trống: 우리 이 자동차를 ___.",
        "answer": "팝시다",
        "explain": "팔다 kết thúc bằng ㄹ -> bỏ ㄹ rồi cộng ㅂ시다 = 팝시다."
      },
      {
        "type": "tf",
        "question": "Câu 3: '할아버지, 같이 영화를 봅시다' — Câu này đúng hay sai ngữ pháp?",
        "answer": "f",
        "explain": "Sai vì -(으)ㅂ시다 không dùng với người lớn tuổi/cấp trên."
      },
      {
        "type": "match",
        "question": "Câu 4: Nối động từ với cách chia -(으)ㅂ시다:",
        "pairs": [
          { "left": "쉬다 (Nghỉ ngơi)", "right": "쉽시다" },
          { "left": "걷다 (Đi bộ)", "right": "걸읍시다" },
          { "left": "살다 (Sống)", "right": "삽시다" },
          { "left": "찍다 (Chụp)", "right": "찍읍시다" }
        ],
        "explain": "쉬다 + ㅂ시다; 걷다 (bqt ㄷ->ㄹ) + 읍시다; 살다 (bỏ ㄹ) + ㅂ시다; 찍다 + 읍시다."
      }
    ]
  }
]`;
