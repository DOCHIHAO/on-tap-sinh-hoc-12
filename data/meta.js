/* ==========================================================================
   Ôn tập Sinh học 12 – Học kì I (6 Đề luyện tập chuẩn cấu trúc Bộ GD)
   Dữ liệu khung 6 đề và Bảng công thức tra cứu nhanh Sinh học 12
   ========================================================================== */

window.SINH12_META = {
  title: "Ôn tập Sinh học 12 – Học kì I",
  badge: "Đề số 1 – 6",
  subtitle: "108 câu Trắc nghiệm + 24 câu Đúng/Sai (96 ý) + 36 câu Trả lời ngắn bám sát cấu trúc chuẩn Bộ GD",
  exams: [
    {
      id: 1,
      shortName: "Đề số 1",
      title: "Đề số 1",
      summary: "DNA, Operon lac, NST, Mendel, Tương tác 9:7, Quần thể tự thụ, Phả hệ bạch tạng"
    },
    {
      id: 2,
      shortName: "Đề số 2",
      title: "Đề số 2",
      summary: "Tái bản DNA, Phiên mã nhân thực, Công nghệ gene, Bí ngô 9:6:1, Hardy–Weinberg, Máu khó đông"
    },
    {
      id: 3,
      shortName: "Đề số 3",
      title: "Đề số 3",
      summary: "Dịch mã, Đồng vị ¹⁵N, Đột biến 5-BU, Ruồi giấm liên kết, Tương tác cộng gộp, Phả hệ"
    },
    {
      id: 4,
      shortName: "Đề số 4",
      title: "Đề số 4",
      summary: "Polyribosome, Ti plasmid, Cẩm tú cầu, Tự thụ phân li độc lập, Hoán vị ruồi giấm, PKU"
    },
    {
      id: 5,
      shortName: "Đề số 5",
      title: "Đề số 5",
      summary: "Phiên mã ngược, Hệ gene người, Tách chiết DNA, Chuột 9:3:4, Nhóm máu ABO, Mù màu"
    },
    {
      id: 6,
      shortName: "Đề số 6",
      title: "Đề số 6",
      summary: "Cấu trúc NST 30 nm, Operon lac, Di truyền tế bào chất, Lai phân tích, Quần thể & Phả hệ PKU"
    }
  ],
  formulaSections: [
    {
      title: "1. Cơ chế di truyền ở cấp độ phân tử (DNA – RNA – Protein)",
      items: [
        "Tổng số nucleotide: <strong>N = 2A + 2G = 2(A + G)</strong> · Chiều dài: <strong>L = (N/2) × 3,4 Å</strong> (1 nm = 10 Å).",
        "Số liên kết hydrogen: <strong>H = 2A + 3G</strong>. Thay 1 cặp G–C bằng A–T làm giảm 1 liên kết H (chiều dài không đổi).",
        "Tái bản DNA k lần: tạo <strong>2<sup>k</sup></strong> phân tử DNA con; số nu môi trường cung cấp: <strong>A<sub>mt</sub> = A × (2<sup>k</sup> − 1)</strong>; số phân tử hoàn toàn mới (không còn mạch cũ) = <strong>2<sup>k</sup> − 2</strong>.",
        "Dịch mã trên mRNA có rN ribonucleotide: số bộ ba = <strong>rN / 3</strong>; số lượt tRNA cho 1 chuỗi = <strong>(rN / 3) − 1</strong>; số amino acid chuỗi hoàn chỉnh (đã cắt mở đầu) = <strong>(rN / 3) − 2</strong>.",
        "Codon mở đầu: <strong>5'AUG3'</strong> (mạch khuôn 3'TAC5'). Codon kết thúc: <strong>5'UAA3', 5'UAG3', 5'UGA3'</strong> (mạch khuôn 3'ATT5', 3'ATC5', 3'ACT5')."
      ]
    },
    {
      title: "2. Nhiễm sắc thể & Đột biến NST",
      items: [
        "Cấu trúc siêu hiển vi (SGK mới): <strong>Sợi cơ bản = 10 nm</strong> → <strong>Sợi nhiễm sắc = 30 nm</strong> → <strong>Vùng xếp cuộn = 300 nm</strong> → <strong>Chromatid = 700 nm</strong>.",
        "Đột biến lệch bội: thể một nhiễm <strong>(2n − 1)</strong>, thể ba nhiễm <strong>(2n + 1)</strong> (hội chứng Down: 3 NST số 21 → 47 NST). Số loại thể ba khác nhau tối đa = <strong>n</strong>.",
        "Đột biến tự đa bội: tăng nguyên lần bộ đơn bội (&gt; 2n): đa bội lẻ (3n, 5n...) thường không hạt; đa bội chẵn (4n, 6n...)."
      ]
    },
    {
      title: "3. Quy luật di truyền, Hoán vị gene & Tương tác",
      items: [
        "Tương tác bổ sung: <strong>9:7</strong> (A-B- một KH; còn lại KH kia), <strong>9:6:1</strong> (bí ngô dẹt : tròn : dài), <strong>9:3:4</strong> (át chế lặn).",
        "Tương tác cộng gộp (n cặp dị hợp × n cặp dị hợp): tỉ lệ con mang đúng k allele trội = <strong>C(2n, k) / 4<sup>n</sup></strong>.",
        "Hoán vị gene tần số <strong>f</strong> (f ≤ 50%): mỗi loại giao tử hoán vị = <strong>f / 2</strong>; mỗi loại giao tử liên kết = <strong>(1 − f) / 2</strong>. Khoảng cách bản đồ: <strong>1 cM = 1% hoán vị</strong>.",
        "Ruồi giấm: hoán vị gene chỉ xảy ra ở <strong>giới cái</strong>, giới đực liên kết hoàn toàn."
      ]
    },
    {
      title: "4. Di truyền quần thể & Phả hệ người",
      items: [
        "Tự thụ phấn (P: xAA : yAa : zaa) sau n thế hệ: <strong>Aa = y / 2<sup>n</sup></strong>; <strong>AA = x + y(1 − 1/2<sup>n</sup>)/2</strong>; <strong>aa = z + y(1 − 1/2<sup>n</sup>)/2</strong>. Tần số allele không đổi.",
        "Cân bằng Hardy – Weinberg: <strong>p<sup>2</sup> AA + 2pq Aa + q<sup>2</sup> aa = 1</strong> (p + q = 1). Nếu loại bỏ hoàn toàn aa ở trạng thái có tỉ lệ (x AA : y Aa), tần số allele lặn ở nhóm sống sót là <strong>q' = q / (1 + q)</strong> → ngẫu phối sinh đời sau có <strong>aa = (q')<sup>2</sup></strong>.",
        "Nhóm máu ABO cân bằng: <strong>I<sup>O</sup>I<sup>O</sup> = r<sup>2</sup></strong>; <strong>Nhóm A + Nhóm O = (p + r)<sup>2</sup></strong>; <strong>Nhóm AB = 2pq</strong> (p + q + r = 1).",
        "Phả hệ: Bố mẹ bình thường sinh con bệnh → <strong>gene lặn</strong> (con gái bệnh → NST thường). Bố mẹ bị bệnh sinh con bình thường → <strong>gene trội</strong> (con gái bình thường → NST thường)."
      ]
    }
  ]
};
