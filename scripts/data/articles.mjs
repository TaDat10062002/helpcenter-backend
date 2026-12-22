// Bài viết mẫu cho tenant Cellphones, gắn vào các section đã có theo slug.
// Nội dung mô phỏng trung tâm trợ giúp; phí, hạn mức và thời hạn là số liệu minh họa.
//
// section:   slug của section
// owner:     khóa trong OWNERS của seed-articles.mjs
// day:       số ngày sau 15/12/2026 mà bài được tạo
// status:    PRIVATE | PUBLISHED | DELETED
// previous:  các phiên bản cũ, cũ nhất trước; `content` là phiên bản hiện tại
// published: phiên bản đang công khai, mặc định là phiên bản hiện tại
// restoredFrom: phiên bản hiện tại được khôi phục từ phiên bản nào

const codV1 = `Thanh toán khi nhận hàng (COD) là hình thức bạn trả tiền mặt cho nhân viên giao hàng.

## Điều kiện áp dụng

- Đơn hàng dưới 20 triệu đồng.
- Địa chỉ nhận hàng có thể liên hệ qua điện thoại.
`;

const voucherV1 = `## Các bước nhập mã

1. Thêm sản phẩm vào giỏ hàng.
2. Nhập mã vào ô **Mã giảm giá**.
3. Chọn **Áp dụng** và kiểm tra lại số tiền.
`;

