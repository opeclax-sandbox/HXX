# HXX — Hồ sơ quyền dữ liệu và phát video

## Trạng thái mặc định
- Cả năm AppleCMS provider luôn ở trạng thái chờ cho tới khi có hồ sơ cấp quyền hợp lệ.
- Quyền metadata và quyền streaming là hai quyền độc lập.
- Một video chỉ được công khai khi provider và hồ sơ riêng của video đã được xác minh.
- Player chỉ lấy URL qua `GET /api/provider-playback?sourceId=<id>&id=<videoId>`; endpoint trả 403 nếu thiếu quyền streaming.

## Hồ sơ provider — VIDEO_PROVIDER_RIGHTS_JSON
Mỗi khóa là một provider ID: `souavzy`, `apiyutu`, `lbapi9`, `slapibf`, `jipinvip1`.

Các trường bắt buộc:
- `approved`, `enabled`: phải là boolean true sau khi kiểm tra.
- `rightsHolder`, `licenseReference`: chủ thể quyền và mã tham chiếu giấy phép.
- `evidenceUrl`, `documentationUrl`: HTTPS tới bằng chứng và tài liệu.
- `expiresAt`: ngày hết hạn ISO-8601.
- `regions`: chứa `VN` hoặc `GLOBAL`.
- `streamingApproved`: true chỉ khi giấy phép bao gồm quyền phát trực tuyến.
- `streamingRightsReference`, `streamingEvidenceUrl`: căn cứ riêng cho quyền streaming.
- `playbackMode`: `metadata_only` hoặc `metadata_and_stream`.

## Hồ sơ từng phim — VIDEO_VIDEO_RIGHTS_JSON
Khóa theo dạng `<providerId>:<sourceContentId>`. Các trường bắt buộc:
- `providerId`, `sourceContentId`, `approved`, `enabled`.
- `rightsHolder`, `licenseReference`, `creator`, `sourceUrl`, `evidenceUrl`, `expiresAt`.
- `sourceVerified`, `ownershipVerified`, `performerAgeVerified`, `performerConsentVerified`.
- `regions`, `permittedUses` (phải có `metadata_only` để xuất hiện trong danh mục).
- Muốn bật player phải có thêm `streamingApproved: true`, `streamingRightsReference`, `streamingEvidenceUrl`, và `permittedUses` chứa `stream`.

Không nhập thông tin nhận dạng nhạy cảm của người biểu diễn vào JSON; chỉ lưu trạng thái xác minh, nguồn chứng cứ được phép truy cập và mã hồ sơ.

## Player
- Chỉ chấp nhận URL HTTPS, không có userinfo, port tùy ý, fragment, localhost hoặc IP literal.
- Chỉ nhận HLS (.m3u8) và MP4/M4V.
- Trình duyệt cần hỗ trợ native HLS hoặc Hls.js; MP4 dùng HTML video.
- API không proxy, tải xuống hay lưu trữ lại media.
- Lỗi upstream, định dạng không hỗ trợ, timeout hoặc lỗi trình duyệt đều giữ playback ở trạng thái lỗi/không khả dụng.

## Triển khai
Đặt hai JSON vào Vercel Environment Variables ở Preview trước; kiểm tra quyền và endpoint, sau đó mới cân nhắc Production. Không điền hồ sơ mẫu giả hoặc tự động đánh dấu approved.
