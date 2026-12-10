# Kanji Minna no Nihongo II (Bài 24 – 34)

Trang web học Kanji tiếng Nhật theo sách *Minna no Nihongo II – Kanji Print* (Bài 24 – 34), hỗ trợ chia buổi học A/B, xem thứ tự nét, tập viết, phát âm, từ điển nhanh và mini-test / bài tập PDF Worksheet.

## Tính năng chính
- **Học theo bài & chia buổi (A/B)**: 11 bài (Bài 24 – 34, 130 chữ Kanji) giữ nguyên số thứ tự trong sách, chia mỗi bài thành Buổi A và Buổi B.
- **Chi tiết từng chữ Kanji**: Thứ tự nét (KanjiVG), bảng tập viết trực tiếp, Âm Hán Việt, Âm ON/KUN, từ vựng và câu ví dụ kèm Furigana `<ruby>`.
- **Từ điển nhanh**: Di chuột hoặc bôi đen bất kỳ từ/Kanji tiếng Nhật nào để tra nghĩa, cách đọc và phân tích chữ Hán (kết hợp dữ liệu sách + tra mở rộng trực tuyến).
- **Âm thanh tiếng Nhật**: Phát âm qua Web Speech API, chọn giọng đọc tự nhiên và điều chỉnh tốc độ.
- **Mini-test & Bài tập PDF Worksheet**: Làm trực tiếp Phần I & II từ PDF Worksheet, cùng các dạng kiểm tra Mặt chữ, Cách đọc và Từ vựng.

## Cấu trúc thư mục
- `index.html`: Giao diện chính (chạy trực tiếp không cần build).
- `css/style.css`: Giao diện & responsive layout.
- `data/units-*.js`: Dữ liệu Kanji, từ vựng, ví dụ và bài tập của từng bài.
- `js/app.js`: Logic hiển thị, tìm kiếm và lưu tiến độ (`localStorage`).
- `js/quickdict.js`: Từ điển nhanh (di chuột / bôi đen) và xử lý Furigana `<ruby>`.
- `js/stroke.js`: Hoạt ảnh thứ tự nét KanjiVG và bảng tập viết Canvas.
- `js/speech.js`: Phát âm tiếng Nhật và chọn giọng đọc.
- `js/quiz.js`: Mini-test và chấm điểm PDF Worksheet.

## Cách chạy
Mở trực tiếp `index.html` trên trình duyệt (khuyên dùng Microsoft Edge hoặc Chrome), hoặc bật **GitHub Pages** (`Settings` → `Pages` → `main` / `/ (root)`) để dùng online.
