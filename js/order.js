(function () {
  'use strict';

  const config = window.BASRENG_CONFIG;
  const form = document.getElementById('order-form');
  const button = document.getElementById('order-button');
  const statusElement = document.getElementById('order-status');

  if (!form || !config) {
    return;
  }

  form.addEventListener('submit', submitOrder);

  async function submitOrder(event) {
    event.preventDefault();

    if (button.disabled) {
      return;
    }

    const name = document.getElementById('order-name').value.trim();
    const address = document.getElementById('order-address').value.trim();
    const quantity = Number(document.getElementById('order-quantity').value);
    const note = document.getElementById('order-note').value.trim();

    if (!name || !address) {
      showStatus('Nama dan alamat pengiriman wajib diisi.', true);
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
      alamat: address,
      jumlah: quantity,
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
      openWhatsApp(name, address, quantity, note, whatsappWindow);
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

  function openWhatsApp(name, address, quantity, note, whatsappWindow) {
    const total = quantity * Number(config.PRODUCT_PRICE || 0);
    const message = [
      'Halo Admin ' + config.PRODUCT_NAME,
      '',
      'Saya ingin pesan:',
      'Nama: ' + name,
      'Alamat: ' + address,
      'Jumlah: ' + quantity + ' pak',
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
