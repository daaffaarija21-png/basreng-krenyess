# Basreng Krenyess

Website ulasan dan pemesanan untuk **Basreng Krenyess**. Website pembeli, halaman admin, backend Google Apps Script, dan QR code menggunakan teknologi gratis.

## Struktur folder

```text
Basreng_py/
├── index.html
├── admin.html
├── qr.html
├── config.js
├── README.md
├── css/
│   └── style.css
├── images/
│   └── basreng-placeholder.svg
├── js/
│   ├── app.js
│   ├── order.js
│   ├── admin.js
│   └── qr.js
└── apps-script/
    └── Code.gs
```

## 1. Pasang Google Apps Script

1. Buat Google Spreadsheet baru.
2. Buka **Ekstensi → Apps Script**.
3. Hapus isi editor bawaan.
4. Salin seluruh isi `apps-script/Code.gs`, lalu tempel ke editor Apps Script.
5. Simpan project.
6. Jalankan fungsi `setup()` sekali.
7. Berikan izin Google yang diminta.
8. Pastikan Spreadsheet memiliki sheet:
   - `Ulasan`
   - `Pesanan`

### Atur password admin

1. Di Apps Script, buka **Project Settings**.
2. Buka bagian **Script Properties**.
3. Tambahkan property:
   - Nama: `ADMIN_PASSWORD`
   - Value: password baru pilihan Anda
4. Simpan.

Jangan menulis password di `config.js`, `index.html`, atau `admin.html`.

### Deploy Web App

1. Klik **Deploy → New deployment**.
2. Pilih **Web app**.
3. Isi:
   - Execute as: `Me`
   - Who has access: `Anyone`
4. Klik **Deploy**.
5. Salin URL Web App.

Jika kode diperbarui:

1. Buka **Deploy → Manage deployments**.
2. Edit deployment aktif.
3. Pilih **New version**.
4. Klik **Deploy**.

## 2. Isi konfigurasi

Ubah `config.js`:

```js
window.BASRENG_CONFIG = {
  APPS_SCRIPT_URL: 'URL_WEB_APP_APPS_SCRIPT',
  WEBSITE_URL: 'URL_WEBSITE_GITHUB_PAGES',
  WHATSAPP_NUMBER: '6281933486239',
  PRODUCT_NAME: 'Basreng Krenyess',
  PRODUCT_PRICE: 15000
};
```

- `APPS_SCRIPT_URL`: URL Web App Apps Script.
- `WEBSITE_URL`: URL website setelah aktif di GitHub Pages.
- `WHATSAPP_NUMBER`: nomor admin tanpa tanda `+`.
- `PRODUCT_PRICE`: harga satu pak dalam angka.

## Pilihan produk dan pesanan

Form pesanan saat ini menyediakan:

- Basreng pedas asin daun jeruk:
  - Rp15.000 untuk 1 pak.
  - Rp30.000 untuk pak besar.
- Kerupuk warna-warni:
  - Rp20.000 untuk 1 pak.
  - Rp40.000 untuk 1 pak sedang.
  - Pilihan kondisi matang atau setengah matang.
- Permintaan rasa untuk basreng dan kerupuk, misalnya "pedas banget" atau "biasa".
- Tombol pencarian Google Maps untuk mencari nama jalan atau nama tempat. Setelah menemukan alamat, salin dan tempel ke kolom alamat.

Setelah mengubah Apps Script, jalankan `setup()` sekali lagi agar header sheet `Pesanan` diperbarui. Pesanan lama tetap dipindahkan ke struktur baru secara otomatis.

## 3. Ganti foto dan harga

### Ganti foto

Ganti file `images/basreng-placeholder.svg` dengan foto asli, atau ubah nama file pada `index.html`:

```html
<img src="images/nama-foto-baru.jpg" alt="Foto Basreng Krenyess">
```

Gunakan foto persegi atau rasio mendekati 4:3 agar hasilnya rapi.

### Ganti harga

Ubah harga di:

1. `index.html`, pada teks `Rp15.000`.
2. `config.js`, pada `PRODUCT_PRICE`.
3. Footer `index.html` jika ingin menampilkan harga di sana.

## 4. Hosting gratis melalui GitHub Pages

GitHub Pages dipilih karena paling mudah untuk HTML, CSS, dan JavaScript murni.

1. Buat akun GitHub gratis.
2. Buat repository baru, misalnya `basreng-krenyess`.
3. Upload seluruh isi folder `Basreng_py`.
4. Buka repository, lalu pilih **Settings → Pages**.
5. Pada **Build and deployment**:
   - Source: `Deploy from a branch`
   - Branch: `main`
   - Folder: `/ (root)`
6. Klik **Save**.
7. Tunggu beberapa menit, lalu buka URL yang diberikan GitHub.

URL biasanya berbentuk:

```text
https://nama-pengguna.github.io/basreng-krenyess/
```

Setelah website aktif, masukkan URL tersebut ke `WEBSITE_URL` di `config.js`, lalu upload ulang file `config.js`.

## 5. Halaman admin

Buka:

```text
https://nama-pengguna.github.io/basreng-krenyess/admin.html
```

Masukkan password dari Script Properties. Admin dapat:

- menyetujui atau menyembunyikan ulasan;
- menghapus ulasan;
- memberi atau mengedit balasan;
- melihat ulasan yang belum dibalas;
- mengubah status pesanan.

## 6. QR code

1. Setelah website aktif, buka `qr.html`.
2. Masukkan URL website.
3. Klik **Buat QR Code**.
4. Klik **Unduh PNG Tinggi** untuk file resolusi 1200 × 1200.
5. Klik **Cetak Stiker** untuk versi siap cetak.

QR berwarna hitam di latar putih agar mudah dipindai. Sebelum dicetak:

- pindai QR menggunakan HP;
- pastikan QR membuka halaman website;
- jangan mengecilkan QR di bawah sekitar 3 cm.

## 7. Keamanan dan privasi

- Password admin hanya ada di Script Properties.
- Semua aksi admin diperiksa oleh Apps Script.
- Pembeli hanya menerima ulasan berstatus `Disetujui`.
- Teks pengguna ditampilkan melalui `textContent`.
- Input teks dibatasi dan dicegah formula injection.
- Pengiriman memakai Content-Type `text/plain`.
- Data pesanan harus diperlakukan sebagai data pelanggan dan tidak dibagikan sembarangan.

## 8. Tes cepat

1. Buka website pembeli.
2. Kirim ulasan dengan semua rating.
3. Pastikan ulasan belum tampil sampai disetujui admin.
4. Login admin dan setujui ulasan.
5. Pastikan ulasan muncul di halaman pembeli.
6. Tambahkan pesanan dan cek sheet `Pesanan`.
7. Pastikan WhatsApp terbuka dengan pesan pesanan yang benar.
8. Ubah status pesanan di admin.
9. Buka `qr.html`, buat QR, unduh PNG, dan pindai hasilnya.
