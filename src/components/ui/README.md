# Hệ thống thiết kế: token và thành phần dùng chung

## Token: một nguồn, ba nơi

| Nơi | Vai trò |
|---|---|
| `src/styles/tokens.ts` | **Giá trị gốc**: màu sáng/tối, font, cỡ chữ, khoảng cách, bo góc, bóng, vùng bấm |
| `src/theme/muiTheme.ts` | Import từ `tokens.ts`, không gõ lại mã màu |
| `src/styles/global.css` | Biến CSS `--color-*`, `--text-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--touch-target`; chế độ tối đổi biến trong `html.dark` |

Đổi một giá trị: sửa `tokens.ts` **và** `global.css`, rồi chạy `node --test src/styles/tokens.test.js`.
Test báo đỏ nếu hai bên lệch nhau hoặc một cặp chữ/nền tụt dưới WCAG AA (4.5:1) ở chế độ sáng hay tối.

Trong component, dùng **biến CSS** (`"var(--color-text)"`) thay vì mã màu: chế độ tối tự đổi theo.

| Cần | Dùng |
|---|---|
| Chữ chính / chữ phụ | `--color-text` / `--color-text-subtle` |
| Màu thương hiệu (xanh lá) | `--color-primary`; chữ trên nền primary: `--color-on-primary` |
| Vàng lúa | `--color-accent-gold` cho viền, nền, icon; **chữ vàng** trên nền sáng: `--color-accent-gold-text` |
| Lỗi | `--color-error`, `--color-error-bg` |
| Nền trang / nền khối phụ / nền thẻ | `--color-background` / `--color-background-alt` / `--color-surface` |
| Cỡ chữ | `--text-body` (16px, **tối thiểu cho chữ nội dung**), `--text-lead` (18), `--text-title` (20); `--text-caption` (14) chỉ cho ngày giờ, nguồn, nhãn |
| Bo góc | `--radius-sm` (10, nút/ô nhỏ), `--radius-md` (16, thẻ), `--radius-lg` (28, khối lớn) |
| Vùng bấm | `minHeight: "var(--touch-target)"` (44px) |

MUI: `theme.shape.borderRadius` = 16px (sx `borderRadius: 1`), lưới `spacing` 8px.
`Typography variant="body1"` = 16px; `body2` vẫn 14px để không vỡ trang cũ, nên **không** dùng `body2` cho nội dung mới.

## Thành phần (`import { … } from "src/components/ui"`)

```jsx
import { ContentCard, SectionHeader, AppButton, LoadingSkeleton, EmptyState, ErrorState } from "../components/ui";

<section aria-labelledby="gia-title">
  <SectionHeader id="gia-title" title="Giá nông sản" subtitle="Cập nhật 7:00"
    action={<AppButton component={RouterLink} to="/gia">Xem tất cả</AppButton>} />

  <ContentCard title="Lúa IR50404" icon="🌾" action={<Chip label="Mới" />}>
    {loading ? <LoadingSkeleton rows={3} />
      : error ? <ErrorState message="Không tải được giá. Kiểm tra mạng rồi thử lại." onRetry={reload} />
      : items.length === 0 ? <EmptyState>Chưa có giá hôm nay.</EmptyState>
      : <List items={items} />}
  </ContentCard>
</section>
```

| Thành phần | Ghi chú |
|---|---|
| `ContentCard` | Thẻ viền, nền `--color-surface`, bo `--radius-md`. `headingLevel` (mặc định `h3`) để giữ đúng thứ bậc tiêu đề. |
| `SectionHeader` | Tiêu đề mục (font Lora, màu primary). Truyền `id` và đặt `aria-labelledby` trên `<section>`. |
| `AppButton` | Như `<Button>` MUI, bảo đảm 44px và chữ 16px. |
| `LoadingSkeleton` | `rows`, `height`; có `role="status"` + `aria-busy`. |
| `EmptyState` | Mặc định một dòng trong thẻ; `compact={false}` cho khối giữa có `icon`, `title`, `description`, `action`. |
| `ErrorState` | `Alert` lỗi + nút "Thử lại" khi có `onRetry`. Lời báo viết cho người dân, không in mã lỗi. |

Mẫu đang dùng: khối "Phú Tân hôm nay" ở đầu trang chủ (`src/features/today/components/`).
