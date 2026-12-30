(function () {
  'use strict';

  const config = window.BASRENG_CONFIG;
  const loginPanel = document.getElementById('login-panel');
  const adminPanel = document.getElementById('admin-panel');
  const loginForm = document.getElementById('login-form');
  const loginStatus = document.getElementById('login-status');
  const logoutButton = document.getElementById('logout-button');
  const reviewFilter = document.getElementById('review-filter');
  const orderFilter = document.getElementById('order-filter');
  const reviewsContainer = document.getElementById('reviews-admin');
  const ordersContainer = document.getElementById('orders-admin');
  let token = sessionStorage.getItem('basreng_admin_token') || '';
  let allReviews = [];
  let allOrders = [];

  if (token) {
    showAdmin();
  }

  loginForm.addEventListener('submit', login);
  logoutButton.addEventListener('click', logout);
  reviewFilter.addEventListener('change', renderReviews);
  orderFilter.addEventListener('change', renderOrders);

  async function login(event) {
    event.preventDefault();
    loginStatus.textContent = 'Memeriksa password...';

    try {
      const result = await postJson({
        action: 'adminLogin',
        password: document.getElementById('admin-password').value
      });

      if (!result.ok) {
        throw new Error(result.message || 'Login gagal.');
      }

      token = result.token;
      sessionStorage.setItem('basreng_admin_token', token);
      loginStatus.textContent = '';
      showAdmin();
    } catch (error) {
      loginStatus.textContent = error.message || 'Login gagal.';
      loginStatus.className = 'form-status error';
    }
  }

  async function showAdmin() {
    loginPanel.hidden = true;
    adminPanel.hidden = false;
    logoutButton.hidden = false;
    await loadData();
  }

  async function loadData() {
    reviewsContainer.textContent = 'Memuat ulasan...';
    ordersContainer.textContent = 'Memuat pesanan...';

    try {
      const result = await postJson({
        action: 'adminList',
        token: token
      });

      if (!result.ok) {
        throw new Error(result.message || 'Data admin gagal dimuat.');
      }

      allReviews = result.reviews || [];
      allOrders = result.orders || [];
      renderReviews();
      renderOrders();
    } catch (error) {
      showPopup('Sesi admin berakhir', 'ups', error.message || 'Sesi admin tidak valid.');
      logout();
    }
  }

  function renderReviews() {
    reviewsContainer.replaceChildren();
    const filter = reviewFilter.value;
    const reviews = allReviews.filter(function(review) {
      return filter === 'Semua' || review.status === filter;
    });

    if (reviews.length === 0) {
      reviewsContainer.appendChild(createEmptyState('Tidak ada ulasan pada filter ini.'));
      return;
    }

    reviews.forEach(function(review) {
      const card = document.createElement('article');
      card.className = 'admin-card' + (!review.balasan ? ' unreplied' : '');

      const title = document.createElement('h3');
      title.textContent = review.nama || 'Anonim';

      const status = document.createElement('span');
      status.className = 'status-badge';
      status.textContent = review.status;

      const meta = document.createElement('p');
      meta.className = 'admin-meta';
      meta.textContent = 'Tanggal: ' + formatDate(review.tanggal) +
        ' | Rasa ' + review.rating_rasa +
        '/5 | Pelayanan ' + review.rating_pelayanan +
        '/5 | Kualitas ' + review.rating_kualitas + '/5';

      card.append(title, status, meta);
      appendTextBlock(card, 'Kekurangan', review.kekurangan);
      appendTextBlock(card, 'Saran', review.saran);
      appendTextBlock(card, 'Balasan Admin', review.balasan);

      if (!review.balasan) {
        const alertText = document.createElement('p');
        alertText.className = 'form-status error';
        alertText.textContent = 'Belum dibalas';
        card.appendChild(alertText);
      }

      const actions = document.createElement('div');
      actions.className = 'admin-actions';
      actions.append(
        createActionButton('Setujui', function() {
          updateReviewStatus(review.id, 'Disetujui');
        }),
        createActionButton('Sembunyikan', function() {
          updateReviewStatus(review.id, 'Disembunyikan');
        }),
        createActionButton('Balas / Edit', function() {
          showReplyForm(card, review);
        }),
        createActionButton('Hapus', function() {
          deleteReview(review.id);
        }, true)
      );
      card.appendChild(actions);
      reviewsContainer.appendChild(card);
    });
  }

  function renderOrders() {
    ordersContainer.replaceChildren();
    const filter = orderFilter.value;
    const orders = allOrders.filter(function(order) {
      return filter === 'Semua' || order.status === filter;
    });

    if (orders.length === 0) {
      ordersContainer.appendChild(createEmptyState('Tidak ada pesanan pada filter ini.'));
      return;
    }

    orders.forEach(function(order) {
      const card = document.createElement('article');
      card.className = 'admin-card';

      const title = document.createElement('h3');
      title.textContent = order.nama || '-';

      const status = document.createElement('span');
      status.className = 'status-badge';
      status.textContent = order.status;

      const meta = document.createElement('p');
      meta.className = 'admin-meta';
      meta.textContent = 'Tanggal: ' + formatDate(order.tanggal) +
        ' | Jumlah: ' + order.jumlah + ' pak' +
        ' | Estimasi: Rp' + Number(order.harga_estimasi || 0).toLocaleString('id-ID');

      card.append(title, status, meta);
      appendTextBlock(card, 'Produk', order.produk);
      appendTextBlock(card, 'Pilihan', order.pilihan);
      appendTextBlock(card, 'Alamat', order.alamat);
      appendTextBlock(card, 'Permintaan rasa', order.request_rasa);
      appendTextBlock(card, 'Catatan', order.catatan);

      const select = document.createElement('select');
      select.className = 'text-input';
      ['Baru', 'Diproses', 'Selesai', 'Dibatalkan'].forEach(function(value) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        option.selected = value === order.status;
        select.appendChild(option);
      });

      const actions = document.createElement('div');
      actions.className = 'admin-actions';
      actions.append(
        createActionButton('Perbarui Status', function() {
          updateOrderStatus(order.id, select.value);
        }),
        createActionButton('Hapus', function() {
          deleteOrder(order.id);
        }, true)
      );

      card.append(select, actions);
      ordersContainer.appendChild(card);
    });
  }

  function showReplyForm(card, review) {
    const oldForm = card.querySelector('.admin-reply-form');
    if (oldForm) {
      oldForm.remove();
      return;
    }

    const form = document.createElement('form');
    const label = document.createElement('label');
    const textarea = document.createElement('textarea');
    const submit = document.createElement('button');

    form.className = 'admin-reply-form';
    label.textContent = review.balasan ? 'Edit balasan' : 'Balasan Admin';
    label.htmlFor = 'reply-' + review.id;
    textarea.id = 'reply-' + review.id;
    textarea.className = 'text-area';
    textarea.maxLength = 500;
    textarea.value = review.balasan || '';
    submit.className = 'button button-secondary';
    submit.type = 'submit';
    submit.textContent = 'Simpan Balasan';

    form.append(label, textarea, submit);
    form.addEventListener('submit', async function(event) {
      event.preventDefault();
      submit.disabled = true;
      submit.textContent = 'Menyimpan...';

      try {
        const result = await postJson({
          action: 'adminReply',
          token: token,
          id: review.id,
          balasan: textarea.value
        });

        if (!result.ok) {
          throw new Error(result.message || 'Balasan gagal disimpan.');
        }

        await loadData();
      } catch (error) {
        showPopup('Balasan gagal disimpan', 'ups', error.message || 'Coba lagi.');
        submit.disabled = false;
        submit.textContent = 'Simpan Balasan';
      }
    });

    card.appendChild(form);
  }

  async function updateReviewStatus(id, status) {
    try {
      const result = await postJson({
        action: 'adminSetStatus',
        token: token,
        id: id,
        status: status
      });

      if (!result.ok) {
        throw new Error(result.message);
      }

      await loadData();
    } catch (error) {
      showPopup('Status gagal diperbarui', 'ups', error.message || 'Coba lagi.');
    }
  }

  async function updateOrderStatus(id, status) {
    try {
      const result = await postJson({
        action: 'adminSetOrderStatus',
        token: token,
        id: id,
        status: status
      });

      if (!result.ok) {
        throw new Error(result.message);
      }

      await loadData();
    } catch (error) {
      showPopup('Status pesanan gagal diperbarui', 'ups', error.message || 'Coba lagi.');
    }
  }

  async function deleteReview(id) {
    showDeletePopup('Hapus ulasan?', 'Ulasan ini akan dihapus permanen.', function() {
      deleteItem('adminDelete', id, 'Ulasan');
    });
  }

  async function deleteOrder(id) {
    showDeletePopup('Hapus pesanan?', 'Pesanan ini akan dihapus permanen.', function() {
      deleteItem('adminDeleteOrder', id, 'Pesanan');
    });
  }

  async function deleteItem(action, id, label) {
    try {
      const result = await postJson({
        action: action,
        token: token,
        id: id
      });

      if (!result.ok) {
        throw new Error(result.message);
      }

      await loadData();
    } catch (error) {
      showPopup(label + ' gagal dihapus', 'ups', error.message || 'Coba lagi.');
    }
  }

  function showDeletePopup(title, text, onConfirm) {
    showPopup(title, 'ups', text, [
      { label: 'Batal' },
      { label: 'Ya, hapus', primary: true, onClick: onConfirm }
    ]);
  }

  function showPopup(title, type, text, actions) {
    if (!window.BasrengPopup) {
      return;
    }

    window.BasrengPopup.open({
      title: title,
      type: type,
      content: text,
      actions: actions || [{ label: 'Oke', primary: true }]
    });
  }

  function createActionButton(text, handler, danger) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button ' + (danger ? 'danger-button' : 'button-secondary');
    button.textContent = text;
    button.addEventListener('click', handler);
    return button;
  }

  function appendTextBlock(container, label, text) {
    if (!text) {
      return;
    }

    const block = document.createElement('div');
    const heading = document.createElement('strong');
    const value = document.createElement('p');
    heading.textContent = label;
    value.className = 'review-comment';
    value.textContent = text;
    block.append(heading, value);
    container.appendChild(block);
  }

  function createEmptyState(text) {
    const element = document.createElement('div');
    element.className = 'empty-state';
    element.textContent = text;
    return element;
  }

  function formatDate(value) {
    if (!value) {
      return '-';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(date);
  }

  function logout() {
    token = '';
    sessionStorage.removeItem('basreng_admin_token');
    allReviews = [];
    allOrders = [];
    loginPanel.hidden = false;
    adminPanel.hidden = true;
    logoutButton.hidden = true;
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
