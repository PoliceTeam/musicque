# Musicque 2027 — hệ thiết kế và cách dựng giao diện

Mục tiêu: vào trang là order được nhạc ngay; mọi trò khác vẫn có chỗ nhưng không tranh chỗ với nhạc;
admin điều khiển phiên bằng một màn hình. Ưu tiên desktop 1280–1920px, sáng và tối đều phải đẹp.

## Ý tưởng chủ đạo
**Sân khấu bốn màu.** Ảnh bài đang phát nằm giữa bốn ngoặc của dấu hiệu Politetech. Đổi bài: bốn ngoặc chụm
lại thành logo rồi bung ra với ảnh mới. Đây là điểm nhấn DUY NHẤT; mọi thứ quanh nó phẳng, yên, gọn.

Từ Spotify: topbar có ô tìm ở giữa, các khối bo góc cách nhau 8px trên nền xám/đen, hàng bài hát dày đặc nhưng thoáng,
thẻ màu khối kiểu trang "Browse", thanh phát dưới đáy, nền nhuộm theo màu ảnh bài hát.
Từ Politetech: bốn màu khối, mỗi màu một việc, và "cây bút" nét tròn + chấm tròn (xem `Brand/Glyph.jsx`).

| Màu | Việc |
|---|---|
| Xanh lá `--sp-green` | phát nhạc, hành động chính |
| Xanh dương `--pt-blue*` | con người: chat, bài của bạn, hoạt động, focus |
| Vàng `--pt-yellow*` | Polite Coins: số dư, bid, cược |
| Đỏ `--pt-red*` | đang phát trực tiếp; hành động dừng / xoá |

## Bố cục
- **Trang chủ**: topbar có ô order; cột giữa là sân khấu → dải sự kiện mùa → hàng chờ và khu vui chơi (đứng cạnh nhau khi cột giữa ≥ 1180px);
  sidebar là menu, Góc cược, Giải lao, rồi Trò chuyện lấp hết phần còn lại; cột phải dành trọn cho **Hoạt động**.
- **Admin**: cùng khung. Bốn khu ở topbar (`?tab=`): Phát nhạc, Kinh tế PC, Nội dung, Trò chơi. Đổi khu thì bàn phát thu thành thanh mini
  dưới đáy bằng cách đổi ô lưới (`deck` → `player`), iframe YouTube không bị gắn lại nên nhạc không ngắt. Phím tắt: Space, N, S, M.
- Mỗi khu bọc trong `SectionGuard`: lỗi khu nào chỉ khu đó hiện thẻ "Thử lại". Cả trang lỗi thì `PageCrash`.

## Khung và token
- Token: `styles/spotify.css` (`--sp-*`, `--pt-*`, `--mq-ease`, `--mq-spring`). Khung + class dùng chung: `styles/shell.css`
  (`mq-shell mq-topbar mq-side mq-main mq-panel mq-stack mq-card mq-head mq-btn[--go|--coin|--stop|--quiet|--sm|--lg] mq-iconbtn mq-nav mq-empty mq-art`).
- `Layout/AppShell.jsx` là khung cho Home và Admin. `Layout/SidebarNav.jsx` là menu.
- `Brand/PoliteMark.jsx` (logo tách mảnh), `Brand/Glyph.jsx` (biểu tượng), `Brand/SongArt.jsx` (ảnh bài hát).
- `--amb / --amb-hi / --amb-lo`: màu theo bài đang phát, đặt trên `.mq-shell`. Chữ trắng trên ba màu này luôn đủ tương phản.
- `.mq-main` là container query tên `main`: dùng `@container main (min-width: …)` thay cho media query bên trong cột giữa.
- `sp-*` cũ vẫn sống cho các trang game; không xoá token.

