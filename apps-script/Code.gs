const CONFIG = {
  SHEET_NAME: 'Ulasan',
  ORDER_SHEET_NAME: 'Pesanan',
  HEADERS: [
    'id',
    'tanggal',
    'nama',
    'rating_rasa',
    'rating_pelayanan',
    'rating_kualitas',
    'kekurangan',
    'saran',
    'status',
    'balasan',
    'tanggal_balasan'
  ],
  APPROVED_STATUS: 'Disetujui',
  PENDING_STATUS: 'Menunggu',
  HIDDEN_STATUS: 'Disembunyikan',
  ADMIN_PASSWORD_PROPERTY: 'ADMIN_PASSWORD',
  SESSION_CACHE_PREFIX: 'admin_session_',
  SESSION_DURATION_SECONDS: 7200,
  SUBMIT_COOLDOWN_SECONDS: 10,
  MAX_NAME_LENGTH: 60,
  MAX_COMMENT_LENGTH: 500,
  MAX_REPLY_LENGTH: 500,
  MAX_ADDRESS_LENGTH: 300,
  MAX_QUANTITY: 100,
  ORDER_HEADERS: [
    'id',
    'tanggal',
    'nama',
    'alamat',
    'jumlah',
    'catatan',
    'status',
    'produk',
    'pilihan',
    'kondisi',
    'request_rasa',
    'harga_estimasi'
  ],
  ORDER_PENDING_STATUS: 'Baru',
  ORDER_PROCESSING_STATUS: 'Diproses',
  ORDER_DONE_STATUS: 'Selesai',
  ORDER_CANCELLED_STATUS: 'Dibatalkan'
};

function setup() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(CONFIG.SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(CONFIG.SHEET_NAME);
  }

  const headerRange = sheet.getRange(1, 1, 1, CONFIG.HEADERS.length);
  headerRange.setValues([CONFIG.HEADERS]);
  headerRange.setFontWeight('bold');
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, CONFIG.HEADERS.length);

  const statusRange = sheet.getRange(2, 9, Math.max(sheet.getMaxRows() - 1, 1));
  statusRange.setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList([
        CONFIG.PENDING_STATUS,
        CONFIG.APPROVED_STATUS,
        CONFIG.HIDDEN_STATUS
      ], true)
      .build()
  );

  let orderSheet = spreadsheet.getSheetByName(CONFIG.ORDER_SHEET_NAME);
  if (!orderSheet) {
    orderSheet = spreadsheet.insertSheet(CONFIG.ORDER_SHEET_NAME);
  }

  migrateOldOrderRows(orderSheet);

  const orderHeaderRange = orderSheet.getRange(1, 1, 1, CONFIG.ORDER_HEADERS.length);
  orderHeaderRange.setValues([CONFIG.ORDER_HEADERS]);
  orderHeaderRange.setFontWeight('bold');
  orderSheet.setFrozenRows(1);
  orderSheet.autoResizeColumns(1, CONFIG.ORDER_HEADERS.length);

  const orderStatusRange = orderSheet.getRange(
    2,
    7,
    Math.max(orderSheet.getMaxRows() - 1, 1)
  );
  orderStatusRange.setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList([
        CONFIG.ORDER_PENDING_STATUS,
        CONFIG.ORDER_PROCESSING_STATUS,
        CONFIG.ORDER_DONE_STATUS,
        CONFIG.ORDER_CANCELLED_STATUS
      ], true)
      .build()
  );

  SpreadsheetApp.flush();
}

