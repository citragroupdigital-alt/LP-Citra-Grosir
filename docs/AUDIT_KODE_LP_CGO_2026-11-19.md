# Audit kode LP CGO

**19 November 2026 · Plugin WordPress 1.0.0-rc1 · Metode Ponytail Audit**

LP `/supplier-pakaian-dalam/` mengarahkan calon reseller ke WhatsApp CS. WordPress mencatat klik dan menerbitkan kode referensi. Apps Script mencocokkan riwayat klik dengan pembayaran untuk menyiapkan data yang ditinjau tim sebelum impor manual.

**Keputusan rilis: tunda mode `active`.** Tiga prioritas pertama adalah menutup pencatatan saat prasyarat rilis gugur (#7), menghilangkan penyimpanan sementara secret asli (#8), dan memastikan status `Siap Upload` lama gugur saat sinkronisasi gagal (#9). Risiko yang ditemukan berkaitan dengan implementasi. Audit ini tidak menemukan bukti kebocoran aktual atau pengiriman otomatis ke Google Ads.

Audit mencakup plugin yang masuk ZIP, aset LP, Apps Script, workbook, skrip preview/pengemasan, dan tes proyek. Asumsi beban adalah satu instalasi WordPress, beberapa calon reseller bisa mengeklik CTA bersamaan, CS mengedit Closing, dan sinkronisasi berjalan setiap 15 menit. Volume trafik dan latensi hosting aktual belum tersedia. Nomor temuan dapat dipakai untuk menugaskan perbaikan.

## 1. Performance LP

| Komponen publik | Ukuran sumber | Interpretasi |
|---|---:|---|
| CSS landing | 30.421 byte | 5.858 byte pada percobaan gzip lokal |
| JavaScript landing | 19.695 byte | 5.518 byte pada percobaan gzip lokal |
| Empat font Poppins WOFF2 | 31.448 byte | Font lokal dengan `font-display: swap` |
| Logo PNG bawaan | 59.238 byte | Aset tunggal terbesar dalam bundel frontend |
| **Total empat kelompok** | **140.802 byte** | Belum termasuk HTML, foto WordPress, atau aset dari tema/plugin situs |

HTML buatan preview berukuran 66.019 byte pada mode staging dengan consent standalone. Angka tabel adalah ukuran berkas, bukan ukuran transfer yang dialami pengunjung. Template PHP sudah meminta prioritas tinggi untuk hero dan lazy loading untuk gambar kategori serta profil. Pengaruh foto hero terhadap LCP baru bisa dinilai dengan foto final.

### 1. Klik WhatsApp dapat kehilangan kode saat server masih memprosesnya — perlu diperbaiki

Semua handoff memakai satu kunci database per instalasi. Cleanup retensi memakai kunci yang sama. Database dapat menunggu 5 detik untuk kunci, sementara browser berhenti menunggu setelah 2,5 detik dan membuka WhatsApp tanpa kode. Jika antrean melewati batas browser, chat tetap terbuka tetapi event dapat tersimpan belakangan tanpa kode yang cocok di pesan CS. Ini adalah perbedaan batas waktu yang terbukti dari kode. Frekuensinya belum diukur.

**Perbaikan minimum.** Batasi waktu tunggu kunci di bawah anggaran CTA setelah menyisakan waktu jaringan dan query. Pecah cleanup menjadi batch pendek jika pengukuran menunjukkan cleanup menahan kunci. Pertahankan jaminan kode unik, reuse token, dan retry idempoten. Di staging, ukur waktu klik hingga URL WA tersedia serta cocokkan kode di pesan dengan hasil simpan server saat cleanup berjalan. [Kunci dan transaksi](../wordpress/citra-grosir/includes/store.php#L87) · [Cleanup](../wordpress/citra-grosir/includes/store.php#L309) · [Timeout CTA](../wordpress/citra-grosir/assets/landing.js#L279)

### 2. Header mengunduh logo 1.000 px untuk tampilan 42–50 px — optimasi terukur

Jika logo memakai aset bawaan, header selalu mengambil PNG 59.238 byte. Percobaan di memori menghasilkan PNG 150 × 150 px sebesar **6.219 byte**, dengan proporsi persegi yang sama. Selisihnya 53.019 byte, sekitar 89,5% dari ukuran logo sumber per pemuatan tanpa cache.

**Perbaikan minimum.** Sajikan turunan sampai 150 px untuk header melalui `srcset`, pertahankan file asli dan periksa ketajaman pada layar 3×. Penghematan ini berlaku untuk jalur logo bawaan. [Renderer header](../wordpress/citra-grosir/includes/presentation.php#L151) · [Ukuran desktop](../wordpress/citra-grosir/assets/landing.css#L315) · [Ukuran mobile](../wordpress/citra-grosir/assets/landing.css#L1558)

### 3. Satu render aktif mengulang pemeriksaan kelayakan rilis — prioritas rendah

Pemilihan template, pemasangan aset, dan pembuatan meta robots masing-masing memanggil pemeriksaan yang sama. Ketiganya memeriksa ulang halaman, kebijakan privasi, secret, dan sembilan slot media. Cache internal WordPress dapat mengurangi query, tetapi pekerjaan PHP tetap berulang dan besarnya pengaruh ke TTFB belum diukur.

**Perbaikan minimum.** Pakai satu hasil pemeriksaan per request untuk render publik. Form admin tetap perlu memvalidasi nilai baru sebelum disimpan. Hindari cache lintas request karena pencabutan secret atau penghapusan aset harus langsung berlaku. [Template dan aset](../wordpress/citra-grosir/includes/presentation.php#L19) · [Robots](../wordpress/citra-grosir/includes/seo.php#L79) · [Isi pemeriksaan](../wordpress/citra-grosir/includes/settings.php#L120)

## 2. Code overengineering

### 4. Preview memelihara landing page kedua sehingga QA bisa lulus saat plugin salah — perlu diperbaiki

`buildPreviewHtml()` merakit ulang halaman, metadata, dan aturan tampilan di Node. Tes browser membuka hasil itu. Contoh konkret ada di bukti transaksi. Preview menyembunyikan seluruh bagian saat mode aktif, sedangkan PHP langsung menampilkannya saat satu faktur diisi (#12). Hasil hijau untuk preview melewatkan perbedaan yang dilihat pengunjung WordPress.

**Perbaikan minimum.** Pertahankan server preview ringan, tetapi buat HTML pengujian dan unduhan preview dari hasil render template PHP dalam fixture WordPress. Uji kondisi nol, satu, dan tiga faktur pada template yang dikemas. Generator HTML Node yang paralel mencakup sekitar 435 baris sebelum memperhitungkan kode penggantinya. [Generator preview](../scripts/preview.cjs#L205) · [Tes mode aktif](../scripts/browser-check.cjs#L274) · [Template plugin](../wordpress/citra-grosir/templates/landing.php#L288)

### 5. Helper gambar menangani jalur yang tak dipakai template — bisa disederhanakan

Pemanggil `cgs_image()` hanya mengirim hero, about, dan kategori dengan prioritas `lcp` atau `lazy`. Satu-satunya gambar bundel yang terdaftar adalah logo, yang dirender oleh `cgs_brand()`. Modal mengatur `fetchpriority="low"` di template sendiri. Akibatnya, perubahan aturan gambar tampak harus disinkronkan pada cabang yang tak terjangkau dari LP.

**Perbaikan minimum.** Hapus cabang bundel dan prioritas `low` dari `cgs_image()`. Pertahankan prioritas pada gambar modal dan fallback staging yang memang dipakai. Potensi pengurangan langsung sekitar 11 baris dan nol dependensi. [Helper](../wordpress/citra-grosir/includes/presentation.php#L63) · [Peta bundel](../wordpress/citra-grosir/includes/settings.php#L45) · [Modal](../wordpress/citra-grosir/templates/landing.php#L470)

### 6. Satu perubahan lead menulis ulang seluruh registri Sheets — perlu diperbaiki saat volume tumbuh

`cgSync_()` membaca delapan kolom registri sebelum mengetahui apakah API mengembalikan perubahan. Jika hanya satu lead berubah pada registri 6.100 baris, skrip memformat ulang rentang dan mengirim **48.800 nilai** lewat `setValues()`. Beban ini terjadi di pekerjaan latar setiap 15 menit. Tes lokal memeriksa hasil data, sementara durasi dan kuota layanan Sheets asli belum terukur.

**Perbaikan minimum.** Ambil perubahan sebelum membaca registri. Jika kosong, langsung selesai. Untuk batch berisi perubahan, pertahankan pengecekan konflik ID/kode, lalu tulis hanya blok baris yang berubah atau ditambahkan. Cursor tetap maju setelah seluruh penulisan berhasil dan selesai di-`flush`. [Pembacaan dan penulisan](../apps-script/Code.gs#L195) · [Jadwal](../apps-script/Code.gs#L542)

## 3. Security, privasi, dan integritas data

### 7. Endpoint publik tetap menerbitkan kode setelah prasyarat rilis gugur — wajib sebelum aktif

Jika admin mencabut satu-satunya sync secret setelah aktivasi, pemeriksaan halaman menghasilkan 503. Endpoint publik memeriksa mode, HTTPS, origin, tipe konten, ukuran, dan batas permintaan, tetapi melewatkan status kelayakan rilis. Tab yang sudah terbuka masih dapat mencatat event ketika halaman baru sudah ditutup.

**Perbaikan minimum.** Terapkan pemeriksaan kelayakan aktif yang sama sebelum penulisan handoff publik. Uji bahwa sesudah pencabutan, endpoint menjawab 503, jumlah event tetap, dan CTA pada tab lama memakai fallback WA resmi. [Izin endpoint](../wordpress/citra-grosir/includes/api.php#L4) · [Penulisan handoff](../wordpress/citra-grosir/includes/api.php#L48) · [Pemeriksaan halaman](../wordpress/citra-grosir/includes/presentation.php#L19) · [Kontrak PRD](../PRD-CitraGrosir-Supplier-Landing-WA-Handoff-v0.2.md#L255)

### 8. Secret asli masuk ke transient WordPress selama 120 detik — wajib sebelum memakai kredensial produksi

Plugin membuat hash dengan benar, tetapi handler generate/rotate juga menaruh nilai asli pada transient agar bisa ditampilkan setelah redirect. Tergantung instalasi, transient disimpan di database atau object cache. Salinan penyimpanan selama interval tersebut dapat memuat bearer yang masih berlaku sesudah transient kedaluwarsa. Tes saat ini hanya memeriksa opsi hash.

**Perbaikan minimum.** Tampilkan secret satu kali langsung pada respons POST admin dengan header `no-store` dan simpan hanya verifier. Pertahankan pemeriksaan hak admin, nonce, rotasi, serta revoke. Verifikasi jalur handler lengkap, termasuk penyimpanan sementara. [Generate dan transient](../wordpress/citra-grosir/includes/settings.php#L218) · [Pembacaan transient](../wordpress/citra-grosir/includes/settings.php#L262) · [Cakupan tes](../tests/domain.php#L35)

### 9. Gagal sinkron sebelum rekonsiliasi membiarkan status “Siap Upload” lama — wajib sebelum penggunaan workbook operasional

Pada run sesudah sebuah order mendapat status `Ya`, kesalahan API di `cgSync_()` menghentikan proses sebelum `cgReconcile_()` mengosongkan hasil terdahulu. Uji lokal dengan kegagalan sinkronisasi simulasi menunjukkan handler hanya memperbarui properti error dan tab Ringkasan. Formula hasil sebelumnya dapat tetap menampilkan `Ya` sampai kedaluwarsa, hingga sekitar satu hari sejak run sukses. Operator yang membaca tab Upload dapat mengambil data usang untuk impor manual.

**Perbaikan minimum.** Setelah workbook yang benar berhasil dibuka, batalkan status siap lama dan lakukan `flush` sebelum panggilan API pertama. Aktifkan kembali hanya setelah rekonsiliasi lengkap. Uji urutan sukses → API gagal → pemulihan dengan satu baris yang awalnya `Ya`. [Urutan pekerjaan](../apps-script/Code.gs#L477) · [Pembatalan hasil saat ini](../apps-script/Code.gs#L373) · [Formula masa berlaku](../apps-script/Code.gs#L339)

### 10. Retensi 180 hari dapat terlewati meski mode aktif lolos — wajib sebelum menyimpan data pengunjung

`cleanup_enabled` bernilai awal 0. Admin dapat menyetujui privasi dan mengaktifkan LP tanpa menyalakan cleanup. Dalam konfigurasi itu cron hanya membersihkan pembatas permintaan. Event berisi click ID dan tautan token pada referensi bisa bertahan melewati masa simpan yang disetujui.

**Perbaikan minimum.** Wajibkan cleanup aktif ketika form menyimpan mode aktif setelah review privasi. Pertahankan default awal. Verifikasi eksekusi cron menggunakan data bertanggal lewat batas retensi dan pastikan nomor urut tahunan tetap terjaga. [Opsi dan kelayakan rilis](../wordpress/citra-grosir/includes/settings.php#L120) · [Kondisi cleanup](../wordpress/citra-grosir/includes/store.php#L300) · [Batas retensi PRD](../PRD-CitraGrosir-Supplier-Landing-WA-Handoff-v0.2.md#L269)

### 11. Server tidak menghormati mode consent yang dinonaktifkan — wajib sebelum uji atribusi dengan data nyata

Frontend menghitung mode consent efektif. Validator REST hanya memeriksa `privacy_reviewed` dan flag pada permintaan. Contohnya, jika admin berpindah ke staging dengan consent `disabled` dan versi kebijakan tetap sama, tab admin lama dapat mengirim persetujuan terdahulu beserta click ID. Validator masih meneruskannya ke penyimpanan.

**Perbaikan minimum.** Jadikan mode efektif di server sebagai syarat tambahan untuk penyimpanan token dan click ID. Uji kombinasi `privacy_reviewed=1`, mode `disabled`, dan persetujuan terdahulu. Handoff tetap bisa berjalan dengan data atribusi kosong. [Mode efektif](../wordpress/citra-grosir/includes/presentation.php#L28) · [Validator](../wordpress/citra-grosir/includes/domain.php#L59) · [Penyimpanan event](../wordpress/citra-grosir/includes/store.php#L208)

### 12. Satu gambar cukup untuk memublikasikan bagian “Bukti Transaksi Grosir Nyata” — wajib sebelum menampilkan faktur

Mode aktif mengembalikan semua slot yang memiliki attachment gambar segera setelah satu tersedia. Label seperti “Contoh Dokumentasi 1” dan ringkasan contoh tetap dapat tampil. Status gambar hanya membuktikan tipe media. Gambar yang keliru dipilih juga dapat dibuka dalam ukuran penuh sebelum tiga faktur selesai ditinjau.

**Perbaikan minimum.** Publikasikan bagian ini setelah ketiga faktur tersensor dan keterangannya disetujui. Kosongkan nilai contoh untuk data publik dan kaitkan persetujuan dengan pilihan tiga attachment saat ini, sehingga penggantian faktur memerlukan tinjauan kembali. Uji 0/1/2/3 slot, keterangan contoh, dan penggantian sesudah persetujuan. [Pemilihan faktur](../wordpress/citra-grosir/includes/proofs.php#L34) · [Keputusan tampil](../wordpress/citra-grosir/includes/proofs.php#L53) · [URL gambar penuh](../wordpress/citra-grosir/templates/landing.php#L334)

### 13. Salah ketik nomor CS dapat mengalihkan seluruh katalog ke penerima lain — wajib sebelum aktif

Form menyimpan nomor berformat Indonesia apa pun yang lolos pola. Pemeriksaan rilis dan pembentukan URL memakai pola yang sama. Browser mencocokkan hasil API dengan nomor fallback yang berasal dari konfigurasi itu juga. Satu digit keliru tetap dapat lolos ketiganya, sehingga calon reseller mengirim pesan dan kode referensi ke nomor lain.

**Perbaikan minimum.** Gunakan satu nilai resmi `6281232342785` untuk validasi rilis dan pembentukan URL. Tampilkan nomor sebagai informasi di admin selama kontrak pemilik menetapkan satu penerima. Uji konfigurasi lama dengan nomor berformat sah tetapi berbeda. [Pengaturan admin](../wordpress/citra-grosir/includes/settings.php#L184) · [URL WA](../wordpress/citra-grosir/includes/domain.php#L102) · [Validasi browser](../wordpress/citra-grosir/assets/landing.js#L300)

## Bukti eksekusi dan batas audit

| Pemeriksaan | Hasil |
|---|---|
| `node --test tests/apps-script.test.cjs tests/workbook.test.cjs` | **13/13 lulus** pada Node 24.18.1. Sepuluh tes memakai simulasi Apps Script dan tiga membaca workbook OpenXML. |
| Kegagalan sinkronisasi sebelum rekonsiliasi | Simulasi Node terpisah mengonfirmasi jalur error tidak menyentuh tab Upload (#9). Penghitungan formula oleh Google Sheets native masih perlu verifikasi. |
| Paket rilis | Build di direktori sementara berhasil, 21 berkas. Seluruh entri ZIP proyek cocok dengan sumber plugin berdasarkan SHA-256. SHA-256 ZIP proyek: `208bc2c51ab50d322fce68243866ec0c56d02caa92de8c21daa7ff29a9cbf9ea`. |
| Preview browser | Arsip QA proyek mencatat 8 pemeriksaan lulus di Chrome, termasuk lima lebar layar. Eksekusi ulang selama audit belum menghasilkan hasil baru yang lengkap. [Arsip pemeriksaan](../artifacts/browser-results.json) |
| WordPress, MySQL, dan trafik nyata | PHP, WP-CLI, dan MySQL tidak tersedia untuk menjalankan suite PHP/DB di lingkungan ini. P95 handoff, TTFB hosting, LCP/INP/CLS pengunjung, integrasi cache/CMP/Rank Math, dan Google Sheets native belum terverifikasi. |

Pada jalur yang dibaca, plugin mendaftarkan tiga endpoint dengan header `private, no-store`, dan Apps Script menggunakan API WordPress untuk sinkronisasi serta rekonsiliasi. Default plugin adalah `off`, consent adalah `disabled`, dan aturan impor hanya terverifikasi jika properti berisi `true`. Perlindungan ini perlu dipertahankan saat memperbaiki temuan di atas.