## Quy tắc giao diện
1. Không emoji làm biểu tượng điều hướng hay nút: dùng `<Glyph name>`. Emoji chỉ còn trong nội dung người dùng và cảm xúc.
2. Không viền quanh mọi khối. Tách khối bằng nền và khoảng cách 8px. Không gradient trang trí, không bóng đổ trên khối tĩnh, không nhãn in hoa giãn chữ.
3. Chữ: phông BeVietnamPro. Tiêu đề khối 19px/800, nội dung 14px, phụ 12.5–13px; không dưới 11.5px. Số dùng `tabular-nums`.
4. Chữ trên màu khối: trắng trên `--pt-blue-deep --pt-green-deep --pt-red-deep`, `--pt-yellow-on` trên `--pt-yellow`. Tối thiểu 4.5:1.
5. Mục tiêu bấm ≥ 32px (nút chính ≥ 40px). Nút chỉ có biểu tượng phải có `aria-label` + Tooltip.
6. Chuyển động chỉ để báo thay đổi; tôn trọng `prefers-reduced-motion`. Không animation chạy vô tận ngoài sân khấu và chấm "đang diễn ra".
7. Câu chữ: tiếng Việt, câu ngắn, nói đúng việc sẽ xảy ra ("Thêm vào hàng chờ", không phải "Xác nhận"). Trạng thái trống phải chỉ việc làm tiếp.
8. Không để chữ tràn hay bị cắt giữa chừng: tên bài một dòng dùng ellipsis + `title`.

## API mới
- `GET /api/activity/recent` công khai → `{ events }`: 50 hoạt động gần nhất, giữ trong RAM.
- `Song.duration` (giây, có thể null), `Song.channel`.
- `GET /api/songs/library?q=&limit=` công khai → `{ items: [{ youtubeId, title, channel, duration, playCount, lastAddedAt, lastAddedBy, inQueue }] }`; bài team từng order, tìm không dấu.
- `GET /api/songs/search?q=` cần đăng nhập → `{ items: [{ youtubeId, title, channel, duration, inQueue }], cached, remaining }`; Google chỉ cho 100 lượt tìm mỗi ngày nên kết quả được giữ 30 ngày trong Mongo (`YoutubeSearch`) và có trần mỗi ngày (`YOUTUBE_SEARCH_DAILY_LIMIT`, mặc định 68), hết lượt trả 429.
- `GET /api/songs/preview?url=` cần đăng nhập → `{ youtubeId, title, channel, duration, embeddable, inQueue }`.
- `POST /api/songs/:songId/play-now` admin → bỏ bài đang phát, phát ngay bài được chọn. Trả `{ currentSong, playlist }`.
- `GET /api/sessions/overview` admin → `{ session, autoEndAt, online: { connections, users }, queue: { count, totalSeconds, unknownDurations }, playedCount, votes: { up, down }, bidTotal, contributors: [{ userId, displayName, username, avatarId, color, count }] }`.
- Socket: admin gửi `player:progress { token, songId, position, duration, playing, speaking }`; server phát `player_progress { songId, position, duration, playing, speaking }`; client gửi `player:sync` để nhận trạng thái gần nhất.

## Hướng dẫn order cho người mới

- `OrderBox` nhận prop `tour` (chỉ Home bật). Trạng thái nhớ theo trình duyệt ở localStorage `musicque_order_tour`: chưa có → `guide` → `done` (`utils/orderTour.js`).
- Lần đầu: `OrderIntro` chiếu đèn vào ô order kèm ba bước. Nó chờ intro ICE City, cửa sổ khác hoặc người dùng đang gõ dở xong mới hiện (`useOrderTour.js`).
- Sau đó `OrderGuide` ở đầu bảng order chỉ việc cần làm tiếp theo đúng trạng thái (`guideFor`), tự hết khi thêm được bài đầu tiên. Xem lại bằng "Xem hướng dẫn" ở cuối bảng.

## Hai cột bên kéo được

- Tay nắm nằm trong khe hai bên cột giữa (`components/Layout/ColumnResizer.jsx`): kéo chuột, phím ← → (Shift = nấc lớn, Home/End = hết cỡ), bấm đúp hoặc Enter để về mặc định.
- `hooks/useColumnWidths.js` đặt `--mq-side-user` / `--mq-panel-user` trên `.mq-shell`; chưa chỉnh thì không đặt, nên mặc định theo cỡ màn vẫn nằm ở `--mq-side-w` / `--mq-panel-w` trong CSS.
- Nhớ theo trình duyệt ở localStorage `musicque_columns`, trang chủ và `/admin` riêng (`layoutKey` của `AppShell`).
- Giới hạn ở `COLUMN_LIMITS` (`utils/columnWidths.js`). Màn hẹp hơn lúc lưu thì hai cột bên tự co để cột giữa còn tối thiểu 540–560px, số đã lưu không đổi. Dưới 1240px cột phải là ngăn kéo nên chỉ còn tay nắm trái.
- Khối mới đặt ở cột bên phải đọc được từ mức nhỏ nhất tới lớn nhất trong `COLUMN_LIMITS`.