function migrateOldOrderRows(orderSheet) {
  const lastRow = orderSheet.getLastRow();
  if (lastRow < 2) {
    return;
  }

  const lastColumn = orderSheet.getLastColumn();
  const headerValues = orderSheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0];
  const isOriginalOrderSheet =
    lastColumn === 7 &&
    headerValues[0] === 'id' &&
    headerValues[1] === 'tanggal' &&
    headerValues[2] === 'nama' &&
    headerValues[3] === 'alamat' &&
    headerValues[4] === 'jumlah';

  const isCurrentOrderSheet =
    lastColumn === 11 &&
    headerValues[0] === 'id' &&
    headerValues[1] === 'tanggal' &&
    headerValues[2] === 'nama' &&
    headerValues[3] === 'produk' &&
    headerValues[4] === 'pilihan';

  if (!isOriginalOrderSheet && !isCurrentOrderSheet) {
    return;
  }

  const sourceColumnCount = isOriginalOrderSheet ? 7 : 11;
  const oldValues = orderSheet.getRange(2, 1, lastRow - 1, sourceColumnCount).getValues();
  const migratedValues = oldValues.map(function(row) {
    if (isOriginalOrderSheet) {
      return [
        row[0],
        row[1],
        row[2],
        row[3],
        row[4],
        row[5],
        row[6],
        '',
        '',
        '',
        '',
        ''
      ];
    }

    return [
      row[0],
      row[1],
      row[2],
      row[7],
      row[5],
      row[9],
      row[10],
      row[3],
      row[4],
      '',
      row[8],
      row[6]
    ];
  });

  orderSheet.getRange(2, 1, migratedValues.length, CONFIG.ORDER_HEADERS.length)
    .setValues(migratedValues);
}

function doGet(e) {
  const action = e && e.parameter ? e.parameter.action : '';

  if (action === 'public') {
    return jsonResponse(getPublicData());
  }

  return jsonResponse({
    ok: false,
    message: 'Aksi tidak dikenali.'
  });
}

function doPost(e) {
  try {
    const payload = parsePostPayload(e);
    const action = payload.action;

    if (action === 'submit') {
      return jsonResponse(submitReview(payload));
    }

    if (action === 'submitOrder') {
      return jsonResponse(submitOrder(payload));
    }

    if (action === 'adminLogin') {
      return jsonResponse(adminLogin(payload));
    }

    if (action === 'adminList') {
      requireAdmin(payload.token);
      return jsonResponse({
        ok: true,
        reviews: getAllReviews(),
        orders: getAllOrders()
      });
    }

    if (action === 'adminSetStatus') {
      requireAdmin(payload.token);
      return jsonResponse(setReviewStatus(payload.id, payload.status));
    }

    if (action === 'adminDelete') {
      requireAdmin(payload.token);
      return jsonResponse(deleteReview(payload.id));
    }

    if (action === 'adminReply') {
      requireAdmin(payload.token);
      return jsonResponse(replyToReview(payload));
    }

    if (action === 'adminSetOrderStatus') {
      requireAdmin(payload.token);
      return jsonResponse(setOrderStatus(payload.id, payload.status));
    }

    if (action === 'adminDeleteOrder') {
      requireAdmin(payload.token);
      return jsonResponse(deleteOrder(payload.id));
    }

    return jsonResponse({
      ok: false,
      message: 'Aksi tidak dikenali.'
    });
  } catch (error) {
    return jsonResponse({
      ok: false,
      message: error && error.message ? error.message : 'Terjadi kesalahan.'
    });
  }
}

function parsePostPayload(e) {
  if (!e || !e.postData || !e.postData.contents) {
    throw new Error('Data tidak ditemukan.');
  }

  return JSON.parse(e.postData.contents);
}

