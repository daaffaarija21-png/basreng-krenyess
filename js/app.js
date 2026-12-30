(function () {
  'use strict';

  const config = window.BASRENG_CONFIG;
  const form = document.getElementById('review-form');
  const submitButton = document.getElementById('submit-button');
  const statusElement = document.getElementById('form-status');
  const summaryElement = document.getElementById('summary');
  const reviewsElement = document.getElementById('reviews');
  const chatCount = document.getElementById('chat-count');
  const newReviewsButton = document.getElementById('new-reviews-button');
  let reviewMap = new Map();
  let knownReviewIds = new Set();
  let pollTimer = null;
  let isNearBottom = true;

  if (!config || !config.APPS_SCRIPT_URL) {
    showStatus('Konfigurasi website belum lengkap.', true);
    return;
  }

  form.addEventListener('submit', submitReview);
  form.querySelectorAll('.stars input').forEach(function(input) {
    input.addEventListener('change', updateStarSelection);
  });
  reviewsElement.addEventListener('scroll', updateScrollState);
  newReviewsButton.addEventListener('click', scrollToLatest);
  document.addEventListener('visibilitychange', handleVisibility);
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
      showPopup('Ups, data belum lengkap', 'ups', 'Lengkapi semua rating 1 sampai 5 ya.');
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
      showPopup(
        'Terima kasih!',
        'senang',
        'Ulasanmu sudah dikirim dan akan tampil setelah disetujui admin.'
      );
    } catch (error) {
      showStatus(error.message || 'Ulasan gagal dikirim. Coba lagi.', true);
      showPopup('Ups, ulasan gagal dikirim', 'ups', error.message || 'Coba kirim ulang ya.');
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
    const previouslyAtBottom = isNearBottom;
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
      mergeReviews(data.reviews || [], previouslyAtBottom);
    } catch (error) {
      renderLoadError();
    }
  }

  function mergeReviews(reviews, forceBottom) {
    const sorted = reviews.slice().sort(function(a, b) {
      return new Date(a.tanggal) - new Date(b.tanggal);
    });
    const newItems = sorted.filter(function(review) {
      return !knownReviewIds.has(review.id);
    });

    if (knownReviewIds.size === 0) {
      reviewsElement.replaceChildren();
    }

    if (sorted.length === 0) {
      reviewsElement.replaceChildren(createEmptyState('Belum ada ulasan yang disetujui.'));
      chatCount.textContent = 'Belum ada ulasan';
      startPolling();
      return;
    }

    newItems.forEach(function(review) {
      reviewMap.set(review.id, review);
      knownReviewIds.add(review.id);
      appendReviewBubble(review);
    });

    chatCount.textContent = sorted.length + ' ulasan disetujui';
    if (forceBottom || knownReviewIds.size === newItems.length) {
      scrollToLatest();
    } else if (newItems.length > 0) {
      newReviewsButton.hidden = false;
    }

    startPolling();
  }

  function appendReviewBubble(review) {
    const message = document.createElement('article');
    const avatar = document.createElement('div');
    const bubble = document.createElement('div');
    const meta = document.createElement('div');
    const name = document.createElement('strong');
    const date = document.createElement('span');
    const ratings = document.createElement('div');

    message.className = 'chat-message';
    avatar.className = 'chat-avatar';
    bubble.className = 'chat-bubble';
    meta.className = 'chat-meta';
    ratings.className = 'chat-ratings';

    avatar.textContent = (review.nama || 'A').charAt(0).toUpperCase();
    name.textContent = review.nama || 'Anonim';
    date.textContent = formatDate(review.tanggal);
    meta.append(name, date);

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

    bubble.append(meta, ratings);
    appendComment(bubble, review.kekurangan);
    appendComment(bubble, review.saran);
    message.append(avatar, bubble);
    reviewsElement.appendChild(message);

    if (review.balasan) {
      const replyMessage = document.createElement('article');
      const replyAvatar = document.createElement('div');
      const replyBubble = document.createElement('div');
      const replyMeta = document.createElement('div');
      const replyLabel = document.createElement('strong');
      const replyDate = document.createElement('span');
      const replyText = document.createElement('p');
      const avatarImage = document.createElement('img');
      const typing = document.createElement('span');

      replyMessage.className = 'chat-message admin';
      replyAvatar.className = 'chat-avatar';
      replyBubble.className = 'chat-bubble';
      replyMeta.className = 'chat-meta';
      avatarImage.src = 'images/maskot/maskot-avatar.svg';
      avatarImage.alt = 'Avatar admin';
      avatarImage.onerror = function() {
        avatarImage.src = 'images/basreng-placeholder.svg';
      };
      replyAvatar.appendChild(avatarImage);
      replyLabel.textContent = 'Balasan Admin';
      replyDate.textContent = formatDate(review.tanggal_balasan);
      replyText.textContent = review.balasan;
      replyMeta.append(replyLabel, replyDate);
      typing.className = 'typing-dots';
      typing.setAttribute('aria-label', 'Admin sedang mengetik');
      typing.innerHTML = '<i></i><i></i><i></i>';
      replyBubble.append(replyMeta, typing);
      replyMessage.append(replyAvatar, replyBubble);
      replyMessage.style.animationDelay = '160ms';
      reviewsElement.appendChild(replyMessage);
      window.setTimeout(function() {
        typing.remove();
        replyBubble.appendChild(replyText);
        replyText.textContent = review.balasan;
        scrollToLatest();
      }, 900);
    }
  }

  function scrollToLatest() {
    reviewsElement.scrollTop = reviewsElement.scrollHeight;
    newReviewsButton.hidden = true;
  }

  function updateScrollState() {
    const distance = reviewsElement.scrollHeight - reviewsElement.scrollTop - reviewsElement.clientHeight;
    isNearBottom = distance < 80;
    if (isNearBottom) {
      newReviewsButton.hidden = true;
    }
  }

  function startPolling() {
    clearInterval(pollTimer);
    pollTimer = setInterval(function() {
      if (!document.hidden) {
        loadPublicData();
      }
    }, 30000);
  }

  function handleVisibility() {
    if (document.hidden) {
      clearInterval(pollTimer);
    } else {
      loadPublicData();
    }
  }

  function renderLoadError() {
    reviewsElement.replaceChildren();
    const state = createEmptyState('Ulasan belum dapat dimuat. Coba muat ulang halaman.');
    const image = document.createElement('img');
    image.src = 'images/maskot/maskot-ups.svg';
    image.alt = 'Maskot Si Kriuk';
    image.onerror = function() {
      image.src = 'images/basreng-placeholder.svg';
    };
    state.prepend(image);
    reviewsElement.appendChild(state);
  }

  function showPopup(title, type, text) {
    if (window.BasrengPopup) {
      window.BasrengPopup.open({
        title: title,
        type: type,
        content: text,
        actions: [{ label: 'Oke', primary: true }]
      });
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
