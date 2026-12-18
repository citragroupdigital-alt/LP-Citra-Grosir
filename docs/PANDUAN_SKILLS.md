# Panduan Memanggil Skills di Project LP CGO

Project ini memiliki dua kumpulan skill yang bisa dipanggil kapan saja lewat chat:
1. **Engineering & Productivity Skills** ([.agents/skills/](file:///d:/Zakaria/LP%20CGO/.agents/skills)) — 39 skill dari `mattpocock/skills`, otomatis ditemukan Antigravity di scope workspace.
2. **Marketing, SEO, CRO & Ads Skills** ([Skill CGO/](file:///d:/Zakaria/LP%20CGO/Skill%20CGO)) — 13 skill spesialis landing page & kampanye Citra Grosir, terhubung dengan konteks produk di [.agents/product-marketing.md](file:///d:/Zakaria/LP%20CGO/.agents/product-marketing.md).

---

## 3 Cara Memanggil Skill di Chat

### 1. Sebutkan Nama Skill Secara Eksplisit *(Paling Akurat)*
Tulis langsung nama skill yang ingin dipakai dalam instruksi Anda:
- `"Gunakan skill tdd untuk membuat function handoff Netlify"`
- `"Review perubahan di folder netlify pakai skill code-review"`
- `"Pakai skill grill-me untuk menguji rencana Netlify Blobs ini"`
- `"Gunakan skill cro dan copywriting untuk audit section Hero"`

### 2. Gunakan Frasa Pemicu Alami
Antigravity membaca deskripsi tiap skill dan mengaktifkannya secara otomatis sesuai maksud prompt:
- `"red-green-refactor"` / `"test-first"` → `tdd`
- `"debug this"` / `"diagnose"` / `"cari penyebab error"` → `diagnosing-bugs`
- `"review since ..."` / `"review perubahan"` → `code-review`
- `"stress-test ide"` / `"grill me"` → `grill-me` / `grilling`
- `"audit SEO"` / `"AEO/GEO"` / `"schema JSON-LD"` → `seo-audit` / `ai-seo` / `schema`

### 3. Gunakan Slash Command *(Khusus yang Tersedia)*
- `/grill-me` — Wawancara interaktif untuk menguji keputusan desain/arsitektur sebelum eksekusi.

> **Catatan:** Skill `setup-matt-pocock-skills` diset `disable-model-invocation: true`, jadi tidak akan jalan otomatis kecuali Anda memintanya secara eksplisit. Jika ada skill yang baru ditambahkan saat sesi chat sedang berjalan, menyebut nama skill langsung (atau membuka chat baru) memastikan skill langsung terbaca.

---

## Daftar Skill Tersedia

### A. `.agents/skills/` (Engineering & Productivity — 39 Skill)
- **Engineering (20):** `ask-matt`, `code-review`, `codebase-design`, `diagnosing-bugs`, `domain-modeling`, `grill-with-docs`, `implement`, `implement-spec`, `improve-codebase-architecture`, `pr`, `prototype`, `research`, `retro`, `setup-matt-pocock-skills`, `tdd`, `to-spec`, `to-tickets`, `triage`, `wayfinder`, `wizard`
- **Productivity (7):** `grill-me`, `grilling`, `handoff`, `teach`, `to-questionnaire`, `wait-what`, `writing-for-agents`
- **Misc (3):** `git-guardrails-claude-code`, `migrate-to-shoehorn`, `scaffold-exercises`
- **In-progress / Eksperimental (9):** `claude-handoff`, `ea`, `loop-me`, `perfect-docs`, `setup-ts-deep-modules`, `software-factory`, `writing-beats`, `writing-fragments`, `writing-shape`

### B. `Skill CGO/` (Marketing, SEO & Ads — 13 Skill)
- `product-marketing`, `ads`, `ad-creative`, `copywriting`, `cro`, `analytics`, `attribution`, `seo-audit`, `schema`, `ai-seo`, `content-strategy`, `programmatic-seo`, `site-architecture`

---

## Prioritas Guardrail
Seluruh skill tunduk pada batasan utama di [AGENTS.md](file:///d:/Zakaria/LP%20CGO/AGENTS.md) (halaman target `/supplier-pakaian-dalam/`, zero auto-upload Google Ads, no public pricing/cart, no fabricated claims/testimonials/proofs, dan WA resmi `+62 812-3234-2785`).
