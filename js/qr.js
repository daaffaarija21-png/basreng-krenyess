(function () {
  'use strict';

  const config = window.BASRENG_CONFIG || {};
  const urlInput = document.getElementById('website-url');
  const generateButton = document.getElementById('generate-button');
  const downloadButton = document.getElementById('download-button');
  const printButton = document.getElementById('print-button');
  const statusElement = document.getElementById('qr-status');
  const qrCanvas = document.getElementById('qr-canvas');
  const stickerCanvas = document.getElementById('sticker-qr');

  urlInput.value = config.WEBSITE_URL || '';
  generateButton.addEventListener('click', generate);
  downloadButton.addEventListener('click', downloadPng);
  printButton.addEventListener('click', function() {
    window.print();
  });

  if (urlInput.value) {
    generate();
  }

  function generate() {
    const url = urlInput.value.trim();

    if (!url) {
      showStatus('Masukkan URL website terlebih dahulu.', true);
      return;
    }

    try {
      new URL(url);
    } catch (error) {
      showStatus('Format URL tidak valid.', true);
      return;
    }

    const qr = new QRCode(document.createElement('div'), {
      text: url,
      width: 1200,
      height: 1200,
      colorDark: '#000000',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.H
    });

    const sourceCanvas = qr._el.querySelector('canvas');
    copyCanvas(sourceCanvas, qrCanvas);
    copyCanvas(sourceCanvas, stickerCanvas);
    downloadButton.disabled = false;
    printButton.disabled = false;
    showStatus('QR code berhasil dibuat.', false);
  }

  function copyCanvas(source, target) {
    target.width = 1200;
    target.height = 1200;
    const context = target.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, target.width, target.height);
    context.drawImage(source, 0, 0, target.width, target.height);
  }

  function downloadPng() {
    const link = document.createElement('a');
    link.download = 'qr-basreng-krenyess.png';
    link.href = qrCanvas.toDataURL('image/png');
    link.click();
  }

  function showStatus(message, isError) {
    statusElement.textContent = message;
    statusElement.className = 'form-status ' + (isError ? 'error' : 'success');
  }
})();