function submitReview(payload) {
  if (payload.website) {
    throw new Error('Pengiriman diblokir.');
  }

  const name = sanitizeText(payload.name, CONFIG.MAX_NAME_LENGTH, false);
  const weakness = sanitizeText(payload.kekurangan, CONFIG.MAX_COMMENT_LENGTH, true);
  const suggestion = sanitizeText(payload.saran, CONFIG.MAX_COMMENT_LENGTH, true);
  const ratings = [
    normalizeRating(payload.rating_rasa),
    normalizeRating(payload.rating_pelayanan),
    normalizeRating(payload.rating_kualitas)
  ];

  const fingerprint = Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      [
        name,
        ratings.join('|'),
        weakness,
        suggestion
      ].join('|')
    )
  );
  const cache = CacheService.getScriptCache();
  const cacheKey = 'submit_' + fingerprint;

  if (cache.get(cacheKey)) {
    throw new Error('Tunggu beberapa saat sebelum mengirim ulasan lagi.');
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('Server sedang sibuk. Silakan coba lagi.');
  }

  try {
    const sheet = getSheet();
    sheet.appendRow([
      Utilities.getUuid(),
      new Date(),
      toSheetText(name || 'Anonim'),
      ratings[0],
      ratings[1],
      ratings[2],
      toSheetText(weakness),
      toSheetText(suggestion),
      CONFIG.PENDING_STATUS,
      '',
      ''
    ]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  cache.put(cacheKey, '1', CONFIG.SUBMIT_COOLDOWN_SECONDS);

  return {
    ok: true,
    message: 'Terima kasih! Ulasanmu akan tampil setelah disetujui admin.'
  };
}

function submitOrder(payload) {
  if (payload.website) {
    throw new Error('Pengiriman diblokir.');
  }

  const name = sanitizeText(payload.nama, CONFIG.MAX_NAME_LENGTH, false);
  const address = sanitizeText(payload.alamat, CONFIG.MAX_ADDRESS_LENGTH, false);
  const product = String(payload.produk || '').trim();
  const option = String(payload.pilihan || '').trim();
  const flavorRequest = sanitizeText(payload.request_rasa, CONFIG.MAX_COMMENT_LENGTH, true);
  const note = sanitizeText(payload.catatan, CONFIG.MAX_COMMENT_LENGTH, true);
  const quantity = Number(payload.jumlah);

  if (!name || !address) {
    throw new Error('Nama dan alamat wajib diisi.');
  }

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > CONFIG.MAX_QUANTITY) {
    throw new Error('Jumlah pesanan harus berupa angka dari 1 sampai 100.');
  }

  const productPrices = {
    'Basreng pedas asin daun jeruk|Rp15.000 - 1 pak': 15000,
    'Basreng pedas asin daun jeruk|Rp30.000 - pak besar': 30000,
    'Kerupuk warna-warni|Rp25.000 - ukuran kecil': 25000,
    'Kerupuk warna-warni|Rp50.000 - ukuran besar': 50000,
    'Kerupuk warna-warni|Rp15.000 - ukuran kecil': 15000,
    'Kerupuk warna-warni|Rp35.000 - ukuran besar': 35000
  };
  const productKey = product + '|' + option;
  const unitPrice = productPrices[productKey];

  if (!unitPrice) {
    throw new Error('Pilihan produk tidak valid.');
  }

  const state = String(payload.kondisi || '').trim();
  if (product.indexOf('Kerupuk') === 0 && ['Bantet', 'Matang/melembung'].indexOf(state) === -1) {
    throw new Error('Pilih tipe kerupuk bantet atau matang/melembung.');
  }

  const crackerCombination = {
    'Bantet|Rp25.000 - ukuran kecil': true,
    'Bantet|Rp50.000 - ukuran besar': true,
    'Matang/melembung|Rp15.000 - ukuran kecil': true,
    'Matang/melembung|Rp35.000 - ukuran besar': true
  };

  if (product.indexOf('Kerupuk') === 0 && !crackerCombination[state + '|' + option]) {
    throw new Error('Tipe dan ukuran kerupuk tidak cocok.');
  }

  const estimatedPrice = unitPrice * quantity;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('Server sedang sibuk. Silakan coba lagi.');
  }

  try {
    const sheet = getOrderSheet();
    sheet.appendRow([
      Utilities.getUuid(),
      new Date(),
      toSheetText(name),
      toSheetText(address),
      quantity,
      toSheetText(note),
      CONFIG.ORDER_PENDING_STATUS,
      toSheetText(product),
      toSheetText(option),
      toSheetText(state),
      toSheetText(flavorRequest),
      estimatedPrice
    ]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  return {
    ok: true,
    message: 'Pesanan tersimpan. Lanjutkan konfirmasi melalui WhatsApp.'
  };
}

function getPublicData() {
  const rows = getRows();
  const approved = rows
    .filter(function(row) {
      return row.status === CONFIG.APPROVED_STATUS;
    })
    .sort(function(a, b) {
      return new Date(b.tanggal) - new Date(a.tanggal);
    });

  const categories = ['rating_rasa', 'rating_pelayanan', 'rating_kualitas'];
  const averages = {};

  categories.forEach(function(category) {
    const total = approved.reduce(function(sum, row) {
      return sum + Number(row[category] || 0);
    }, 0);
    averages[category] = approved.length ? total / approved.length : 0;
  });

  return {
    ok: true,
    reviews: approved.map(function(row) {
      return {
        id: row.id,
        tanggal: row.tanggal,
        nama: displaySheetText(row.nama),
        rating_rasa: row.rating_rasa,
        rating_pelayanan: row.rating_pelayanan,
        rating_kualitas: row.rating_kualitas,
        kekurangan: displaySheetText(row.kekurangan),
        saran: displaySheetText(row.saran),
        balasan: displaySheetText(row.balasan),
        tanggal_balasan: row.tanggal_balasan
      };
    }),
    summary: {
      total: approved.length,
      averages: averages
    }
  };
}

function adminLogin(payload) {
  const configuredPassword = PropertiesService.getScriptProperties()
    .getProperty(CONFIG.ADMIN_PASSWORD_PROPERTY);

  if (!configuredPassword) {
    throw new Error('Password admin belum diatur.');
  }

  if (String(payload.password || '') !== configuredPassword) {
    throw new Error('Password salah.');
  }

  const token = Utilities.getUuid();
  CacheService.getScriptCache().put(
    CONFIG.SESSION_CACHE_PREFIX + token,
    '1',
    CONFIG.SESSION_DURATION_SECONDS
  );

  return {
    ok: true,
    token: token
  };
}

function requireAdmin(token) {
  if (!token || !CacheService.getScriptCache().get(CONFIG.SESSION_CACHE_PREFIX + token)) {
    throw new Error('Sesi admin tidak valid. Silakan login lagi.');
  }
}

function getAllReviews() {
  return getRows().sort(function(a, b) {
    return new Date(b.tanggal) - new Date(a.tanggal);
  });
}

function getAllOrders() {
  const sheet = getOrderSheet();
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return [];
  }

  const values = sheet.getRange(2, 1, lastRow - 1, CONFIG.ORDER_HEADERS.length).getDisplayValues();

  return values
    .filter(function(row) {
      return row[0];
    })
    .map(function(row) {
      const item = {};
      CONFIG.ORDER_HEADERS.forEach(function(header, index) {
        item[header] = row[index];
      });
      return item;
    })
    .sort(function(a, b) {
      return new Date(b.tanggal) - new Date(a.tanggal);
    });
}

