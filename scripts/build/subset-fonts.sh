#!/usr/bin/env bash
# Tạo lại public/fonts/*.woff2 (Be Vietnam Pro 400–800, Lora variable thường + nghiêng), giấy phép OFL.
# Nguồn: github.com/google/fonts (ofl/bevietnampro, ofl/lora). Cắt còn Latin + tiếng Việt, bỏ hinting.
# Cần: pip install fonttools==4.55.3 brotli==1.1.0
# Dùng: scripts/build/subset-fonts.sh <thư mục chứa các file .ttf gốc>
# Đổi hậu tố -v1 khi tạo lại (file trong /fonts được cache 1 năm) và cập nhật @font-face trong index.html.
set -euo pipefail
SRC="${1:?thư mục .ttf gốc}"
OUT="$(cd "$(dirname "$0")/../.." && pwd)/public/fonts"
UNICODES="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212,U+2215,U+FEFF,U+FFFD,U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+1EA0-1EF9,U+20AB"
sub() { pyftsubset "$SRC/$1.ttf" --unicodes="$UNICODES" --no-hinting --desubroutinize --flavor=woff2 --output-file="$OUT/$2-v1.woff2"; }
sub BeVietnamPro-Regular be-vietnam-pro-400
sub BeVietnamPro-Medium be-vietnam-pro-500
sub BeVietnamPro-SemiBold be-vietnam-pro-600
sub BeVietnamPro-Bold be-vietnam-pro-700
sub BeVietnamPro-ExtraBold be-vietnam-pro-800
sub 'Lora[wght]' lora-variable
sub 'Lora-Italic[wght]' lora-italic-variable
