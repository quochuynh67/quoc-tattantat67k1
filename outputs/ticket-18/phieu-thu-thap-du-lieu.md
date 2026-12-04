# Phiếu thu thập dữ liệu: Du lịch & ẩm thực Phú Tân

> Dành cho người ở địa phương đi xác minh. Mỗi ô phải được **kiểm tận nơi, gọi điện hoặc lấy từ nguồn chính thức** (UBND, biển niêm yết tại chỗ). Không chép từ blog du lịch. Ô nào chưa chắc thì **để trống**: trang web tự ghi "chưa có", thế vẫn tốt hơn thông tin sai.
>
> Hiện trạng trên prod (kiểm ngày 04/12/2026): cả 4 địa điểm đều thiếu tọa độ, giờ mở cửa, giá và SĐT, nên bản đồ `/du-lich` chưa hiện điểm nào.

## Cách lấy từng thông tin

| Thông tin | Cách lấy | Cách ghi (đúng như ô nhập ở `/admin/places`) |
|---|---|---|
| **Tọa độ** | Đứng ở cổng chính, mở Google Maps, nhấn giữ vào điểm đó rồi chép hai số hiện ra. Hoặc bấm "Chia sẻ" để lấy link. | `10.6385, 105.2343` hoặc dán link Google Maps có `@vĩ độ,kinh độ`. Ô "Tọa độ (lat, lng) hoặc link Google Maps" nhận cả hai cách. |
| **Giờ mở cửa** | Xem biển ở cổng hoặc hỏi người trông coi. Hỏi thêm ngày lễ, giờ cầu nguyện, giờ đóng buổi trưa. | Viết tự do, ngắn gọn, ví dụ: `Hằng ngày 5:00–20:00; đóng 11:30–13:30` |
| **Giá** | Hỏi vé vào cửa và phí giữ xe. Với đò hay thuyền thì hỏi giá mỗi lượt hoặc mỗi người. | Ví dụ: `Miễn phí; giữ xe máy 5.000đ` |
| **SĐT công khai** | Chỉ ghi số mà nơi đó **đồng ý công khai** (ban quản lý, văn phòng). Không ghi số riêng của cá nhân. | `0296 xxx xxxx` |
| **Địa chỉ** | Theo biển số nhà hoặc tên ấp/xã. Ghi tên đơn vị hành chính mới nếu đã sáp nhập. | `Ấp …, xã …, An Giang` |
| **Ảnh** | Ảnh **tự chụp**, hoặc ảnh có giấy đồng ý của người chụp. Chụp ngang, rõ cổng hoặc toàn cảnh. | Tải lên bằng nút tải ảnh trong form admin. |
| **Lưu ý cho khách** | Quy định trang phục, giữ yên lặng, khu vực cấm chụp ảnh… | Ghi vào "Mô tả chi tiết". |

---

## 1. Vàm Nao – Lòng Hồ Tân Trung  (`vam-nao-long-ho-tan-trung`)

| Mục | Đang có | Giá trị đã xác minh | Nguồn (gặp ai / gọi số nào / biển) |
|---|---|---|---|
| Địa chỉ | (trống) | | |
| Tọa độ | (trống) | | |
| Giờ mở cửa | (trống) | | |
| Giá (vé, đò, giữ xe) | (trống) | | |
| SĐT công khai | (trống) | | |
| Ảnh tự chụp | đang dùng ảnh của mia.vn ⚠️ | | |
| Lưu ý mùa nước nổi / an toàn | | | |

## 2. Chùa Giồng Thành  (`chua-giong-thanh`)

| Mục | Đang có | Giá trị đã xác minh | Nguồn |
|---|---|---|---|
| Địa chỉ | (trống) | | |
| Tọa độ | (trống) | | |
| Giờ mở cửa | (trống) | | |
| Giá | (trống) | | |
| SĐT công khai | (trống) | | |
| Ảnh tự chụp | đang dùng ảnh của tgdd.vn ⚠️ | | |
| Xác nhận "di tích cấp quốc gia" (năm, số quyết định) | lộ trình đang ghi như vậy, **chưa kiểm** | | |

## 3. An Hòa Tự  (`an-hoa-tu`)

| Mục | Đang có | Giá trị đã xác minh | Nguồn |
|---|---|---|---|
| Địa chỉ | `150 ĐT954, TT. Phú Mỹ, Phú Tân, An Giang` (cần kiểm lại) | | |
| Tọa độ | (trống) | | |
| Giờ mở cửa | (trống) | | |
| Giá | (trống) | | |
| SĐT công khai | (trống) | | |
| Ảnh tự chụp | đang dùng ảnh của mia.vn ⚠️ | | |
| Quy định trang phục / ngày lễ đông khách | | | |