function setReviewStatus(id, status) {
  const allowedStatus = [
    CONFIG.PENDING_STATUS,
    CONFIG.APPROVED_STATUS,
    CONFIG.HIDDEN_STATUS
  ];

  if (!id || allowedStatus.indexOf(status) === -1) {
    throw new Error('Data status tidak valid.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const rowNumber = findReviewRow(id);
    const sheet = getSheet();
    sheet.getRange(rowNumber, 9).setValue(status);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  return {
    ok: true,
    message: 'Status ulasan berhasil diperbarui.'
  };
}

function deleteReview(id) {
  if (!id) {
    throw new Error('ID ulasan tidak valid.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const rowNumber = findReviewRow(id);
    getSheet().deleteRow(rowNumber);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  return {
    ok: true,
    message: 'Ulasan berhasil dihapus.'
  };
}

function setOrderStatus(id, status) {
  const allowedStatus = [
    CONFIG.ORDER_PENDING_STATUS,
    CONFIG.ORDER_PROCESSING_STATUS,
    CONFIG.ORDER_DONE_STATUS,
    CONFIG.ORDER_CANCELLED_STATUS
  ];

  if (!id || allowedStatus.indexOf(status) === -1) {
    throw new Error('Status pesanan tidak valid.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const rowNumber = findOrderRow(id);
    getOrderSheet().getRange(rowNumber, 7).setValue(status);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  return {
    ok: true,
    message: 'Status pesanan berhasil diperbarui.'
  };
}

function deleteOrder(id) {
  if (!id) {
    throw new Error('ID pesanan tidak valid.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const rowNumber = findOrderRow(id);
    getOrderSheet().deleteRow(rowNumber);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  return {
    ok: true,
    message: 'Pesanan berhasil dihapus.'
  };
}

function replyToReview(payload) {
  const reply = sanitizeText(payload.balasan, CONFIG.MAX_REPLY_LENGTH, true);
  if (!reply) {
    throw new Error('Balasan tidak boleh kosong.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const rowNumber = findReviewRow(payload.id);
    const sheet = getSheet();
    sheet.getRange(rowNumber, 10).setValue(toSheetText(reply));
    sheet.getRange(rowNumber, 11).setValue(new Date());
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  return {
    ok: true,
    message: 'Balasan berhasil disimpan.'
  };
}

function getSheet() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);

  if (!sheet) {
    throw new Error('Sheet Ulasan belum dibuat. Jalankan setup() dahulu.');
  }

  return sheet;
}

function getOrderSheet() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.ORDER_SHEET_NAME);

  if (!sheet) {
    throw new Error('Sheet Pesanan belum dibuat. Jalankan setup() dahulu.');
  }

  return sheet;
}

function getRows() {
  const sheet = getSheet();
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return [];
  }

  const values = sheet.getRange(2, 1, lastRow - 1, CONFIG.HEADERS.length).getDisplayValues();

  return values
    .filter(function(row) {
      return row[0];
    })
    .map(function(row) {
      const item = {};
      CONFIG.HEADERS.forEach(function(header, index) {
        item[header] = row[index];
      });
      return item;
    });
}

function findReviewRow(id) {
  const sheet = getSheet();
  const ids = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1)).getDisplayValues();

  for (let i = 0; i < ids.length; i++) {
    if (ids[i][0] === id) {
      return i + 2;
    }
  }

  throw new Error('Ulasan tidak ditemukan.');
}

function findOrderRow(id) {
  const sheet = getOrderSheet();
  const ids = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1)).getDisplayValues();

  for (let i = 0; i < ids.length; i++) {
    if (ids[i][0] === id) {
      return i + 2;
    }
  }

  throw new Error('Pesanan tidak ditemukan.');
}

function normalizeRating(value) {
  const rating = Number(value);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Rating harus berupa angka 1 sampai 5.');
  }
  return rating;
}

function sanitizeText(value, maxLength, allowEmpty) {
  let text = value === undefined || value === null ? '' : String(value);
  text = text.trim();

  if (!allowEmpty && !text) {
    return '';
  }

  if (!allowEmpty && text.length > maxLength) {
    throw new Error('Teks melebihi batas panjang.');
  }

  if (text.length > maxLength) {
    throw new Error('Teks melebihi batas panjang.');
  }

  return text;
}

function toSheetText(text) {
  if (!text) {
    return '';
  }

  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function displaySheetText(text) {
  if (typeof text !== 'string') {
    return text || '';
  }

  return text.charAt(0) === "'" ? text.substring(1) : text;
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
