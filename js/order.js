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

  if (!form || !config) {
    return;
  }

  form.addEventListener('submit', submitOrder);
  productInput.addEventListener('change', updateProductOptions);
  findAddressButton.addEventListener('click', openAddressSearch);

  function updateProductOptions() {
    const product = productInput.value;
    optionInput.replaceChildren();

    const options = product === 'Basreng pedas asin daun jeruk'
      ? [
          ['Rp15.000 - 1 pak', 'Rp15.000 - 1 pak'],
          ['Rp30.000 - pak besar', 'Rp30.000 - pak besar']
        ]
      : product === 'Kerupuk warna-warni'
        ? [
            ['Rp20.000 - 1 pak', 'Rp20.000 - 1 pak'],
            ['Rp40.000 - 1 pak sedang', 'Rp40.000 - 1 pak sedang']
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
    crackerStateInput.value = '';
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
    const quantity = Number(document.getElementById('order-quantity').value);
    const flavorRequest = document.getElementById('order-flavor').value.trim();
    const note = document.getElementById('order-note').value.trim();

    if (!name || !address || !productInput.value || !optionInput.value) {
      showStatus('Nama, produk, pilihan, dan alamat pengiriman wajib diisi.', true);
      return;
    }

    if (productInput.value === 'Kerupuk warna-warni' && !crackerStateInput.value) {
      showStatus('Pilih kondisi kerupuk matang atau setengah matang.', true);
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      showStatus('Jumlah pesanan harus 1 sampai 100.', true);
      return;
    }

    button.disabled = true;
    button.textContent = 'Menyimpan...';
    clearStatus();
    const whatsappWindow = window.open('', '_blank');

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
      openWhatsApp(name, address, quantity, note, flavorRequest, whatsappWindow);
    } catch (error) {
      if (whatsappWindow) {
        whatsappWindow.close();
      }
      showStatus(error.message || 'Pesanan gagal disimpan.', true);
    } finally {
      button.disabled = false;
      button.textContent = 'Simpan & Pesan via WhatsApp';
    }
  }

  function openWhatsApp(name, address, quantity, note, flavorRequest, whatsappWindow) {
    const priceMap = {
      'Rp15.000 - 1 pak': 15000,
      'Rp30.000 - pak besar': 30000,
      'Rp20.000 - 1 pak': 20000,
      'Rp40.000 - 1 pak sedang': 40000
    };
    const unitPrice = priceMap[optionInput.value] || 0;
    const total = quantity * unitPrice;
    const crackerState = productInput.value === 'Kerupuk warna-warni'
      ? '\nKondisi: ' + crackerStateInput.value
      : '';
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

    if (!whatsappWindow) {
      showStatus('Pesanan tersimpan. Izinkan popup browser untuk membuka WhatsApp.', false);
      return;
    }

    whatsappWindow.opener = null;
    whatsappWindow.location.href =
      'https://wa.me/' + config.WHATSAPP_NUMBER + '?text=' + encodeURIComponent(message);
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
