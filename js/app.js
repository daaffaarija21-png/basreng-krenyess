(function () {
  'use strict';

  const config = window.BASRENG_CONFIG;
  const form = document.getElementById('review-form');
  const submitButton = document.getElementById('submit-button');
  const statusElement = document.getElementById('form-status');
  const summaryElement = document.getElementById('summary');
  const reviewsElement = document.getElementById('reviews');

  if (!config || !config.APPS_SCRIPT_URL) {
    showStatus('Konfigurasi website belum lengkap.', true);
    return;
  }

  form.addEventListener('submit', submitReview);
  form.querySelectorAll('.stars input').forEach(function(input) {
    input.addEventListener('change', updateStarSelection);
  });
  loadPublicData();

  async function submitReview(event) {
    event.preventDefault();

    if (submitButton.disabled) {
      return;
    }

    clearStatus();

    const ratings = {
      rasa: getSelectedRating('rating_rasa'),
      pelayanan: getSelectedRating('rating_pelayanan'),
      kualitas: getSelectedRating('rating_kualitas')
    };

    if (!ratings.rasa || !ratings.pelayanan || !ratings.kualitas) {
      showStatus('Lengkapi semua rating 1 sampai 5.', true);
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Mengirim...';

    const payload = {
      action: 'submit',
      name: document.getElementById('name').value,
      rating_rasa: ratings.rasa,
      rating_pelayanan: ratings.pelayanan,
      rating_kualitas: ratings.kualitas,
      kekurangan: document.getElementById('weakness').value,
      saran: document.getElementById('suggestion').value,
      website: document.getElementById('website').value
    };

    try {
      const result = await postJson(payload);
      if (!result.ok) {
        throw new Error(result.message || 'Ulasan gagal dikirim.');
      }

      showStatus(result.message || 'Terima kasih! Ulasanmu akan tampil setelah disetujui admin.', false);
      form.reset();
      await loadPublicData();
    } catch (error) {
      showStatus(error.message || 'Ulasan gagal dikirim. Coba lagi.', true);
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = 'Kirim Ulasan';
    }
  }

  function getSelectedRating(name) {
    const input = form.querySelector('input[name="' + name + '"]:checked');
    return input ? Number(input.value) : 0;
  }

  function updateStarSelection(event) {
    const stars = event.target.closest('.stars');
    const rating = Number(event.target.value);

    stars.querySelectorAll('label').forEach(function(label) {
      const labelInput = document.getElementById(label.htmlFor);
      label.classList.toggle('selected', Number(labelInput.value) <= rating);
    });
  }

  async function loadPublicData() {
    try {
      const response = await fetch(config.APPS_SCRIPT_URL + '?action=public');
      if (!response.ok) {
        throw new Error('Gagal mengambil data ulasan.');
      }

      const data = await response.json();
      if (!data.ok) {
        throw new Error(data.message || 'Gagal mengambil data ulasan.');
      }

      renderSummary(data.summary);
      renderReviews(data.reviews);
    } catch (error) {
      reviewsElement.replaceChildren(createEmptyState('Ulasan belum dapat dimuat. Coba muat ulang halaman.'));
    }
  }

  function renderSummary(summary) {
    const averages = summary && summary.averages ? summary.averages : {};
    const values = [
      summary && summary.total ? summary.total : 0,
      averages.rating_rasa || 0,
      averages.rating_pelayanan || 0,
      averages.rating_kualitas || 0
    ];

    summaryElement.replaceChildren();

    const labels = ['Jumlah ulasan', 'Rasa', 'Pelayanan', 'Kualitas'];
    values.forEach(function(value, index) {
      const card = document.createElement('div');
      const number = document.createElement('span');
      const label = document.createElement('span');

      card.className = 'summary-card';
      number.className = 'summary-number';
      label.className = 'summary-label';
      number.textContent = index === 0 ? String(value) : Number(value).toFixed(1);
      label.textContent = labels[index];

      card.append(number, label);
      summaryElement.appendChild(card);
    });
  }

  function renderReviews(reviews) {
    reviewsElement.replaceChildren();

    if (!reviews || reviews.length === 0) {
      reviewsElement.appendChild(createEmptyState('Belum ada ulasan yang disetujui.'));
      return;
    }

    reviews.forEach(function(review) {
      const card = document.createElement('article');
      const header = document.createElement('div');
      const identity = document.createElement('div');
      const name = document.createElement('p');
      const date = document.createElement('span');
      const ratings = document.createElement('div');

      card.className = 'review-card';
      header.className = 'review-header';
      identity.className = 'review-identity';
      name.className = 'review-name';
      date.className = 'review-date';
      ratings.className = 'review-ratings';

      name.textContent = review.nama || 'Anonim';
      date.textContent = formatDate(review.tanggal);
      identity.append(name, date);
      header.appendChild(identity);

      [
        ['Rasa', review.rating_rasa],
        ['Pelayanan', review.rating_pelayanan],
        ['Kualitas', review.rating_kualitas]
      ].forEach(function(item) {
        const chip = document.createElement('span');
        chip.className = 'rating-chip';
        chip.textContent = item[0] + ': ' + item[1] + '/5';
        ratings.appendChild(chip);
      });

      card.append(header, ratings);

      appendComment(card, review.kekurangan);
      appendComment(card, review.saran);

      if (review.balasan) {
        const reply = document.createElement('div');
        const label = document.createElement('strong');
        const replyText = document.createElement('p');
        reply.className = 'admin-reply';
        label.textContent = 'Balasan Admin';
        replyText.className = 'review-comment';
        replyText.textContent = review.balasan;
        reply.append(label, replyText);
        card.appendChild(reply);
      }

      reviewsElement.appendChild(card);
    });
  }

  function appendComment(container, text) {
    if (!text) {
      return;
    }

    const comment = document.createElement('p');
    comment.className = 'review-comment';
    comment.textContent = text;
    container.appendChild(comment);
  }

  function createEmptyState(text) {
    const element = document.createElement('div');
    element.className = 'empty-state';
    element.textContent = text;
    return element;
  }

  function formatDate(value) {
    if (!value) {
      return '';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(date);
  }

  function showStatus(message, isError) {
    statusElement.textContent = message;
    statusElement.className = 'form-status ' + (isError ? 'error' : 'success');
  }

  function clearStatus() {
    statusElement.textContent = '';
    statusElement.className = 'form-status';
  }

  async function postJson(payload) {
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

    return response.json();
  }
})();
