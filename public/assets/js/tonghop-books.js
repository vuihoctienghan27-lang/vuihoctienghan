/* Bộ giáo trình Tiếng Hàn tổng hợp dành cho người Việt Nam (베트남인을 위한 종합 한국어) — 6 cuốn (Quyển 1 … Quyển 6).
   Dùng cho kệ sách ở mục Giáo trình (vocab.html?view=classes, chỉ admin/giáo viên thấy).
   Mỗi bài: no, kr (tên bài tiếng Hàn), vi (dịch tên bài), topic (chủ đề), points (ngữ pháp trọng tâm).
   Bài trên hệ thống (nếu đã nhập lên Kho giáo trình) được ghép theo tên giáo trình chứa "tổng hợp <số>" hoặc "종합한국어 <số>" + số bài. */
(function () {
    const L = (no, kr, vi, topic, points) => ({ no, kr, vi, topic, points: points || [] });
    window.TONGHOP_BOOKS = [
        {
            code: '1', title: 'Quyển 1', krTitle: '초급 1', level: 'Sơ cấp 1', color: '#2563eb', accent: '#0ea5e9', lessons: [
                L(1, '소개', 'Giới thiệu', 'Chào hỏi, quốc tịch, nghề nghiệp', ['입니다 / 입니까?', '은/는', '이/가', '이/가 아니다']),
                L(2, '학교', 'Trường học', 'Địa điểm, đồ dùng trong lớp học', ['여기/거기/저기', '이것/그것/저것', '에 있다/없다', '이/가']),
                L(3, '일상생활', 'Sinh hoạt hằng ngày', 'Động từ và tính từ cơ bản', ['-ㅂ/습니다', '-ㅂ/습니까?', '을/를', '에서 (장소)']),
                L(4, '날짜와 요일', 'Ngày và thứ', 'Ngày tháng, thứ trong tuần, số Hán Hàn', ['날짜와 요일', '에 (thời gian)', '의', '와/과']),
                L(5, '하루 일과', 'Công việc trong ngày', 'Giờ giấc, lịch trình sinh hoạt hằng ngày', ['시간 (수)', '-아/어요', '에 가다/오다', '안']),
                L(6, '주말', 'Cuối tuần', 'Hoạt động cuối tuần, quá khứ', ['-았/었어요', '하고', '부터~까지', '-(으)ㅂ시다']),
                L(7, '물건 사기 (1)', 'Mua sắm (1)', 'Hoa quả, đồ vật, đơn vị đếm, giá cả', ['단위 명사', '-(으)세요', '고 싶다', 'ㅡ 탈락']),
                L(8, '음식', 'Món ăn', 'Ẩm thực, nhà hàng, gọi món', ['N 주세요', '-겠- (ý định)', '-고', '-지 않다']),
                L(9, '집', 'Nhà ở', 'Vị trí, phòng ốc, đồ nội thất', ['위치 (앞/뒤/옆/위/아래)', '도', '만', '-(으)로']),
                L(10, '가족', 'Gia đình', 'Thành viên gia đình, kính ngữ', ['-(으)시-', '께/께서', 'N(이)세요', 'ㅂ 불규칙']),
                L(11, '날씨', 'Thời tiết', 'Thời tiết, bốn mùa trong năm', ['지만', '-아/어서 (lý do)', '-네요', 'ㄹ 탈락']),
                L(12, '전화 (1)', 'Điện thoại (1)', 'Số điện thoại, cách nói chuyện qua điện thoại', ['-지요', '-고 있다', '못', '-(으)ㄹ 거예요']),
                L(13, '생일', 'Sinh nhật', 'Tiệc sinh nhật, tặng quà', ['에게/한테', '-(으)러 가다', '-아/어 주다', '-(으)ㄹ까요?']),
                L(14, '취미', 'Sở thích', 'Hoạt động giải trí, thể thao', ['-(으)ㄹ 수 있다/없다', '-기', '-(으)면서', 'ㄷ 불규칙']),
                L(15, '교통 (1)', 'Giao thông (1)', 'Phương tiện giao thông, chỉ đường', ['에서~까지', '-(으)로 (phương tiện)', '-(으)려고 하다', '-(으)면'])
            ]
        },
        {
            code: '2', title: 'Quyển 2', krTitle: '초급 2', level: 'Sơ cấp 2', color: '#059669', accent: '#10b981', lessons: [
                L(1, '만남', 'Gặp gỡ', 'Thăm hỏi, giới thiệu người khác', ['-(으)ㄴ/는데', '-(으)ㄹ게요', '-(으)니까', '-(으)ㄹ래요']),
                L(2, '약속', 'Hẹn gặp', 'Hẹn giờ, xin phép, từ chối', ['-지 말다', '-아/어도 되다', '-(으)면 안 되다', '-아/어야 되다']),
                L(3, '물건 사기 (2)', 'Mua sắm (2)', 'So sánh, nhận xét trạng thái đồ vật', ['보다', 'A-(으)ㄴ', 'V-는', 'V-(으)ㄴ']),
                L(4, '병원', 'Bệnh viện', 'Triệu chứng bệnh, khám chữa bệnh', ['ㅅ 불규칙', '르 불규칙', '-아/어 보다', '-기 전에']),
                L(5, '편지', 'Thư tín', 'Viết thư, gửi bưu điện, email', ['-(으)ㄹ 때', '-(으)ㄴ 후에', 'N 동안', '마다']),
                L(6, '교통 (2)', 'Giao thông (2)', 'Đổi tuyến, phương tiện công cộng', ['-(으)려면', '-고 나서', '-다가', '-(으)ㄴ 것 같다']),
                L(7, '전화 (2)', 'Điện thoại (2)', 'Nhắn tin, để lại lời nhắn, đặt chỗ', ['V-는 것', 'N(이)라고 하다', '-겠- (suy đoán)', '-게']),
                L(8, '영화', 'Phim ảnh', 'Thể loại phim, cảm xúc, khuyên nhủ', ['A/V-지 마세요', '-아/어 보이다', '-기 때문에', 'V-(으)ㄹ']),
                L(9, '휴일', 'Ngày nghỉ', 'Kỳ nghỉ, ngày lễ, nguyện vọng', ['-(으)려고', '-(이)나 (lựa chọn)', '거나', 'V-고 싶어 하다']),
                L(10, '외모', 'Ngoại hình', 'Miêu tả ngoại hình, trang phục', ['ㅎ 불규칙', 'N처럼', 'N같이', '-(으)ㄴ/는 편이다']),
                L(11, '여행', 'Du lịch', 'Chuẩn bị chuyến đi, trải nghiệm', ['-(으)ㄴ 적이 있다/없다', '-기로 하다', '-(으)ㄹ 것 같다', '-아/어지다']),
                L(12, '공공장소', 'Nơi công cộng', 'Quy định, phép lịch sự nơi công cộng', ['A/V-아도/어도', '-게 되다', '-(으)면 되다', 'N밖에']),
                L(13, '도시', 'Đô thị', 'Đặc điểm thành phố, nơi sống', ['-(으)ㄴ/는 줄 알다/모르다', '-는 중이다', 'A/V-(으)ㄴ/나요?', '-기(가) 쉽다/어렵다']),
                L(14, '계획', 'Kế hoạch', 'Dự định và ước mơ tương lai', ['-(으)ㄹ 계획이다', '-(으)ㄹ까 하다', '-는 길에', '-(으)ㄴ 지']),
                L(15, '한국 생활', 'Cuộc sống ở Hàn Quốc', 'Trải nghiệm văn hóa và sinh hoạt', ['-아/어 놓다', '-아/어 버리다', '-(으)ㄹ 테니까', '-곤 하다'])
            ]
        },
        {
            code: '3', title: 'Quyển 3', krTitle: '중급 1', level: 'Trung cấp 3', color: '#d97706', accent: '#f59e0b', lessons: [
                L(1, '학교 생활', 'Sinh hoạt ở trường', 'Đời sống sinh viên, đăng ký môn học', ['-(으)ㄹ 뿐만 아니라', '-는 덕분에', '-다(고) 하다', '-자마자']),
                L(2, '대인 관계', 'Quan hệ xã hội', 'Giao tiếp, mối quan hệ bạn bè', ['-느라고', '-더니', '-(으)ㄴ/는 척하다', '-자고 하다']),
                L(3, '건강', 'Sức khỏe', 'Thói quen sống khỏe, triệu chứng', ['-(으)ㄹ 텐데', '-아/어야 할 텐데', '-는 바람에', '-(으)라고 하다']),
                L(4, '쇼핑', 'Mua sắm', 'Đổi trả hàng, khuyến mãi, lựa chọn', ['-(으)ㄹ걸 그랬다', '-아/어 보니(까)', '-던', '-(으)ㄹ까 봐']),
                L(5, '요리', 'Nấu ăn', 'Công thức, hương vị, chế biến', ['-(으)ㄴ/는/(으)ㄹ 듯하다', '-도록', '-게 하다', '-기 위해(서)']),
                L(6, '은행', 'Ngân hàng', 'Giao dịch ngân hàng, gửi tiết kiệm', ['-도록 하다', '-(으)ㅁ', '-는지 알다/모르다', '-(으)면 -(으)ㄹ수록']),
                L(7, '성격', 'Tính cách', 'Miêu tả tính cách, điểm mạnh yếu', ['-(으)ㄴ가 보다 / -나 보다', '-잖아요', '-거든요', '-던데(요)']),
                L(8, '실수', 'Sơ suất / Lỗi lầm', 'Hối tiếc, xin lỗi, giải thích sự cố', ['-(으)ㄹ 뻔하다', '-았/었더라면', '-았/었다가', '-지 그래요?']),
                L(9, '이사', 'Chuyển nhà', 'Tìm nhà, hợp đồng, đồ đạc chuyển nhà', ['-(으)ㄴ 채(로)', '-고 나서', '-기 마련이다', '-았/었더니']),
                L(10, '여행', 'Du lịch', 'Lên lịch trình, danh lam thắng cảnh', ['-(으)ㄹ 만하다', '-는 길에', '-은/는 커녕', 'N(이)라도']),
                L(11, '걱정', 'Lo lắng', 'Chia sẻ nỗi lo, an ủi, lời khuyên', ['-기나 하다', '-아/어 대다', '-다고(요)/라고(요)', '-냐고 하다']),
                L(12, '인터넷', 'Internet', 'Mạng xã hội, tin tức trực tuyến', ['-는 통에', '-다 보면', '-는 편이다', 'N에 대해(서)']),
                L(13, '희망', 'Hy vọng / Ước mơ', 'Mục tiêu, dự định nghề nghiệp', ['-(으)ㄹ 예정/계획이다', '-기를 바라다', '-(으)ㄴ/는 셈이다', '-았/었어야 했는데']),
                L(14, '영화', 'Phim ảnh', 'Đánh giá phim, cảm nhận nghệ thuật', ['-기(는)요', '-기 일쑤다', '-기로 유명하다', '-다니(요)']),
                L(15, '예절과 규칙', 'Phép lịch sự và quy tắc', 'Văn hóa ứng xử, quy định xã hội', ['-지 않으면 안 되다', '-아/어도 되다', '아무리 -아/어도', '피동사 (-이/히/리/기)'])
            ]
        },
        {
            code: '4', title: 'Quyển 4', krTitle: '중급 2', level: 'Trung cấp 4', color: '#dc2626', accent: '#ef4444', lessons: [
                L(1, '유행', 'Xu hướng / Thời trang', 'Trào lưu thời trang, phong cách', ['-(으)ㄴ/는 반면에', '-다시피', 'N에 따라(서)', '-(으)ㄴ/는 탓에']),
                L(2, '집안일', 'Việc nhà', 'Phân công việc nhà, sinh hoạt gia đình', ['사동사 (-이/히/리/기/우/구/추)', '-고 말다', '-기 무섭게', '-는 대로']),
                L(3, '감정', 'Cảm xúc', 'Biểu đạt cảm xúc tinh tế', ['어찌나 -(으)ㄴ/는지', '하도 -아/어서', '-(으)ㄹ 정도로', '-곤 하다']),
                L(4, '생활 정보', 'Thông tin sinh hoạt', 'Mẹo vặt đời sống, dịch vụ tiện ích', ['-(으)ㄴ/는 김에', '-는 데다가', '-(으)나 마나', '-는/은 셈이다']),
                L(5, '취직', 'Xin việc', 'Hồ sơ xin việc, phỏng vấn', ['-(으)ㄹ 게 뻔하다', '-느니 차라리', 'N(으)로서', '-(으)므로']),
                L(6, '고장', 'Hỏng hóc', 'Sự cố thiết bị, sửa chữa', ['-(으)려다(가)', '-다가는', '-더니', '-아/어 버리다']),
                L(7, '명절', 'Ngày lễ tết', 'Tết cổ truyền, phong tục lễ hội', ['N을/를 비롯해서', '-고 해서', '-든지', 'N(이)야말로']),
                L(8, '여가 생활', 'Đời sống giải trí', 'Sở thích cuối tuần, hoạt động cộng đồng', ['-더라도', '-아/어지다', '-기 십상이다', '-(으)ㄹ 겸']),
                L(9, '직장', 'Nơi làm việc / Công sở', 'Môi trường công sở, ứng xử đồng nghiệp', ['-다면서(요)?', '-다더니', '-다고 보다', '-는 경향이 있다']),
                L(10, '절약', 'Tiết kiệm', 'Chi tiêu hợp lý, quản lý tài chính', ['N에 불과하다', '-기만 하면', '-(으)ㄴ/는 법이다', '-을/를 통해서']),
                L(11, '결혼', 'Kết hôn', 'Lễ cưới, đời sống hôn nhân', ['N과/와 달리', 'N에 의해(서)', '-다면', '-는 한']),
                L(12, '사건과 사고', 'Sự kiện và tai nạn', 'Tin tức tai nạn, tường thuật sự việc', ['-(으)ㄹ 리가 없다', '설마 -겠어요?', 'N(으)로 인해(서)', '-는 바람에']),
                L(13, '교육 제도', 'Hệ thống giáo dục', 'Giáo dục, thi cử, phương pháp học', ['N에 비해서', '-는 데(에) 비해', '-는 것이 중요하다', '-다기보다는']),
                L(14, '생활과 환경', 'Đời sống và môi trường', 'Ô nhiễm, bảo vệ môi trường', ['-(으)ㄹ지도 모르다', 'N마저', '-기(는)커녕', '-지 않을 수 없다']),
                L(15, '옛날 이야기', 'Truyện cổ tích', 'Truyện dân gian, bài học nhân sinh', ['-더라고요', '-다 싶다', '-았/었던', 'N(이)라는 N'])
            ]
        },
        {
            code: '5', title: 'Quyển 5', krTitle: '고급 1', level: 'Cao cấp 5', color: '#7c3aed', accent: '#8b5cf6', lessons: [
                L(1, '만남과 교류', 'Gặp gỡ và giao lưu', 'Giao lưu văn hóa, đối thoại xã giao', ['-(으)ㅁ에 따라', '-는 바', 'N(으)로 말미암아', '-고자']),
                L(2, '서울', 'Seoul', 'Lịch sử và diện mạo thủ đô Seoul', ['N을/를 바탕으로', 'N에 자리 잡다', '-(으)리만큼', '-기 그지없다']),
                L(3, '현대인의 건강', 'Sức khỏe của người hiện đại', 'Lối sống, stress, chăm sóc sức khỏe', ['-(으)ㄹ 지경이다', '-는 추세이다', '-기 나름이다', 'N은/는 물론이거니와']),
                L(4, '사회와 봉사', 'Xã hội và tình nguyện', 'Hoạt động thiện nguyện, trách nhiệm cộng đồng', ['-(으)ㅁ으로써', 'N(이)나마', '-다시피 하다', 'N에 한하여']),
                L(5, '뉴스와 신문', 'Tin tức và báo chí', 'Ngôn ngữ báo chí, bản tin thời sự', ['N에 의하면', '-다는 지적이 있다', '-는 것으로 알려졌다', '-는 한편']),
                L(6, '역사 속의 인물', 'Nhân vật trong lịch sử', 'Danh nhân lịch sử Hàn Quốc', ['-(으)ㄴ 후에야', 'N을/를 계기로', '-는 데(에) 기여하다', '-(으)ㄴ들']),
                L(7, '속담과 관용표현', 'Tục ngữ và quán ngữ', 'Thành ngữ, quán ngữ phổ biến', ['-(으)ㄹ 법하다', '-기 짝이 없다', '따지고 보면', '한마디로 말하자면']),
                L(8, '광고', 'Quảng cáo', 'Ngôn ngữ và tâm lý trong quảng cáo', ['N이/가 눈길을 끌다', '-(으)ㄹ뿐더러', '-겠거니 하다', 'N을/를 막론하고']),
                L(9, '생활의 변화와 주거', 'Thay đổi đời sống và nhà ở', 'Kiến trúc nhà ở và lối sống hiện đại', ['-(으)ㄴ가 하면', '-는 데(에) 반해', '-는 경향을 보이다', '-(으)려는지']),
                L(10, '대중문화', 'Văn hóa đại chúng', 'Hallyu, điện ảnh, âm nhạc đại chúng', ['-다고 해도 과언이 아니다', 'N을/를 꼽다', 'N이자 N', '-기 일쑤이다']),
                L(11, '관광과 안내', 'Du lịch và hướng dẫn', 'Quảng bá du lịch, di tích văn hóa', ['N을/를 비롯하여', 'N에 걸쳐', '-(으)ㄴ/는 점이 특징적이다', '-(으)오니']),
                L(12, '산업과 경제', 'Công nghiệp và kinh tế', 'Phát triển kinh tế, ngành mũi nhọn', ['N에 달하다', 'N에 그치다', 'N에 비해', '-(으)ㅁ에도 불구하고']),
                L(13, '한국인의 사고방식', 'Lối suy nghĩ của người Hàn Quốc', 'Tư duy truyền thống và hiện đại', ['-는 면이 있다', '-(으)ㅁ에 틀림없다', '-기에', '-지 않을까 하다']),
                L(14, '한국인의 일생', 'Cuộc đời của người Hàn Quốc', 'Nghi lễ vòng đời từ sinh đến tử', ['N(이)니 N(이)니 하다', '-(으)ㄴ 나머지', '-노라면', '-고도 남다']),
                L(15, '한국 유학', 'Du học Hàn Quốc', 'Trải nghiệm và thích nghi khi du học', ['-(으)ㄹ 따름이다', '-는 한이 있어도', '-아/어 내다', '-기 마련이다'])
            ]
        },
        {
            code: '6', title: 'Quyển 6', krTitle: '고급 2', level: 'Cao cấp 6', color: '#0f766e', accent: '#14b8a6', lessons: [
                L(1, '가족제도', 'Chế độ gia đình', 'Gia đình truyền thống và hiện đại', ['N을/를 둘러싼', '-(으)ㄴ/는 바가 크다', '-기 마련이다', '-는 반면']),
                L(2, '과학과 미래', 'Khoa học và tương lai', 'Công nghệ mới, trí tuệ nhân tạo, đạo đức', ['N에 대한 논란이 있다', '-다는 점을 인정하다', '-기란 쉽지 않다', '-(으)ㄹ 전망/관측이다']),
                L(3, '한국어와 사회', 'Tiếng Hàn và xã hội', 'Phương ngữ, biến đổi ngôn ngữ xã hội', ['N에서 비롯되다', 'N에 국한되지 않다', '-(으)ㄹ 뿐 아니라', '-는 셈 치다']),
                L(4, '한국문학', 'Văn học Hàn Quốc', 'Tác phẩm văn học cận – hiện đại', ['-(으)련만', '-(으)리라', '-(으)며', '-는 둥 마는 둥']),
                L(5, '한국의 문화유산', 'Di sản văn hóa Hàn Quốc', 'Di sản vật thể và phi vật thể', ['N의 대표적 예로', 'N을/를 간직하다', '-(으)ㄴ/는 만큼', '-아/어 오다']),
                L(6, '국제사회', 'Xã hội quốc tế', 'Hợp tác quốc tế, toàn cầu hóa', ['N에 발맞추어', 'N의 일환으로', '-(으)로 거듭나다', '-는 가운데']),
                L(7, '현대사회와 스포츠', 'Xã hội hiện đại và thể thao', 'Vai trò thể thao và tinh thần đồng đội', ['N을/를 통해', '-(으)ㄴ/는 듯이', '-기조차 어렵다', '-(으)ㄹ 수밖에는 없다']),
                L(8, '정치제도', 'Chế độ chính trị', 'Hệ thống hành chính, dân chủ', ['N에 따라', 'N의 의의', '-(으)ㄴ/는 데 그치지 않고', '-기 위해서는']),
                L(9, '생활과 경제', 'Đời sống và kinh tế', 'Tiêu dùng, vật giá, kinh tế vĩ mô', ['N에 비추어 볼 때', 'N이/가 불가피하다', '-는 실정이다', '-는 셈이다']),
                L(10, '한국의 역사', 'Lịch sử Hàn Quốc', 'Các triều đại và sự kiện lịch sử lớn', ['N을/를 거쳐', 'N에 이르러', '-(으)ㄴ/는 바', '-(으)ㄹ 지라도']),
                L(11, '현대의 의학', 'Y học hiện đại', 'Tiến bộ y học, y tế cộng đồng', ['N을/를 가능케 하다', 'N에 직면하다', '-는 데에 한계가 있다', '-(으)ㄹ 여지가 있다']),
                L(12, '인간과 자연', 'Con người và tự nhiên', 'Hệ sinh thái, phát triển bền vững', ['N과/와 더불어', 'N에 경종을 울리다', '-는 것만은 아니다', '-지 않으면 안 되다']),
                L(13, '정보와 통신', 'Thông tin và truyền thông', 'Kỷ nguyên số, bảo mật thông tin', ['N에 힘입어', 'N이/가 급부상하다', '-(으)ㄹ 수밖에', '-는 양상이다']),
                L(14, '현대사회의 문제', 'Vấn đề của xã hội hiện đại', 'Già hóa dân số, phân hóa xã hội', ['N이/가 대두되다', 'N을/를 야기하다', '-는 실정이다', '-기 일쑤이다']),
                L(15, '취업과 직장 생활', 'Việc làm và đời sống công sở', 'Thị trường lao động, phát triển sự nghiệp', ['N을/를 요하다', 'N에 부응하다', '-(으)ㅁ으로써', '-(으)ㄹ 터이다'])
            ]
        }
    ];
})();
