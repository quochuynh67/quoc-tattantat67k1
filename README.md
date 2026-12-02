# Mùa Nước Nổi — MVP

Prototype game 2D top-down về đời sống xã Phú Lâm và vùng Phú Tân cũ, tỉnh An Giang, được tích hợp tại:

```text
http://localhost:5173/mua-nuoc-noi
```

Khởi chạy:

```bash
npm install
npm run dev
```

Điều khiển bằng `WASD` hoặc phím mũi tên; nhấn `E` để tương tác. Trên thiết bị cảm ứng, dùng cụm phím điều hướng trên màn hình. Tiến trình được lưu tự động trong `localStorage` với khóa `muanuocnoi-save`.

Vertical slice hiện có: bản đồ và camera theo nhân vật, collision, NPC, nhiệm vụ, chuỗi canh tác, chợ mua/bán, túi đồ, việc làm, gia đình, chat mô phỏng, chu kỳ ngày mới, thời tiết và mực nước.

Website chính: https://tattantat67k1.web.app/

## Deploy (Firebase Hosting)

Cấu hình trong `firebase.json`: `public: dist`, mọi route rewrite về `/index.html` (SPA), header bảo mật (CSP, nosniff, Referrer-Policy), `assets/**` cache immutable 1 năm, `index.html` no-cache. Site: `tattantat67k1` (project `quoc67k1-profile`, xem `.firebaserc`).

```bash
# 1. Build (cần .env với VITE_* hợp lệ; KHÔNG commit .env). Build từ git checkout sạch
#    (đã commit), nếu không badge phiên bản sẽ hiện "-dirty" hoặc "unknown".
npm ci && npm run build

# 2. Deploy lên staging channel (URL xem thử, tự hết hạn sau 7 ngày)
firebase hosting:channel:deploy staging --expires 7d

# 3. Kiểm tra URL staging: reload thẳng /news, /detail/x không 404; mở DevTools
#    Console xem có lỗi CSP (Refused to load...) không.

# 4. Đạt thì lên production
firebase deploy --only hosting

# 5. Mở site live, kiểm badge ở footer: đúng phiên bản, mã commit, ngày giờ build (giờ VN).

# Rollback: Firebase Console > Hosting > Release history > Rollback,
# hoặc: firebase hosting:clone tattantat67k1:<channel-cu> tattantat67k1:live
```

Lưu ý: thư mục `.firebase/` là cache của CLI, đã được ignore; không commit. Sitemap thật là `public/sitemap_v1.xml` và `robots.txt` trỏ đúng tới `https://tattantat67k1.web.app/sitemap_v1.xml`.
