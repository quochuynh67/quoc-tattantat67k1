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

## Phát triển

```bash
cp .env.example .env.local   # điền Supabase staging
npm ci
npm run dev
npm run lint && npm test     # CI chạy đúng hai lệnh này
```

Cần Node 24 (`.nvmrc`).

## CI/CD (GitHub Actions)

| Sự kiện | Việc chạy (`.github/workflows/`) |
|---|---|
| Mọi PR | `ci.yml`: `npm ci`, lint, test, build, kiểm badge và quét secret |
| PR từ nhánh trong repo | thêm preview channel `pr-<số>` (môi trường `staging`, hết hạn sau 7 ngày), link được ghi vào PR |
| Push/merge `main` | check, rồi **chờ phê duyệt** environment `production`, deploy live |
| Chạy tay `Rollback production` | đưa live về release trước, cũng cần phê duyệt |

PR từ fork và Dependabot chỉ chạy check, không được cấp quyền deploy.

Sau mỗi deploy, job tự fail nếu: bundle thiếu phiên bản / mã commit / giờ build (giờ VN), commit không khớp, có secret trong `dist/`, sai Supabase, hoặc site chưa phục vụ đúng bản vừa build (`/version.json` và asset chứa badge).

### Hai môi trường

| | `staging` (PR preview, phát triển) | `production` |
|---|---|---|
| Supabase | project riêng | `qwgqgqdtgwkqcbosyqtl` |
| Cấu hình | GitHub environment `staging` | GitHub environment `production` (required reviewer, chỉ nhánh `main`) |

`firebase.json` viết sẵn CSP cho production; khi deploy, `scripts/ci/firebase-config.mjs` đổi host Supabase theo `VITE_SUPABASE_URL` của môi trường. Build staging trỏ vào Supabase production sẽ bị chặn, trừ khi đặt biến `ALLOW_SHARED_SUPABASE=true` (preview khi đó ghi vào dữ liệu thật).

Biến đặt ở **Settings > Environments > (môi trường) > Variables** (đều là giá trị công khai):

- Bắt buộc: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `FIREBASE_PROJECT_ID`, `FIREBASE_SITE`, `GCP_WIF_PROVIDER`, `GCP_SERVICE_ACCOUNT`
- Tuỳ chọn: các `VITE_*` còn lại trong `.env.example`

Secret phía server (`GEMINI_API_KEY`, `TURNSTILE_SECRET_KEY`) chỉ nằm trong Supabase của từng project. Repo không lưu khóa deploy nào: GitHub Actions dùng Workload Identity Federation.

### Cài đặt lần đầu

1. **Supabase staging:** tạo project mới, chạy các file SQL theo thứ tự trong [supabase/README.md](supabase/README.md), đặt secret, deploy Edge Function. Đặt `ALLOWED_ORIGINS` gồm URL preview cần thử (Edge Function so khớp origin chính xác, nên AI và captcha sẽ bị từ chối trên URL preview chưa khai báo).
2. **Firebase staging:** nên dùng một Firebase project riêng cho preview. Nếu dùng chung `quoc67k1-profile`, service account của staging cũng có quyền deploy live.
3. **Quyền deploy:** trong Google Cloud Shell chạy `bash scripts/ci/setup-wif.sh <project-id> staging` và `... <project-id> production`, rồi đặt hai biến script in ra.
4. Đặt các biến ở trên cho từng environment.
5. Bật pipeline: **Settings > Secrets and variables > Actions > Variables**, tạo biến repository `DEPLOY_ENABLED=true`. Chưa bật thì CI chỉ chạy check (workflow rollback chạy tay không phụ thuộc biến này).

### Phát hành

