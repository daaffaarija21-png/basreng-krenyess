(function () {
  'use strict';

  const config = window.BASRENG_CONFIG;
  const form = document.getElementById('order-form');
  const button = document.getElementById('order-button');
  const statusElement = document.getElementById('order-status');
  const productInput = document.getElementById('order-product');
  const optionInput = document.getElementById('order-option');
  const crackerStateField = document.getElementById('cracker-state-field');
  const crackerStateInput = document.getElementById('order-cracker-state');
  const addressInput = document.getElementById('order-address');
  const findAddressButton = document.getElementById('find-address-button');
  const quantityInput = document.getElementById('order-quantity');
  const quantityMinus = document.getElementById('quantity-minus');
  const quantityPlus = document.getElementById('quantity-plus');
  const totalOutput = document.getElementById('order-total');
  const productCards = Array.from(document.querySelectorAll('.product-card'));

  if (!form || !config) {
    return;
  }

  form.addEventListener('submit', submitOrder);
  productInput.addEventListener('change', updateProductOptions);
  crackerStateInput.addEventListener('change', updateProductOptions);
  findAddressButton.addEventListener('click', openAddressSearch);
  quantityMinus.addEventListener('click', function() {
    quantityInput.value = Math.max(1, Number(quantityInput.value || 1) - 1);
    updateTotal();
  });
  quantityPlus.addEventListener('click', function() {
    quantityInput.value = Math.min(100, Number(quantityInput.value || 1) + 1);
    updateTotal();
  });
  quantityInput.addEventListener('input', updateTotal);
  optionInput.addEventListener('change', updateTotal);
  productCards.forEach(function(card) {
    card.addEventListener('click', function() {
      productInput.value = card.dataset.product;
      productInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });

  updateTotal();

  function updateProductOptions() {
    const product = productInput.value;
    optionInput.replaceChildren();

    const options = product === 'Basreng pedas asin daun jeruk'
      ? [
          ['Rp15.000 - 1 pak', 'Rp15.000 - 1 pak'],
          ['Rp30.000 - pak besar', 'Rp30.000 - pak besar']
        ]
      : product === 'Kerupuk warna-warni' && crackerStateInput.value === 'Bantet'
        ? [
            ['Rp25.000 - ukuran kecil', 'Rp25.000 - ukuran kecil'],
            ['Rp50.000 - ukuran besar', 'Rp50.000 - ukuran besar']
          ]
        : product === 'Kerupuk warna-warni' && crackerStateInput.value === 'Matang/melembung'
          ? [
              ['Rp15.000 - ukuran kecil', 'Rp15.000 - ukuran kecil'],
              ['Rp35.000 - ukuran besar', 'Rp35.000 - ukuran besar']
            ]
        : [];

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = options.length ? 'Pilih ukuran/harga' : 'Pilih produk dahulu';
    optionInput.appendChild(placeholder);

    options.forEach(function(item) {
      const option = document.createElement('option');
      option.value = item[0];
      option.textContent = item[1];
      option.appendChild(document.createTextNode(''));
      optionInput.appendChild(option);
    });

    const isCracker = product === 'Kerupuk warna-warni';
    crackerStateField.hidden = !isCracker;
    crackerStateInput.required = isCracker;
    if (!isCracker) {
      crackerStateInput.value = '';
    }
    productCards.forEach(function(card) {
      card.classList.toggle('active', card.dataset.product === product);
      card.setAttribute('aria-pressed', card.dataset.product === product ? 'true' : 'false');
    });
    updateTotal();
  }

  function updateTotal() {
    const priceMap = {
      'Rp15.000 - 1 pak': 15000,
      'Rp30.000 - pak besar': 30000,
      'Rp25.000 - ukuran kecil': 25000,
      'Rp50.000 - ukuran besar': 50000,
      'Rp15.000 - ukuran kecil': 15000,
      'Rp35.000 - ukuran besar': 35000
    };
    const quantity = Number(quantityInput.value || 1);
    const total = (priceMap[optionInput.value] || 0) * quantity;
    totalOutput.textContent = 'Rp' + total.toLocaleString('id-ID');
  }

  function openAddressSearch() {
    const query = addressInput.value.trim();
    const searchUrl = 'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(query || 'nama jalan atau nama tempat');
    window.open(searchUrl, '_blank', 'noopener,noreferrer');
  }

  async function submitOrder(event) {
    event.preventDefault();

    if (button.disabled) {
      return;
    }

    const name = document.getElementById('order-name').value.trim();
    const address = document.getElementById('order-address').value.trim();
    const quantity = Number(quantityInput.value);
    const flavorRequest = document.getElementById('order-flavor').value.trim();
    const note = document.getElementById('order-note').value.trim();

    if (!name || !address || !productInput.value || !optionInput.value) {
      showStatus('Nama, produk, pilihan, dan alamat pengiriman wajib diisi.', true);
      if (window.BasrengPopup) {
        window.BasrengPopup.open({
          title: 'Data belum lengkap',
          type: 'ups',
          content: 'Isi nama, produk, pilihan, dan alamat pengiriman dulu ya.',
          actions: [{ label: 'Oke, saya lengkapi', primary: true }]
        });
      }
      return;
    }

    if (productInput.value === 'Kerupuk warna-warni' && !crackerStateInput.value) {
      showStatus('Pilih tipe kerupuk bantet atau matang/melembung.', true);
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      showStatus('Jumlah pesanan harus 1 sampai 100.', true);
      return;
    }

    button.disabled = true;
    button.textContent = 'Menyimpan...';
    clearStatus();
    const payload = {
      action: 'submitOrder',
      nama: name,
      produk: productInput.value,
      pilihan: optionInput.value,
      kondisi: crackerStateInput.value,
      alamat: address,
      jumlah: quantity,
      request_rasa: flavorRequest,
      catatan: note,
      website: document.getElementById('order-website').value
    };

    try {
      const response = await fetch(config.APPS_SCRIPT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error('Server tidak dapat dihubungi.');
      }

      const result = await response.json();
      if (!result.ok) {
        throw new Error(result.message || 'Pesanan gagal disimpan.');
      }

      showStatus(result.message, false);
      showOrderPopup(name, address, quantity, note, flavorRequest);
    } catch (error) {
      showStatus(error.message || 'Pesanan gagal disimpan.', true);
      if (window.BasrengPopup) {
        window.BasrengPopup.open({
          title: 'Ups, belum terkirim',
          type: 'ups',
          content: error.message || 'Pesanan gagal disimpan. Coba lagi.',
          actions: [{ label: 'Oke, saya cek lagi', primary: true }]
        });
      }
    } finally {
      button.disabled = false;
      button.textContent = 'Simpan & Pesan via WhatsApp';
    }
  }

  function showOrderPopup(name, address, quantity, note, flavorRequest) {
    const priceMap = {
      'Rp15.000 - 1 pak': 15000,
      'Rp30.000 - pak besar': 30000,
      'Rp25.000 - ukuran kecil': 25000,
      'Rp50.000 - ukuran besar': 50000,
      'Rp15.000 - ukuran kecil': 15000,
      'Rp35.000 - ukuran besar': 35000
    };
    const unitPrice = priceMap[optionInput.value] || 0;
    const total = quantity * unitPrice;
    const crackerState = productInput.value === 'Kerupuk warna-warni'
      ? '\nTipe: ' + crackerStateInput.value
      : '';
    const summary = document.createElement('div');
    summary.className = 'popup-summary';
    [
      'Produk: ' + productInput.value,
      'Pilihan: ' + optionInput.value + (crackerState ? ' - ' + crackerStateInput.value : ''),
      'Jumlah: ' + quantity + ' pak',
      'Alamat: ' + address,
      'Permintaan rasa: ' + (flavorRequest || '-'),
      'Catatan: ' + (note || '-'),
      'Estimasi total: Rp' + total.toLocaleString('id-ID')
    ].forEach(function(text) {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      summary.appendChild(paragraph);
    });

    const message = [
      'Halo Admin ' + config.PRODUCT_NAME,
      '',
      'Saya ingin pesan:',
      'Nama: ' + name,
      'Produk: ' + productInput.value,
      'Pilihan: ' + optionInput.value + crackerState,
      'Alamat: ' + address,
      'Jumlah: ' + quantity + ' pak',
      'Permintaan rasa: ' + (flavorRequest || '-'),
      'Catatan: ' + (note || '-'),
      'Estimasi total: Rp' + total.toLocaleString('id-ID'),
      '',
      'Mohon konfirmasi ketersediaan dan ongkir.'
    ].join('\n');

    window.BasrengPopup.open({
      title: 'Pesanan tersimpan!',
      type: 'senang',
      content: summary,
      actions: [{
        label: 'Lanjut ke WhatsApp',
        primary: true,
        onClick: function() {
          window.open(
            'https://wa.me/' + config.WHATSAPP_NUMBER + '?text=' + encodeURIComponent(message),
            '_blank',
            'noopener,noreferrer'
          );
        }
      }]
    });
  }

  function showStatus(message, isError) {
    statusElement.textContent = message;
    statusElement.className = 'form-status ' + (isError ? 'error' : 'success');
  }

  function clearStatus() {
    statusElement.textContent = '';
    statusElement.className = 'form-status';
  }
})();
