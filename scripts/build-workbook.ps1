param(
    [string]$Destination = 'deliverables/CitraGrosir-Offline-Conversion-v1.xlsx'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$destPath = [IO.Path]::GetFullPath((Join-Path (Get-Location) $Destination))
[IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($destPath)) | Out-Null
if (Test-Path -LiteralPath $destPath) { Remove-Item -LiteralPath $destPath -Force }

function Escape-Xml([string]$s) {
    if ($null -eq $s) { return '' }
    return [System.Security.SecurityElement]::Escape($s)
}

function Col-Letter([int]$index) {
    $letter = ''
    $n = $index
    while ($n -gt 0) {
        $rem = ($n - 1) % 26
        $letter = [char](65 + $rem) + $letter
        $n = [math]::Floor(($n - 1) / 26)
    }
    return $letter
}

function Build-Cell([string]$addr, $val, [int]$style = 0, [bool]$isFormula = $false) {
    if ($isFormula) {
        return "<c r=`"$addr`" s=`"$style`"><f>$(Escape-Xml ([string]$val))</f></c>"
    }
    if ($val -is [int] -or $val -is [double] -or $val -is [decimal]) {
        $num = ([double]$val).ToString([System.Globalization.CultureInfo]::InvariantCulture)
        return "<c r=`"$addr`" s=`"$style`"><v>$num</v></c>"
    }
    $text = Escape-Xml ([string]$val)
    return "<c r=`"$addr`" s=`"$style`" t=`"inlineStr`"><is><t xml:space=`"preserve`">$text</t></is></c>"
}

function Build-SheetXml([double[]]$colWidths, [string[]]$rowsXml, [int]$freezeRow = 1) {
    $cols = '<cols>'
    for ($i = 0; $i -lt $colWidths.Length; $i++) {
        $idx = $i + 1
        $w = $colWidths[$i].ToString([System.Globalization.CultureInfo]::InvariantCulture)
        $cols += "<col min=`"$idx`" max=`"$idx`" width=`"$w`" customWidth=`"1`"/>"
    }
    $cols += '</cols>'

    $pane = ''
    if ($freezeRow -gt 0) {
        $topCell = "A$($freezeRow + 1)"
        $pane = "<sheetViews><sheetView workbookViewId=`"0`"><pane ySplit=`"$freezeRow`" topLeftCell=`"$topCell`" activePane=`"bottomLeft`" state=`"frozen`"/></sheetView></sheetViews>"
    } else {
        $pane = '<sheetViews><sheetView workbookViewId="0"/></sheetViews>'
    }

    $sb = [System.Text.StringBuilder]::new()
    [void]$sb.Append('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>')
    [void]$sb.Append('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">')
    [void]$sb.Append($pane)
    [void]$sb.Append($cols)
    [void]$sb.Append('<sheetData>')
    foreach ($r in $rowsXml) { [void]$sb.Append($r) }
    [void]$sb.Append('</sheetData></worksheet>')
    return $sb.ToString()
}

function Add-ZipText($zip, [string]$entryName, [string]$content) {
    $entry = $zip.CreateEntry($entryName, [IO.Compression.CompressionLevel]::Optimal)
    $stream = $entry.Open()
    $writer = [IO.StreamWriter]::new($stream, [Text.UTF8Encoding]::new($false))
    try { $writer.Write($content) } finally { $writer.Dispose(); $stream.Dispose() }
}