## 4. Thánh đường Hồi giáo Mubarak  (`thanh-duong-mubarak`)

| Mục | Đang có | Giá trị đã xác minh | Nguồn |
|---|---|---|---|
| Địa chỉ | (trống) | | |
| Tọa độ | (trống) | | |
| Giờ khách được vào (ngoài giờ cầu nguyện) | (trống) | | |
| Giá | (trống) | | |
| SĐT công khai (Ban đại diện) | (trống) | | |
| Ảnh (xin phép trước khi chụp bên trong) | đang dùng ảnh của tgdd.vn ⚠️ | | |
| Quy định trang phục, khu vực khách được vào | | | |

---

## 5. Duyệt lộ trình "1 ngày ở Phú Tân"

Lộ trình đang viết sẵn trong `src/features/duLich/places.js`, đọc ở tab "Lộ trình 1 ngày" trên `/du-lich`. Ở mỗi dòng, đánh dấu ✅ nếu đúng, hoặc ghi cần sửa gì.

| Giờ | Điểm dừng | Nội dung đang ghi | Đúng? / Sửa thành |
|---|---|---|---|
| 06:30 | Ăn sáng | Hủ tiếu, bún cá, bánh xèo ở chợ thị trấn Phú Mỹ | |
| 08:00 | An Hòa Tự | Trung tâm Phật giáo Hòa Hảo; ăn mặc kín đáo | |
| 10:00 | Chùa Giồng Thành | Di tích cấp quốc gia, chùa lâu đời | |
| 11:30 | Ăn trưa | Lẩu mắm, cá linh (mùa nước nổi), cá tra nhúng giấm | |
| 14:00 | Làng Chăm & Mubarak | Văn hóa Chăm, dệt thổ cẩm; giữ yên lặng giờ cầu nguyện | |
| 16:30 | Vàm Nao | Ngắm hoàng hôn; mùa nước nổi tháng 8–11 đẹp nhất | |
| 18:30 | Ăn tối & nghỉ đêm | Chọn quán và homestay trong danh sách | |

Thời gian di chuyển giữa các điểm có hợp lý không? Ghi chú: ______________________

Người duyệt: ______________  Ngày: ____/____/______

---

## 6. Cơ sở dịch vụ (quán ăn, homestay, xe đò, đò ngang)

Hiện chưa có cơ sở nào. Không nhập thay cho cơ sở. Hãy mời chủ cơ sở tự đăng ký:

- Đăng ký tại **`/du-lich` → tab "🏪 Đăng ký cơ sở"**: chủ cơ sở tự nhập tên, loại hình, địa chỉ, giờ mở cửa, giá, người liên hệ và SĐT. SĐT liên hệ chỉ admin xem được.
- Admin duyệt ở **`/admin/places` → tab "Đăng ký chờ duyệt"**. Khi duyệt, nên gọi lại số liên hệ để xác nhận.
- Danh sách nên mời trước (ghi tên và số đã liên hệ):

| Loại | Tên cơ sở | Người liên hệ | Đã mời ngày | Đã đăng ký? |
|---|---|---|---|---|
| Quán ăn sáng (chợ Phú Mỹ) | | | | |
| Quán lẩu mắm / cá linh | | | | |
| Homestay / nhà nghỉ | | | | |
| Xe đò đi Long Xuyên / Châu Đốc / TP.HCM | | | | |
| Đò ngang / phà | | | | |

---

## Nhập vào hệ thống

1. Đăng nhập admin, mở **`/admin/places`**, bấm vào từng địa điểm (chip vàng "Thiếu tọa độ" / "Thiếu giờ mở cửa" cho biết còn thiếu gì).
2. Điền các ô đã xác minh, tải ảnh tự chụp lên. Khi đã có ảnh mới, thay ảnh đang lấy từ mia.vn hoặc tgdd.vn.
3. Lưu, rồi mở `/du-lich` để kiểm: điểm đã lên bản đồ và nút "Chỉ đường" mở đúng vị trí.
4. Báo lại trên ticket để đóng nghiệm thu.

> ⚠️ **Rủi ro ảnh** (đã quyết để nguyên tạm thời, 04/12/2026): ảnh của 4 địa điểm đang lấy thẳng từ mia.vn và tgdd.vn. Ảnh có thể mất bất cứ lúc nào nếu các trang đó chặn, và có thể vướng bản quyền. Nên thay bằng ảnh tự chụp ngay khi đi xác minh.