export const articles = [
  // Thanh toán và trả góp
  {
    section: 'thanh-toan-khi-nhan-hang-cod',
    title: 'Điều kiện thanh toán khi nhận hàng (COD)',
    owner: 'thao',
    day: 0,
    status: 'PUBLISHED',
    previous: [{ content: codV1 }],
    content: `Thanh toán khi nhận hàng (COD) cho phép bạn kiểm tra sản phẩm trước rồi mới trả tiền cho nhân viên giao hàng.

## Điều kiện áp dụng

- Đơn hàng có giá trị dưới **20 triệu đồng**.
- Số điện thoại đặt hàng liên lạc được để xác nhận đơn.
- Địa chỉ nhận hàng nằm trong khu vực đơn vị vận chuyển hỗ trợ thu hộ.

## Trường hợp cần thanh toán trước

| Trường hợp | Mức cần thanh toán trước |
| --- | --- |
| Đơn từ 20 triệu đồng | 10% giá trị đơn |
| Sản phẩm đặt trước (pre-order) | Theo chương trình đặt trước |
| Địa chỉ ngoài khu vực thu hộ | 100% giá trị đơn |

## Lưu ý khi nhận hàng

1. Kiểm tra tên sản phẩm, màu sắc và dung lượng so với đơn hàng.
2. Chỉ thanh toán đúng số tiền ghi trên phiếu giao hàng.
3. Giữ lại phiếu giao hàng để đối chiếu khi cần bảo hành hoặc đổi trả.

> Nhân viên giao hàng không thu thêm bất kỳ khoản nào ngoài số tiền trên phiếu. Nếu bị yêu cầu trả thêm, hãy gọi 1800.2063.
`,
  },
  {
    section: 'thanh-toan-khi-nhan-hang-cod',
    title: 'Có được chuyển khoản cho nhân viên giao hàng không?',
    owner: 'lan',
    day: 2,
    status: 'PUBLISHED',
    content: `Có. Khi nhận hàng COD, bạn có thể trả tiền mặt hoặc quét mã QR trên thiết bị của nhân viên giao hàng.

## Cách chuyển khoản an toàn

1. Mở ứng dụng ngân hàng và quét mã QR do nhân viên cung cấp.
2. Kiểm tra **tên đơn vị nhận tiền** và **số tiền** trước khi xác nhận.
3. Chờ nhân viên xác nhận đã nhận thanh toán rồi mới ký nhận hàng.

## Không nên

- Chuyển khoản trước khi nhân viên giao hàng đến nơi.
- Chuyển vào tài khoản được gửi qua tin nhắn hoặc mạng xã hội.
- Cung cấp mã OTP cho bất kỳ ai, kể cả người tự nhận là nhân viên cửa hàng.
`,
  },
  {
    section: 'thanh-toan-the-atm-va-the-quoc-te',
    title: 'Hướng dẫn thanh toán bằng thẻ Visa, Mastercard, JCB',
    owner: 'minhanh',
    day: 1,
    status: 'PUBLISHED',
    content: `Bạn có thể dùng thẻ tín dụng hoặc thẻ ghi nợ quốc tế để thanh toán trên website, ứng dụng và tại cửa hàng.

## Thanh toán trực tuyến

1. Tại trang thanh toán, chọn **Thẻ quốc tế**.
2. Nhập số thẻ, ngày hết hạn và mã CVV/CVC ở mặt sau thẻ.
3. Xác thực giao dịch bằng mã OTP hoặc ứng dụng của ngân hàng.
4. Chờ trang chuyển về màn hình **Đặt hàng thành công**.

## Nếu giao dịch thất bại

- Kiểm tra hạn mức thanh toán trực tuyến của thẻ.
- Đảm bảo thẻ đã được bật tính năng thanh toán Internet.
- Thử lại sau 5 phút, không bấm thanh toán nhiều lần liên tiếp.

Nếu tài khoản đã bị trừ tiền nhưng đơn hàng chưa được ghi nhận, hãy giữ lại tin nhắn trừ tiền và gọi **1800.2097** (8h00 – 22h00).
`,
  },
  {
    section: 'thanh-toan-the-atm-va-the-quoc-te',
    title: 'Thanh toán bằng thẻ ATM nội địa',
    owner: 'nam',
    day: 1,
    status: 'PUBLISHED',
    content: `Thẻ ATM nội địa có logo **NAPAS** và đã đăng ký thanh toán trực tuyến đều dùng được.

## Các bước thực hiện

1. Chọn **Thẻ ATM nội địa** ở bước thanh toán.
2. Chọn ngân hàng phát hành thẻ.
3. Nhập số thẻ, tên chủ thẻ (không dấu) và ngày phát hành.
4. Nhập mã OTP được gửi về số điện thoại đăng ký với ngân hàng.

## Chưa đăng ký thanh toán trực tuyến?

Bạn bật tính năng này trong ứng dụng ngân hàng, thường ở mục **Quản lý thẻ → Thanh toán trực tuyến**, hoặc liên hệ chi nhánh gần nhất.
`,
  },
  {
    section: 'vi-dien-tu-va-qr',
    title: 'Thanh toán bằng MoMo, ZaloPay và VNPay QR',
    owner: 'dat',
    day: 1,
    status: 'PUBLISHED',
    content: `## Trên website và ứng dụng

1. Chọn **Ví điện tử** hoặc **VNPay QR** ở bước thanh toán.
2. Hệ thống mở ứng dụng ví, hoặc hiển thị mã QR nếu bạn dùng máy tính.
3. Kiểm tra số tiền và xác nhận bằng mật khẩu hoặc sinh trắc học.

Mã QR có hiệu lực trong **15 phút**. Khi mã hết hạn, bạn quay lại đơn hàng và chọn **Thanh toán lại**.

## Tại cửa hàng

Bạn báo hình thức thanh toán với thu ngân, sau đó quét mã QR tại quầy.

## Câu hỏi thường gặp

**Ưu đãi của ví có cộng dồn với khuyến mãi của cửa hàng không?**
Tùy từng chương trình. Mức giảm cuối cùng hiển thị trên màn hình xác nhận của ví.

**Đã trừ tiền trong ví nhưng đơn vẫn chờ thanh toán?**
Giao dịch thường được đối soát trong vài phút. Nếu quá 30 phút chưa cập nhật, hãy cung cấp mã giao dịch của ví cho tổng đài.
`,
  },
  {
    section: 'mua-tra-gop-0',
    title: 'Trả góp 0% qua thẻ tín dụng',
    owner: 'thao',
    day: 1,
    status: 'PUBLISHED',
    previous: [
      {
        content: `Chủ thẻ tín dụng có thể chuyển giao dịch mua hàng thành trả góp lãi suất 0%.

## Điều kiện

- Giá trị trả góp từ 3 triệu đồng.
- Kỳ hạn 3, 6, 9 hoặc 12 tháng.
`,
      },
    ],
    published: 1,
    content: `Chủ thẻ tín dụng có thể chuyển giao dịch mua hàng thành trả góp lãi suất 0%.

## Điều kiện

- Giá trị trả góp từ **3 triệu đồng**.
- Hạn mức còn lại của thẻ lớn hơn giá trị cần trả góp.
- Thẻ còn hiệu lực ít nhất đến hết kỳ hạn trả góp.

## Kỳ hạn và phí chuyển đổi

Lãi suất là 0%, nhưng một số ngân hàng thu phí chuyển đổi một lần.

| Kỳ hạn | Phí chuyển đổi tham khảo |
| --- | --- |
| 3 tháng | 0% – 1% |
| 6 tháng | 0% – 2% |
| 12 tháng | 2% – 4% |

Mức phí chính xác hiển thị trước khi bạn xác nhận giao dịch.

## Ví dụ

Bạn mua điện thoại 18.000.000đ, trả góp 6 tháng, phí chuyển đổi 1%:

- Trả hằng tháng: 18.000.000 ÷ 6 = **3.000.000đ**
- Phí chuyển đổi trả một lần: **180.000đ**
`,
  },
  {
    section: 'mua-tra-gop-0',
    title: 'Hồ sơ trả góp qua công ty tài chính',
    owner: 'lan',
    day: 2,
    status: 'PUBLISHED',
    content: `Nếu không có thẻ tín dụng, bạn có thể trả góp qua công ty tài chính ngay tại cửa hàng hoặc đăng ký trực tuyến.

## Ai có thể đăng ký?

- Công dân Việt Nam từ 20 tuổi trở lên.
- Có căn cước công dân còn hiệu lực.
- Có số điện thoại chính chủ.

## Giấy tờ cần mang

- [x] Căn cước công dân bản gốc
- [x] Số điện thoại của một người thân để tham chiếu
- [ ] Giấy tờ chứng minh thu nhập (chỉ cần khi khoản vay lớn)

## Quy trình duyệt

1. Nhân viên tư vấn gói trả góp và số tiền trả trước.
2. Bạn cung cấp giấy tờ và ký đề nghị vay.
3. Công ty tài chính phản hồi, thường trong 15 – 30 phút.
4. Bạn thanh toán khoản trả trước và nhận máy.

> Đọc kỹ lãi suất, phí thu hộ và phí bảo hiểm khoản vay trước khi ký. Bạn có quyền từ chối gói bảo hiểm không bắt buộc.
`,
  },
  {
    section: 'mua-tra-gop-0',
    title: 'Trả góp dành cho học sinh, sinh viên',
    owner: 'dat',
    day: 4,
    status: 'PRIVATE',
    content: `*Bài đang chờ bộ phận tài chính xác nhận hạn mức.*

## Giấy tờ cần có

- Căn cước công dân bản gốc, còn hiệu lực.
- Thẻ sinh viên bản gốc hoặc giấy xác nhận nhập học.

## Thông tin chương trình

- Lãi suất 0%.
- Hạn mức tối đa 30 triệu đồng.
- Kỳ hạn tối đa 12 tháng.
- Không yêu cầu chứng minh thu nhập.

## Cần bổ sung

- Danh sách trường được áp dụng.
- Quy định khi dùng chung với ưu đãi học sinh, sinh viên.
`,
  },

  // Thông tin tổng quan
  {
    section: 'gioi-thieu-ve-cua-hang',
    title: 'Giới thiệu hệ thống CellphoneS',
    owner: 'admin',
    day: 0,
    status: 'PUBLISHED',
    content: `CellphoneS là hệ thống bán lẻ điện thoại, máy tính, phụ kiện và thiết bị công nghệ, phục vụ khách hàng tại cửa hàng và trực tuyến.

## Sản phẩm

- Điện thoại, máy tính bảng, đồng hồ thông minh
- Laptop, màn hình, linh kiện
- Tai nghe, loa và phụ kiện
- Thiết bị nhà thông minh, đồ gia dụng, tivi

## Dịch vụ

- Thu cũ đổi mới
- Trả góp qua thẻ tín dụng và công ty tài chính
- Bảo hành, sửa chữa
- Giải pháp cho khách hàng doanh nghiệp

## Trung tâm trợ giúp này dùng để làm gì?

Bạn có thể tra cứu chính sách và hướng dẫn mà không cần gọi tổng đài. Hãy bắt đầu bằng ô tìm kiếm hoặc chọn chủ đề ở trang chủ.
`,
  },
  {
    section: 'he-thong-cua-hang-va-gio-mo-cua',
    title: 'Giờ mở cửa và cách tìm cửa hàng gần nhất',
    owner: 'nam',
    day: 0,
    status: 'PUBLISHED',
    content: `Các cửa hàng mở cửa từ **8h00 đến 22h00**, tất cả các ngày trong tuần. Một số chi nhánh có giờ riêng, vì vậy bạn nên kiểm tra trước khi đến.

## Tìm cửa hàng gần bạn

1. Mở mục **Địa chỉ cửa hàng** trên website.
2. Chọn tỉnh, thành phố và quận, huyện.
3. Chọn cửa hàng để xem địa chỉ, số điện thoại và chỉ đường.

## Kiểm tra hàng còn tại cửa hàng

Tại trang sản phẩm, chọn đúng màu sắc và phiên bản. Danh sách cửa hàng còn hàng hiển thị ngay bên dưới.

> Vào dịp Tết Nguyên đán, giờ mở cửa thay đổi theo thông báo riêng.
`,
  },
  {
    section: 'lien-he-va-ho-tro',
    title: 'Các kênh liên hệ chăm sóc khách hàng',
    owner: 'admin',
    day: 0,
    status: 'PUBLISHED',
    previous: [
      {
        title: 'Số điện thoại hỗ trợ khách hàng',
        content: `- Mua hàng: 1800.2097
- Khiếu nại: 1800.2063
`,
      },
    ],
    content: `## Tổng đài miễn phí

| Nhu cầu | Số điện thoại | Thời gian |
| --- | --- | --- |
| Tư vấn, mua hàng | 1800.2097 | 8h00 – 22h00 |
| Góp ý, khiếu nại | 1800.2063 | 8h00 – 21h30 |

## Email

Gửi về **cskh@cellphones.com.vn**, kèm:

- Họ tên và số điện thoại mua hàng
- Mã đơn hàng hoặc số IMEI của máy
- Mô tả vấn đề và hình ảnh, nếu có

## Tại cửa hàng

Bạn đến cửa hàng gần nhất trong giờ mở cửa, mang theo sản phẩm và số điện thoại đã dùng khi mua.
`,
  },
  {
    section: 'chinh-sach-bao-mat-thong-tin',
    title: 'Chúng tôi thu thập và sử dụng dữ liệu cá nhân thế nào?',
    owner: 'admin',
    day: 1,
    status: 'PUBLISHED',
    content: `## Dữ liệu được thu thập

- Họ tên, số điện thoại, email, địa chỉ giao hàng
- Lịch sử mua hàng và bảo hành
- Thông tin thiết bị khi bạn truy cập website, ứng dụng

## Mục đích sử dụng

1. Xử lý đơn hàng, giao hàng và bảo hành.
2. Quản lý tài khoản, tích điểm và hạng thành viên.
3. Gửi thông tin khuyến mãi khi bạn đồng ý nhận.

## Chia sẻ với bên thứ ba

Dữ liệu chỉ được chia sẻ ở mức cần thiết cho đơn vị vận chuyển, đối tác thanh toán, trung tâm bảo hành, hoặc khi cơ quan có thẩm quyền yêu cầu.

## Thông tin chúng tôi không bao giờ hỏi

- Mật khẩu tài khoản
- Mã OTP
- Mã CVV/CVC của thẻ
`,
  },
  {
    section: 'chinh-sach-bao-mat-thong-tin',
    title: 'Yêu cầu chỉnh sửa hoặc xóa dữ liệu cá nhân',
    owner: 'lan',
    day: 3,
    status: 'PUBLISHED',
    content: `## Tự chỉnh sửa

Đăng nhập, mở **Tài khoản → Thông tin cá nhân** để sửa họ tên, email, ngày sinh và địa chỉ.

Số điện thoại là thông tin định danh, nên cần xác thực OTP trên cả số cũ và số mới.

## Yêu cầu xóa dữ liệu

1. Gửi email đến **cskh@cellphones.com.vn** từ địa chỉ đã đăng ký.
2. Tiêu đề: \`Yêu cầu xóa dữ liệu – [số điện thoại]\`.
3. Nhân viên liên hệ xác minh chủ tài khoản.

Hóa đơn và dữ liệu bảo hành còn thời hạn được giữ lại theo quy định pháp luật. Sau khi xóa, điểm tích lũy và hạng thành viên **không khôi phục được**.
`,
  },

  // Hướng dẫn mua hàng
  {
    section: 'mua-hang-truc-tuyen',
    title: 'Cách đặt hàng trên website và ứng dụng',
    owner: 'minhanh',
    day: 0,
    status: 'PUBLISHED',
    content: `## Đặt hàng trong 5 bước

1. **Tìm sản phẩm** bằng ô tìm kiếm hoặc danh mục.
2. **Chọn phiên bản**: dung lượng, màu sắc và khu vực để xem đúng giá.
3. Chọn **Mua ngay**, hoặc **Thêm vào giỏ** nếu mua nhiều sản phẩm.
4. **Điền thông tin**: họ tên, số điện thoại, nhận tại cửa hàng hoặc giao tận nơi.
5. **Chọn hình thức thanh toán** và xác nhận đơn.

## Sau khi đặt hàng

- Bạn nhận mã đơn hàng qua tin nhắn hoặc email.
- Nhân viên liên hệ xác nhận, thường trong 15 phút ở giờ làm việc.
- Đơn đặt ngoài giờ được xử lý vào sáng hôm sau.
`,
  },
  {
    section: 'mua-hang-truc-tuyen',
    title: 'Theo dõi, thay đổi hoặc hủy đơn hàng',
    owner: 'dat',
    day: 1,
    status: 'PUBLISHED',
    content: `## Tra cứu đơn hàng

Mở **Tài khoản → Đơn hàng của tôi**. Nếu mua không đăng nhập, bạn dùng mục **Tra cứu đơn hàng** với mã đơn và số điện thoại.

## Ý nghĩa trạng thái

| Trạng thái | Ý nghĩa | Có thể hủy? |
| --- | --- | --- |
| Chờ xác nhận | Đơn vừa được tạo | Có |
| Đang chuẩn bị | Cửa hàng đang đóng gói | Có, gọi tổng đài |
| Đang giao | Đã bàn giao cho vận chuyển | Từ chối khi nhận |
| Hoàn tất | Đã nhận hàng | Áp dụng chính sách đổi trả |

## Thay đổi đơn

Khi đơn chưa chuyển sang **Đang giao**, bạn gọi **1800.2097** để đổi địa chỉ, màu sắc hoặc thời gian nhận hàng.

Đơn đã thanh toán trước được hoàn tiền về phương thức thanh toán ban đầu.
`,
  },
  {
    section: 'mua-hang-tai-cua-hang',
    title: 'Quy trình mua hàng trực tiếp tại cửa hàng',
    owner: 'nam',
    day: 2,
    status: 'PUBLISHED',
    content: `1. Nhân viên tư vấn và cho bạn trải nghiệm máy trưng bày.
2. Bạn chọn sản phẩm, nhân viên kiểm tra ưu đãi theo số điện thoại thành viên.
3. Thanh toán tại quầy bằng tiền mặt, thẻ, QR hoặc trả góp.
4. Mở hộp, kiểm tra ngoại hình và kích hoạt máy cùng nhân viên.
5. Nhận hóa đơn và phiếu bảo hành, nếu sản phẩm có.

## Nên kiểm tra trước khi rời cửa hàng

- Số IMEI trên máy trùng với trên hộp và hóa đơn
- Màn hình không có điểm chết, cảm ứng bình thường
- Loa, micro, camera và kết nối Wi-Fi hoạt động

Nhân viên có thể hỗ trợ chuyển dữ liệu từ máy cũ. Bạn nên sao lưu trước để tiết kiệm thời gian.
`,
  },
  {
    section: 'mua-hang-tai-cua-hang',
    title: 'Đặt giữ hàng và nhận tại cửa hàng',
    owner: 'thao',
    day: 3,
    status: 'PUBLISHED',
    content: `Bạn có thể đặt trên website và đến cửa hàng nhận, không mất phí giao hàng.

## Các bước

1. Ở bước giao hàng, chọn **Nhận tại cửa hàng**.
2. Chọn cửa hàng còn hàng.
3. Đợi tin nhắn báo hàng đã sẵn sàng rồi mới đến.
4. Đọc mã đơn hoặc số điện thoại cho nhân viên.

Hàng được giữ trong **24 giờ** kể từ khi có tin nhắn. Quá thời gian này, đơn chưa thanh toán sẽ tự hủy.
`,
  },
  {
    section: 'hoa-don-vat',
    title: 'Yêu cầu xuất hóa đơn VAT cho doanh nghiệp',
    owner: 'lan',
    day: 2,
    status: 'PRIVATE',
    content: `## Thông tin cần cung cấp

- Tên công ty theo giấy đăng ký kinh doanh
- Mã số thuế
- Địa chỉ trụ sở
- Email nhận hóa đơn điện tử

## Thời điểm yêu cầu

- **Mua trực tuyến:** chọn *Xuất hóa đơn công ty* trước khi đặt hàng.
- **Mua tại cửa hàng:** báo thu ngân trước khi thanh toán.

> Kiểm tra kỹ mã số thuế. Hóa đơn sai thông tin phải lập biên bản điều chỉnh, có thể mất vài ngày làm việc.

*Cần kế toán xác nhận: quy định thanh toán không dùng tiền mặt với hóa đơn giá trị lớn.*
`,
  },
  {
    section: 'hoa-don-vat',
    title: 'Tra cứu và tải hóa đơn điện tử',
    owner: 'lan',
    day: 5,
    status: 'PRIVATE',
    content: `1. Mở email có tiêu đề **Hóa đơn điện tử** trong hộp thư đã đăng ký.
2. Chọn liên kết tra cứu và nhập mã tra cứu trong email.
3. Tải bản **PDF** để lưu và bản **XML** để kế toán hạch toán.

Không thấy email? Hãy kiểm tra thư mục **Spam**, sau đó gọi tổng đài kèm mã đơn hàng để được gửi lại.
`,
  },

  // Giao hàng và nhận hàng
  {
    section: 'phi-va-thoi-gian-giao-hang',
    title: 'Bảng phí và thời gian giao hàng theo khu vực',
    owner: 'minhanh',
    day: 0,
    status: 'PUBLISHED',
    previous: [
      {
        content: `| Khu vực | Thời gian |
| --- | --- |
| Nội thành | 1 ngày |
| Tỉnh khác | 3 – 5 ngày |
`,
      },
      {
        content: `Đơn hàng từ 500.000đ được miễn phí giao hàng.

| Khu vực | Thời gian |
| --- | --- |
| Nội thành | Trong ngày hoặc ngày kế tiếp |
| Tỉnh khác | 2 – 4 ngày |
`,
      },
    ],
    content: `Đơn hàng từ **300.000đ** được miễn phí giao hàng tiêu chuẩn.

| Khu vực | Thời gian dự kiến | Phí với đơn dưới 300.000đ |
| --- | --- | --- |
| Nội thành TP.HCM, Hà Nội, Đà Nẵng | Trong ngày hoặc ngày kế tiếp | 20.000đ |
| Ngoại thành và tỉnh lân cận | 1 – 2 ngày | 30.000đ |
| Các tỉnh, thành khác | 2 – 4 ngày | 35.000đ |
| Huyện đảo, vùng sâu vùng xa | 4 – 7 ngày | Báo khi xác nhận đơn |

Thời gian tính từ lúc đơn được xác nhận, không gồm Chủ nhật và ngày lễ.

## Khi nào đơn có thể giao chậm?

- Đợt khuyến mãi lớn hoặc sát Tết
- Thời tiết xấu, đường bị chia cắt
- Không liên lạc được với người nhận

Tivi, tủ lạnh, máy giặt và máy lạnh có lịch giao, lắp đặt riêng.
`,
  },
  {
    section: 'phi-va-thoi-gian-giao-hang',
    title: 'Giao và lắp đặt tivi, tủ lạnh, máy giặt',
    owner: 'nam',
    day: 3,
    status: 'PUBLISHED',
    content: `Giao hàng và lắp đặt **tiêu chuẩn** được miễn phí với các sản phẩm điện máy.

## Đã bao gồm

- Vận chuyển đến địa chỉ nhận hàng
- Đặt máy đúng vị trí, đấu nối cơ bản
- Hướng dẫn sử dụng lần đầu

## Chưa bao gồm

- Vật tư phát sinh như ống đồng, giá treo, dây điện
- Khoan cắt, cải tạo vị trí lắp đặt
- Thuê thiết bị khi khu vực khó tiếp cận

## Chuẩn bị trước

1. Đo cửa ra vào, thang máy và vị trí đặt máy.
2. Chuẩn bị ổ cắm riêng, nguồn nước và đường thoát nước.
3. Xin phép ban quản lý nếu bạn ở chung cư.

Nhân viên báo chi phí phát sinh và chỉ thực hiện khi bạn đồng ý.
`,
  },
  {
    section: 'giao-hang-nhanh-trong-2-gio',
    title: 'Điều kiện giao hàng nhanh trong 2 giờ',
    owner: 'dat',
    day: 1,
    status: 'PUBLISHED',
    content: `## Đơn hàng được áp dụng khi

- Địa chỉ nhận cách cửa hàng còn hàng không quá **10 km**.
- Đặt trong khung giờ **8h30 – 19h30**.
- Sản phẩm là điện thoại, máy tính bảng, laptop hoặc phụ kiện nhỏ gọn.

## Thời gian được tính thế nào?

Hai giờ được tính từ khi nhân viên **xác nhận đơn thành công**, không phải từ lúc bạn bấm đặt hàng.

## Không áp dụng cho

- Sản phẩm cồng kềnh như tivi, màn hình lớn
- Đơn cần điều chuyển hàng từ cửa hàng khác
- Đơn trả góp chưa được duyệt hồ sơ

Nếu cửa hàng không kịp giao, nhân viên gọi báo trước để bạn chọn chờ thêm hoặc đổi sang nhận tại cửa hàng.
`,
  },
  {
    section: 'kiem-tra-hang-khi-nhan',
    title: 'Những điều cần kiểm tra trước khi ký nhận',
    owner: 'thao',
    day: 1,
    status: 'PUBLISHED',
    content: `## Trước khi mở hộp

- Thùng hàng không bị rách, ướt, móp nặng
- Băng keo niêm phong còn nguyên
- Tên người nhận và mã đơn đúng với đơn của bạn

## Khi mở hộp

1. Đối chiếu tên, màu sắc, dung lượng.
2. So số IMEI hoặc serial trên hộp với phiếu giao hàng.
3. Kiểm tra đủ phụ kiện theo danh sách trên hộp.

Bạn nên **quay video liên tục** từ lúc hộp còn nguyên niêm phong. Video giúp xử lý nhanh hơn khi thiếu hàng hoặc hư hỏng.

## Phát hiện vấn đề?

Từ chối nhận hàng, ghi rõ lý do trên phiếu và gọi **1800.2063** ngay khi nhân viên giao hàng còn ở đó.
`,
  },
  {
    section: 'kiem-tra-hang-khi-nhan',
    title: 'Nhận hàng bị thiếu, sai hoặc hư hỏng thì làm gì?',
    owner: 'lan',
    day: 4,
    status: 'PUBLISHED',
    content: `Hãy báo trong vòng **48 giờ** kể từ khi nhận hàng.

## Thông tin cần gửi

- Mã đơn hàng
- Ảnh thùng hàng, nhãn vận chuyển và sản phẩm
- Video mở hộp, nếu có

## Cách xử lý

| Tình huống | Hướng giải quyết |
| --- | --- |
| Thiếu phụ kiện | Gửi bổ sung |
| Sai màu, sai phiên bản | Đổi đúng sản phẩm |
| Hư hỏng do vận chuyển | Đổi sản phẩm mới hoặc hoàn tiền |

Bạn không phải trả phí vận chuyển khi lỗi thuộc về cửa hàng hoặc đơn vị giao hàng.
`,
  },

  // Chính sách bảo hành
  {
    section: 'chinh-sach-bao-hanh-dien-thoai',
    title: 'Thời hạn và phạm vi bảo hành điện thoại',
    owner: 'minhanh',
    day: 0,
    status: 'PUBLISHED',
    content: `Điện thoại mới chính hãng được bảo hành **12 tháng** tại trung tâm bảo hành của hãng, trừ khi hãng công bố thời hạn khác.

## Được bảo hành

- Lỗi nguồn, bo mạch, màn hình do nhà sản xuất
- Lỗi phím bấm, loa, micro, camera trong điều kiện sử dụng bình thường

## Không được bảo hành

- Rơi vỡ, cấn móp, vào nước
- Máy đã bị can thiệp phần cứng hoặc phần mềm ngoài hãng
- Tem bảo hành rách, số IMEI không đọc được
- Hao mòn tự nhiên như trầy xước, pin giảm dung lượng theo thời gian

> Chuẩn kháng nước IP67, IP68 không đồng nghĩa với việc hãng bảo hành máy vào nước.
`,
  },
  {
    section: 'chinh-sach-bao-hanh-dien-thoai',
    title: 'Chuẩn bị gì khi mang điện thoại đi bảo hành?',
    owner: 'dat',
    day: 2,
    status: 'PUBLISHED',
    content: `## Trước khi đến cửa hàng

1. **Sao lưu dữ liệu.** Máy có thể bị khôi phục cài đặt gốc trong lúc sửa.
2. **Đăng xuất tài khoản.** Tắt *Tìm iPhone* hoặc đăng xuất tài khoản Google, Samsung.
3. **Tháo SIM, thẻ nhớ và ốp lưng.**

## Mang theo

- Điện thoại và phụ kiện liên quan đến lỗi
- Số điện thoại đã dùng khi mua hàng
- Hóa đơn, nếu còn giữ

## Khi gửi máy

Kiểm tra biên nhận có đủ số IMEI, tình trạng ngoại hình, mô tả lỗi và ngày hẹn trả. Thời gian bảo hành thường từ **7 đến 15 ngày làm việc**, tùy hãng và linh kiện.
`,
  },
  {
    section: 'chinh-sach-bao-hanh-laptop',
    title: 'Chính sách bảo hành laptop, pin và sạc',
    owner: 'nam',
    day: 1,
    status: 'PUBLISHED',
    content: `Thời hạn bảo hành phụ thuộc vào hãng và dòng máy, được ghi ở trang sản phẩm và trên hóa đơn.

| Bộ phận | Thời hạn phổ biến |
| --- | --- |
| Thân máy | 12 – 24 tháng |
| Pin | 12 tháng |
| Bộ sạc theo máy | 12 tháng |

## Màn hình có điểm chết

Mỗi hãng quy định số điểm chết tối thiểu để được đổi màn hình. Bạn nên kiểm tra màn hình ngay khi nhận máy.

## Nâng cấp RAM, SSD có mất bảo hành không?

Tùy hãng. Nâng cấp tại cửa hàng hoặc trung tâm ủy quyền thường không ảnh hưởng, còn tự tháo máy có thể khiến máy bị từ chối bảo hành.

## Dữ liệu trong máy

Trung tâm bảo hành không chịu trách nhiệm về dữ liệu. Hãy sao lưu trước khi gửi máy.
`,
  },
  {
    section: 'bao-hanh-mo-rong',
    title: 'So sánh các gói bảo hành mở rộng',
    owner: 'thao',
    day: 3,
    status: 'PRIVATE',
    content: `Gói bảo hành mở rộng bổ sung quyền lợi ngoài bảo hành của hãng.

| Quyền lợi | 1 đổi 1 | Rơi vỡ, vào nước | Kéo dài 12 tháng |
| --- | --- | --- | --- |
| Lỗi nhà sản xuất | Đổi máy | Không | Sửa chữa |
| Rơi vỡ, vào nước | Không | Hỗ trợ chi phí sửa | Không |
| Thời hạn | 12 tháng | 12 tháng | Sau khi hết bảo hành hãng |

## Thời điểm mua gói

Mua cùng lúc với máy, hoặc trong thời gian ngắn sau đó nếu máy đạt kiểm tra.

*Cần cập nhật biểu phí theo giá trị máy trước khi xuất bản.*
`,
  },

  // Đổi trả và hoàn tiền
  {
    section: 'dieu-kien-doi-tra-trong-30-ngay',
    title: 'Điều kiện đổi trả sản phẩm trong 30 ngày',
    owner: 'minhanh',
    day: 0,
    status: 'PUBLISHED',
    previous: [
      {
        content: `Sản phẩm lỗi do nhà sản xuất được đổi mới trong 30 ngày.

## Cần mang theo

- Sản phẩm và đầy đủ phụ kiện
- Hóa đơn
`,
      },
    ],
    content: `## Sản phẩm lỗi do nhà sản xuất

Trong **30 ngày** đầu, bạn được đổi sản phẩm cùng loại miễn phí. Nếu hết hàng, bạn chọn sản phẩm khác và bù chênh lệch, hoặc nhận lại tiền.

## Sản phẩm không lỗi, muốn trả lại

| Nhóm sản phẩm | Trong 30 ngày | Sau 30 ngày |
| --- | --- | --- |
| Điện thoại, máy tính bảng | Trừ 20% giá hiện tại | Giá thỏa thuận |
| Laptop | Trừ 20% giá hiện tại | Không áp dụng |
| Phụ kiện | Không áp dụng | Không áp dụng |

Nếu giá mua thấp hơn giá hiện tại, phí được tính trên giá mua.

## Tình trạng sản phẩm

- Còn đầy đủ hộp, phụ kiện và quà tặng kèm
- Không trầy xước, cấn móp, vào nước
- Đã đăng xuất iCloud, Google hoặc tài khoản khác

## Giấy tờ

Hóa đơn hoặc số điện thoại đã dùng khi mua hàng.
`,
  },
  {
    section: 'dieu-kien-doi-tra-trong-30-ngay',
    title: 'Những sản phẩm không áp dụng đổi trả',
    owner: 'lan',
    day: 3,
    status: 'PUBLISHED',
    content: `Các sản phẩm sau không áp dụng đổi trả khi **không có lỗi nhà sản xuất**:

- Miếng dán màn hình, ốp lưng đã sử dụng
- Tai nghe nhét tai đã mở hộp, vì lý do vệ sinh
- Thẻ cào, thẻ game, mã phần mềm bản quyền
- SIM đã kích hoạt
- Sản phẩm thanh lý, xả kho có ghi chú riêng

Nếu sản phẩm bị lỗi, bạn vẫn được bảo hành theo thời hạn của sản phẩm đó.
`,
  },
  {
    section: 'quy-trinh-hoan-tien',
    title: 'Thời gian hoàn tiền theo từng phương thức thanh toán',
    owner: 'nam',
    day: 1,
    status: 'PUBLISHED',
    content: `Thời gian tính từ khi yêu cầu hoàn tiền được duyệt.

| Phương thức đã thanh toán | Nhận tiền qua | Thời gian |
| --- | --- | --- |
| Tiền mặt, COD | Tiền mặt hoặc chuyển khoản | 1 – 3 ngày làm việc |
| Ví điện tử | Ví đã thanh toán | 1 – 3 ngày làm việc |
| Thẻ ATM nội địa | Tài khoản thẻ | 5 – 7 ngày làm việc |
| Thẻ Visa, Mastercard, JCB | Tài khoản thẻ | 7 – 15 ngày làm việc |

## Quá hạn mà chưa nhận được tiền?

1. Kiểm tra sao kê, vì khoản hoàn có thể được trừ vào dư nợ thẻ tín dụng.
2. Liên hệ ngân hàng với mã giao dịch hoàn tiền.
3. Gọi **1800.2063** để được đối soát.
`,
  },
  {
    section: 'quy-trinh-hoan-tien',
    title: 'Hoàn tiền đơn hàng mua trả góp',
    owner: 'thao',
    day: 5,
    status: 'PRIVATE',
    content: `## Trả góp qua thẻ tín dụng

Cửa hàng gửi yêu cầu hủy giao dịch đến ngân hàng. Phí chuyển đổi trả góp có thể không được hoàn, tùy ngân hàng.

## Trả góp qua công ty tài chính

1. Bạn ký xác nhận trả hàng tại cửa hàng.
2. Cửa hàng thông báo cho công ty tài chính để hủy hợp đồng.
3. Khoản trả trước được hoàn sau khi hợp đồng được hủy.

> Trong lúc chờ hủy, bạn vẫn nên thanh toán đúng hạn để tránh phát sinh nợ quá hạn.

*Chờ bộ phận trả góp xác nhận thời gian xử lý của từng đối tác.*
`,
  },

  // Tài khoản Smember
  {
    section: 'dang-ky-va-dang-nhap-smember',
    title: 'Đăng ký tài khoản Smember bằng số điện thoại',
    owner: 'dat',
    day: 0,
    status: 'PUBLISHED',
    content: `1. Mở website hoặc ứng dụng, chọn **Đăng ký**.
2. Nhập họ tên, số điện thoại và ngày sinh.
3. Nhập mã OTP gồm 6 số được gửi qua tin nhắn.
4. Đặt mật khẩu có ít nhất 8 ký tự, gồm cả chữ và số.

Nếu bạn từng mua hàng bằng số điện thoại này, lịch sử mua hàng được tự động gắn vào tài khoản.

## Không nhận được OTP?

- Kiểm tra số điện thoại đã nhập
- Kiểm tra mục tin nhắn bị chặn hoặc tin nhắn rác
- Đợi 60 giây rồi chọn **Gửi lại mã**
`,
  },
  {
    section: 'dang-ky-va-dang-nhap-smember',
    title: 'Đổi số điện thoại đăng nhập Smember',
    owner: 'minhanh',
    day: 4,
    status: 'PUBLISHED',
    content: `## Còn dùng số cũ

1. Mở **Tài khoản → Thông tin cá nhân → Đổi số điện thoại**.
2. Nhập OTP gửi về số cũ.
3. Nhập số mới và OTP gửi về số mới.

## Không còn dùng số cũ

Bạn mang căn cước công dân đến cửa hàng để xác minh. Nhân viên đối chiếu họ tên và lịch sử mua hàng trước khi cập nhật.

Số mới không được trùng với một tài khoản Smember khác. Điểm và hạng thành viên được giữ nguyên.
`,
  },
  {
    section: 'hang-thanh-vien-va-uu-dai',
    title: 'Điều kiện lên hạng S-NEW, S-MEM và S-VIP',
    owner: 'thao',
    day: 0,
    status: 'PUBLISHED',
    content: `Hạng thành viên dựa trên **tổng chi tiêu trong 12 tháng gần nhất**.

| Hạng | Tổng chi tiêu | Quà sinh nhật |
| --- | --- | --- |
| S-NEW | Từ 3 đến dưới 15 triệu đồng | Phiếu mua hàng 50.000đ |
| S-MEM | Từ 15 đến dưới 50 triệu đồng | Phiếu mua hàng 200.000đ |
| S-VIP | Từ 50 triệu đồng | Xem trong ứng dụng |

## Cách tính chi tiêu

- Chỉ tính đơn đã hoàn tất.
- Đơn đổi trả bị trừ khỏi tổng chi tiêu.
- Không tính đơn hàng doanh nghiệp.

## Xem hạng hiện tại

Mở ứng dụng, chọn **Smember**. Thanh tiến trình cho biết số tiền còn thiếu để lên hạng tiếp theo.
`,
  },
  {
    section: 'hang-thanh-vien-va-uu-dai',
    title: 'Vì sao hạng thành viên của tôi bị giảm?',
    owner: 'lan',
    day: 5,
    status: 'PUBLISHED',
    content: `Hạng được xét lại định kỳ theo chi tiêu 12 tháng gần nhất. Hạng có thể giảm khi:

- Các đơn hàng lớn đã qua 12 tháng nên không còn được tính
- Có đơn hàng bị trả lại hoặc hủy
- Đơn hàng được mua bằng số điện thoại khác

## Nếu bạn thấy chưa đúng

Chuẩn bị mã các đơn hàng bị thiếu và gọi **1800.2097**. Nhân viên kiểm tra và cập nhật nếu đơn được mua bằng số điện thoại của bạn.
`,
  },
  {
    section: 'quen-mat-khau',
    title: 'Khôi phục mật khẩu tài khoản Smember',
    owner: 'dat',
    day: 0,
    status: 'PUBLISHED',
    previous: [
      {
        content: `1. Chọn **Quên mật khẩu** ở màn hình đăng nhập.
2. Nhập số điện thoại đã đăng ký.
3. Nhập mã OTP.
4. Đặt mật khẩu mới.
`,
      },
      {
        content: `Gọi tổng đài 1800.2097 để được cấp lại mật khẩu.
`,
      },
    ],
    restoredFrom: 1,
    content: `1. Chọn **Quên mật khẩu** ở màn hình đăng nhập.
2. Nhập số điện thoại đã đăng ký.
3. Nhập mã OTP.
4. Đặt mật khẩu mới.
`,
  },
  {
    section: 'quen-mat-khau',
    title: 'Tài khoản bị khóa do nhập sai mật khẩu nhiều lần',
    owner: 'nam',
    day: 6,
    status: 'PUBLISHED',
    content: `Để bảo vệ bạn, tài khoản tạm khóa **15 phút** sau 5 lần nhập sai liên tiếp.

## Cách mở lại

- Đợi hết thời gian khóa rồi đăng nhập lại, hoặc
- Dùng **Quên mật khẩu** để đặt mật khẩu mới.

## Không phải bạn đăng nhập?

1. Đổi mật khẩu ngay.
2. Chọn **Đăng xuất khỏi mọi thiết bị**.
3. Kiểm tra đơn hàng và địa chỉ giao hàng có bị thay đổi không.
4. Gọi **1800.2063** nếu thấy đơn hàng lạ.
`,
  },

  // Thu cũ đổi mới
  {
    section: 'dinh-gia-may-cu',
    title: 'Giá thu máy cũ được tính như thế nào?',
    owner: 'minhanh',
    day: 1,
    status: 'PUBLISHED',
    content: `## Các yếu tố ảnh hưởng

1. Dòng máy, dung lượng, phiên bản quốc tế hay chính hãng Việt Nam
2. Ngoại hình: trầy xước, cấn móp, nứt vỡ
3. Màn hình, pin, camera và các tính năng
4. Hộp, sạc và phụ kiện đi kèm
5. Lịch sử sửa chữa, thay linh kiện

## Phân loại ngoại hình

| Loại | Mô tả |
| --- | --- |
| Đẹp | Gần như không trầy xước |
| Khá | Trầy nhẹ, không cấn móp |
| Trung bình | Trầy nhiều hoặc cấn nhẹ |
| Lỗi | Nứt vỡ, hỏng chức năng |

## Máy không được thu

- Còn khóa iCloud, tài khoản Google hoặc Samsung
- Không xác định được nguồn gốc
- IMEI không khớp giữa máy và hệ thống

Giá trên website là giá tham khảo. Giá cuối cùng được xác nhận sau khi kiểm tra máy tại cửa hàng.
`,
  },
  {
    section: 'dinh-gia-may-cu',
    title: 'Cách kiểm tra IMEI và dung lượng pin trước khi định giá',
    owner: 'dat',
    day: 3,
    status: 'PUBLISHED',
    content: `## Kiểm tra IMEI

Bấm \`*#06#\` ở màn hình gọi điện. Dãy 15 số hiện ra là IMEI, máy 2 SIM có 2 số.

## Kiểm tra pin iPhone

**Cài đặt → Pin → Tình trạng pin.** Máy có dung lượng tối đa dưới 80% thường bị trừ giá.

## Kiểm tra pin Samsung

Mở ứng dụng **Samsung Members → Hỗ trợ → Chẩn đoán điện thoại → Tình trạng pin**.

Tên mục có thể khác nhau tùy phiên bản hệ điều hành.
`,
  },
  {
    section: 'quy-trinh-thu-cu-doi-moi',
    title: 'Các bước thu cũ đổi mới tại cửa hàng',
    owner: 'thao',
    day: 1,
    status: 'PUBLISHED',
    content: `1. **Định giá sơ bộ** trên website hoặc ứng dụng.
2. **Mang máy đến cửa hàng** cùng căn cước công dân.
3. **Kiểm tra máy**, mất khoảng 15 – 20 phút.
4. **Xác nhận giá thu** và mức trợ giá lên đời.
5. **Chọn máy mới**, thanh toán phần chênh lệch hoặc trả góp phần này.
6. **Chuyển dữ liệu** rồi xóa toàn bộ dữ liệu trên máy cũ.

## Ví dụ

| Khoản | Số tiền |
| --- | --- |
| Giá máy mới | 25.000.000đ |
| Giá thu máy cũ | − 9.000.000đ |
| Trợ giá lên đời | − 1.000.000đ |
| **Cần thanh toán** | **15.000.000đ** |

Bạn có thể dừng ở bất kỳ bước nào trước khi ký giấy bán máy mà không mất phí.
`,
  },
  {
    section: 'quy-trinh-thu-cu-doi-moi',
    title: 'Xóa dữ liệu trên máy cũ trước khi bán lại',
    owner: 'nam',
    day: 4,
    status: 'PUBLISHED',
    content: `## iPhone

1. Sao lưu bằng iCloud hoặc máy tính.
2. **Cài đặt → [tên bạn] → Đăng xuất** để tắt *Tìm iPhone*.
3. **Cài đặt → Cài đặt chung → Chuyển hoặc đặt lại iPhone → Xóa tất cả nội dung và cài đặt**.

## Android

1. Sao lưu ảnh và danh bạ lên tài khoản Google.
2. **Cài đặt → Tài khoản**, xóa tài khoản Google và tài khoản của hãng.
3. Chọn **Khôi phục cài đặt gốc** trong phần cài đặt chung hoặc hệ thống.

## Đừng quên

- Tháo SIM và thẻ nhớ
- Chuyển ứng dụng ngân hàng và ứng dụng tạo mã OTP sang máy mới
- Hủy ghép nối đồng hồ thông minh
`,
  },

  // Điện thoại và máy tính bảng (category đang ở thùng rác, nên các bài này bị ẩn)
  {
    section: 'iphone',
    title: 'Kích hoạt iPhone mới và chuyển dữ liệu từ máy cũ',
    owner: 'minhanh',
    day: 0,
    status: 'PRIVATE',
    content: `## Chuẩn bị

- Cả hai máy sạc trên 50% và kết nối Wi-Fi
- Máy cũ đã bật Bluetooth
- Mật khẩu Apple ID

## Bắt đầu nhanh

1. Bật iPhone mới và đặt cạnh máy cũ.
2. Chọn **Tiếp tục** khi máy cũ hiện thông báo thiết lập.
3. Dùng camera máy cũ quét hình trên máy mới.
4. Chọn **Truyền trực tiếp từ iPhone**.

Giữ hai máy gần nhau đến khi hoàn tất.
`,
  },
  {
    section: 'samsung-galaxy',
    title: 'Chuyển dữ liệu sang Galaxy bằng Smart Switch',
    owner: 'nam',
    day: 0,
    status: 'PRIVATE',
    content: `1. Mở **Smart Switch** trên cả hai máy. Máy cũ không phải Samsung thì tải từ cửa hàng ứng dụng.
2. Trên máy cũ chọn **Gửi dữ liệu**, trên Galaxy mới chọn **Nhận dữ liệu**.
3. Chọn kết nối bằng cáp hoặc không dây.
4. Chọn danh bạ, tin nhắn, ảnh và ứng dụng cần chuyển.

Kết nối bằng cáp nhanh hơn khi có nhiều ảnh và video.
`,
  },
  {
    section: 'may-tinh-bang',
    title: 'Chọn iPad hay tablet Android cho học tập?',
    owner: 'lan',
    day: 0,
    status: 'PRIVATE',
    content: `| Nhu cầu | iPad | Tablet Android |
| --- | --- | --- |
| Ghi chú, vẽ bằng bút | Nhiều ứng dụng chuyên dụng | Một số mẫu tặng kèm bút |
| Xem phim, đọc tài liệu | Tốt | Tốt, nhiều mức giá |
| Mở rộng bằng thẻ nhớ | Không | Có trên nhiều mẫu |

Nếu chủ yếu học trực tuyến và đọc PDF, màn hình từ 10 inch trở lên sẽ thoải mái hơn.
`,
  },

  // Laptop và phụ kiện
  {
    section: 'macbook',
    title: 'Mẹo kéo dài thời lượng pin MacBook',
    owner: 'dat',
    day: 2,
    status: 'PRIVATE',
    content: `## Thiết lập nên bật

- **Cài đặt hệ thống → Pin → Chế độ nguồn điện thấp** khi dùng pin
- **Sạc pin được tối ưu hóa** để giảm lão hóa pin
- Giảm độ sáng màn hình và tắt đèn bàn phím khi không cần

## Tìm ứng dụng tốn pin

Mở **Giám sát hoạt động → Năng lượng**, sắp xếp theo *Tác động năng lượng* và đóng ứng dụng không dùng.

## Kiểm tra tình trạng pin

**Cài đặt hệ thống → Pin → Tình trạng pin.** Nếu máy báo *Nên bảo trì*, bạn nên mang máy đi kiểm tra.
`,
  },
  {
    section: 'laptop-windows',
    title: 'Chọn cấu hình laptop theo nhu cầu',
    owner: 'nam',
    day: 2,
    status: 'PUBLISHED',
    content: `| Nhu cầu | CPU | RAM | Ổ cứng | Card đồ họa |
| --- | --- | --- | --- | --- |
| Văn phòng, học tập | Core i5, Ryzen 5 | 16 GB | SSD 512 GB | Tích hợp |
| Lập trình | Core i5/i7, Ryzen 5/7 | 16 – 32 GB | SSD 512 GB – 1 TB | Tích hợp |
| Thiết kế, dựng phim | Core i7, Ryzen 7 | 32 GB | SSD 1 TB | Rời |
| Chơi game | Core i5/i7, Ryzen 7 | 16 GB | SSD 1 TB | Rời |

## Đừng bỏ qua

- **Màn hình:** độ phủ màu cao nếu bạn làm đồ họa
- **Trọng lượng:** dưới 1,5 kg nếu di chuyển nhiều
- **Khả năng nâng cấp:** một số máy hàn chết RAM
`,
  },
  {
    section: 'laptop-windows',
    title: 'Laptop chạy chậm: các bước xử lý tại nhà',
    owner: 'minhanh',
    day: 5,
    status: 'PRIVATE',
    content: `1. **Khởi động lại máy** và cài các bản cập nhật Windows đang chờ.
2. Mở **Task Manager** (\`Ctrl + Shift + Esc\`), xem ứng dụng nào chiếm nhiều CPU, RAM.
3. Trong tab **Startup apps**, tắt ứng dụng không cần khởi động cùng máy.
4. Giữ ổ C còn trống ít nhất 15%.
5. Quét bằng **Windows Security**.

## Khi nào nên mang đến cửa hàng?

- Máy nóng bất thường, quạt kêu to
- Tự tắt hoặc màn hình xanh lặp lại
- Vẫn chậm sau khi cài lại Windows
`,
  },
  {
    section: 'sac-cap-va-phu-kien',
    title: 'Chọn củ sạc và cáp phù hợp với thiết bị',
    owner: 'thao',
    day: 3,
    status: 'PRIVATE',
    content: `## Công suất gợi ý

| Thiết bị | Công suất |
| --- | --- |
| Tai nghe, đồng hồ | 5 – 10 W |
| Điện thoại | 20 – 45 W |
| Máy tính bảng | 30 – 45 W |
| Laptop mỏng nhẹ | 65 W |
| Laptop hiệu năng cao | 100 W trở lên |

## Củ sạc công suất lớn có hại máy không?

Không. Thiết bị chỉ nhận mức công suất mà nó hỗ trợ.

## Lưu ý về cáp

Cáp USB-C có nhiều loại. Muốn sạc trên 60 W, bạn cần cáp ghi rõ hỗ trợ 100 W hoặc 240 W.
`,
  },

  // Thiết bị âm thanh
  {
    section: 'tai-nghe-khong-day',
    title: 'Tai nghe Bluetooth không kết nối được: cách xử lý',
    owner: 'dat',
    day: 1,
    status: 'PUBLISHED',
    content: `## Thử lần lượt

1. Sạc hộp và tai nghe ít nhất 15 phút.
2. Tắt rồi bật lại Bluetooth trên điện thoại.
3. Vào danh sách Bluetooth, chọn **Quên thiết bị này** rồi ghép nối lại.
4. Ngắt tai nghe khỏi thiết bị khác đang kết nối.
5. Đặt lại tai nghe theo hướng dẫn của hãng, thường là giữ nút trên hộp 10 – 15 giây.

## Chỉ một bên có tiếng

- Lau sạch chân sạc của tai nghe và trong hộp
- Đặt cả hai bên vào hộp, đóng nắp 10 giây rồi lấy ra
- Kiểm tra mục **cân bằng âm thanh** trong phần trợ năng của điện thoại

Nếu vẫn lỗi trong thời hạn bảo hành, bạn mang **cả tai nghe và hộp sạc** đến cửa hàng.
`,
  },
  {
    section: 'loa-bluetooth',
    title: 'Ghép nối và bảo quản loa Bluetooth',
    owner: 'lan',
    day: 4,
    status: 'PRIVATE',
    content: `## Ghép nối lần đầu

1. Bật loa, giữ nút Bluetooth đến khi đèn nhấp nháy.
2. Chọn tên loa trong danh sách Bluetooth của điện thoại.

## Bảo quản

- Lau khô loa sau khi dùng gần hồ bơi, bãi biển
- Không sạc khi cổng sạc còn ướt
- Sạc 1 – 2 tháng một lần nếu ít dùng

Loa đạt chuẩn IPX7 chịu được ngâm nước ngọt trong thời gian ngắn, nhưng không chống được nước biển và xà phòng.
`,
  },

  // Câu hỏi thường gặp
  {
    section: 'don-hang-va-van-chuyen',
    title: 'Hỏi đáp về đơn hàng và vận chuyển',
    owner: 'minhanh',
    day: 2,
    status: 'PUBLISHED',
    content: `**Tôi đặt hàng nhưng chưa thấy ai gọi xác nhận?**
Đơn đặt sau 22h00 được xử lý vào sáng hôm sau. Trong giờ làm việc, nếu quá 30 phút chưa có liên hệ, hãy gọi 1800.2097.

**Tôi có thể nhờ người khác nhận hàng không?**
Có. Bạn báo trước tên và số điện thoại người nhận. Với đơn trả góp, người đứng tên hồ sơ phải nhận trực tiếp.

**Tôi có được đồng kiểm không?**
Có. Bạn được kiểm tra ngoại hình và đúng sản phẩm trước khi thanh toán.

**Tôi vắng nhà lúc giao hàng thì sao?**
Nhân viên giao hàng gọi lại và hẹn giờ khác. Sau 3 lần không liên lạc được, đơn sẽ tự hủy.
`,
  },
  {
    section: 'thanh-toan-va-hoan-tien',
    title: 'Hỏi đáp về thanh toán và hoàn tiền',
    owner: 'thao',
    day: 2,
    status: 'PRIVATE',
    content: `**Tôi có thể thanh toán bằng nhiều phương thức cho một đơn không?**
Tại cửa hàng thì được. Đơn trực tuyến chỉ hỗ trợ một phương thức.

**Tôi bị trừ tiền hai lần?**
Giao dịch trùng được ngân hàng tự hoàn sau khi đối soát. Hãy gửi sao kê cho tổng đài để được kiểm tra nhanh hơn.

**Hủy đơn đã thanh toán có mất phí không?**
Không, nếu đơn chưa được giao.

**Phiếu mua hàng có được hoàn khi trả sản phẩm không?**
Phiếu còn hạn được cấp lại, phiếu hết hạn thì không.
`,
  },
  {
    section: 'bao-hanh-va-sua-chua',
    title: 'Hỏi đáp về bảo hành và sửa chữa',
    owner: 'nam',
    day: 3,
    status: 'PRIVATE',
    content: `**Mất hóa đơn có được bảo hành không?**
Có. Nhân viên tra cứu bằng số điện thoại mua hàng hoặc IMEI.

**Mua ở cửa hàng này, bảo hành ở cửa hàng khác được không?**
Được, bạn đến bất kỳ cửa hàng nào trong hệ thống.

**Có được mượn máy trong thời gian bảo hành không?**
Tùy cửa hàng và số máy hiện có. Bạn hỏi nhân viên khi gửi máy.

**Máy hết bảo hành thì sửa ở đâu?**
Cửa hàng nhận kiểm tra và báo giá. Bạn chỉ trả phí khi đồng ý sửa.
`,
  },

  // Khuyến mãi và voucher
  {
    section: 'cach-dung-ma-giam-gia',
    title: 'Nhập mã giảm giá khi thanh toán',
    owner: 'lan',
    day: 1,
    status: 'PUBLISHED',
    previous: [{ content: voucherV1 }],
    content: `${voucherV1}
## Vì sao mã không dùng được?

| Thông báo | Nguyên nhân |
| --- | --- |
| Mã không tồn tại | Nhập sai hoặc có khoảng trắng |
| Mã đã hết hạn | Quá thời gian chương trình |
| Chưa đủ điều kiện | Đơn chưa đạt giá trị tối thiểu hoặc sai nhóm sản phẩm |
| Đã hết lượt sử dụng | Mã giới hạn số lượng |

Mỗi đơn hàng áp dụng **một mã**. Mã không quy đổi thành tiền mặt.
`,
  },
  {
    section: 'chuong-trinh-uu-dai-dang-dien-ra',
    title: 'Ưu đãi Giáng sinh và năm mới 2027',
    owner: 'thao',
    day: 5,
    status: 'PRIVATE',
    content: `**Thời gian:** 20/12/2026 – 03/01/2027

## Nội dung

- Giảm thêm cho thành viên Smember khi mua phụ kiện
- Trợ giá thu cũ đổi mới lên đời điện thoại
- Trả góp 0% qua thẻ tín dụng của ngân hàng liên kết

## Điều kiện chung

- Áp dụng tại cửa hàng và trực tuyến
- Không cộng dồn với mã giảm giá khác
- Số lượng quà tặng có hạn

*Cần marketing gửi danh sách sản phẩm và mức giảm trước khi xuất bản.*
`,
  },

  // Thùng rác
  {
    section: 'phi-va-thoi-gian-giao-hang',
    title: 'Lịch giao hàng dịp lễ 2/9',
    owner: 'nam',
    day: 1,
    status: 'DELETED',
    content: `Trong kỳ nghỉ lễ 2/9, đơn hàng ngoại tỉnh có thể giao chậm hơn 1 – 2 ngày. Cửa hàng vẫn mở cửa bình thường.
`,
  },
  {
    section: 'chuong-trinh-uu-dai-dang-dien-ra',
    title: 'Ưu đãi Black Friday 2026',
    owner: 'thao',
    day: 1,
    status: 'DELETED',
    content: `Chương trình diễn ra từ 23/11 đến 30/11/2026, áp dụng cho tai nghe, loa và phụ kiện chọn lọc.
`,
  },
  {
    section: 'mua-hang-truc-tuyen',
    title: 'Hướng dẫn đặt hàng qua website (bản cũ)',
    owner: 'dat',
    day: 0,
    status: 'DELETED',
    content: `Chọn sản phẩm, bấm **Mua ngay** và điền thông tin giao hàng.
`,
  },
];