# Styles:
# 0 = default body
# 1 = header (Citra Red #BF1E2E fill, white bold)
# 2 = subheader / section band (Soft Red #FFF2F3 fill, dark red bold)
# 3 = bold label
# 4 = currency IDR (#,##0)
# 5 = percentage (0.0%)
# 6 = date (yyyy-mm-dd)
# 7 = time (hh:mm:ss)
# 8 = datetime (yyyy-mm-dd hh:mm:ss)
# 9 = wrapped body text
$stylesXml = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="5">
    <numFmt numFmtId="164" formatCode="#,##0"/>
    <numFmt numFmtId="165" formatCode="0.0%"/>
    <numFmt numFmtId="166" formatCode="yyyy-mm-dd"/>
    <numFmt numFmtId="167" formatCode="hh:mm:ss"/>
    <numFmt numFmtId="168" formatCode="yyyy-mm-dd hh:mm:ss"/>
  </numFmts>
  <fonts count="4">
    <font><sz val="10"/><color rgb="FF202124"/><name val="Arial"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>
    <font><b/><sz val="10"/><color rgb="FF8F1723"/><name val="Arial"/></font>
    <font><b/><sz val="10"/><color rgb="FF202124"/><name val="Arial"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFBF1E2E"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFF2F3"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFE4E4E7"/></left>
      <right style="thin"><color rgb="FFE4E4E7"/></right>
      <top style="thin"><color rgb="FFE4E4E7"/></top>
      <bottom style="thin"><color rgb="FFE4E4E7"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="10">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="167" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="168" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
  </cellXfs>
</styleSheet>
'@

