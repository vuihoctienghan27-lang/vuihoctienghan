/* vocab-extra.js — Từ bổ sung cho bộ tra từ (từ mượn, danh từ ghép, từ viết tắt) mà KRDict chưa có.
 * Định dạng: [từ, nghĩa tiếng Việt, loại từ]. hover-lookup.js / vocab-click-lookup.js nạp file này. */
window.AutoVocabExtra = (function () {
    var raw = [
        // --- Từ mượn ---
        ['인터넷', 'mạng Internet', '명사'], ['버스', 'xe buýt', '명사'], ['프로그램', 'chương trình', '명사'], ['카페', 'quán cà phê', '명사'],
        ['케이크', 'bánh kem', '명사'], ['컴퓨터', 'máy tính', '명사'], ['이메일', 'email, thư điện tử', '명사'], ['텔레비전', 'tivi, truyền hình', '명사'],
        ['다큐멘터리', 'phim tài liệu', '명사'], ['게임', 'trò chơi, game', '명사'], ['쇼핑몰', 'trung tâm mua sắm, cửa hàng online', '명사'],
        ['필름', 'phim (cuộn phim)', '명사'], ['엘리베이터', 'thang máy', '명사'], ['장르', 'thể loại', '명사'], ['올림픽', 'Thế vận hội Olympic', '명사'],
        ['오랑우탄', 'đười ươi', '명사'], ['색소폰', 'kèn saxophone', '명사'], ['커피숍', 'quán cà phê', '명사'], ['사이즈', 'kích cỡ, size', '명사'],
        ['캠핑', 'cắm trại', '명사'], ['콘서트', 'buổi hòa nhạc', '명사'], ['주스', 'nước ép trái cây', '명사'], ['콜라보레이션', 'sự hợp tác, kết hợp (collab)', '명사'],
        ['캐릭터', 'nhân vật', '명사'], ['클래식', 'nhạc cổ điển, kinh điển', '명사'], ['이미지', 'hình ảnh, ấn tượng', '명사'], ['오페라', 'nhạc kịch opera', '명사'],
        ['정글', 'rừng rậm', '명사'], ['토마토', 'cà chua', '명사'], ['이벤트', 'sự kiện', '명사'], ['재즈', 'nhạc jazz', '명사'], ['플라스틱', 'nhựa', '명사'],
        ['캡슐', 'viên nang', '명사'], ['오렌지', 'quả cam', '명사'], ['워크숍', 'hội thảo chuyên đề, workshop', '명사'], ['티켓', 'vé', '명사'],
        ['베란다', 'ban công', '명사'], ['콘크리트', 'bê tông', '명사'], ['유럽', 'châu Âu', '명사'], ['댄스', 'nhảy, khiêu vũ', '명사'], ['유니폼', 'đồng phục', '명사'],
        ['아시안게임', 'Á vận hội', '명사'], ['버튼', 'nút bấm', '명사'], ['인터뷰', 'phỏng vấn', '명사'], ['카센터', 'tiệm sửa ô tô', '명사'], ['블라우스', 'áo sơ mi nữ', '명사'],
        ['오디션', 'buổi thử giọng, tuyển chọn', '명사'], ['클리닉', 'phòng khám', '명사'], ['마켓', 'chợ, siêu thị', '명사'], ['커튼', 'rèm cửa', '명사'],
        ['캥거루', 'chuột túi', '명사'], ['티셔츠', 'áo phông', '명사'], ['사이트', 'trang web', '명사'], ['팝페라', 'pop-opera (kết hợp pop và opera)', '명사'],
        ['배드민턴', 'cầu lông', '명사'], ['마라톤', 'chạy marathon', '명사'],
        // --- Đại từ rút gọn ---
        ['이걸', 'cái này (이것을)', '대명사'], ['이건', 'cái này thì (이것은)', '대명사'], ['그건', 'cái đó thì (그것은)', '대명사'], ['그걸', 'cái đó (그것을)', '대명사'],
        ['저건', 'cái kia thì (저것은)', '대명사'], ['뭘', 'cái gì (무엇을)', '대명사'], ['텐데', '(-ㄹ) 텐데: chắc là... vậy mà / ...nên', '의존 명사'],
        // --- Danh từ ghép / thuật ngữ ---
        ['산업혁명', 'cách mạng công nghiệp', '명사'], ['둠벙', 'ao nhỏ, vũng nước (cách gọi địa phương)', '명사'], ['충수', 'ruột thừa', '명사'], ['충수염', 'viêm ruột thừa', '명사'],
        ['유리구슬', 'hạt cườm/bi thủy tinh', '명사'], ['석축', 'tường đá xây', '명사'], ['붕당', 'bè phái chính trị', '명사'], ['수라상', 'mâm cơm của vua', '명사'],
        ['잇몸병', 'bệnh về nướu răng', '명사'], ['장악원', 'Jangagwon (cơ quan âm nhạc cung đình thời Joseon)', '명사'], ['재발급', 'việc cấp lại', '명사'],
        ['암각', 'khắc trên đá', '명사'], ['곡물상', 'người buôn ngũ cốc', '명사'], ['대안학교', 'trường học thay thế (ngoài hệ thống)', '명사'],
        ['빗물연구소', 'viện nghiên cứu nước mưa', '명사'], ['자연석', 'đá tự nhiên', '명사'], ['기록연구사', 'nghiên cứu viên hồ sơ lưu trữ', '명사'], ['석빙고', 'kho băng bằng đá', '명사'],
        ['토론방', 'phòng thảo luận', '명사'], ['야구단', 'đội bóng chày', '명사'], ['일성록', 'Ilseongnok (nhật ký của triều đình Joseon)', '명사'], ['편도체', 'hạch hạnh nhân (amygdala)', '명사'],
        ['연구팀', 'nhóm nghiên cứu', '명사'], ['누리호', 'Nuri (tên tên lửa đẩy của Hàn Quốc)', '명사'], ['한강공원', 'công viên sông Hàn', '명사'], ['중앙공원', 'công viên trung tâm', '명사'],
        ['개발팀', 'nhóm phát triển', '명사'], ['지역별', 'theo từng khu vực', '명사'], ['발전량', 'sản lượng phát điện', '명사'], ['지진계', 'máy đo địa chấn', '명사'], ['감시대', 'đài giám sát', '명사'],
        ['일반학교', 'trường phổ thông thông thường', '명사'], ['비만율', 'tỷ lệ béo phì', '명사'], ['유대관계', 'mối quan hệ gắn bó', '명사'], ['시청연수원', 'viện đào tạo thuộc tòa thị chính', '명사'],
        ['기념우표', 'tem kỷ niệm', '명사'], ['야외무대', 'sân khấu ngoài trời', '명사'], ['비무장지대', 'khu phi quân sự (DMZ)', '명사'], ['흡연율', 'tỷ lệ hút thuốc', '명사'],
        ['분비량', 'lượng tiết ra', '명사'], ['구매율', 'tỷ lệ mua hàng', '명사'], ['만보기', 'máy đếm bước chân', '명사'], ['환경오염', 'ô nhiễm môi trường', '명사'],
        ['탕평책', 'chính sách Tangpyeong (hòa hợp các phe phái)', '명사'], ['사포닌', 'saponin', '명사'], ['시경', 'Kinh Thi', '명사'], ['소방복', 'quần áo chữa cháy', '명사'],
        ['음악계', 'giới âm nhạc', '명사'], ['지방자치단체', 'chính quyền địa phương', '명사'], ['심급', 'cấp xét xử', '명사'], ['하급심', 'tòa cấp dưới', '명사'], ['대응력', 'năng lực ứng phó', '명사'],
        ['돈덕전', 'Donduk-jeon (điện ở cung Deoksugung)', '명사'], ['상대팀', 'đội đối phương', '명사'], ['한국식당', 'nhà hàng Hàn Quốc', '명사'], ['한옥마을', 'làng nhà truyền thống hanok', '명사'],
        ['영화표', 'vé xem phim', '명사'], ['작품상', 'giải tác phẩm xuất sắc', '명사'], ['기후교통카드', 'thẻ giao thông khí hậu', '명사'], ['자존감', 'lòng tự trọng', '명사'],
        ['정중앙', 'chính giữa', '명사'], ['중앙탑', 'Tháp Trung Ương (Jungang-tap)', '명사'], ['진단율', 'tỷ lệ chẩn đoán', '명사'], ['화첩', 'tập tranh', '명사'],
        ['혹등고래', 'cá voi lưng gù', '명사'], ['귀신고래', 'cá voi xám', '명사'], ['관세청', 'Tổng cục Hải quan', '명사'], ['발급일', 'ngày cấp', '명사'], ['구매팀', 'nhóm mua hàng', '명사'],
        ['현장학습', 'học tập thực địa, dã ngoại', '명사'], ['예술고등학교', 'trường trung học nghệ thuật', '명사'], ['송정역', 'ga Songjeong', '명사'], ['역장', 'trưởng ga', '명사'],
        ['세계여행', 'du lịch vòng quanh thế giới', '명사'], ['진동벨', 'chuông rung gọi món', '명사'], ['민물새우', 'tôm nước ngọt', '명사'], ['중상위권', 'nhóm trên trung bình', '명사'],
        ['전등갓', 'chụp đèn', '명사'], ['비만세', 'thuế béo phì', '명사'], ['고열량식', 'thực phẩm nhiều calo', '명사'], ['중소기업회', 'hội doanh nghiệp vừa và nhỏ', '명사'],
        ['연애소설', 'tiểu thuyết tình yêu', '명사'], ['작성법', 'cách viết, cách lập', '명사'], ['도덕심', 'lòng đạo đức', '명사'], ['비상상황', 'tình huống khẩn cấp', '명사'], ['군주상', 'hình mẫu quân chủ', '명사'],
        ['관리사무소', 'văn phòng quản lý (chung cư)', '명사'], ['비상경보', 'chuông báo động khẩn cấp', '명사'], ['취업문', 'cánh cửa việc làm', '명사'], ['한국전쟁', 'chiến tranh Triều Tiên', '명사'],
        ['환경부', 'Bộ Môi trường', '명사'], ['야생종', 'giống hoang dã', '명사'], ['세계평화공원', 'công viên hòa bình thế giới', '명사'], ['공법', 'phương pháp thi công', '명사'],
        ['아침잠', 'giấc ngủ buổi sáng', '명사'], ['홍보부', 'ban quảng bá, phòng truyền thông', '명사'], ['문화센터', 'trung tâm văn hóa', '명사'], ['연기학', 'ngành diễn xuất', '명사'],
        ['미세구조', 'cấu trúc vi mô', '명사'], ['식물학계', 'giới thực vật học', '명사'], ['합격률', 'tỷ lệ đỗ', '명사'], ['초음속', 'siêu thanh', '명사'], ['지진학', 'địa chấn học', '명사'],
        ['운동용', 'dùng để tập thể dục', '명사'], ['소비층', 'tầng lớp tiêu dùng', '명사'], ['배치표', 'bảng bố trí', '명사'], ['대전역', 'ga Daejeon', '명사'], ['인공지능', 'trí tuệ nhân tạo (AI)', '명사'],
        ['사회학자', 'nhà xã hội học', '명사'], ['비도덕', 'phi đạo đức', '명사'], ['문화체육관광부', 'Bộ Văn hóa, Thể thao và Du lịch', '명사'], ['생활체육', 'thể thao phong trào', '명사'],
        ['고객센터', 'trung tâm chăm sóc khách hàng', '명사'], ['어린이박물관', 'bảo tàng thiếu nhi', '명사'], ['영웅상', 'giải/tượng anh hùng', '명사'], ['두물머리', 'Dumulmeori (nơi hai dòng sông hợp lưu)', '명사'],
        ['생명과학', 'khoa học sự sống', '명사'], ['입욕제', 'chất tạo bọt/muối tắm', '명사'], ['현대극', 'kịch hiện đại', '명사'], ['택배비', 'phí chuyển phát', '명사'], ['부서원', 'nhân viên trong phòng ban', '명사'],
        ['안전선', 'vạch an toàn', '명사'], ['원곡', 'bản gốc (bài hát)', '명사'], ['저작권법', 'luật bản quyền', '명사'], ['요구량', 'lượng yêu cầu', '명사'], ['요약본', 'bản tóm tắt', '명사'],
        ['마찰열', 'nhiệt do ma sát', '명사'], ['감독상', 'giải đạo diễn', '명사'], ['기본양념', 'gia vị cơ bản', '명사'], ['세계정세', 'tình hình thế giới', '명사'], ['주문량', 'lượng đặt hàng', '명사'],
        ['연극사', 'lịch sử kịch', '명사'], ['재개관', 'mở cửa lại', '명사'], ['독서율', 'tỷ lệ đọc sách', '명사'], ['공연팀', 'đội biểu diễn', '명사'], ['촬영팀', 'đội quay phim', '명사'],
        ['동물보건사', 'kỹ thuật viên thú y', '명사'], ['보관용', 'dùng để lưu giữ', '명사'], ['흡수량', 'lượng hấp thụ', '명사'], ['저장량', 'lượng lưu trữ', '명사'], ['어린나무', 'cây non', '명사'],
        ['수입량', 'lượng nhập khẩu', '명사'], ['조선업계', 'giới ngành đóng tàu', '명사'], ['행위자', 'người thực hiện hành vi', '명사'], ['부서장', 'trưởng phòng ban', '명사'], ['신고자', 'người trình báo', '명사'],
        ['시작점', 'điểm xuất phát', '명사'], ['검거율', 'tỷ lệ bắt giữ', '명사'], ['신경망', 'mạng thần kinh', '명사'], ['대한배구협회', 'Hiệp hội Bóng chuyền Hàn Quốc', '명사'], ['팬분', 'quý fan', '명사'],
        ['정착금', 'tiền hỗ trợ định cư', '명사'], ['프랑스풍', 'phong cách Pháp', '명사'], ['국빈급', 'cấp quốc khách', '명사'], ['추천권', 'quyền đề cử', '명사'], ['전지', 'pin; giấy khổ lớn', '명사'],
        ['퇴소', 'rời khỏi cơ sở (xuất viện, ra trại)', '명사'], ['국가지점번호', 'mã số điểm quốc gia (biển báo vị trí)', '명사'], ['꾸준함', 'sự kiên trì, đều đặn', '명사'], ['공정함', 'sự công bằng', '명사'],
        ['대세', 'xu thế chủ đạo', '명사'], ['앞자리', 'hàng ghế trước', '명사'], ['차등제', 'chế độ phân hạng', '명사'], ['좌석별', 'theo từng chỗ ngồi', '명사'], ['상황별', 'theo từng tình huống', '명사'],
        ['인당', 'mỗi người', '의존 명사'], ['년째', 'năm thứ ...', '의존 명사'], ['년여', 'hơn ... năm', '의존 명사'], ['열일곱', 'mười bảy', '수사'], ['열두', 'mười hai', '관형사'], ['오천', 'năm nghìn', '수사'],
        ['삼번', 'số ba', '명사'], ['수용실', 'phòng giam giữ, phòng tiếp nhận', '명사'], ['아마존', 'Amazon (sông/rừng Amazon)', '명사'], ['모나리자', 'Mona Lisa', '명사'], ['마키아벨리', 'Machiavelli (nhà tư tưởng chính trị)', '명사'], ['요리책', 'sách nấu ăn', '명사'], ['음악실', 'phòng âm nhạc', '명사'], ['사랑나누기', 'chia sẻ yêu thương', '명사'], ['순찰제', 'chế độ tuần tra', '명사'], ['헛배', 'cảm giác bụng đầy hơi (bụng chướng)', '명사'], ['이천', 'hai nghìn', '수사']
    ];
    // --- Nghĩa đồng âm bị thiếu (KRDict của app chỉ giữ 1 nghĩa) — sẽ GỘP thêm vào mục từ có sẵn ---
    // [từ, nghĩa, định nghĩa, ví dụ]
    var homo = [
        ['정의', 'định nghĩa', 'Việc xác định rõ ý nghĩa của một từ hay một khái niệm.', '용어의 정의를 먼저 분명히 해야 한다.'],
        ['정도', 'mức độ, khoảng chừng', 'Mức độ nhất định; khoảng chừng một lượng nào đó.', '한 시간 정도 걸려요.'],
        ['조사', 'khảo sát, điều tra', 'Việc xem xét, tìm hiểu để biết rõ sự việc.', '설문 조사를 실시했다.'],
        ['조사', 'trợ từ (은/는/이/가...)', 'Từ loại gắn sau danh từ, đại từ để chỉ quan hệ ngữ pháp.', ''],
        ['경기', 'trận đấu, cuộc thi đấu', 'Việc thi đấu thể thao phân thắng bại.', '오늘 축구 경기가 있어요.'],
        ['경기', 'vùng Gyeonggi', 'Tỉnh bao quanh Seoul.', ''],
        ['대상', 'đối tượng', 'Đối tượng của hành động hay sự chú ý.', '이 강좌는 초보자를 대상으로 한다.'],
        ['대상', 'giải thưởng lớn nhất (大賞)', 'Giải thưởng cao nhất trong một cuộc thi.', ''],
        ['전문', 'chuyên môn', 'Việc chỉ chuyên về một lĩnh vực nhất định.', '그는 법률 전문 변호사이다.'],
        ['지도', 'chỉ đạo, hướng dẫn', 'Việc dẫn dắt, dạy bảo người khác.', '교수님의 지도를 받았다.'],
        ['의사', 'bác sĩ', 'Người có chuyên môn khám và chữa bệnh.', '의사가 환자를 진찰한다.'],
        ['사과', 'xin lỗi, lời xin lỗi', 'Việc nhận lỗi và xin người khác tha thứ.', '진심으로 사과드립니다.'],
        ['밤', 'hạt dẻ', 'Loại hạt có vỏ cứng nâu, thường nướng hoặc luộc.', ''],
        ['차', 'xe, ô tô', 'Phương tiện có bánh xe để di chuyển.', '차를 타고 갔다.'],
        ['차', 'sự chênh lệch', 'Sự khác nhau giữa hai đối tượng.', '두 팀의 점수 차가 크다.'],
        ['감', 'cảm giác, cảm nhận', 'Cảm giác, trực giác về điều gì đó.', '감이 좋다.'],
        ['시', 'giờ (đơn vị thời gian)', 'Đơn vị chỉ giờ trong ngày.', '세 시에 만나요.'],
        ['시', 'thơ, bài thơ', 'Thể loại văn học bằng ngôn ngữ cô đọng, giàu nhịp điệu.', '시를 쓰다.'],
        ['장', 'chợ phiên; tờ, tấm (đơn vị đếm); chương', 'Nơi họp chợ; đơn vị đếm giấy; phần của một cuốn sách.', '종이 두 장'],
        ['전', 'trước (thời điểm)', 'Khoảng thời gian trước một mốc nào đó.', '식사 전에 손을 씻으세요.'],
        ['도', 'độ (nhiệt độ, góc); tỉnh (đơn vị hành chính)', 'Đơn vị đo nhiệt độ, góc; đơn vị hành chính cấp tỉnh.', '기온이 삼십 도이다.'],
        ['부정', 'phủ định; không đúng, sai trái', 'Việc không công nhận; trạng thái không đúng đắn.', '그는 사실을 부정했다.'],
        ['주장', 'sự khẳng định, lập luận, chủ trương', 'Việc kiên trì nêu ra ý kiến của mình.', '자신의 주장을 펼쳤다.'],
        ['현상', 'hiện tượng', 'Sự việc, hình thái có thể quan sát được.', '자연 현상을 관찰하다.'],
        ['관계', 'quan hệ, mối quan hệ', 'Mối liên hệ giữa người với người hoặc sự vật với nhau.', '두 사람은 친구 관계이다.'],
        ['기관', 'cơ quan, tổ chức', 'Tổ chức được lập ra để thực hiện công việc nhất định.', '공공 기관에서 일한다.'],
        ['강도', 'cường độ', 'Độ mạnh yếu của lực, tác động.', '운동 강도를 높이다.'],
        ['강도', 'kẻ cướp', 'Kẻ dùng vũ lực để cướp tài sản.', ''],
        ['일정', 'lịch trình, kế hoạch', 'Kế hoạch công việc được sắp xếp theo từng ngày.', '일정을 확인하세요.'],
        ['자원', 'tình nguyện', 'Việc tự nguyện đứng ra làm một việc.', '자원 봉사를 하다.'],
        ['약', 'thuốc', 'Chất dùng để chữa bệnh.', '약을 먹다.'],
        ['약', 'khoảng, xấp xỉ', 'Có nghĩa là xấp xỉ một con số.', '약 십 분 걸린다.'],
        ['장기', 'lâu dài; nội tạng; cờ tướng', 'Kéo dài trong thời gian dài; các cơ quan trong cơ thể; trò chơi cờ.', '장기 계획을 세우다.'],
        ['이상', 'bất thường, khác thường', 'Trạng thái không bình thường.', '기계에 이상이 생겼다.'],
        ['이상', 'lý tưởng', 'Trạng thái hoàn hảo nhất mà con người mong muốn.', '이상을 추구하다.'],
        ['인정', 'sự công nhận, thừa nhận', 'Việc coi là đúng, thừa nhận.', '실력을 인정받았다.'],
        ['연기', 'diễn xuất', 'Việc diễn xuất của diễn viên.', '그 배우는 연기를 잘한다.'],
        ['연기', 'khói', 'Khí màu trắng/đen bốc lên khi cháy.', '굴뚝에서 연기가 난다.'],
        ['의지', 'ý chí', 'Quyết tâm thực hiện điều gì đó.', '강한 의지로 극복했다.'],
        ['수도', 'thủ đô', 'Thành phố là trung tâm chính trị của một quốc gia.', '한국의 수도는 서울이다.'],
        ['지원', 'ứng tuyển, đăng ký', 'Việc đăng ký tham gia vào một tổ chức, cuộc thi.', '대학에 지원하다.'],
        ['주의', 'sự chú ý, cẩn thận', 'Việc để tâm, cẩn thận để không xảy ra sai sót.', '운전할 때 주의해야 한다.'],
        ['작품', 'tác phẩm', 'Thứ được tạo ra bằng sáng tạo nghệ thuật.', '그의 작품이 전시되었다.'],
        ['공기', 'không khí', 'Hỗn hợp khí bao quanh Trái Đất, con người hít thở.', '공기가 맑다.'],
        ['기사', 'bài báo, tin tức', 'Bài viết đưa tin trên báo chí.', '신문 기사를 읽었다.'],
        ['기구', 'khí cầu', 'Quả cầu lớn bay trên không bằng khí nóng.', ''],
        ['정리', 'sắp xếp, dọn dẹp', 'Việc xếp gọn đồ vật, chỉnh đốn.', '방을 정리했다.'],
        ['성격', 'tính chất', 'Đặc điểm riêng của một sự vật.', '이 문제는 성격이 다르다.'],
        ['소개', 'giới thiệu', 'Việc làm cho người khác biết đến ai/cái gì.', '자기소개를 했다.'],
        ['원인', 'nguyên nhân', 'Nguyên do làm nảy sinh sự việc.', '사고의 원인을 조사하다.'],
        ['기대', 'sự mong đợi', 'Việc chờ đợi điều tốt đẹp.', '큰 기대를 걸다.'],
        ['보호', 'bảo vệ, bảo hộ', 'Việc giữ gìn cho khỏi bị tổn hại.', '환경을 보호하다.'],
        ['이용', 'sự sử dụng', 'Việc dùng thứ gì đó cho mục đích nhất định.', '대중교통을 이용하다.'],
        ['사정', 'hoàn cảnh, lý do riêng', 'Hoàn cảnh, tình huống của một người.', '사정이 생겨서 못 갔다.'],
        ['후보', 'ứng viên', 'Người ra tranh cử hoặc được đề cử.', '대통령 후보'],
        ['시계', 'tầm nhìn', 'Phạm vi có thể nhìn thấy được.', '안개 때문에 시계가 나쁘다.'],
        ['대표', 'đại diện', 'Việc thay mặt tập thể.', '한국 대표로 출전했다.'],
        ['방법', 'phương pháp, cách', 'Cách thức để làm một việc.', '해결 방법을 찾다.'],
        ['비교', 'so sánh', 'Việc đặt cạnh nhau để xem điểm giống/khác.', '가격을 비교하다.'],
        ['예약', 'đặt trước', 'Việc đăng ký trước để sử dụng sau.', '식당을 예약하다.'],
        ['개발', 'phát triển, phát minh', 'Việc tạo ra sản phẩm, công nghệ mới.', '신제품을 개발하다.'],
        ['상', 'giải thưởng; bàn ăn; hình ảnh', 'Phần thưởng; chiếc bàn bày thức ăn; hình dáng.', '일등 상을 받았다.'],
        ['말', 'cuối (cuối tháng, cuối năm); ngựa', 'Phần cuối của một khoảng thời gian; con ngựa.', '월말에 정산한다.'],
        ['눈', 'tuyết', 'Nước đóng băng rơi từ trời xuống khi trời lạnh.', '눈이 많이 온다.'],
        ['배', 'quả lê; con thuyền; gấp (lần)', 'Loại quả; phương tiện đi trên nước; số lần gấp.', '배를 타고 섬에 갔다.'],
        ['이', 'răng; cái này; hai', 'Bộ phận trong miệng để nhai; từ chỉ thị; số hai.', '이가 아프다.'],
        ['병', 'cái chai, lọ', 'Vật đựng chất lỏng bằng thủy tinh/nhựa.', '물 한 병'],
        ['일', 'ngày; một (số)', 'Ngày trong tháng; số 1.', '오월 오 일'],
        ['고사', 'kỳ thi (考査)', 'Cuộc kiểm tra học lực.', ''],
        ['한국어', 'tiếng Hàn', 'Ngôn ngữ của người Hàn Quốc.', '한국어를 공부하다.'],
        ['성적', 'thành tích, điểm số', 'Kết quả học tập hay thi đấu.', '성적이 올랐다.'],
        ['기본', 'cơ bản, nền tảng', 'Phần cốt lõi làm nền cho mọi thứ.', '기본에 충실하다.']
    ];
    var homoMap = Object.create(null);
    homo.forEach(function (h) { (homoMap[h[0]] = homoMap[h[0]] || []).push({ m: h[1], d: h[2], x: h[3] ? [h[3]] : [] }); });

    // Gộp nghĩa bổ sung vào một mục từ có sẵn (dạng KRDict {w,m,d,x,k,t,s})
    window.VocabExtraMerge = function (entry) {
        if (!entry || !entry.w || entry._merged || entry.h) return entry;   // h: KRDict đã có đủ các từ đồng âm
        var add = homoMap[entry.w];
        if (!add) return entry;
        var have = String(entry.m || '').toLowerCase();
        var senses = Array.isArray(entry.s) && entry.s.length ? entry.s.slice() :
            String(entry.m || '').split(';').map(function (p) { return p.trim(); }).filter(Boolean).map(function (p) { return { m: p, d: entry.d || '', x: entry.x || [] }; });
        var ms = [String(entry.m || '')];
        add.forEach(function (a) {
            if (have.indexOf(a.m.toLowerCase()) !== -1) return;   // đã có nghĩa này
            senses.push({ m: a.m, d: a.d, x: a.x });
            ms.push(a.m);
        });
        if (senses.length === (Array.isArray(entry.s) ? entry.s.length : String(entry.m || '').split(';').filter(function (z) { return z.trim(); }).length)) return entry;
        var out = {};
        for (var k in entry) out[k] = entry[k];
        out.m = ms.filter(Boolean).join('; ');
        out.s = senses;
        out._merged = true;
        return out;
    };
    // Từ chỉ có trong danh sách đồng âm (chưa có trong KRDict) → coi như từ bổ sung
    Object.keys(homoMap).forEach(function (w) {
        raw.push([w, homoMap[w].map(function (a) { return a.m; }).join('; '), '명사', true]);
    });

    return raw.map(function (r) { return { w: r[0], m: r[1], t: r[2], extra: true, homo: !!r[3] }; });
})();
