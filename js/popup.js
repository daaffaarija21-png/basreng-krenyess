(function () {
  'use strict';

  const dialog = document.getElementById('site-popup');
  const closeButton = document.getElementById('popup-close');
  const mascot = document.getElementById('popup-mascot');
  const titleElement = document.getElementById('popup-title');
  const contentElement = document.getElementById('popup-content');
  const actionsElement = document.getElementById('popup-actions');
  let previousFocus = null;

  if (!dialog) {
    return;
  }

  closeButton.addEventListener('click', close);
  dialog.addEventListener('cancel', function(event) {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('click', function(event) {
    if (event.target === dialog) {
      close();
    }
  });

  function open(options) {
    previousFocus = document.activeElement;
    titleElement.textContent = options.title || '';
    contentElement.replaceChildren();
    actionsElement.replaceChildren();

    const mascotFile = options.type === 'senang'
      ? 'images/maskot/maskot-senang.svg'
      : options.type === 'ups'
        ? 'images/maskot/maskot-ups.svg'
        : 'images/maskot/maskot-halo.svg';
    mascot.src = mascotFile;
    mascot.onerror = function() {
      mascot.src = 'images/basreng-placeholder.svg';
    };

    if (typeof options.content === 'string') {
      const paragraph = document.createElement('p');
      paragraph.textContent = options.content;
      contentElement.appendChild(paragraph);
    } else if (options.content) {
      contentElement.appendChild(options.content);
    }

    (options.actions || []).forEach(function(action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button ' + (action.primary ? 'button-primary' : 'button-secondary');
      button.textContent = action.label;
      button.addEventListener('click', function() {
        if (action.close !== false) {
          close();
        }
        if (typeof action.onClick === 'function') {
          action.onClick();
        }
      });
      actionsElement.appendChild(button);
    });

    if (!dialog.open) {
      dialog.showModal();
    }

    const firstAction = actionsElement.querySelector('button');
    (firstAction || closeButton).focus();
  }

  function close() {
    if (dialog.open) {
      dialog.close();
    }
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
  }

  window.BasrengPopup = {
    open: open,
    close: close
  };
})();
