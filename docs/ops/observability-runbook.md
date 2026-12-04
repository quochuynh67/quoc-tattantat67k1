# Runbook giám sát, riêng tư và smoke test

## Mặc định an toàn

- Không bật Sentry/analytics nếu DSN hoặc biến cấu hình chưa tồn tại. Không dùng DSN giả trong production.
- Không ghi số điện thoại, token, nội dung form hoặc payload Web Push vào log/analytics.
- Các job backup, restore thử và Playwright chỉ chạy khi có credential/target đã được cấp; không tự tạo dịch vụ hoặc gửi thông báo thật.

## CI smoke test

CI phải chạy `npm ci --ignore-scripts --no-audit --no-fund`, lint (nếu có), `npm test`, `npm run build` và `npm run verify:build`. Smoke test browser cần dùng dữ liệu thử cách ly, không dùng tài khoản admin production trong log. Khi thiếu URL/credential, test phải được đánh dấu skipped/blocked thay vì dùng secret giả.

## Sentry/analytics

Chỉ khởi tạo SDK khi biến DSN/measurement ID hợp lệ và người dùng đã đồng ý analytics (nếu cần cookie). Cấu hình OFF là trạng thái hợp lệ; kiểm tra bundle không chứa DSN bí mật hoặc service-role key.

## Backup và restore

1. Chụp snapshot schema/policy/bucket metadata trước migration.
2. Lưu log, SHA và thời điểm snapshot vào artifact riêng.
3. Restore thử trên project cách ly; không restore đè production.
4. Ghi kết quả row count, policy, bucket và kiểm anon/admin sau restore.

## Kiểm sau deploy

- Kiểm public URL và các endpoint công khai.
- Kiểm anon không đọc bảng/bucket riêng tư.
- Kiểm function không gửi push thật trong smoke test; dùng request invalid hoặc mock upstream.
- Ghi commit live, thời gian VN và các cấu hình còn thiếu vào ticket.
