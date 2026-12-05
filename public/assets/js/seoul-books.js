/* Bộ giáo trình 서울대 한국어 (Student's Book, bản cũ) — 12 cuốn 1A … 6B.
   Dùng cho kệ sách ở trang Kho giáo trình (chỉ admin thấy). Mỗi bài: no, kr (tên bài trong sách), vi (dịch tên bài),
   topic (chủ đề từ vựng / chủ đề bài theo 교재 구성표), points (ngữ pháp, khớp giáo trình trên web), task (과제 theo 구성표),
   stage (đơn vị lớn của 5A/5B), pl (nhãn thay cho "Ngữ pháp" khi bài không có ngữ pháp).
   1A–5B tạo từ file giáo trình đã nhập (giao-trinh-seoul-*.json) + 교재 구성표; 6A/6B theo chủ đề (chưa nhập).
   Ảnh bìa: /assets/img/seoul/<code>.jpg. Bài trên hệ thống được ghép theo tên giáo trình "서울대 한국어 1A" + số bài. */
(function () {
    const L = (no, kr, vi, topic, points, task, stage) => ({ no, kr, vi, topic, points, task, stage });
    window.SEOUL_BOOKS = [
        {
            code: '1A', level: 'Sơ cấp 1', color: '#e8b400', accent: '#1f8f4e', lessons: [
                L(1, '안녕하세요?', 'Xin chào', 'Quốc tịch, nghề nghiệp', ['인사말', '은/는', 'N이에요/예요', '입니다', '입니까', '이/가 아니다'], 'Tìm người ở sân bay (공항에서 사람 찾기)'),
                L(2, '이거는 뭐예요?', 'Cái này là gì?', 'Đồ dùng học tập, đồ dùng hằng ngày', ['N이/가 있어요[없어요]', '이것/그것/저것', 'N 주세요', '하고', '와/과'], 'Hỏi tên đồ vật trong lớp học (교실에 있는 물건 이름 알아보기)'),
                L(3, '한국어를 공부해요', 'Tôi học tiếng Hàn', 'Động từ 1, nơi chốn 1', ['아/어요', '을/를', '에서 (장소)', '안'], 'Trò chơi nhìn thẻ đặt câu (카드 보고 문장 만들기 게임)'),
                L(4, '어디에 있어요?', 'Ở đâu?', 'Nơi chốn 2, vị trí', ['여기/거기/저기', '에 있다', '에 가다', 'N 앞/뒤/옆/위/아래/안'], 'Hoàn thành sơ đồ trung tâm mua sắm (쇼핑몰 안내도 완성하기)'),
                L(5, '주말에 친구를 만났어요', 'Cuối tuần tôi đã gặp bạn', 'Số đếm 1, thứ trong tuần', ['날짜와 요일', '에 (thời gian)', '았/었어요', '고 (nối)'], 'Tìm hiểu lịch của bạn cùng lớp (친구 일정 알아보기)'),
                L(6, '얼마예요?', 'Bao nhiêu tiền?', 'Món ăn, số đếm 2, tiền', ['(으)세요', 'N 개/병/잔/그릇', 'N이/가 A-아요/어요', '도'], 'Mua bán đồ vật (물건 사고팔기)'),
                L(7, '날씨가 어떻습니까?', 'Thời tiết thế nào?', 'Thời tiết và mùa, tính từ 1', ['ㅂ 불규칙', '지만', '-ㅂ/습니다', '고 (nối)'], 'Chuẩn bị đồ đi du lịch (여행에 필요한 물건 준비하기)'),
                L(8, '영화 볼까요?', 'Cùng xem phim nhé?', 'Hoạt động giải trí', ['(으)ㄹ까요', 'ㄷ 불규칙', '이/그/저 (định từ)', '네요'], 'Rủ đi hẹn hò (데이트 제안하기)')
            ]
        },
        {
            code: '1B', level: 'Sơ cấp 1', color: '#f2c200', accent: '#1f8f4e', lessons: [
                L(9, '이분은 누구세요?', 'Vị này là ai?', 'Gia đình, số đếm 3, kính ngữ', ['의', 'N을/를 잘하다 / 잘 못하다 / 못하다', 'N(이)세요', '(으)시'], 'Tìm hiểu về bạn mới (새 친구에 대해 알아보기)'),
                L(10, '지금 몇 시예요?', 'Bây giờ là mấy giờ?', 'Thời gian, động từ 2', ['시간', '부터~까지', '아/어서 (thời gian)', '(으)ㄹ 거예요'], 'Lập kế hoạch cuối tuần (주말 계획 세우기)'),
                L(11, '감기에 걸렸어요', 'Tôi bị cảm rồi', 'Cơ thể, triệu chứng', ['ㅡ 탈락', '지 말다', '만', '아/어야 하다'], 'Viết bảng thông báo (안내문 작성하기)'),
                L(12, '여보세요', 'A lô', 'Số điện thoại, gọi điện', ['지요', '고 있다', '못', '아/어서 (lý do)'], 'Hỏi thông tin qua điện thoại (전화로 정보 알아내기)'),
                L(13, '서울역으로 가 주세요', 'Cho tôi đến ga Seoul', 'Giao thông', ['(으)려고 하다', '에서~까지', '아/어 주다', '(으)로 (hướng)', '(으)로 (phương tiện)'], 'Đi phương tiện công cộng đến danh lam Seoul (대중교통으로 서울의 명소 찾아가기)'),
                L(14, '이 옷을 입어 보세요', 'Hãy mặc thử bộ đồ này', 'Quần áo, tính từ 2', ['ㄹ 탈락', 'A-(으)ㄴ (định ngữ tính từ)', '에게/한테/께', '아/어 보다'], 'Chọn quà (선물 정하기)'),
                L(15, '여행을 가고 싶어요', 'Tôi muốn đi du lịch', 'Du lịch', ['(으)면', 'V-는 (định ngữ hiện tại)', '고 싶다', 'V-고 싶어 하다'], 'Khảo sát ý kiến về du lịch (여행에 대한 의견 조사하기)'),
                L(16, '우리 집에 올 수 있어요?', 'Bạn đến nhà tôi được không?', 'Buổi họp mặt, phó từ', ['(으)ㄹ 수 있다/없다', '(으)ㄹ게요', '(으)러 가다', '(으)면서'], 'Lên kế hoạch họp mặt (모임 계획하기)')
            ]
        },
        {
            code: '2A', level: 'Sơ cấp 2', color: '#7cb342', accent: '#f4c20d', lessons: [
                L(1, '처음 뵙겠습니다', 'Rất hân hạnh được gặp bạn', 'Giới thiệu, phó từ tần suất', ['N(이)라고 하다', '(으)려고', '거나', '(이)나 (lựa chọn)'], 'Giới thiệu quê hương (고향 소개하기)'),
                L(2, '취미가 뭐예요?', 'Sở thích của bạn là gì?', 'Sở thích, phó từ mức độ', ['기/는 것', 'A/V-(으)ㄹ/ㄴ/는 줄 알다/모르다', 'V-(으)ㄴ (định ngữ quá khứ)', '지 않다'], 'Trò chơi đoán từ (단어 게임)'),
                L(3, '콘서트에 가 봤어요?', 'Bạn đã từng đi xem hòa nhạc chưa?', 'Kinh nghiệm, khoảng thời gian', ['아/어 보다', 'N 동안', '(으)ㄴ/는데', 'V-(으)ㄹ (định ngữ tương lai)'], 'Trò chơi kể kinh nghiệm (경험 말하기 게임)'),
                L(4, '옷이 좀 큰 것 같아요', 'Hình như áo hơi rộng', 'Quần áo', ['A-(으)ㄴ 것 같다 / V-는 것 같다 / N인 것 같다', '보다', '(으)면 좋겠다'], 'Đóng vai mua bán (물건 사고파는 역할극하기)'),
                L(5, '어디에 가면 좋을까요?', 'Nên đi đâu thì hay?', 'Du lịch', ['A/V-(으)ㄹ까요?', '(으)ㄹ 거예요', '(으)니까', 'V-고 나서'], 'Tìm thông tin du lịch (여행 정보 알아보기)'),
                L(6, '비행기로 보내면 얼마예요?', 'Gửi đường hàng không thì bao nhiêu tiền?', 'Bưu điện, ngân hàng', ['(으)로 (phương tiện)', 'N(이)라서', '르 불규칙', 'V-(으)면 되다', 'V-(으)ㄴ 것 같다'], 'Ra bưu điện gửi thư (우체국에 가서 편지 보내기)'),
                L(7, '한옥마을이 어디에 있는지 아세요?', 'Bạn có biết làng Hanok ở đâu không?', 'Giao thông, chỉ đường', ['(으)ㄹ 것 같다', 'V-는지 / N인지 알다[모르다]', 'V-(으)려면', 'V-다가'], 'Đến một địa điểm và tìm thông tin (특정 장소 찾아가서 정보 파악하기)'),
                L(8, '정말 속상하겠어요', 'Chắc bạn buồn lắm', 'Cảm xúc', ['겠 (suy đoán)', '기 때문에', 'V-아/어 버리다', '(으)ㄹ 때'], 'Tư vấn, giãi bày (상담하기)'),
                L(9, '문의할 게 있는데요', 'Tôi có điều muốn hỏi', 'Điện thoại, thông tin', ['A-(으)ㄴ데요 / V-는데요 / N인데요', 'N 중이다, V-는 중이다', 'A-(으)ㄴ가요? / V-나요? / N인가요?', 'N밖에 없다, V-(으)ㄹ 수밖에 없다'], 'Tìm hiểu thông tin về Hàn Quốc (한국에 대한 정보 조사하기)')
            ]
        },
        {
            code: '2B', level: 'Sơ cấp 2', color: '#8bc34a', accent: '#f4c20d', lessons: [
                L(10, '뭐 먹을래?', 'Ăn gì nào?', 'Món ăn, mùi vị, đánh giá nhà hàng', ['N 중에(서)', '반말', '(으)ㄹ래요', '(으)ㄴ/는데'], 'Gọi món qua điện thoại (전화로 음식 주문하기)'),
                L(11, '운동을 좀 해 보는 게 어때요?', 'Thử tập thể dục xem sao?', 'Triệu chứng, bệnh viện, thuốc', ['ㅅ 불규칙', '마다', 'V-는 게 어때요?', '기로 하다'], 'Đóng vai bác sĩ – bệnh nhân (의사와 환자 역할극하기)'),
                L(12, '저는 좀 조용한 편이에요', 'Tôi thuộc kiểu khá trầm tính', 'Ngoại hình, tính cách', ['A-아/어 보이다', 'N처럼[같이]', 'A-(으)ㄴ 편이다, V-는 편이다', 'A-게'], 'Miêu tả ngoại hình và tính cách (인물의 외모와 성격 묘사하기)'),
                L(13, '주변이 조용해서 살기 좋아요', 'Xung quanh yên tĩnh nên sống rất thích', 'Nhà ở, chi phí sinh hoạt', ['A/V-(으)ㄹ지 모르겠다', 'A/V-기는 하지만, N-이기는 하지만', '기 때문에', 'V-기(가) A'], 'Tìm bạn cùng phòng phù hợp (조건에 맞는 룸메이트 찾기)'),
                L(14, '여기서 사진을 찍어도 돼요?', 'Chụp ảnh ở đây có được không?', 'Phép lịch sự, ý thức nơi công cộng', ['(으)ㄴ 적이 있다', 'A/V-았을/었을 때', '아/어도 되다', '(으)면 안 되다'], 'Kể về trải nghiệm (경험 발표하기)'),
                L(15, '한국 생활에 익숙해졌어요', 'Tôi đã quen với cuộc sống ở Hàn', 'Cuộc đời, sự thay đổi', ['아/어지다', 'V-게 되다', '기 전에', '(으)ㄴ 후에'], 'Trình bày biểu đồ cuộc đời (인생 그래프 발표하기)'),
                L(16, '설날에는 밥 대신 떡국을 먹어요', 'Ngày Tết ăn canh bánh gạo thay cơm', 'Ngày lễ truyền thống, việc nhà', ['V-아/어 놓다', 'A/V-(으)ㄴ/는 대신에, N 대신에', 'V-(으)ㄹ까 하다', 'A/V-(으)ㄹ 테니까'], 'Chơi yut (윷놀이하기)'),
                L(17, '비행기를 놓칠 뻔했어요', 'Suýt nữa thì lỡ chuyến bay', 'Sự cố, màu sắc và hoa văn', ['V-아다/어다 주다', 'V-(으)ㄹ 뻔하다', 'ㅎ 불규칙', 'V-아/어 있다'], 'Nhìn tranh kể lại tình huống (그림 보고 상황 설명하기)'),
                L(18, '한국에 온 지 벌써 6개월이 되었어요', 'Tôi đến Hàn đã được 6 tháng rồi', 'Cảm xúc, sự thay đổi của mùa', ['(으)ㄴ 지', '(이)나 (nhấn mạnh)', 'A-다, V-ㄴ/는다, N(이)다'], 'Trình bày cách sống tốt ở Hàn Quốc (한국 생활 잘하는 방법 발표하기)')
            ]
        },
        {
            code: '3A', level: 'Trung cấp 3', color: '#f39c12', accent: '#1e88e5', lessons: [
                L(1, '신입생 환영회를 한다고 해요', 'Nghe nói sẽ có tiệc chào tân sinh viên', 'Đời sống và văn hóa đại học', ['-다고 하다', 'V-아야겠다/어야겠다', '-다고 들었다', '-대(요)'], 'Giới thiệu bạn qua nội dung phỏng vấn (인터뷰한 내용으로 친구 소개하기)'),
                L(2, '방을 바꿔 달라고 해 봐', 'Thử xin đổi phòng xem', 'Thói quen và tật xấu', ['V-자마자', 'V-(으)라고 하다', 'V-느라고', '누구나, 언제나, 어디나, 무엇이나, 무슨 N(이)나'], 'Nghe chuyện lo lắng và cho lời khuyên (고민 듣고 조언해 주기)'),
                L(3, '비가 이렇게 많이 올 줄 몰랐어요', 'Không ngờ trời mưa to thế này', 'Thời tiết', ['A/V-(으)ㄹ 텐데', 'A/V-냐고 하다[묻다]', 'A/V-(으)ㄹ/ㄴ/는 줄 알다/모르다', 'V-자고 하다'], 'Trò chơi giới thiệu thời tiết và các vùng trên thế giới (세계의 날씨와 지역 정보 소개하는 게임하기)'),
                L(4, '먹어 보니까 맛있던데요', 'Ăn thử thì thấy ngon lắm', 'Món ăn và nấu nướng', ['-(으)ㄴ가 보다 / -나 보다 / -인가 보다', 'N(이)나', 'V-아/어 보니(까)', 'A/V-던데(요)'], 'Sáng tạo công thức món ăn vặt (간식 조리법 개발하기)'),
                L(5, '입어 보고 살걸 그랬어요', 'Giá mà mặc thử rồi hãy mua', 'Kích cỡ, mua đồ', ['V-(으)ㄹ까 말까 (하다)', 'V-지 그래(요)?', 'V-(으)ㄹ걸 (그랬다)', 'N(이)라도'], 'Đóng vai đổi trả hàng (상품 교환, 환불하는 역할극)'),
                L(6, '일요일에는 아무 약속도 없어요', 'Chủ nhật tôi chẳng có hẹn gì', 'Địa điểm và cuộc hẹn', ['-거든(요)', '아무 N 도', 'V-이/히/리/기 (피동)'], 'Thiết kế một nhà hàng độc đáo (특이한 식당 만들기)'),
                L(7, '껐다가 다시 켜 보세요', 'Hãy tắt rồi bật lại xem', 'Hỏng hóc và sửa chữa', ['V-았다가/었다가', 'A-(으)ㄴ데도, V-는데도, N인데도', 'A/V-더니', 'V-도록 하다'], 'Đưa ý tưởng phát triển sản phẩm mới (신제품 개발 아이디어 내기)'),
                L(8, '교통사고가 났다고요?', 'Bạn nói có tai nạn giao thông ư?', 'Tai nạn', ['V-다(가)', '다고(요)/라고(요)', '아무리 A/V-아도/어도', 'A/V-아야/어야 할 텐데(요)'], 'Đóng vai đi thăm người ốm (문병 역할극)'),
                L(9, '한글날에 대해 들어 봤어요?', 'Bạn đã nghe về ngày chữ Hangeul chưa?', 'Ngày kỷ niệm', ['N을/를 위해(서), V-기 위해(서)', 'V-아지다/어지다', 'A/V-(으)ㄴ/는데도 불구하고', 'N에 대해(서), N에 대한 N'], 'Thi đố vui về các ngày kỷ niệm (기념일에 대한 퀴즈 대회 하기)')
            ]
        },
        {
            code: '3B', level: 'Trung cấp 3', color: '#f5a623', accent: '#1e88e5', lessons: [
                L(10, '결혼하려면 아직 멀었어요', 'Còn lâu mới cưới', 'Hẹn hò và hôn nhân', ['A/V-던', 'A/V-잖아(요)', 'V-(으)ㄹ 생각[계획, 예정]이다', 'V-(으)려면 멀었다'], 'Sáng tác câu chuyện về \'tình yêu\' (\'사랑\'에 대한 이야기 만들기)'),
                L(11, '언제든지 일할 수 있어요', 'Lúc nào tôi cũng làm được', 'Công việc', ['V-이/히/리/기/우 (사동)', '-다면, -ㄴ/는다면, (이)라면', '무엇이든(지), 무슨 N(이)든(지)'], 'Hội chợ việc làm (취업 박람회)'),
                L(12, '운동을 했더니 몸이 좋아졌어요', 'Tập thể dục rồi người khoẻ hẳn', 'Vận động, tình trạng cơ thể', ['V-았/었더니', '얼마나 -(으)ㄴ/는지 모르다', '-(으)ㄴ/는/(으)ㄹ 모양이다, N-인 모양이다', '-아야/어야, N-이어야/여야'], 'Trò chơi miêu tả động tác (동작 묘사하기 게임)'),
                L(13, '지금 입고 있는 양복이 잘 어울려요', 'Bộ vest bạn đang mặc hợp lắm', 'Buổi họp mặt và trang phục', ['A/V-(으)ㄹ까 봐', 'V-고 있다', 'A/V-았/었어야 했는데', 'V-도록'], 'Lên kế hoạch sự kiện (행사 계획하기)'),
                L(14, '나이가 들면 들수록 고향이 그리워져요', 'Càng lớn tuổi càng nhớ quê', 'Thành thị và nông thôn', ['하도 A/V-아서/어서', 'A/V-았/었던', 'A-아/어하다', 'A/V-(으)면 A/V-(으)ㄹ수록'], 'Thiết kế nơi đáng sống (살기 좋은 곳 설계하기)'),
                L(15, '전기를 아껴 쓰지 않으면 안 돼요', 'Phải tiết kiệm điện mới được', 'Sinh hoạt nhà ở', ['V-게 하다', 'A/V-(으)ㄹ걸(요)', 'A/V-지 않으면 안 되다', 'V-는 길에'], 'Đóng vai giải quyết mâu thuẫn (갈등 해결하기 역할극)'),
                L(16, '가야금이 사람 키만 해요', 'Đàn gayageum dài bằng người', 'Trạng thái tâm lý, miêu tả hình dạng', ['N만 하다', 'V-(으)ㄹ 생각도 못 하다', 'V-(으)ㄹ 만하다', 'A/V-기로 유명하다, N(으)로 유명하다'], 'Trò chơi miêu tả đồ vật (사물 묘사하기 게임)'),
                L(17, '두 사람이 연인 사이라니요?', 'Hai người đó yêu nhau á?', 'Tin đồn', ['V-고 보니', 'A-(으)ㄴ/V-는 척하다', 'A/V-다니(요), N(이)라니(요)', 'N(이)라고 (해서) 다 A(으)ㄴ/V는 것은 아니다'], 'Trò chơi sửa những hiểu biết sai (잘못된 상식 바로잡기 게임)'),
                L(18, '거울이 깨지고 말았어요', 'Chiếc gương rốt cuộc đã vỡ', 'Kịch, diễn xuất', ['A-다니까(요)', 'V-ㄴ/는다니까(요), N(이)라니까(요)', 'V-고 말다'], 'Diễn kịch (연극하기)')
            ]
        },
        {
            code: '4A', level: 'Trung cấp 4', color: '#1e88e5', accent: '#f39c12', lessons: [
                L(1, '적성과 진로', 'Năng khiếu và con đường sự nghiệp', 'Năng lực, năng khiếu, hậu tố -적', ['A-다면서(요)?, V-ㄴ/는다면서(요)?', 'V-다 보면', 'N은/는 A-다는 것이다[점이다], N은/는 V-ㄴ/는다는 것이다[점이다]', 'V-는 대로 / N대로'], 'Tìm nghề hợp với năng khiếu (적성에 맞는 직업 알아보기)'),
                L(2, '건강한 삶', 'Cuộc sống khỏe mạnh', 'Triệu chứng, tiền tố 과-', ['어찌나[얼마나] A-(으)ㄴ지, 어찌나[얼마나] V-는지', 'A/V-(으)ㄹ 정도로', 'V-다가는', 'A/V-(으)ㄹ 뿐만 아니라, N뿐만 아니라'], 'Trò chơi nói triệu chứng hợp tình huống (상황에 알맞은 증상 말하기 게임)'),
                L(3, '스포츠의 세계', 'Thế giới thể thao', 'Môn thi đấu, thắng thua và diễn biến', ['V-(으)나 마나', 'V-는 바람에', 'N(이)라는 N', 'N에 비해(서)'], 'Lập kế hoạch đại hội thể thao (체육 대회 계획 세우기)'),
                L(4, '남자와 여자', 'Nam và nữ', 'Thái độ và bất mãn, năng lực, hậu tố -스럽다', ['A/V-기는커녕, N은/는커녕', 'A/V-(으)ㄹ 게 뻔하다', 'A/V-(으)ㄴ/는 반면에, N인 반면에', 'N밖에 없다, V-(으)ㄹ 수밖에 없다'], 'Tranh luận có hay không khác biệt nam – nữ (남녀 차이 유무에 대해 토론하기)'),
                L(5, '속담과 관용어', 'Tục ngữ và quán ngữ', 'Tục ngữ, quán ngữ', ['A/V-고 해서', 'A-다더니, V-ㄴ/는다더니', 'A/V-기 마련이다', 'V-다 보니(까)'], 'Trò chơi diễn tả bằng cử chỉ (몸짓으로 표현하는 게임)'),
                L(6, '공연과 축제', 'Biểu diễn và lễ hội', 'Thưởng thức, đánh giá, hậu tố -거리', ['A/V-기는(요)', '-든지', 'N(이)야말로', '여간 A-(으)ㄴ 것이 아니다, 여간 V-는 것이 아니다, 여간 A/V지 않다'], 'Đặt lời mới cho Arirang (아리랑 개사하기)'),
                L(7, '옳고 그름', 'Đúng và sai', 'Ý kiến, hành động, hậu tố -질', ['A/V-더라도', 'A-다고 보다, V-ㄴ/는다고 보다', 'V-(으)ㄴ 채(로)', 'A-(으)ㄴ지 A-(으)ㄴ지, V-는지 V-는지'], 'Nói ý kiến về chủ đề cho sẵn (정해진 주제에 대해 의견 말하기)'),
                L(8, '흥미로운 세상', 'Thế giới thú vị', 'Văn hóa, đặc trưng, hậu tố -별', ['V-아다(가)/어다(가)', 'A-다는 N, V-ㄴ/는다는 N', 'N을/를 비롯해서[비롯한]', 'A/V-(으)며'], 'Viết bài thuyết trình (발표문 작성하기)'),
                L(9, '한국의 대중문화', 'Văn hóa đại chúng Hàn Quốc', 'Tâm trạng, giới thiệu tác phẩm, hậu tố -히', ['V-거든 ...', 'A/V-았더라면/었더라면', 'A/V-(으)ㅁ', 'A/V-(으)ㄴ/는/(으)ㄹ 듯하다, N인 듯하다'], 'Giới thiệu tác phẩm của người nổi tiếng mình thích (좋아하는 유명인의 작품 소개하기)')
            ]
        },
        {
            code: '4B', level: 'Trung cấp 4', color: '#2196f3', accent: '#f39c12', lessons: [
                L(10, '옛날이야기와 신화', 'Truyện cổ và thần thoại', 'Tính cách, kể nội dung truyện, ví người', ['A/V-(으)ㄹ 리가 없다', 'V-기 무섭게', 'N 만에', 'A/V-(으)나'], 'Nhìn tranh tưởng tượng và kể chuyện (그림 보고 상상하여 이야기 만들기)'),
                L(11, '언어와 생활', 'Ngôn ngữ và đời sống', 'Cách dùng lời nói, đặc điểm sử dụng ngôn ngữ, hậu tố -력', ['A/V-더라고(요)', 'N치고', 'A-다는 것은 N에서/N(으)로 알 수 있다, V-ㄴ/는다는 것은 N에서/N(으)로 알 수 있다', 'N에 의하면'], 'Tranh luận 1 phút về việc dùng tiếng nước ngoài (외국어 사용에 대한 1분 토론)'),
                L(12, '소중한 환경', 'Môi trường quý giá', 'Vấn đề môi trường, hành động vì môi trường, hậu tố -되다', ['V-(으)려다(가)', 'A/V-(으)ㄹ지도 모르다', 'A-(으)ㄴ가?, V-는가?', 'N마저'], 'Mở chợ đồ cũ (벼룩시장 열기)'),
                L(13, '여행의 즐거움', 'Niềm vui du lịch', 'Tả phong cảnh, tâm trạng, hậu tố -없이', ['N(이)면 N, N(이)면 N', 'V-는/은 김에, N 김에', 'V-느니 차라리', 'N과/와 달리'], 'Thiết kế tour du lịch (여행 상품 기획하기)'),
                L(14, '숫자의 세계', 'Thế giới con số', 'Kết quả khảo sát, thay đổi số lượng, hậu tố -률/율', ['N에 따라(서)', 'A-(으)ㄴ 데다가, V-는 데다가', 'A/V-(으)ㄴ/는/(으)ㄹ 셈이다', 'N에 불과하다'], 'Khảo sát ý kiến (설문 조사)'),
                L(15, '동물과 식물', 'Động vật và thực vật', 'Từ về động – thực vật, ưu nhược điểm khi nuôi trồng, hậu tố -심', ['N만 못하다', 'V-(으)ㄹ 게 아니라', 'N(으)로서', 'A/V-(으)므로'], 'Tranh luận chủ đề về động – thực vật (동식물 관련 주제에 대해 토론하기)'),
                L(16, '과학의 신비', 'Bí ẩn của khoa học', 'Nguyên lý khoa học, thái độ, tiền tố 불-', ['A-다기보다는, V-ㄴ/는다기보다는', '설마 A/V-겠어요?', 'N(으)로부터', 'N에 의해(서)'], 'Trò chơi giải thích từ (단어 설명 게임)'),
                L(17, '만남과 헤어짐', 'Gặp gỡ và chia tay', 'Kỷ niệm, sự thay đổi, quán dụng ngữ', ['A-다 싶다, V-ㄴ/는다 싶다', 'V-곤 하다', 'A/V-았었/었었-', 'N 사이에, V-는 사이에'], 'Viết rolling paper (롤링 페이퍼 쓰기)'),
                L(18, '흥부와 놀부', 'Heungbu và Nolbu', 'Từ vựng truyện \'Heungbu và Nolbu\', từ tượng hình', ['V-아/어 대다', 'N(이)며 N(이)며'], 'Diễn kịch (연극하기)')
            ]
        },
        {
            code: '5A', level: 'Cao cấp 5', color: '#139c8a', accent: '#8e44ad', lessons: [
                L(1, '갸름한 얼굴에 긴 생머리', 'Khuôn mặt thon với mái tóc dài thẳng', 'Ngoại hình và trang phục', ['(A-(으)ㄴ/V-는) N에 (A-(으)ㄴ/V-는) N', 'N(까지)는 못 돼도 N은/는 A/V-(으)ㄹ 줄 알았다', 'V-는 둥 마는 둥'], 'Viết đoạn văn tả ngoại hình và trang phục (외모와 옷차림을 묘사하는 단락 쓰기)', 'Ⅰ. 외모와 성격 — Ngoại hình và tính cách'),
                L(2, 'A형 성격과 B형 성격', 'Tính cách nhóm máu A và nhóm máu B', 'Tính cách', ['A/V-다는 소리를 듣다', 'A/V-다는 인상을 주다', 'V-는 한이 있어도'], 'Viết bài ngắn so sánh tính cách (성격을 비교하는 짧은 글 쓰기)', 'Ⅰ. 외모와 성격 — Ngoại hình và tính cách'),
                L(3, '만나고 싶은 사람', 'Người tôi muốn gặp', 'Nhân vật', ['V-는 등 (N에) 재능을 발휘하다', 'N을/를 시작으로 N을/를 거쳐 N을/를 맡다', 'V-(으)ㄴ 바 있다', 'N인지/N일까'], 'Phỏng vấn một người và viết bài báo (인물에 대해 인터뷰하고 기사 쓰기)', 'Ⅰ. 외모와 성격 — Ngoại hình và tính cách'),
                L(4, '사랑의 손길', 'Bàn tay yêu thương', 'Chia sẻ và phục vụ cộng đồng', ['V-다시피', '너나없이 (모두)', 'N(이)나마', 'V-고자'], 'Viết thư kêu gọi tài trợ (후원 요청하는 편지 쓰기)', 'Ⅱ. 사랑하는 마음 — Tấm lòng yêu thương'),
                L(5, '사랑이란', 'Tình yêu là gì', 'Tình yêu', ['A/V-(으)ㄹ 지경이다, N 지경이다', '생각다 못해', 'N(이)란 N은/는 모두'], 'Định nghĩa tình yêu và viết đoạn văn (사랑에 대한 정의 내리고 단락 쓰기)', 'Ⅱ. 사랑하는 마음 — Tấm lòng yêu thương'),
                L(6, '변화하는 가족', 'Gia đình đang thay đổi', 'Sự thay đổi của chế độ gia đình', ['A-(으)ㄴ/V-는 데(에) 비해', 'N의 특징은 A/V-다는 데(에) 있다', 'A-(으)ㄴ가/V-는가 하면', 'A-(으)ㄴ/V-는 데(에) 반해'], 'Viết bài so sánh gia đình truyền thống và hiện đại (전통적 가족과 현대식 가족을 비교·대조하는 글 쓰기)', 'Ⅲ. 가정과 사회 — Gia đình và xã hội'),
                L(7, '행복한 가정을 위해', 'Vì một gia đình hạnh phúc', 'Chính sách cho gia đình', ['V-(으)ㅁ에 따라', '단', 'N 및 N'], 'Thảo luận chính sách hỗ trợ gia đình (가족 지원 정책 토의하기)', 'Ⅲ. 가정과 사회 — Gia đình và xã hội'),
                L(8, '듣고 싶은 말', 'Lời muốn được nghe', 'Ý thức về gia đình', ['A/V-다는 응답이 N에 달하다', 'N은/는 N에 그치다', 'V-는 경향을 보이다'], 'Khảo sát chủ đề gia đình (가족을 주제로 설문 조사하기)', 'Ⅲ. 가정과 사회 — Gia đình và xã hội'),
                L(9, '일하는 사람들', 'Những người lao động', 'Sự thay đổi của nghề nghiệp', ['N의 (대표적인) 예로 N을/를 들다', 'N 외', '-다면, -ㄴ/는다면, (이)라면'], 'Tọa đàm về "đời sống công sở thành công" (\'성공적인 직장 생활\'에 대해 좌담회 하기)', 'Ⅳ. 직업과 직장 — Nghề nghiệp và nơi làm việc'),
                L(10, '취업 준비', 'Chuẩn bị xin việc', 'Thông báo tuyển dụng và phỏng vấn', ['아래와 같이', 'V-(으)오니', 'N에 한하여'], 'Đóng vai thi phỏng vấn (면접시험 역할극하기)', 'Ⅳ. 직업과 직장 — Nghề nghiệp và nơi làm việc'),
                L(11, '학교 이야기', 'Chuyện trường học', 'Giáo dục và chế độ học đường', ['N이/가 중요한 역할을 하다', 'N에서 N의 비중이 높다', 'N(으)로 인해'], 'Viết bài giới thiệu chế độ giáo dục nước mình (자국의 교육 제도를 설명하는 글 쓰기)', 'Ⅴ. 가르침과 배움 — Dạy và học'),
                L(12, '한석봉의 어머니', 'Mẹ của Han Seok-bong', 'Nhiệt huyết giáo dục', ['A/V-(으)ㄴ/는 탓에, N 탓에', 'A/V-(으)면 그만이다', 'A/V-(으)ㄹ뿐더러', '이래 가지고(서)(야)'], 'Tranh luận ủng hộ – phản đối về nhiệt huyết giáo dục (교육열에 대해 찬반 토론하기)', 'Ⅴ. 가르침과 배움 — Dạy và học'),
                L(13, '공부 잘하는 비결', 'Bí quyết học giỏi', 'Giáo dục và phương pháp học', ['V-(으)ㅁ으로써', 'N을/를 통해서', 'A-(으)ㄴ/V-는 면이 있다', 'N은/는 N을/를 보여 주는 좋은 예이다'], 'Ghi chú và trình bày bí quyết học riêng (자신만의 비결에 대해 메모해서 발표하기)', 'Ⅴ. 가르침과 배움 — Dạy và học'),
                L(14, '한국인 이해하기', 'Hiểu người Hàn', 'Tính cách người Hàn', ['A-기 그지없다', 'A/V-기에', 'A/V-지 않을까 하다'], 'Viết bài ngắn về Hàn Quốc và người Hàn (한국과 한국인에 대해 짧은 글 쓰기)', 'Ⅵ. 한국 탐구 — Tìm hiểu Hàn Quốc'),
                L(15, '한국의 멋', 'Nét đẹp Hàn Quốc', 'Cái đẹp của Hàn Quốc', ['A/V-(으)ㅁ에 틀림없다', '한마디로 말하자면', 'A-(으)ㄴ/V-는 점이 특징적이다', 'N을/를 N(으)로 꼽다'], 'Thảo luận chuẩn bị sự kiện \'Ngày Hàn Quốc\' (\'한국의 날\' 행사 준비 모임에서 토의하기)', 'Ⅵ. 한국 탐구 — Tìm hiểu Hàn Quốc')
            ]
        },
        {
            code: '5B', level: 'Cao cấp 5', color: '#16a596', accent: '#8e44ad', lessons: [
                L(1, '뉴스 따라잡기', 'Theo kịp tin tức', 'Báo chí và thông tin', ['뭐니 뭐니 해도', 'A/V-(으)리만큼', 'N을/를 계기로'], 'Viết bài báo (신문 기사 쓰기)', 'Ⅶ. 대중문화 — Văn hóa đại chúng'),
                L(2, '영화 속을 걷다', 'Dạo bước trong phim', 'Thưởng thức điện ảnh', ['A/V-지(요), 뭐', '그러더라고(요)', 'A/V-다는 거야'], 'Làm phim ngắn (단편 영화 제작하기)', 'Ⅶ. 대중문화 — Văn hóa đại chúng'),
                L(3, '광고와 소비자', 'Quảng cáo và người tiêu dùng', 'Ý thức người tiêu dùng về quảng cáo', ['A/V-겠거니 (하다)', '따지고 보면', '다시 말해서'], 'Nêu vấn đề về quảng cáo phóng đại, sai sự thật (허위 과장 광고에 대해 문제를 제기하여 말하기)', 'Ⅶ. 대중문화 — Văn hóa đại chúng'),
                L(4, '살고 싶은 집', 'Ngôi nhà muốn sống', 'Kỷ niệm gắn với ngôi nhà', ['V-(으)려는지', 'A/V-기 십상이다', 'A/V-거나 하다'], 'Viết tùy bút về ngôi nhà (집을 주제로 수필 쓰기)', 'Ⅷ. 의식주와 생활 — Ăn, mặc, ở và đời sống'),
                L(5, '음식 여행 비빔밥', 'Hành trình ẩm thực: bibimbap', 'Món ăn truyền thống Hàn Quốc', ['N 바람이 불다', 'N을/를 막론하고', 'N 길이[깊이, 넓이, 두께, 크기](로)'], 'Giới thiệu món ăn, trình bày công thức (요리에 대한 설명, 조리법 발표하기)', 'Ⅷ. 의식주와 생활 — Ăn, mặc, ở và đời sống'),
                L(6, '유행하는 옷', 'Thời trang thịnh hành', 'Trang phục của phụ nữ Hàn Quốc', ['N은/는 물론이거니와', 'N을/를 말하라면', 'N이자 N'], 'Tranh luận về xu hướng tiêu dùng của giới trẻ (젊은이들의 소비 경향에 대해 토론하기)', 'Ⅷ. 의식주와 생활 — Ăn, mặc, ở và đời sống'),
                L(7, '살기 좋은 도시', 'Thành phố đáng sống', 'Hướng phát triển đô thị', ['한편으로(는)', 'V-아/어 내다', 'A-(으)ㄴ/V-는 만큼'], 'Phát biểu ở buổi điều trần về phát triển đô thị (도시 개발 공청회에서 의견 말하기)', 'Ⅸ. 도시와 환경 — Đô thị và môi trường'),
                L(8, '서울 돌아보기', 'Dạo quanh Seoul', 'Danh thắng đô thị', ['A/V-다고 해도 과언이 아니다', 'N이/가 눈길을 끌다', '(V-(으)ㄹ 겸) V-(으)ㄹ 겸 (해서)'], 'Viết bài tạp chí giới thiệu danh thắng (도시의 명소를 소개하는 잡지 기사 쓰기)', 'Ⅸ. 도시와 환경 — Đô thị và môi trường'),
                L(9, '삶과 운명', 'Cuộc đời và số phận', 'Số mệnh và vận may', ['A-기 짝이 없다', 'N(이)니 N(이)니 하다', 'N 여부'], 'Tranh luận ủng hộ – phản đối thuyết định mệnh (운명론에 대해 찬반 토론하기)', 'Ⅹ. 관념의 세계 — Thế giới quan niệm'),
                L(10, '세상을 보는 눈', 'Cách nhìn thế giới', 'Lập trường và góc nhìn', ['V-다시피 하다', 'A/V-(으)ㄴ 나머지', 'A/V-(으)ㄹ 법하다'], 'Hiểu quan điểm của người khác, cùng đóng vai (상대방의 관점을 이해하고 함께 역할극하기)', 'Ⅹ. 관념의 세계 — Thế giới quan niệm'),
                L(11, '한강에 얽힌 역사', 'Lịch sử gắn với sông Hàn', 'Sông và sự thay đổi của lịch sử', ['N을/를 바탕으로', 'V-고 말다', '이상에서 본 바와 같이'], 'Chuẩn bị và trình bày bài về lịch sử nước mình (자국 역사에 대해 발제문 준비해 발표하기)', 'Ⅺ. 역사의 발자취 — Dấu chân lịch sử'),
                L(12, '이야기 속 인물', 'Nhân vật trong câu chuyện', 'Nhân vật lịch sử và giai thoại', ['V-(으)ㄴ 후에야 (비로소)', 'A/V-(으)ㄴ들', 'A/V-(으)ㄴ/는 법이다'], 'Giới thiệu giai thoại về nhân vật lịch sử (역사 인물의 일화 소개하기)', 'Ⅺ. 역사의 발자취 — Dấu chân lịch sử'),
                L(13, '여행으로 만나는 세상', 'Thế giới qua những chuyến đi', 'Du ký về di tích lịch sử', ['A/V-되', 'V-노라면', 'N은/는 A/V-(으)ㅁ을 말해 주다'], 'Viết du ký về nơi đã đến (여행지에 대한 기행문 쓰기)', 'Ⅺ. 역사의 발자취 — Dấu chân lịch sử'),
                L(14, '과학 기술과 윤리', 'Khoa học kỹ thuật và đạo đức', 'Khoa học kỹ thuật và đạo đức sinh học', ['N에 대한 논란이 있다', 'A/V-다는 지적이 있다', 'A/V-다는 점을 인정하다'], 'Tranh luận có nên cấm nghiên cứu nhân bản người (인간 복제 연구의 금지 여부에 대해 토론하기)', 'Ⅻ. 과학과 미래 — Khoa học và tương lai'),
                L(15, '생활 속의 발명품', 'Phát minh trong đời sống', 'Phát minh', ['N은/는 물론이려니와', 'A/V-기 나름이다, N 나름이다', 'V-는 추세이다'], 'Viết nhận xét đánh giá sản phẩm (상품 게시판에 제품을 평가하는 의견 쓰기)', 'Ⅻ. 과학과 미래 — Khoa học và tương lai'),
                L(16, '옥상의 민들레꽃', 'Bông bồ công anh trên sân thượng', 'Lối sống trọng vật chất của xã hội hiện đại', ['A/V-았/었으면 하다', 'N(이)라고는', 'A/V-(으)련만'], 'Hóa thân nhân vật trong truyện để đóng vai (소설 등장인물이 되어 역할극 하기)', 'ⅩⅢ. 문학의 향기 — Hương sắc văn chương'),
                { ...L(17, '내가 사랑하는 사람', 'Người tôi yêu', 'Cuộc sống và tình yêu', ['현대시 읽기', '보충 어휘: 심리의 표현'], 'Viết thơ phỏng theo bài thơ mẫu (모방시 쓰기)', 'ⅩⅢ. 문학의 향기 — Hương sắc văn chương'), pl: '📌 Nội dung' }
            ]
        },
        {
            code: '6A', level: 'Cao cấp 6', color: '#7b3f8c', accent: '#16a596', lessons: [
                L('Ⅰ', '개인과 사회생활', 'Cá nhân và đời sống xã hội', 'Hình mẫu nhân tài, lợi ích chung', ['바람직한 인재상', '공익과 사생활']),
                L('Ⅱ', '사랑과 추억', 'Tình yêu và kỷ niệm', 'Kỷ niệm, truyện ngắn "Mưa rào"', ['잊지 못할 순간', '소나기']),
                L('Ⅲ', '경제와 생활', 'Kinh tế và đời sống', 'Vật giá, thương mại', ['물가 이야기', '경제와 무역']),
                L('Ⅳ', '건강한 삶', 'Cuộc sống khỏe mạnh', 'Thể chất, sức khỏe tinh thần', ['음식과 체질', '건강과 마음']),
                L('Ⅴ', '성공과 실패', 'Thành công và thất bại', 'Thử thách, vượt khó', ['새로운 시도', '흔들리며 피는 꽃']),
                L('Ⅵ', '생활과 예술', 'Đời sống và nghệ thuật', 'Nghệ thuật, kiến trúc', ['생활 속의 예술', '건축물의 미학']),
                L('Ⅶ', '사상과 이데올로기', 'Tư tưởng và hệ tư tưởng', 'Nho giáo, ý thức hệ', ['한국인과 유교 사상', '한국인과 이데올로기'])
            ]
        },
        {
            code: '6B', level: 'Cao cấp 6', color: '#8e4a9e', accent: '#16a596', lessons: [
                L('Ⅷ', '사고방식과 문화', 'Lối tư duy và văn hóa', 'Khác biệt văn hóa, phân biệt đối xử', ['문화 차이', '차이와 차별']),
                L('Ⅸ', '인간과 심리', 'Con người và tâm lý', 'Tâm lý học trong đời sống', ['학습과 심리', '사람의 심리']),
                L('Ⅹ', '한국과 세계', 'Hàn Quốc và thế giới', 'Toàn cầu hóa', ['한국 속의 세계', '세계 속의 한국']),
                L('Ⅺ', '대중 매체와 문화', 'Truyền thông đại chúng và văn hóa', 'Tự do ngôn luận, văn hóa đại chúng', ['표현의 자유와 공공성', '대중문화의 위상']),
                L('Ⅻ', '과학과 생활', 'Khoa học và đời sống', 'Năng lượng thay thế, khoa học thường ngày', ['환경과 대체 에너지', '생활 속 과학 이야기']),
                L('ⅩⅢ', '한국 사회와 문제', 'Xã hội Hàn Quốc và các vấn đề', 'Giáo dục đại học, dân số', ['대학 교육의 정체성', '인구와 사회 문제']),
                L('ⅩⅣ', '한국의 정치와 경제', 'Chính trị và kinh tế Hàn Quốc', 'Dân chủ hóa, tăng trưởng kinh tế', ['한국의 정치와 민주화', '한국의 경제와 성장 과정']),
                L('ⅩⅤ', '지형과 방언', 'Địa hình và phương ngữ', 'Địa lý, tiếng địa phương', ['지형과 사회', '다양한 한국어의 모습'])
            ]
        }
    ];
})();