1. Mở PR, chờ check xanh, thử URL preview (reload thẳng `/news`, `/detail/x`; Console không có lỗi CSP).
2. Có migration SQL hoặc Edge Function mới: áp vào staging trước, rồi production, **trước** khi duyệt deploy.
3. Merge vào `main`, vào tab Actions bấm **Review deployments > Approve**. Chỉ duyệt run mới nhất (run cũ bị từ chối).
4. Mở site, kiểm badge ở footer: đúng phiên bản, mã commit, ngày giờ build.

### Rollback (về release trước)

Chỉ đổi file trên Hosting, mất khoảng một phút, không downtime. **Không** hoàn tác migration database hay Edge Function.

- **Cách 1:** Actions > **Rollback production** > Run workflow (để trống `version_id` = release ngay trước), rồi Approve. Chạy lần nữa với ô trống sẽ quay lại bản vừa bỏ; muốn lùi xa hơn thì nhập `version_id` (log của workflow liệt kê các release). Nếu đang có deploy chờ duyệt, hãy Reject nó trước.
- **Cách 2:** Firebase Console > Hosting > site `tattantat67k1` > Release history > ⋮ > Rollback.
- **Edge Function:** checkout commit cũ rồi `supabase functions deploy <tên> --use-api --project-ref <ref>`.

Sau rollback: kiểm badge/`/version.json`, rồi `git revert` thay đổi lỗi trên `main` để lần deploy sau không mang nó lên lại.

## PWA và thông báo khẩn (#22)

- `public/sw.js`: chỉ lưu khung trang, file tĩnh có hash và dữ liệu **công khai** đọc bằng anon key
  (danh bạ, thông báo xã, giá, sự kiện, bài viết). Không lưu ảnh, storage, auth, functions, trang admin/trading
  hay request có phiên đăng nhập. Đổi `VERSION` trong file khi cần xóa cache cũ trên máy người dùng.
- Web Push **tắt** cho tới khi có khóa VAPID. Các bước bật (cần chủ dự án đồng ý vì chạm prod):
  1. `npx web-push generate-vapid-keys`
  2. `supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:<hộp thư của xã> --project-ref <ref>`
  3. Chạy `supabase/push_subscriptions_migration.sql` trên SQL Editor.
  4. `supabase functions deploy web-push --use-api --project-ref <ref>`
  5. Thêm `VITE_VAPID_PUBLIC_KEY=<khóa công khai>` vào biến build (GitHub Environment / `.env.local`), build và deploy lại.
  6. Thử trên máy thật (Android Chrome, iPhone đã "Thêm vào MH chính" iOS ≥ 16.4): bật ở "Thêm → Dễ đọc, dễ dùng",
     admin gửi thử ở "Quản trị → Phú Tân hôm nay → Gửi thông báo khẩn".

## Deploy thủ công (khi CI chưa bật hoặc GitHub gặp sự cố)

Cấu hình trong `firebase.json`: `public: dist`, mọi route rewrite về `/index.html` (SPA), header bảo mật (CSP, nosniff, Referrer-Policy), `assets/**` cache immutable 1 năm, `index.html` no-cache. Site: `tattantat67k1` (project `quoc67k1-profile`, xem `.firebaserc`). Chỉ một người deploy tại một thời điểm.

```bash
# Build từ git checkout sạch (đã commit), nếu không badge sẽ hiện "-dirty" hoặc "unknown"
npm ci
# .env.production.local chứa biến VITE_* của PRODUCTION (không commit; .env.local là staging)
set -a; eval "$(grep '^VITE_' .env.production.local)"; set +a
npm run build
DEPLOY_ENV=production npm run verify:build
firebase hosting:channel:deploy staging --expires 7d   # xem thử
firebase deploy --only hosting
node scripts/ci/verify-live.mjs https://tattantat67k1.web.app
```

Lưu ý: thư mục `.firebase/` là cache của CLI, đã được ignore; không commit. Sitemap thật là `public/sitemap_v1.xml` và `robots.txt` trỏ đúng tới `https://tattantat67k1.web.app/sitemap_v1.xml`.