# Tab 1: Upload (16 cols A..P, 500 fail-closed template rows)
$uploadHeaders = @(
    'Siap Upload', 'Alasan / Status', 'Google Click ID', 'GBRAID', 'WBRAID',
    'Conversion Name', 'Conversion Time', 'Conversion Value', 'Conversion Currency',
    'Order ID', 'Tipe Pelanggan', '(bantu) Baris Klik WA', '(bantu) Click Observed At',
    '(bantu) Paid At', '(bantu) Status Duplikat', '(bantu) Order Key'
)
$uploadRows = [System.Collections.Generic.List[string]]::new()
$hCells = ''
for ($c = 0; $c -lt $uploadHeaders.Length; $c++) {
    $hCells += Build-Cell ("$(Col-Letter ($c + 1))1") $uploadHeaders[$c] 1
}
$uploadRows.Add("<row r=`"1`" ht=`"26`" customHeight=`"1`">$hCells</row>")
for ($n = 2; $n -le 500; $n++) {
    $cA = Build-Cell "A$n" ('IF(COUNTA(Closing!A{0}:G{0},Closing!J{0}:K{0})=0,"","Tidak")' -f $n) 0 $true
    $cB = Build-Cell "B$n" ('IF(A{0}="","","Jalankan rekonsiliasi historis melalui Apps Script")' -f $n) 0 $true
    $uploadRows.Add("<row r=`"$n`">$cA$cB</row>")
}
$sheet1Xml = Build-SheetXml @(14,34,26,22,22,18,24,18,16,20,16,18,22,22,20,20) $uploadRows.ToArray() 1

# Tab 2: Closing (12 cols A..L, 500 rows)
$closingHeaders = @(
    'Kode Ref', 'Tanggal Bayar (WIB)', 'Jam Bayar (WIB)', 'Nilai Transaksi (IDR)',
    'Nama / Toko (Opsional)', 'Tipe Pelanggan', 'Catatan / Refund', 'Status Atribusi (Auto)',
    'Cek Duplikat (Auto)', 'Order ID (Unik)', 'Status Pembayaran', 'Status Validasi (Auto)'
)
$closingRows = [System.Collections.Generic.List[string]]::new()
$hCells = ''
for ($c = 0; $c -lt $closingHeaders.Length; $c++) {
    $hCells += Build-Cell ("$(Col-Letter ($c + 1))1") $closingHeaders[$c] 1
}
$closingRows.Add("<row r=`"1`" ht=`"26`" customHeight=`"1`">$hCells</row>")
for ($n = 2; $n -le 500; $n++) {
    $cB = "<c r=`"B$n`" s=`"6`"/>"
    $cC = "<c r=`"C$n`" s=`"7`"/>"
    $cD = "<c r=`"D$n`" s=`"4`"/>"
    $cL = Build-Cell "L$n" ('IF(COUNTA(A{0}:G{0},J{0}:K{0})=0,"","Menunggu rekonsiliasi")' -f $n) 0 $true
    $closingRows.Add("<row r=`"$n`">$cB$cC$cD$cL</row>")
}
$sheet2Xml = Build-SheetXml @(16,18,16,20,24,16,28,22,20,20,18,22) $closingRows.ToArray() 1

# Tab 3: Klik WA (8 cols A..H)
$klikHeaders = @(
    'Kode Ref', 'GCLID', 'GBRAID', 'WBRAID',
    'Waktu Klik / Handoff (WIB)', 'Landing Path', 'Konteks CTA', '(bantu) Lead ID'
)
$klikRows = [System.Collections.Generic.List[string]]::new()
$hCells = ''
for ($c = 0; $c -lt $klikHeaders.Length; $c++) {
    $hCells += Build-Cell ("$(Col-Letter ($c + 1))1") $klikHeaders[$c] 1
}
$klikRows.Add("<row r=`"1`" ht=`"26`" customHeight=`"1`">$hCells</row>")
$sheet3Xml = Build-SheetXml @(16,28,24,24,24,26,18,16) $klikRows.ToArray() 1

# Tab 4: Panduan (3 cols A..C)
$guideEntries = @(
    @('Bagian', 'Panduan Operasional Citra Grosir Offline Conversion', 'Keterangan', 1),
    @('1. Alur Data', 'Setiap klik tombol WhatsApp di /supplier-pakaian-dalam/ dicatat di WordPress. Tab Klik WA menyimpan 1 snapshot terbaru per Reference Code dan disinkronkan Apps Script tiap 15 menit.', 'Read-only bagi CS', 9),
    @('2. Format Kode', 'Format resmi Reference Code adalah CG-GA{YY}{NNNN} (contoh: CG-GA260001). Reuse hingga 24 jam dengan token browser yang sama; setiap handoff tetap event terpisah di DB WordPress.', 'Maks. 9.999 kode/tahun WIB', 9),
    @('3. Fallback WA', 'Jika API WordPress gagal atau pengunjung menolak consent opsional, tombol WhatsApp tetap terbuka ke +62 812-3234-2785 tanpa menghalangi prospek.', 'WA tidak pernah diblokir', 9),
    @('4. Input CS', 'Tim CS hanya mengisi tab Closing kolom A-G, J, dan K. Kolom H, I, L dihitung otomatis oleh Apps Script. Setiap transaksi LUNAS (Baru maupun Repeat) wajib memiliki Order ID unik.', 'CS pemilik kolom A:G, J:K', 9),
    @('5. Rekonsiliasi', 'Apps Script mencocokkan Click ID historis SEBELUM waktu pembayaran (as-of paid_at) melalui endpoint POST /wp-json/citra-handoff/v1/reconcile.', 'Cegah atribusi klik masa depan', 9),
    @('6. Keamanan Upload', 'Tab Upload adalah dataset persiapan, BUKAN upload otomatis ke Google Ads. Selama CG_IMPORT_RULES_VERIFIED = false, Siap Upload selalu Tidak. Perubahan di Closing otomatis memblokir kesiapan sampai rekonsiliasi ulang.', 'Zero auto-upload Google Ads', 9),
    @('7. Repeat Order', 'Pelanggan lama yang repeat order memakai Order ID baru tetap dihitung sebagai Purchase bisnis valid. Satu Reference Code boleh memiliki lebih dari satu Order ID.', 'Semua LUNAS valid dihitung', 9),
    @('8. Refund / Batal', 'Jangan menghapus baris transaksi tanpa jejak audit. Ubah Status Pembayaran (kolom K) menjadi REFUND atau BATAL dan tulis alasan pada kolom G (Catatan / Refund), lalu jalankan rekonsiliasi ulang.', 'Audit trail wajib terjaga', 9),
    @('9. Timezone', 'Spreadsheet wajib menggunakan Asia/Jakarta (+07:00). Kolom Tanggal Bayar dan Jam Bayar harus bertipe Date/Time valid (bukan teks mentah). Server WordPress menyimpan UTC.', 'WIB (+07:00) vs UTC', 9),
    @('10. Batas Scope', 'Klik WA bukan bukti chat terkirim dan bukan Purchase. Aktivasi Google Ads, konversi Qualified Lead terpisah, dan koneksi impor Google Ads dilakukan pada tahap terpisah dengan persetujuan eksplisit.', 'Release Candidate Guardrail', 9)
)
$guideRows = [System.Collections.Generic.List[string]]::new()
for ($i = 0; $i -lt $guideEntries.Length; $i++) {
    $r = $i + 1
    $e = $guideEntries[$i]
    $st = [int]$e[3]
    $stA = if ($r -eq 1) { 1 } else { 3 }
    $ht = if ($r -eq 1) { ' ht="26" customHeight="1"' } else { ' ht="42" customHeight="1"' }
    $guideRows.Add("<row r=`"$r`"$ht>$(Build-Cell "A$r" $e[0] $stA)$(Build-Cell "B$r" $e[1] $st)$(Build-Cell "C$r" $e[2] $st)</row>")
}
$sheet4Xml = Build-SheetXml @(22,86,32) $guideRows.ToArray() 1

# Tab 5: Ringkasan (Exact row layout 1..22 matching Code.gs C12 status write)
$summaryRows = [System.Collections.Generic.List[string]]::new()
$summaryRows.Add("<row r=`"1`" ht=`"26`" customHeight=`"1`">$(Build-Cell 'A1' 'Metrik' 1)$(Build-Cell 'B1' 'Nilai' 1)$(Build-Cell 'C1' 'Catatan' 1)</row>")
$summaryItems = @(
    @(2,  'Reference Code unik tersinkron', "COUNT('Klik WA'!H:H)", 'Satu baris per kode; bukan jumlah handoff atau chat. Riwayat event lengkap ada di WordPress.', 4, $true),
    @(3,  'Kode dengan snapshot Click ID', 'MAX(0,COUNTIF(''Klik WA''!B:B,"?*")+COUNTIFS(''Klik WA''!B:B,"",''Klik WA''!C:C,"?*")+COUNTIFS(''Klik WA''!B:B,"",''Klik WA''!C:C,"",''Klik WA''!D:D,"?*")-1)', 'Snapshot terbaru; atribusi Purchase diperiksa as-of waktu pembayaran.', 4, $true),
    @(4,  'Total Purchase bisnis (LUNAS valid)', 'COUNTIF(Closing!L:L,"Valid")', 'Semua LUNAS dengan Order ID unik, waktu valid, dan nilai positif. Baru/Repeat termasuk.', 4, $true),
    @(5,  'Closing belum lengkap / non-LUNAS', 'COUNTIF(Closing!L:L,"Belum lengkap")', 'Belum LUNAS, Refund/Batal, atau data pembayaran invalid; periksa Closing.', 4, $true),
    @(6,  'Purchase terlacak iklan (as-of bayar)', 'COUNTIFS(Closing!H:H,"Terlacak",Closing!L:L,"Valid")', 'Klik iklan diamati server sebelum pembayaran. Bukan bukti konversi diterima Google Ads.', 4, $true),
    @(7,  'Purchase non-iklan (tanpa Click ID)', 'COUNTIFS(Closing!H:H,"Non-iklan",Closing!L:L,"Valid")', 'Kode referensi ada, namun tanpa klik iklan eligible.', 4, $true),
    @(8,  'Purchase tanpa kode referensi', 'COUNTIFS(Closing!H:H,"Tanpa kode",Closing!L:L,"Valid")', 'Transaksi LUNAS tanpa kode tetap dihitung Purchase bisnis.', 4, $true),
    @(9,  'Purchase kode tidak ditemukan / expired', 'COUNTIFS(Closing!H:H,"Kode tidak ditemukan",Closing!L:L,"Valid")', 'Kode tidak cocok di database atau melewati retensi 180 hari.', 4, $true),
    @(10, 'Rasio atribusi iklan / Purchase valid', 'IFERROR(B6/B4,0)', 'Purchase cocok ke iklan dibagi semua Purchase bisnis valid.', 5, $true),
    @(11, 'Rasio Purchase terlacak / kode Click ID', 'IFERROR(B6/B3,0)', 'Indikator efisiensi awal; bukan metrik resmi Google Ads.', 5, $true),
    @(12, 'Status kesehatan atribusi & sync', 'IF(B4=0,"Belum ada Purchase",IF(B10>=Pengaturan!B6,"Periksa hasil rekonsiliasi","Perlu pemeriksaan atribusi"))', 'Belum ada sinkronisasi; jalankan diagnostics.', 0, $true),
    @(13, 'Segmentasi & Nilai Transaksi', '', '', 2, $false),
    @(14, 'Purchase pelanggan Baru', 'COUNTIFS(Closing!F:F,"Baru",Closing!L:L,"Valid")', 'Pelanggan transaksi pertama berstatus LUNAS valid.', 4, $true),
    @(15, 'Purchase pelanggan Repeat', 'COUNTIFS(Closing!F:F,"Repeat",Closing!L:L,"Valid")', 'Repeat order dengan Order ID unik tetap dihitung Purchase bisnis.', 4, $true),
    @(16, 'Total omzet Purchase valid (IDR)', 'SUMIF(Closing!L:L,"Valid",Closing!D:D)', 'Total nilai transaksi LUNAS valid dalam IDR.', 4, $true),
    @(17, 'Omzet Purchase terlacak iklan (IDR)', 'SUMIFS(Closing!D:D,Closing!H:H,"Terlacak",Closing!L:L,"Valid")', 'Nilai transaksi valid yang terhubung ke klik iklan.', 4, $true),
    @(18, 'Rata-rata nilai transaksi / AOV (IDR)', 'IFERROR(B16/B4,0)', 'Total omzet valid dibagi total Purchase valid.', 4, $true),
    @(19, 'Kesiapan Dataset Upload', '', '', 2, $false),
    @(20, 'Baris Siap Upload (Ya)', 'COUNTIF(Upload!A:A,"Ya")', 'Dataset persiapan; tidak otomatis dikirim ke Google Ads.', 4, $true),
    @(21, 'Baris belum siap upload (Tidak)', 'COUNTIF(Upload!A:A,"Tidak")', 'Periksa kolom Alasan / Status pada tab Upload.', 4, $true),
    @(22, 'Peringatan Order ID duplikat', 'COUNTIF(Closing!I:I,"Order ID duplikat")', 'Jangan menghapus pembayaran/refund tanpa jejak audit.', 4, $true)
)
foreach ($item in $summaryItems) {
    $r = $item[0]
    $label = $item[1]
    $expr = $item[2]
    $note = $item[3]
    $valStyle = [int]$item[4]
    $isForm = [bool]$item[5]
    if (-not $isForm) {
        $summaryRows.Add("<row r=`"$r`">$(Build-Cell "A$r" $label 2)$(Build-Cell "B$r" '' 2)$(Build-Cell "C$r" '' 2)</row>")
    } else {
        $summaryRows.Add("<row r=`"$r`">$(Build-Cell "A$r" $label 3)$(Build-Cell "B$r" $expr $valStyle $true)$(Build-Cell "C$r" $note 0)</row>")
    }
}
$sheet5Xml = Build-SheetXml @(40,24,68) $summaryRows.ToArray() 1

# Tab 6: Pengaturan (Exact cells B2..B8 matching Code.gs)
$settingsRows = [System.Collections.Generic.List[string]]::new()
$settingsRows.Add("<row r=`"1`" ht=`"26`" customHeight=`"1`">$(Build-Cell 'A1' 'Parameter' 1)$(Build-Cell 'B1' 'Nilai' 1)$(Build-Cell 'C1' 'Keterangan' 1)</row>")
$settingsEntries = @(
    @(2, 'Conversion Name', 'Purchase', 'Nama dataset persiapan; mapping conversion action Google Ads dikerjakan terpisah.', 0),
    @(3, 'Conversion Currency', 'IDR', 'Mata uang resmi wajib IDR.', 0),
    @(4, 'Timezone Offset', '+07:00', 'Zona waktu operasional Asia/Jakarta (WIB).', 0),
    @(5, 'Wajib Verifikasi Import Rules', 'Ya', 'CG_IMPORT_RULES_VERIFIED di Script Properties wajib false sebelum verifikasi Google Ads.', 0),
    @(6, 'Ambang Rasio Atribusi', 0.5, 'Ambang pemantauan internal tab Ringkasan (50%).', 5),
    @(7, 'Maks. Usia Click ID (Hari)', 90, '90 hanya contoh awal. CG_IMPORT_RULES_VERIFIED harus false sampai aturan impor Google Ads divalidasi.', 4),
    @(8, 'Conversion Window (Hari)', 90, '90 hanya contoh awal. Wajib validasi conversion window terpisah dari retensi database (180 hari).', 4)
)
foreach ($se in $settingsEntries) {
    $r = $se[0]
    $settingsRows.Add("<row r=`"$r`">$(Build-Cell "A$r" $se[1] 3)$(Build-Cell "B$r" $se[2] ([int]$se[4]))$(Build-Cell "C$r" $se[3] 0)</row>")
}
$sheet6Xml = Build-SheetXml @(32,20,76) $settingsRows.ToArray() 1

$contentTypesXml = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet5.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet6.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>
'@

$relsXml = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>
'@

$workbookXml = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Upload" sheetId="1" r:id="rId1"/>
    <sheet name="Closing" sheetId="2" r:id="rId2"/>
    <sheet name="Klik WA" sheetId="3" r:id="rId3"/>
    <sheet name="Panduan" sheetId="4" r:id="rId4"/>
    <sheet name="Ringkasan" sheetId="5" r:id="rId5"/>
    <sheet name="Pengaturan" sheetId="6" r:id="rId6"/>
  </sheets>
  <calcPr calcId="191029" fullCalcOnLoad="1" forceFullCalc="1"/>
</workbook>
'@

$workbookRelsXml = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/>
  <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet5.xml"/>
  <Relationship Id="rId6" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet6.xml"/>
  <Relationship Id="rId7" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>
'@

$zip = [IO.Compression.ZipFile]::Open($destPath, [IO.Compression.ZipArchiveMode]::Create)
try {
    Add-ZipText $zip '[Content_Types].xml' $contentTypesXml
    Add-ZipText $zip '_rels/.rels' $relsXml
    Add-ZipText $zip 'xl/workbook.xml' $workbookXml
    Add-ZipText $zip 'xl/_rels/workbook.xml.rels' $workbookRelsXml
    Add-ZipText $zip 'xl/styles.xml' $stylesXml
    Add-ZipText $zip 'xl/worksheets/sheet1.xml' $sheet1Xml
    Add-ZipText $zip 'xl/worksheets/sheet2.xml' $sheet2Xml
    Add-ZipText $zip 'xl/worksheets/sheet3.xml' $sheet3Xml
    Add-ZipText $zip 'xl/worksheets/sheet4.xml' $sheet4Xml
    Add-ZipText $zip 'xl/worksheets/sheet5.xml' $sheet5Xml
    Add-ZipText $zip 'xl/worksheets/sheet6.xml' $sheet6Xml
} finally {
    $zip.Dispose()
}

Write-Output "Workbook Citra Grosir 6-tab dibuat: $destPath"
