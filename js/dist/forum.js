app.initializers.add('9hz-xyz-9hz-xyz', () => {
  const reg = (path) => flarum.reg.get('core', path);
  const regDefault = (path) => {
    const module = reg(path);
    return module && module.default !== undefined ? module.default : module;
  };
  const extendModule = reg('common/extend');
  const extend = extendModule.extend || (extendModule.default && extendModule.default.extend);
  const override = extendModule.override || (extendModule.default && extendModule.default.override);
  const DiscussionListItem = regDefault('forum/components/DiscussionListItem');
  const PostUser = regDefault('forum/components/PostUser');
  const IndexPage = regDefault('forum/components/IndexPage');
  const Avatar = regDefault('common/components/Avatar');
  const humanTime = regDefault('common/helpers/humanTime');
  const Link = regDefault('common/components/Link');
  const Button = regDefault('common/components/Button');
  const Dropdown = regDefault('common/components/Dropdown');
  const DiscussionControls = regDefault('forum/utils/DiscussionControls');
  const ComposerState = regDefault('forum/states/ComposerState');
  const Component = regDefault('common/Component');
  const TextEditor = regDefault('common/components/TextEditor');
  const DiscussionListState = regDefault('forum/states/DiscussionListState');
  const loadDiscussionComposer = () => flarum.reg.asyncModuleImport('flarum/forum/components/DiscussionComposer');
  const Navigation = regDefault('common/components/Navigation');
  const HeaderPrimary = regDefault('forum/components/HeaderPrimary');
  const OverflowingList = regDefault('common/components/OverflowingList');
  const HeaderSecondary = regDefault('forum/components/HeaderSecondary');
  const SessionDropdown = regDefault('forum/components/SessionDropdown');
  const GlobalSearch = regDefault('forum/components/GlobalSearch');
  const ThemeSwitcher = regDefault('forum/components/ThemeSwitcher');
  const NotificationsDropdown = regDefault('forum/components/NotificationsDropdown');
  const DefaultResolver = regDefault('common/resolvers/DefaultResolver');
  const IndexResolver = DefaultResolver;
  const NewPostNotificationModule = flarum.reg.get('flarum-subscriptions', 'forum/components/NewPostNotification');
  const NewPostNotification = NewPostNotificationModule && NewPostNotificationModule.default !== undefined
    ? NewPostNotificationModule.default
    : NewPostNotificationModule;

  class Flarum9HzXyzIndexResolver extends IndexResolver {
    makeKey() {
      const params = Object.assign({}, m.route.param());
      if (this.routeName === 'index' && !params.q) delete params.sort;

      return this.routeName + JSON.stringify(params);
    }
  }

  if (app.routes && app.routes.index) {
    app.routes.index.resolverClass = Flarum9HzXyzIndexResolver;
  }

  let flarum9hzXyzIndexPage = null;
  let flarum9hzXyzComposerModules = null;
  let flarum9hzXyzComposerModulesPromise = null;
  let flarum9hzXyzSortScrollRestore = null;
  let flarum9hzXyzSortScrollRestoreObserver = null;
  let flarum9hzXyzSortScrollResizeObserver = null;
  let flarum9hzXyzSortScrollRestoreTimer = null;

  // The home composer keeps focus in the body editor when entering fullscreen,
  // instead of following DiscussionComposer's default title-field focus.
  override('flarum/forum/components/Composer', 'focus', function (original) {
    const homeComposer = flarum9hzXyzIndexPage && flarum9hzXyzIndexPage.flarum9hzXyzComposerState;

    if (
      homeComposer &&
      this.state === homeComposer &&
      this.state.position === ComposerState.Position.FULLSCREEN
    ) {
      const editor = this.$('.TextEditor-editor').first();
      if (editor.length) {
        editor.focus();
        return;
      }
    }

    return original();
  });
  const searchState = app.search && app.search.state ? app.search.state : app.search;
  const originalChangeSort = searchState.changeSort;
  const originalSearchParams = searchState.params;

  app.notificationComponents.flarum9hzXyzDiscussionAuthorReply = NewPostNotification;

  searchState.params = function () {
    const params = originalSearchParams.call(this);

    if (isHomepage() && !params.sort) {
      return Object.assign({}, params, { sort: 'newest' });
    }

    return params;
  };

  // The card list renders each discussion's first post as its body, and the
  // tags/likes on the card. Naming `include` on a list request turns off the API
  // endpoint's default includes, which is exactly where firstPost, tags and
  // firstPost.likes come from: after a sort switch the list therefore arrived
  // without any post payload, and any card whose first post was not already in
  // the store rendered with an empty body. Ask for the endpoint defaults again
  // and name the relationships the cards need explicitly, so every sort mode
  // gets complete cards.
  const homepageFeedIncludes = ['tags', 'firstPost', 'firstPost.likes'];

  function usernameHandle(user) {
    const username = user && typeof user.username === 'function' ? user.username() : '';

    return typeof username === 'string' && username.trim() ? `@${username}` : '';
  }

  function usernameHandleNode(user) {
    const handle = usernameHandle(user);

    return handle ? m('span.Flarum9HzXyz-usernameHandle', handle) : null;
  }

  if (PostUser && PostUser.prototype) {
    extend(PostUser.prototype, 'linkChildren', function (items, user) {
      const handle = usernameHandle(user);

      if (handle) {
        items.add('flarum9hzXyzUsernameHandle', m('span.Flarum9HzXyz-usernameHandle', handle), 70);
      }
    });
  }

  extend(DiscussionListState.prototype, 'requestParams', function (params) {
    if (!isHomepage() && !isMobileViewport()) return;
    if (!params || typeof params !== 'object') return;

    const includes = Array.isArray(params.include)
      ? params.include.slice()
      : typeof params.include === 'string' && params.include !== ''
        ? params.include.split(',')
        : [];

    homepageFeedIncludes.forEach((include) => {
      if (!includes.includes(include)) includes.push(include);
    });

    params.include = includes;
    params.withDefaultIncludes = true;
  });

  function showLoginModal() {
    app.modal.show(() => flarum.reg.asyncModuleImport('flarum/forum/components/LogInModal'));
  }

  function synchronizeHomepageDiscussionList(page, params = searchState.params()) {
    const listParams = Object.assign({}, params, {
      sort: params.sort || 'newest',
    });
    const paramsKey = JSON.stringify(listParams);

    if (page?.flarum9hzXyzDiscussionParamsKey === paramsKey) return;
    if (page) page.flarum9hzXyzDiscussionParamsKey = paramsKey;

    app.discussions.refreshParams(listParams, 1);
  }

  extend('flarum/forum/components/NotificationGrid', 'notificationTypes', function (items) {
    if (!isHomepage() && !isMobileViewport()) return;

    items.add('flarum9hzXyzDiscussionAuthorReply', {
      name: 'flarum9hzXyzDiscussionAuthorReply',
      icon: 'fas fa-reply',
      label: '有人回复了我的主题',
    });
  });

  extend('flarum/forum/components/Composer', 'controlItems', function (items) {
    if (!window.matchMedia('(max-width: 767px)').matches) return;
    if (this.state.position !== ComposerState.Position.FULLSCREEN) return;

    items.add(
      'flarum9hzXyzMobileClose',
      m(Button, {
        icon: 'fas fa-times',
        title: '关闭发帖编辑器',
        'aria-label': '关闭发帖编辑器',
        onclick: this.state.close.bind(this.state),
        className: 'Button Button--icon Button--link',
        itemClassName: 'App-backControl Flarum9HzXyz-mobileComposerCloseControl',
      })
    );
  });

  searchState.changeSort = function (sort) {
    if (!isHomepage()) return originalChangeSort.call(this, sort);

    const params = this.params();
    if ((params.sort || 'newest') === sort) return;

    const scrollTop = window.scrollY;
    params.sort = sort;
    const previousRootMinHeight = flarum9hzXyzSortScrollRestore
      ? flarum9hzXyzSortScrollRestore.previousRootMinHeight
      : document.documentElement.style.minHeight;
    if (flarum9hzXyzSortScrollRestoreTimer) window.clearTimeout(flarum9hzXyzSortScrollRestoreTimer);
    if (flarum9hzXyzSortScrollRestoreObserver) {
      flarum9hzXyzSortScrollRestoreObserver.disconnect();
      flarum9hzXyzSortScrollRestoreObserver = null;
    }
    if (flarum9hzXyzSortScrollResizeObserver) {
      flarum9hzXyzSortScrollResizeObserver.disconnect();
      flarum9hzXyzSortScrollResizeObserver = null;
    }
    flarum9hzXyzSortScrollRestore = scrollTop > 0
      ? {
          scrollTop,
          previousRootMinHeight,
        }
      : null;
    if (flarum9hzXyzSortScrollRestore) {
      document.documentElement.style.minHeight = `${scrollTop + window.innerHeight}px`;
    } else {
      document.documentElement.style.minHeight = previousRootMinHeight;
    }
    synchronizeHomepageDiscussionList(flarum9hzXyzIndexPage, params);
    m.route.set(app.route(app.current.get('routeName'), params));

    if (sort === 'newest') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('sort')) {
        url.searchParams.delete('sort');
        window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
      }
    }

    initializeHomeSortScrollRestoration();

    if (flarum9hzXyzSortScrollRestore) {
      const restore = flarum9hzXyzSortScrollRestore;
      flarum9hzXyzSortScrollRestoreTimer = window.setTimeout(() => {
        if (flarum9hzXyzSortScrollRestore === restore) {
          clearHomeSortScrollRestore(restore, true);
        }
      }, 10000);
    }
  };

  initializePostBodyEnhancements();
  initializeMobileSiteTitle();
  initializeExternalLinks();
  initializeBackToTop();
  window.setTimeout(initializeNotificationCountPolling, 0);

  function initializeBackToTop() {
    const desktopButtonSize = 42;
    const contentGap = 24;
    const button = document.createElement('button');
    button.className = 'Flarum9HzXyz-backToTop';
    button.type = 'button';
    button.setAttribute('aria-label', '回到顶部');
    button.title = '回到顶部';
    button.hidden = true;
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 5 11l1.41 1.41L11 7.83V20h2V7.83l4.59 4.58L19 11z"/></svg>';

    const updatePosition = () => {
      if (window.matchMedia('(max-width: 852px)').matches) {
        button.style.removeProperty('right');
        return;
      }

      if (!isHomepage()) {
        button.style.right = '24px';
        return;
      }

      const content = document.querySelector('.IndexPage-results');
      if (!content) {
        button.style.right = '24px';
        return;
      }

      const right =
        document.documentElement.clientWidth -
        content.getBoundingClientRect().right -
        desktopButtonSize -
        contentGap;
      button.style.right = `${Math.max(16, right)}px`;
    };

    let positionUpdateScheduled = false;
    const schedulePositionUpdate = () => {
      if (positionUpdateScheduled) return;
      positionUpdateScheduled = true;
      window.requestAnimationFrame(() => {
        positionUpdateScheduled = false;
        updatePosition();
      });
    };

    const updateVisibility = () => {
      button.hidden = (!isHomepage() && !isMobileViewport()) || window.scrollY <= 240;
    };

    button.addEventListener('click', () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        window.scrollTo(0, 0);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    window.addEventListener('scroll', updateVisibility, { passive: true });
    window.addEventListener('resize', schedulePositionUpdate);
    window.addEventListener('pageshow', () => {
      updateVisibility();
      schedulePositionUpdate();
    });
    document.body.appendChild(button);
    const observer = new MutationObserver(() => {
      updateVisibility();
      schedulePositionUpdate();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    updatePosition();
    updateVisibility();
  }

  function initializeExternalLinks() {
    document.addEventListener('click', (event) => {
      if (!isHomepage() && !isMobileViewport() && !isDiscussionPage()) return;

      const target = event.target instanceof Element ? event.target : event.target.parentElement;
      const link = target && target.closest('a[href]');
      if (!link) return;

      let url;
      try {
        url = new URL(link.href, window.location.href);
      } catch {
        return;
      }

      if (!['http:', 'https:'].includes(url.protocol) || url.origin === window.location.origin) return;

      link.target = '_blank';
      link.relList.add('noopener');
    }, true);
  }

  function initializeMobileSiteTitle() {
    const appendTitle = () => {
      const title = document.querySelector('.App-header .Header-title');
      const navigation = document.getElementById('app-navigation');
      if (!title) return false;

      title.classList.add('Flarum9HzXyz-siteTitle');

      if (!isMobileViewport()) return true;
      if (!navigation || document.querySelector('.Flarum9HzXyz-mobileSiteTitleContainer')) return true;

      const container = document.createElement('div');
      container.className = 'Flarum9HzXyz-mobileSiteTitleContainer';

      const mobileTitle = title.cloneNode(true);
      mobileTitle.classList.add('Flarum9HzXyz-mobileSiteTitle');
      mobileTitle.classList.add('Flarum9HzXyz-siteTitle');
      mobileTitle.removeAttribute('id');
      mobileTitle.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
      container.appendChild(mobileTitle);
      navigation.appendChild(container);

      return true;
    };

    const observer = new MutationObserver(() => {
      appendTitle();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    appendTitle();
  }

  function addPostTextSpacing(body) {
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (
          !parent ||
          parent.closest('pre, code, script, style, textarea, input, button, [contenteditable="true"]')
        ) {
          return NodeFilter.FILTER_REJECT;
        }

        return NodeFilter.FILTER_ACCEPT;
      },
    });

    let node = walker.nextNode();
    while (node) {
      const originalText = node.nodeValue || '';
      const spacedText = originalText
        .replace(/([\u3400-\u9fff])(?=[A-Za-z0-9])/g, '$1 ')
        .replace(/([A-Za-z0-9])(?=[\u3400-\u9fff])/g, '$1 ');

      if (spacedText !== originalText) node.nodeValue = spacedText;
      node = walker.nextNode();
    }
  }

  function fallbackCopyText(text) {
    if (typeof document.execCommand !== 'function') return false;

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);

    try {
      textarea.select();
      return document.execCommand('copy');
    } finally {
      textarea.remove();
    }
  }

  function setCopyButtonStatus(button, status, label) {
    window.clearTimeout(button.flarum9hzXyzCopyTimeout);
    button.textContent = label;
    button.setAttribute('aria-label', label);
    button.classList.toggle('isCopied', status === 'success');
    button.classList.toggle('hasCopyError', status === 'error');
    button.flarum9hzXyzCopyTimeout = window.setTimeout(() => {
      button.textContent = '复制';
      button.setAttribute('aria-label', '复制代码');
      button.classList.remove('isCopied', 'hasCopyError');
    }, 2000);
  }

  function initializeCodeCopyButtons(body) {
    body.querySelectorAll('pre').forEach((pre) => {
      if (pre.querySelector('.Flarum9HzXyz-copyCodeButton')) return;

      const button = document.createElement('button');
      button.className = 'Flarum9HzXyz-copyCodeButton';
      button.type = 'button';
      button.textContent = '复制';
      button.setAttribute('aria-label', '复制代码');
      button.addEventListener('click', async (event) => {
        event.preventDefault();
        event.stopPropagation();

        const code = pre.querySelector('code') || pre;
        const copy = code.cloneNode(true);
        copy.querySelectorAll('.Flarum9HzXyz-copyCodeButton').forEach((copyButton) => copyButton.remove());
        const text = copy.textContent || '';
        button.disabled = true;

        try {
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
              await navigator.clipboard.writeText(text);
            } catch (error) {
              if (!fallbackCopyText(text)) throw error;
            }
          } else if (!fallbackCopyText(text)) {
            throw new Error('Clipboard access is unavailable.');
          }

          setCopyButtonStatus(button, 'success', '已复制');
        } catch (error) {
          console.error('无法复制代码块内容。', error);
          setCopyButtonStatus(button, 'error', '复制失败');
        } finally {
          button.disabled = false;
        }
      });

      pre.appendChild(button);
    });
  }

  function insertGalleryAtFirstImage(body, img, gallery) {
    const paragraph = img.closest('p');
    if (!paragraph || !paragraph.parentNode) {
      const imageUnit = img.parentElement && img.parentElement.tagName === 'A' ? img.parentElement : img;
      if (imageUnit.parentNode) imageUnit.parentNode.insertBefore(gallery, imageUnit);
      else body.appendChild(gallery);
      return;
    }

    const range = document.createRange();
    range.selectNodeContents(paragraph);
    range.setEndBefore(img);
    const leadingContent = range.extractContents();
    removeTrailingImageSeparators(leadingContent);
    const hasLeadingContent =
      leadingContent.textContent.trim() || leadingContent.querySelector('img, video, iframe, table');

    if (hasLeadingContent) {
      const leadingParagraph = paragraph.cloneNode(false);
      leadingParagraph.appendChild(leadingContent);
      paragraph.parentNode.insertBefore(leadingParagraph, paragraph);
    }

    paragraph.parentNode.insertBefore(gallery, paragraph);
  }

  function removeLeadingImageSeparators(node) {
    while (node.firstChild) {
      const first = node.firstChild;
      if (first.nodeType === Node.TEXT_NODE && !first.textContent.trim()) node.removeChild(first);
      else if (first.nodeType === Node.ELEMENT_NODE && first.tagName === 'BR') node.removeChild(first);
      else break;
    }
  }

  function removeTrailingImageSeparators(node) {
    while (node.lastChild) {
      const last = node.lastChild;
      if (last.nodeType === Node.TEXT_NODE && !last.textContent.trim()) node.removeChild(last);
      else if (last.nodeType === Node.ELEMENT_NODE && last.tagName === 'BR') node.removeChild(last);
      else break;
    }
  }

  function imageSource(img) {
    const link = img.closest('a');
    return img.currentSrc || img.src || (link && link.href) || img.getAttribute('data-src') || '';
  }

  function isImageSeparator(node) {
    if (node.nodeType === Node.TEXT_NODE) return !node.textContent.trim();
    if (node.nodeType === Node.COMMENT_NODE) return true;
    if (node.nodeType !== Node.ELEMENT_NODE) return false;
    if (node.tagName === 'BR') return true;
    if (['IMG', 'VIDEO', 'IFRAME', 'TABLE', 'HR', 'INPUT'].includes(node.tagName)) return false;

    return [...node.childNodes].every(isImageSeparator);
  }

  function imagesAreAdjacent(first, second) {
    const range = document.createRange();
    range.setStartAfter(first);
    range.setEndBefore(second);
    return [...range.cloneContents().childNodes].every(isImageSeparator);
  }

  function galleryLayoutClass(count) {
    if (count === 1) return 'isSingleImage';
    if (count === 2) return 'isTwoImages';
    if (count === 3) return 'isThreeImages';
    if (count >= 5) return 'isManyImages';
    return 'isGridImages';
  }

  function openImageViewer(images, startIndex, trigger) {
    if (!images.length) return;

    let index = Math.min(Math.max(startIndex, 0), images.length - 1);
    const overlay = document.createElement('div');
    overlay.className = 'Flarum9HzXyz-imageViewer';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '图片查看器');

    const closeButton = document.createElement('button');
    closeButton.className = 'Flarum9HzXyz-imageViewer-close';
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', '关闭图片');
    closeButton.textContent = '×';

    const image = document.createElement('img');
    image.className = 'Flarum9HzXyz-imageViewer-image';

    const caption = document.createElement('div');
    caption.className = 'Flarum9HzXyz-imageViewer-caption';

    const counter = document.createElement('div');
    counter.className = 'Flarum9HzXyz-imageViewer-counter';

    const previous = document.createElement('button');
    previous.className = 'Flarum9HzXyz-imageViewer-arrow isPrevious';
    previous.type = 'button';
    previous.setAttribute('aria-label', '上一张图片');
    previous.textContent = '‹';

    const next = document.createElement('button');
    next.className = 'Flarum9HzXyz-imageViewer-arrow isNext';
    next.type = 'button';
    next.setAttribute('aria-label', '下一张图片');
    next.textContent = '›';

    const previousOverflow = document.body.style.overflow;
    let gesture = null;
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;

    function resetZoom() {
      gesture = null;
      scale = 1;
      offsetX = 0;
      offsetY = 0;
      image.style.transform = '';
    }

    function renderImage() {
      resetZoom();
      const current = images[index];
      image.src = current.src;
      image.alt = current.alt;
      caption.textContent = current.caption;
      caption.hidden = !current.caption;
      counter.textContent = `${index + 1} / ${images.length}`;
      previous.hidden = images.length < 2;
      next.hidden = images.length < 2;
    }

    function close() {
      overlay.remove();
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeydown);
      window.removeEventListener('resize', resetZoom);
      trigger.focus();
    }

    function onKeydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'ArrowLeft' && images.length > 1) {
        event.preventDefault();
        index = (index - 1 + images.length) % images.length;
        renderImage();
      } else if (event.key === 'ArrowRight' && images.length > 1) {
        event.preventDefault();
        index = (index + 1) % images.length;
        renderImage();
      }
    }

    // Rebase when fingers are added or lifted. A pinch can continue as a pan
    // but must never turn into a swipe until all fingers have left the screen.
    function beginGesture(touches, allowSwipe) {
      const first = touches[0];
      const second = touches[1] || first;
      const rect = image.getBoundingClientRect();
      gesture = {
        count: touches.length,
        swipe: allowSwipe && touches.length === 1 && scale === 1,
        x: (first.clientX + second.clientX) / 2,
        y: (first.clientY + second.clientY) / 2,
        distance: Math.max(1, Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY)),
        scale,
        centerX: rect.left + rect.width / 2,
        centerY: rect.top + rect.height / 2,
        offsetX,
        offsetY,
        width: rect.width,
        height: rect.height,
        viewportWidth: overlay.clientWidth,
        viewportHeight: overlay.clientHeight,
      };
    }

    overlay.addEventListener('touchstart', (event) => {
      if (event.touches.length === 1 && event.target.closest('button')) return;
      beginGesture(event.touches, event.touches.length === 1);
      if (event.touches.length > 1 && event.cancelable) event.preventDefault();
    }, { passive: false });

    overlay.addEventListener('touchmove', (event) => {
      if (!gesture || gesture.count !== event.touches.length) return;
      const first = event.touches[0];
      if (gesture.swipe) {
        // Leave taps alone so the backdrop and controls still receive clicks.
        if (Math.hypot(first.clientX - gesture.x, first.clientY - gesture.y) < 8) return;
        if (event.cancelable) event.preventDefault();
        return;
      }

      if (event.cancelable) event.preventDefault();
      if (gesture.count > 2) return;

      const second = event.touches[1] || first;
      if (gesture.count === 2) {
        const distance = Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY);
        scale = Math.min(5, Math.max(1, gesture.scale * distance / gesture.distance));
      }

      // Keep the same image point under the moving midpoint. Clamp each axis
      // separately so a short image stays centred until it fills that axis.
      const ratio = scale / gesture.scale;
      const x = (first.clientX + second.clientX) / 2;
      const y = (first.clientY + second.clientY) / 2;
      const maxX = Math.max(0, (gesture.width * ratio - gesture.viewportWidth) / 2);
      const maxY = Math.max(0, (gesture.height * ratio - gesture.viewportHeight) / 2);
      const dx = gesture.offsetX + x - gesture.x + (gesture.x - gesture.centerX) * (1 - ratio);
      const dy = gesture.offsetY + y - gesture.y + (gesture.y - gesture.centerY) * (1 - ratio);
      offsetX = Math.min(maxX, Math.max(-maxX, dx));
      offsetY = Math.min(maxY, Math.max(-maxY, dy));
      image.style.transform = scale === 1 ? '' : `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${scale})`;
    }, { passive: false });

    overlay.addEventListener('touchend', (event) => {
      if (!gesture) return;
      const start = gesture;
      gesture = null;
      if (event.touches.length) {
        beginGesture(event.touches, false);
        return;
      }
      if (!start.swipe || images.length < 2) return;

      const touch = event.changedTouches[0];
      const deltaX = touch.clientX - start.x;
      const deltaY = touch.clientY - start.y;
      if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;

      if (event.cancelable) event.preventDefault();
      index = (index + (deltaX < 0 ? 1 : -1) + images.length) % images.length;
      renderImage();
    }, { passive: false });

    overlay.addEventListener('touchcancel', () => {
      gesture = null;
    });

    previous.addEventListener('click', () => {
      index = (index - 1 + images.length) % images.length;
      renderImage();
    });
    next.addEventListener('click', () => {
      index = (index + 1) % images.length;
      renderImage();
    });
    closeButton.addEventListener('click', close);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });

    overlay.append(closeButton, image, caption, counter, previous, next);
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeydown);
    window.addEventListener('resize', resetZoom);
    renderImage();
    closeButton.focus();
  }

  function activateFormatterScripts(body) {
    const isHomepageBody = body.matches('.Flarum9HzXyz-excerpt, .Flarum9HzXyz-fullContent, .Flarum9HzXyz-replyContent');
    if (!isHomepageBody && !isDiscussionPage()) return;

    body.querySelectorAll('script').forEach((originalScript) => {
      if (originalScript.hasAttribute('data-flarum-9hz-xyz-activated')) return;

      const activeScript = document.createElement('script');
      Array.from(originalScript.attributes).forEach((attribute) => {
        activeScript.setAttribute(attribute.name, attribute.value);
      });
      activeScript.setAttribute('data-flarum-9hz-xyz-activated', '');
      activeScript.textContent = originalScript.textContent;
      originalScript.replaceWith(activeScript);
    });

    highlightCodeBlocks(body);
  }

  function highlightCodeBlocks(body) {
    const highlight = () => {
      if (window.hljsLoader) window.hljsLoader.highlightBlocks(body);
    };

    if (window.hljsLoader) {
      highlight();
      return;
    }

    body.querySelectorAll('script[data-hljs-style]').forEach((script) => {
      if (script.hasAttribute('data-flarum-9hz-xyz-highlight-listener')) return;

      script.setAttribute('data-flarum-9hz-xyz-highlight-listener', '');
      script.addEventListener('load', highlight, { once: true });
    });
  }

  function bilibiliPlayerUrl(link) {
    let url;
    try {
      url = new URL(link.href);
    } catch {
      return null;
    }
    if (!/^https?:$/.test(url.protocol) || !/^(?:(?:www|m)\.)?bilibili\.com$/.test(url.hostname)) return null;

    const video = url.pathname.match(/^\/video\/(?:(BV[a-zA-Z0-9]{10})|av([1-9]\d*))\/?$/i);
    if (!video) return null;

    const player = new URL('https://player.bilibili.com/player.html');
    if (video[1]) player.searchParams.set('bvid', 'BV' + video[1].slice(2));
    else player.searchParams.set('aid', video[2]);
    const page = url.searchParams.get('p');
    if (/^[1-9]\d*$/.test(page)) player.searchParams.set('p', page);
    player.searchParams.set('autoplay', '0');
    return player.href;
  }

  function embedBilibiliVideos(body) {
    if (!app.forum.attribute('flarum9hzXyzVideoEmbeds')) return;

    body.querySelectorAll('a[href*="bilibili.com" i]').forEach((link) => {
      if (link.closest('pre, code, [contenteditable="true"]') || link.querySelector('img')) return;

      const src = bilibiliPlayerUrl(link);
      if (!src) return;

      // Browsers split cached nested links into an empty anchor and the actual link.
      const next = link.nextSibling;
      if (!link.hasChildNodes() && next?.nodeName === 'A' && src === bilibiliPlayerUrl(next)) {
        link.remove();
        return;
      }

      const frame = document.createElement('iframe');
      frame.className = 'Flarum9HzXyz-bilibiliPlayer';
      frame.title = '哔哩哔哩视频播放器';
      frame.allow = "autoplay 'none'; fullscreen; picture-in-picture";
      frame.allowFullscreen = true;
      frame.src = src;
      link.replaceWith(frame);
    });
  }

  function processPostBody(body) {
    if (!body) return;
    embedBilibiliVideos(body);
    if (!isHomepage() && !isMobileViewport() && !isDiscussionPage()) return;

    if (isHomepage() || isMobileViewport()) addPostTextSpacing(body);
    initializeCodeCopyButtons(body);
    activateFormatterScripts(body);

    const images = [...body.querySelectorAll('img')].filter(
      (img) => !img.closest('.Flarum9HzXyz-imageGallery')
    );
    if (!images.length) return;

    const imageParagraphs = new Set(images.map((img) => img.closest('p')).filter(Boolean));
    const imageGroups = [];
    images.forEach((img) => {
      const currentGroup = imageGroups[imageGroups.length - 1];
      if (currentGroup && imagesAreAdjacent(currentGroup[currentGroup.length - 1], img)) {
        currentGroup.push(img);
      } else {
        imageGroups.push([img]);
      }
    });

    const viewerImages = [];
    imageGroups.forEach((imageGroup) => {
      const gallery = document.createElement('div');
      gallery.className = `Flarum9HzXyz-imageGallery ${galleryLayoutClass(imageGroup.length)}`;
      if (imageGroup.length >= 5 && imageGroup.length <= 9) {
        gallery.classList.add(`has${imageGroup.length}Images`);
      }
      if (imageGroup.length > 9) gallery.classList.add('hasMoreImages');
      for (let index = 1; index < imageGroup.length; index++) {
        const range = document.createRange();
        range.setStartAfter(imageGroup[index - 1]);
        range.setEndBefore(imageGroup[index]);
        range.deleteContents();
      }
      insertGalleryAtFirstImage(body, imageGroup[0], gallery);

      imageGroup.forEach((img, groupIndex) => {
        const existingCaption = img.closest('figure')?.querySelector('figcaption')?.textContent.trim();
        const figure = document.createElement('figure');
        figure.className = 'Flarum9HzXyz-imageFigure';

        const link = img.parentElement && img.parentElement.tagName === 'A' ? img.parentElement : null;
        if (link) {
          link.classList.add('Flarum9HzXyz-imageLink');
          link.removeAttribute('data-fancybox');
          figure.appendChild(link);
        } else {
          figure.appendChild(img);
        }

        const image = figure.querySelector('img');
        image.classList.add('Flarum9HzXyz-contentImage');
        image.loading = 'lazy';
        image.draggable = false;

        const captionText = image.getAttribute('data-caption') || existingCaption || image.title || image.alt;
        const visibleCaption = captionText.trim() === 'Image description' ? '' : captionText;
        if (!image.alt && visibleCaption) image.alt = visibleCaption;
        if (imageGroup.length === 1 && visibleCaption) {
          const caption = document.createElement('figcaption');
          caption.className = 'Flarum9HzXyz-imageCaption';
          caption.textContent = visibleCaption;
          figure.appendChild(caption);
        }

        const viewerIndex = viewerImages.length;
        viewerImages.push({
          src: imageSource(image),
          alt: image.alt || '',
          caption: visibleCaption,
        });

        figure.tabIndex = 0;
        figure.setAttribute('role', 'button');
        figure.setAttribute(
          'aria-label',
          groupIndex === 8 && imageGroup.length > 9
            ? `查看图片 ${groupIndex + 1}，另有 ${imageGroup.length - 9} 张图片`
            : `查看图片 ${groupIndex + 1}`
        );
        if (groupIndex === 8 && imageGroup.length > 9) {
          const overflow = document.createElement('span');
          overflow.className = 'Flarum9HzXyz-imageOverflow';
          overflow.textContent = `+${imageGroup.length - 9}`;
          figure.appendChild(overflow);
        }
        figure.addEventListener('click', (event) => {
          event.preventDefault();
          openImageViewer(viewerImages, viewerIndex, figure);
        });
        figure.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openImageViewer(viewerImages, viewerIndex, figure);
          }
        });

        gallery.appendChild(figure);
      });
    });

    imageParagraphs.forEach((paragraph) => {
      removeLeadingImageSeparators(paragraph);
      if (paragraph.parentNode && !paragraph.textContent.trim() && !paragraph.querySelector('img, video, iframe, table')) {
        paragraph.parentNode.removeChild(paragraph);
      }
    });
  }

  function initializePostBodyEnhancements() {
    extend('flarum/forum/components/CommentPost', 'refreshContent', function () {
      const body = this.$('.Post-body')[0];
      processPostBody(body);
      if (body) highlightCodeBlocks(body);
    });

    const observer = new MutationObserver((mutations) => {
      const postBodies = new Set();

      mutations.forEach((mutation) => {
        const target = mutation.target.nodeType === Node.ELEMENT_NODE
          ? mutation.target
          : mutation.target.parentElement;
        const containingBody = target && target.closest('.Post-body');
        if (containingBody) postBodies.add(containingBody);

        mutation.addedNodes.forEach((node) => {
          if (node.nodeType !== Node.ELEMENT_NODE) return;
          if (node.matches('.Post-body')) postBodies.add(node);
          const ancestorBody = node.closest('.Post-body');
          if (ancestorBody) postBodies.add(ancestorBody);
          node.querySelectorAll('.Post-body').forEach((body) => postBodies.add(body));
        });
      });

      postBodies.forEach(processPostBody);
    });

    observer.observe(document.body, { childList: true, subtree: true });
    document.querySelectorAll('.Post-body').forEach(processPostBody);
  }

  function isHomepage() {
    return app.current.get('routeName') === 'index' && !m.route.param('q');
  }

  function isDiscussionPage() {
    return app.current.get('routeName') === 'discussion';
  }

  function isMobileViewport() {
    return window.matchMedia('(max-width: 767.98px)').matches;
  }

  function vnodeHasClass(vnode, className) {
    if (!vnode || typeof vnode !== 'object') return false;
    if (Array.isArray(vnode)) return vnode.some((child) => vnodeHasClass(child, className));

    const classes = vnode.attrs && vnode.attrs.className;
    return typeof classes === 'string' && classes.split(/\s+/).includes(className);
  }

  function moveHomepageComposerAndWrapFeed(vnode) {
    const feedChildren = [];
    const otherChildren = [];
    const contentChildren = Array.isArray(vnode.children)
      ? vnode.children
      : vnode.children == null
        ? []
        : [vnode.children];

    contentChildren.forEach((child) => {
      if (vnodeHasClass(child, 'Flarum9HzXyz-composerModal') || vnodeHasClass(child, 'Flarum9HzXyz-mobilePostControl')) {
        otherChildren.push(child);
      } else {
        feedChildren.push(child);
      }
    });

    const toolbar = feedChildren.find((child) => vnodeHasClass(child, 'IndexPage-toolbar'));

    if (!toolbar) return;

    const toolbarChildren = Array.isArray(toolbar.children)
      ? toolbar.children
      : toolbar.children == null
        ? []
        : [toolbar.children];
    const legacyHomeRail = toolbarChildren.find((child) => vnodeHasClass(child, 'Flarum9HzXyz-homeRail'));
    const tagsIndex = feedChildren.findIndex((child) => vnodeHasClass(child, 'Flarum9HzXyz-homeTags'));
    let homepageTags = tagsIndex === -1 ? null : feedChildren[tagsIndex];

    // Older renders placed the tag panel inside the toolbar. Extract it before
    // building the new row so redraws do not leave a nested or duplicated rail.
    if (legacyHomeRail) {
      const legacyChildren = Array.isArray(legacyHomeRail.children)
        ? legacyHomeRail.children
        : legacyHomeRail.children == null
          ? []
          : [legacyHomeRail.children];
      const legacyToolbarView = legacyChildren.find((child) => vnodeHasClass(child, 'IndexPage-toolbar-view'));
      homepageTags ||= legacyChildren.find((child) => vnodeHasClass(child, 'Flarum9HzXyz-homeTags')) || null;
      const nextToolbarChildren = toolbarChildren.filter((child) => child !== legacyHomeRail);
      if (legacyToolbarView && !nextToolbarChildren.includes(legacyToolbarView)) {
        nextToolbarChildren.unshift(legacyToolbarView);
      }
      toolbar.children = nextToolbarChildren;
    }

    if (tagsIndex !== -1) feedChildren.splice(tagsIndex, 1);

    const toolbarIndex = feedChildren.indexOf(toolbar);

    if (toolbarIndex !== -1) {
      const toolbarView = toolbarChildren.find((child) => vnodeHasClass(child, 'IndexPage-toolbar-view')) || null;
      const toolbarAction = toolbarChildren.find((child) => vnodeHasClass(child, 'IndexPage-toolbar-action')) || null;

      // The view and action groups live in separate desktop rails. The toolbar
      // itself stays inside the feed column as an empty wrapper so the phone
      // DOM and its existing CSS are unchanged.
      toolbar.children = toolbarChildren.filter((child) => child !== toolbarView && child !== toolbarAction);

      const composerRow = m('div.Flarum9HzXyz-homeComposerRow', [toolbar]);
      const nextFeedChildren = feedChildren.filter((child) => child !== toolbar);
      const firstDiscussionIndex = nextFeedChildren.findIndex((child) => vnodeHasClass(child, 'DiscussionList'));
      const rowIndex = firstDiscussionIndex === -1 ? 0 : firstDiscussionIndex;
      nextFeedChildren.splice(rowIndex, 0, composerRow);

      const leftRail = m('div.Flarum9HzXyz-homeLeftRail', [
        toolbarView,
        homepageTags ? m('div.Flarum9HzXyz-homeTagsRail', homepageTags) : null,
      ]);
      const feedColumn = m('div.Flarum9HzXyz-homeFeedColumn', nextFeedChildren);
      const rightRail = m('div.Flarum9HzXyz-homeRightRail', [
        toolbarAction,
        renderHomepageRightRailAds(),
      ]);

      vnode.children = [
        m('div.Flarum9HzXyz-cardGroup', [leftRail, feedColumn, rightRail]),
        ...otherChildren,
      ];
      return;
    }

    vnode.children = [m('div.Flarum9HzXyz-cardGroup', feedChildren), ...otherChildren];
  }

  function normalizeHomepageAdUrl(value) {
    if (typeof value !== 'string') return null;

    const url = value.trim();
    if (!url || /[\u0000-\u001f\u007f\\]/.test(url)) return null;

    // Site-root relative links are supported (for example /assets/ad.png),
    // while protocol-relative URLs are deliberately rejected.
    if (url.startsWith('/') && !url.startsWith('//')) return url;

    if (!/^https?:\/\//i.test(url)) return null;

    try {
      const parsed = new URL(url);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? url : null;
    } catch (error) {
      return null;
    }
  }

  function getHomepageRightRailAds() {
    const attribute = app.forum.attribute('flarum9hzXyzRightRailAds');
    if (!Array.isArray(attribute)) return [];

    return attribute.reduce((ads, ad) => {
      if (!ad || typeof ad !== 'object') return ads;

      const image = normalizeHomepageAdUrl(ad.image);
      const url = normalizeHomepageAdUrl(ad.url);
      if (!image || !url) return ads;

      // The merchant name is intentionally excluded from forum data and UI.
      ads.push({ image, url });
      return ads;
    }, []);
  }

  function renderHomepageRightRailAds() {
    const ads = getHomepageRightRailAds();

    return m(
      'div.Flarum9HzXyz-homeAds',
      ads.map((ad, index) => {
        const external = /^https?:\/\//i.test(ad.url);

        return m(
          'a.Flarum9HzXyz-homeAd',
          {
            key: `flarum-9hz-xyz-home-ad-${index}`,
            href: ad.url,
            target: external ? '_blank' : undefined,
            rel: external ? 'noopener noreferrer' : undefined,
            'aria-label': '图片广告',
          },
          m('img.Flarum9HzXyz-homeAdImage', {
            src: ad.image,
            alt: '',
            loading: 'lazy',
            decoding: 'async',
          })
        );
      })
    );
  }

  function getHomepageTags() {
    return app.store.all('tags')
      .filter((tag) => {
        if (!tag || typeof tag.name !== 'function' || !tag.name()) return false;
        return !(typeof tag.isHidden === 'function' && tag.isHidden());
      })
      .sort((a, b) => {
        const aPosition = typeof a.position === 'function' ? a.position() : null;
        const bPosition = typeof b.position === 'function' ? b.position() : null;

        if (aPosition === null && bPosition !== null) return 1;
        if (aPosition !== null && bPosition === null) return -1;
        if (aPosition !== null && bPosition !== null && aPosition !== bPosition) return aPosition - bPosition;

        return String(a.name()).localeCompare(String(b.name()), 'zh-Hans');
      });
  }

  const tagSegmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh') : null;

  function shortTagName(name) {
    // Count half-width Latin text separately and keep emoji and combining marks intact.
    const characters = tagSegmenter ? Array.from(tagSegmenter.segment(name), (part) => part.segment) : Array.from(name);
    let width = 0;
    for (let i = 0; i < characters.length; i++) {
      width += /^[ -~]$/.test(characters[i]) ? 0.5 : 1;
      if (width > 8) return characters.slice(0, i).join('') + '…';
    }
    return name;
  }

  function renderHomepageTagLink(tag, className = 'Flarum9HzXyz-homeTag', keyPrefix = 'home') {
    const color = typeof tag.color === 'function' ? tag.color() : null;
    const name = tag.name();
    // The desktop rail uses its CSS width to decide when to ellipsize. Keep
    // the existing character-based shortening for the mobile drawer.
    const isMobileDrawer = keyPrefix === 'mobile-drawer';
    const label = isMobileDrawer ? shortTagName(name) : name;
    const description = tag.description?.();

    return m(
      Link,
      {
        key: `flarum-9hz-xyz-${keyPrefix}-tag-${tag.id()}`,
        className,
        href: app.route('tag', { tags: tag.slug() }),
        style: color ? { '--color': color } : undefined,
        title: label === name ? description || undefined : [name, description].filter(Boolean).join('\n'),
        'aria-label': name,
      },
      label
    );
  }

  class Flarum9HzXyzHomeTagPanel extends Component {
    oninit(vnode) {
      super.oninit(vnode);
      this.flarum9hzXyzScrollState = { canScrollUp: false, canScrollDown: false };
      this.flarum9hzXyzUpdateScrollState = this.flarum9hzXyzUpdateScrollState.bind(this);
      this.flarum9hzXyzScheduleScrollState = this.flarum9hzXyzScheduleScrollState.bind(this);
    }

    oncreate(vnode) {
      super.oncreate(vnode);
      this.flarum9hzXyzTagScroller = vnode.dom.querySelector('.Flarum9HzXyz-homeTagsScroller');
      if (!this.flarum9hzXyzTagScroller) return;

      this.flarum9hzXyzTagScroller.addEventListener('scroll', this.flarum9hzXyzScheduleScrollState, { passive: true });
      window.addEventListener('resize', this.flarum9hzXyzScheduleScrollState);
      window.visualViewport?.addEventListener('resize', this.flarum9hzXyzScheduleScrollState);

      if (typeof ResizeObserver !== 'undefined') {
        this.flarum9hzXyzTagResizeObserver = new ResizeObserver(this.flarum9hzXyzScheduleScrollState);
        this.flarum9hzXyzTagResizeObserver.observe(this.flarum9hzXyzTagScroller);
        this.flarum9hzXyzTagResizeObserver.observe(vnode.dom);
        if (vnode.dom.parentElement) this.flarum9hzXyzTagResizeObserver.observe(vnode.dom.parentElement);
      }

      this.flarum9hzXyzUpdateScrollState();
      this.flarum9hzXyzScheduleScrollState();
      this.flarum9hzXyzScrollStateTimer = window.setTimeout(this.flarum9hzXyzScheduleScrollState, 120);
    }

    onupdate(vnode) {
      super.onupdate(vnode);
      this.flarum9hzXyzUpdateScrollState();
      this.flarum9hzXyzScheduleScrollState();
    }

    onremove(vnode) {
      super.onremove(vnode);
      if (this.flarum9hzXyzTagScroller) {
        this.flarum9hzXyzTagScroller.removeEventListener('scroll', this.flarum9hzXyzScheduleScrollState);
      }
      window.removeEventListener('resize', this.flarum9hzXyzScheduleScrollState);
      window.visualViewport?.removeEventListener('resize', this.flarum9hzXyzScheduleScrollState);
      if (this.flarum9hzXyzTagResizeObserver) this.flarum9hzXyzTagResizeObserver.disconnect();
      if (this.flarum9hzXyzScrollStateFrame) window.cancelAnimationFrame(this.flarum9hzXyzScrollStateFrame);
      if (this.flarum9hzXyzScrollStateTimer) window.clearTimeout(this.flarum9hzXyzScrollStateTimer);
    }

    flarum9hzXyzScheduleScrollState() {
      if (this.flarum9hzXyzScrollStateFrame) return;

      this.flarum9hzXyzScrollStateFrame = window.requestAnimationFrame(() => {
        this.flarum9hzXyzScrollStateFrame = null;
        this.flarum9hzXyzUpdateScrollState();
      });
    }

    flarum9hzXyzUpdateScrollState() {
      const element = this.flarum9hzXyzTagScroller;
      if (!element) return;

      const nextState = {
        canScrollUp: element.scrollTop > 2,
        canScrollDown: element.scrollTop + element.clientHeight < element.scrollHeight - 2,
      };

      if (
        nextState.canScrollUp !== this.flarum9hzXyzScrollState.canScrollUp ||
        nextState.canScrollDown !== this.flarum9hzXyzScrollState.canScrollDown
      ) {
        this.flarum9hzXyzScrollState = nextState;
        m.redraw();
      }
    }

    view() {
      const tags = getHomepageTags();
      if (!tags.length) return null;

      const state = this.flarum9hzXyzScrollState;

      return m(
        'aside.Flarum9HzXyz-homeTags',
        {
          'aria-label': '标签',
        },
        m(
          `div.Flarum9HzXyz-homeTagsScroller${state.canScrollUp ? '.hasScrollUp' : ''}${state.canScrollDown ? '.hasScrollDown' : ''}`,
          tags.map((tag) => renderHomepageTagLink(tag))
        ),
        state.canScrollUp
          ? m('div.Flarum9HzXyz-homeTagsScrollHint.isUp', [
              m('span.Flarum9HzXyz-homeTagsScrollArrow', '↑'),
              m('span', '上滑查看更多'),
            ])
          : null,
        state.canScrollDown
          ? m('div.Flarum9HzXyz-homeTagsScrollHint.isDown', [
              m('span.Flarum9HzXyz-homeTagsScrollArrow', '↓'),
              m('span', '下滑查看更多'),
            ])
          : null
      );
    }
  }

  function renderHomepageTags() {
    if (!getHomepageTags().length) return null;

    return m(Flarum9HzXyzHomeTagPanel, {
      className: 'Flarum9HzXyz-homeTags',
    });
  }

  function ensureMobileDrawerTagsLoaded() {
    if (
      !app.tagList ||
      typeof app.tagList.load !== 'function' ||
      app.tagList.loadedIncludes?.has('parent') ||
      app.flarum9hzXyzMobileDrawerTagsLoading
    ) {
      return;
    }

    app.flarum9hzXyzMobileDrawerTagsLoading = true;
    app.tagList
      .load(['parent'])
      .catch(() => {})
      .finally(() => {
        app.flarum9hzXyzMobileDrawerTagsLoading = false;
        m.redraw();
      });
  }

  class Flarum9HzXyzMobileDrawerTagPanel extends Component {
    oninit(vnode) {
      super.oninit(vnode);
      this.flarum9hzXyzScrollState = { canScrollUp: false, canScrollDown: false };
      this.flarum9hzXyzUpdateScrollState = this.flarum9hzXyzUpdateScrollState.bind(this);
    }

    oncreate(vnode) {
      super.oncreate(vnode);
      ensureMobileDrawerTagsLoaded();
      this.flarum9hzXyzTagScroller = vnode.dom.querySelector('.Flarum9HzXyz-mobileDrawerTagScroller');
      if (!this.flarum9hzXyzTagScroller) return;

      this.flarum9hzXyzTagScroller.addEventListener('scroll', this.flarum9hzXyzUpdateScrollState, { passive: true });
      window.addEventListener('resize', this.flarum9hzXyzUpdateScrollState);

      if (typeof ResizeObserver !== 'undefined') {
        this.flarum9hzXyzTagResizeObserver = new ResizeObserver(this.flarum9hzXyzUpdateScrollState);
        this.flarum9hzXyzTagResizeObserver.observe(this.flarum9hzXyzTagScroller);
      }

      this.flarum9hzXyzUpdateScrollState();
    }

    onupdate(vnode) {
      super.onupdate(vnode);
      this.flarum9hzXyzUpdateScrollState();
    }

    onremove(vnode) {
      super.onremove(vnode);
      if (this.flarum9hzXyzTagScroller) {
        this.flarum9hzXyzTagScroller.removeEventListener('scroll', this.flarum9hzXyzUpdateScrollState);
      }
      window.removeEventListener('resize', this.flarum9hzXyzUpdateScrollState);
      if (this.flarum9hzXyzTagResizeObserver) this.flarum9hzXyzTagResizeObserver.disconnect();
    }

    flarum9hzXyzUpdateScrollState() {
      const element = this.flarum9hzXyzTagScroller;
      if (!element) return;

      const nextState = {
        canScrollUp: element.scrollTop > 2,
        canScrollDown: element.scrollTop + element.clientHeight < element.scrollHeight - 2,
      };

      if (
        nextState.canScrollUp !== this.flarum9hzXyzScrollState.canScrollUp ||
        nextState.canScrollDown !== this.flarum9hzXyzScrollState.canScrollDown
      ) {
        this.flarum9hzXyzScrollState = nextState;
        m.redraw();
      }
    }

    view() {
      const tags = getHomepageTags();
      const state = this.flarum9hzXyzScrollState;

      return m(
        'section.Flarum9HzXyz-mobileDrawerTags',
        {
          'aria-label': '标签',
        },
        m(
          `div.Flarum9HzXyz-mobileDrawerTagScroller${state.canScrollUp ? '.hasScrollUp' : ''}${state.canScrollDown ? '.hasScrollDown' : ''}`,
          tags.map((tag) => renderHomepageTagLink(tag, 'Flarum9HzXyz-mobileDrawerTag', 'mobile-drawer'))
        ),
        state.canScrollUp
          ? m('div.Flarum9HzXyz-mobileDrawerScrollHint.isUp', [
              m('span.Flarum9HzXyz-mobileDrawerScrollArrow', '↑'),
              m('span', '上滑查看更多'),
            ])
          : null,
        state.canScrollDown
          ? m('div.Flarum9HzXyz-mobileDrawerScrollHint.isDown', [
              m('span.Flarum9HzXyz-mobileDrawerScrollArrow', '↓'),
              m('span', '下滑查看更多'),
            ])
          : null
      );
    }
  }

  function fofLinksRegistry(path) {
    const module = flarum.reg.get('fof-links', path);

    return module && module.default !== undefined ? module.default : module;
  }

  function mobileDrawerLinkHasChildren(link, links = app.store.all('links')) {
    const linkId = typeof link.id === 'function' ? String(link.id()) : null;

    return links.some((candidate) => {
      if (typeof candidate.parent !== 'function') return false;
      const parent = candidate.parent();
      if (parent === link) return true;

      return linkId && parent && typeof parent.id === 'function' && String(parent.id()) === linkId;
    });
  }

  function getMobileDrawerLinks() {
    const allLinks = app.store.all('links');
    const links = allLinks
      .filter((link) => link && !(typeof link.isChild === 'function' && link.isChild()))
      .filter((link) => !(typeof link.isLabel === 'function' && link.isLabel()) || mobileDrawerLinkHasChildren(link, allLinks));

    return links
      .slice()
      .sort((left, right) => {
        const leftPosition = typeof left.position === 'function' ? Number(left.position()) : 0;
        const rightPosition = typeof right.position === 'function' ? Number(right.position()) : 0;

        return (Number.isFinite(leftPosition) ? leftPosition : 0) - (Number.isFinite(rightPosition) ? rightPosition : 0);
      })
      .slice(0, 3);
  }

  function renderMobileDrawerLink(link) {
    const links = app.store.all('links');
    const hasChildren = mobileDrawerLinkHasChildren(link, links);
    const LinkItem = fofLinksRegistry('forum/components/LinkItem');
    const LinkDropdown = fofLinksRegistry('forum/components/LinkDropdown');
    const LabelDropdown = fofLinksRegistry('forum/components/LabelDropdown');

    if (hasChildren) {
      const DropdownComponent = typeof link.isLabel === 'function' && link.isLabel() ? LabelDropdown : LinkDropdown;

      if (DropdownComponent) {
        return m(DropdownComponent, {
          key: `flarum-9hz-xyz-mobile-link-${link.id()}`,
          link,
          className: 'Flarum9HzXyz-mobileDrawerLink',
        });
      }
    }

    if (typeof link.isLabel === 'function' && link.isLabel()) return null;
    if (LinkItem) {
      return m(LinkItem, {
        key: `flarum-9hz-xyz-mobile-link-${link.id()}`,
        link,
        className: 'Flarum9HzXyz-mobileDrawerLink',
      });
    }

    const url = typeof link.url === 'function' ? link.url() : '#';
    const internal = typeof link.isInternal === 'function' && link.isInternal();
    const href = internal && url.startsWith('/') ? `${app.forum.attribute('baseUrl')}${url}` : url;

    return m(
      'a.Flarum9HzXyz-mobileDrawerLink',
      {
        key: `flarum-9hz-xyz-mobile-link-${link.id()}`,
        href,
        target: typeof link.isNewtab === 'function' && link.isNewtab() ? '_blank' : undefined,
        rel: typeof link.isNewtab === 'function' && link.isNewtab() ? 'noopener noreferrer' : undefined,
      },
      typeof link.title === 'function' ? link.title() : ''
    );
  }

  function renderMobileDrawerLinks() {
    const links = getMobileDrawerLinks();
    if (!links.length) return null;

    return m(
      `section.Flarum9HzXyz-mobileDrawerLinks.isCount${links.length}`,
      { 'aria-label': '自定义链接' },
      links.map(renderMobileDrawerLink)
    );
  }

  function renderMobileGuestControls() {
    const controls = [];

    if (app.forum.attribute('allowSignUp')) {
      controls.push(
        m(
          Button,
          {
            className: 'Button Button--link',
            onclick: () => app.modal.show(() => flarum.reg.asyncModuleImport('flarum/forum/components/SignUpModal')),
          },
          app.translator.trans('core.forum.header.sign_up_link')
        )
      );
    }

    controls.push(
      m(
        Button,
        {
          className: 'Button Button--link',
          onclick: () => app.modal.show(() => flarum.reg.asyncModuleImport('flarum/forum/components/LogInModal')),
        },
        app.translator.trans('core.forum.header.log_in_link')
      )
    );

    return m('div.Flarum9HzXyz-mobileDrawerGuestControls', controls);
  }

  function renderHomeComposerPlaceholder(page, isPhone) {
    return m(
      'div.Flarum9HzXyz-composerPlaceholder',
      {
        onclick: () => openHomeComposer(page, isPhone),
      },
      [
        app.session.user
          ? m('div.Flarum9HzXyz-composerPlaceholder-avatar', m(Avatar, { user: app.session.user, className: 'Flarum9HzXyz-avatar' }))
          : null,
        m('div.Flarum9HzXyz-composerPlaceholder-input', '说点什么吧'),
      ]
    );
  }

  // OverflowingList normally subtracts fixed siblings from its container to
  // find the room available to it. In this header the composer placeholder is
  // a flexible sibling, so its current width would feed back into the list's
  // collapse decision. Instead, reserve up to the CSS-defined maximum for the
  // navigation and let the placeholder take the remaining width.
  override(OverflowingList.prototype, 'availableWidth', function (original, list) {
    const parent = list.parentElement;
    if (!parent || !parent.classList.contains('Flarum9HzXyz-headerNavigation')) {
      return original(list);
    }

    const container = parent.parentElement;
    if (!container) return original(list);

    const containerStyle = getComputedStyle(container);
    const containerWidth =
      container.getBoundingClientRect().width -
      parseFloat(containerStyle.paddingLeft || '0') -
      parseFloat(containerStyle.paddingRight || '0');
    const maxWidthSetting = containerStyle
      .getPropertyValue('--flarum-9hz-xyz-header-navigation-max-width')
      .trim() || '45%';
    const maxNavigationWidth = maxWidthSetting.endsWith('%')
      ? containerWidth * (parseFloat(maxWidthSetting) / 100)
      : parseFloat(maxWidthSetting);
    const itemWidths = Array.isArray(this.itemWidths) ? this.itemWidths : [];
    const listGap = parseFloat(getComputedStyle(list).columnGap) || 0;
    const itemsWidth = itemWidths.reduce((total, width) => total + width, 0)
      + listGap * Math.max(0, itemWidths.length - 1);

    return Math.max(0, Math.min(itemsWidth, maxNavigationWidth));
  });

  override(HeaderPrimary.prototype, 'view', function (original, vnode) {
    const controls = original(vnode);

    if (isMobileViewport() || !isHomepage()) return controls;

    // Header items can change when the session changes (for example after
    // logging in). Remount the overflowing list with a stable item-based key
    // so it measures the new row instead of retaining a stale collapsed count.
    const itemNames = (controls.attrs?.items || []).map((item) => item?.itemName || '').join('|');
    controls.key = `${app.session.user ? app.session.user.id() : 'guest'}:${itemNames}`;

    return m('div.Flarum9HzXyz-headerPrimaryContent', [
      m('div.Flarum9HzXyz-headerNavigation', controls),
      renderHomeComposerPlaceholder(flarum9hzXyzIndexPage, false),
    ]);
  });

  override(HeaderSecondary.prototype, 'view', function (original, vnode) {
    const screen = typeof app.screen === 'function' ? app.screen() : null;
    if (screen ? screen !== 'phone' : !window.matchMedia('(max-width: 767.98px)').matches) return original(vnode);

    const showTheme = app.allowUserColorScheme && app.forum.attribute('showThemeSelector');
    const links = renderMobileDrawerLinks();

    return m('div.Flarum9HzXyz-mobileDrawer', [
      m('section.Flarum9HzXyz-mobileDrawerTop', [
        m(
          'div.Flarum9HzXyz-mobileDrawerAccount',
          app.session.user ? m(SessionDropdown) : renderMobileGuestControls()
        ),
        showTheme ? m('div.Flarum9HzXyz-mobileDrawerTheme', m(ThemeSwitcher)) : null,
      ]),
      m(
        'section.Flarum9HzXyz-mobileDrawerSearch',
        m(GlobalSearch, { state: app.search.state })
      ),
      m(Flarum9HzXyzMobileDrawerTagPanel),
      links,
    ]);
  });

  function scheduleHomeToolbarPositioning(page) {
    if (page.flarum9hzXyzToolbarPositionFrame) return;

    page.flarum9hzXyzToolbarPositionFrame = window.requestAnimationFrame(() => {
      page.flarum9hzXyzToolbarPositionFrame = null;

      const indexPage = page.flarum9hzXyzIndexElement;
      if (!indexPage || !indexPage.isConnected) return;

      const group = indexPage.querySelector('.Flarum9HzXyz-cardGroup');
      if (!group || !group.isConnected) return;

      const leftRail = group.querySelector('.Flarum9HzXyz-homeLeftRail');
      const rightRail = group.querySelector('.Flarum9HzXyz-homeRightRail');

      if (isMobileViewport()) {
        if (rightRail) rightRail.classList.remove('isFixed');
        return;
      }

      const view = leftRail && leftRail.querySelector('.IndexPage-toolbar-view');
      const tagsRail = leftRail && leftRail.querySelector('.Flarum9HzXyz-homeTagsRail');
      const header = document.getElementById('header');
      const bottomGap = 12;
      const headerBottom = header
        ? Math.max(0, header.getBoundingClientRect().bottom)
        : parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 52;
      const stickyTop = Math.round((headerBottom + 12) * 100) / 100;
      const availableHeight = Math.max(0, window.innerHeight - stickyTop - bottomGap);
      const toCssPx = (value) => `${Math.round(value * 100) / 100}px`;
      const setPropertyIfChanged = (element, property, value) => {
        if (element.style.getPropertyValue(property) !== value) {
          element.style.setProperty(property, value);
        }
      };

      setPropertyIfChanged(group, '--flarum-9hz-xyz-home-rail-top', toCssPx(stickyTop));

      if (tagsRail && view) {
        // Measure the actual offset of the tag panel so the selector and
        // spacing between them are accounted for.
        const leftRailTop = leftRail.getBoundingClientRect().top;
        const tagsRailOffset = Math.max(0, tagsRail.getBoundingClientRect().top - leftRailTop);
        const tagsMaxHeight = Math.max(0, availableHeight - tagsRailOffset);
        const tagsMaxHeightValue = toCssPx(tagsMaxHeight);
        setPropertyIfChanged(group, '--flarum-9hz-xyz-home-rail-max-height', tagsMaxHeightValue);
        setPropertyIfChanged(group, '--flarum-9hz-xyz-home-tags-max-height', tagsMaxHeightValue);
      }

      if (rightRail) {
        const railHeight = rightRail.getBoundingClientRect().height;
        rightRail.classList.toggle('isFixed', railHeight <= availableHeight + 0.5);
      }
    });
  }

  function initializeHomeToolbarPositioning(page) {
    const indexPage = document.querySelector('.IndexPage.Flarum9HzXyz-homeIndex');
    if (!indexPage) return;

    page.flarum9hzXyzIndexElement = indexPage;
    const schedule = () => scheduleHomeToolbarPositioning(page);
    page.flarum9hzXyzToolbarMutationObserver = new MutationObserver(schedule);
    page.flarum9hzXyzToolbarMutationObserver.observe(indexPage, { childList: true, subtree: true });

    if (typeof ResizeObserver !== 'undefined') {
      page.flarum9hzXyzToolbarResizeObserver = new ResizeObserver(schedule);
      const observedElements = [
        indexPage,
        indexPage.querySelector('.Flarum9HzXyz-cardGroup'),
        indexPage.querySelector('.Flarum9HzXyz-homeLeftRail'),
        indexPage.querySelector('.Flarum9HzXyz-homeRightRail'),
        indexPage.querySelector('.Flarum9HzXyz-homeTagsRail'),
        indexPage.querySelector('.Flarum9HzXyz-homeAds'),
        indexPage.querySelector('.IndexPage-toolbar-view'),
        indexPage.querySelector('.IndexPage-toolbar-action'),
      ];

      observedElements.filter(Boolean).forEach((element) => {
        page.flarum9hzXyzToolbarResizeObserver.observe(element);
      });
    }

    window.addEventListener('resize', schedule);
    page.flarum9hzXyzToolbarResizeHandler = schedule;
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', schedule);
      page.flarum9hzXyzToolbarVisualViewport = window.visualViewport;
    }
    schedule();
  }

  function initializeHomeSortScrollRestoration() {
    const pending = flarum9hzXyzSortScrollRestore;
    const results = document.querySelector('.IndexPage.Flarum9HzXyz-homeIndex .IndexPage-results');
    if (!pending || !results) return;

    if (flarum9hzXyzSortScrollRestoreObserver) {
      flarum9hzXyzSortScrollRestoreObserver.disconnect();
    }
    if (flarum9hzXyzSortScrollResizeObserver) {
      flarum9hzXyzSortScrollResizeObserver.disconnect();
    }

    let observer;
    const restoreWhenReady = () => {
      if (flarum9hzXyzSortScrollRestore !== pending) {
        observer.disconnect();
        if (flarum9hzXyzSortScrollRestoreObserver === observer) flarum9hzXyzSortScrollRestoreObserver = null;
        return;
      }
      if (!isHomepage()) {
        clearHomeSortScrollRestore(pending, false);
        return;
      }

      const hasDiscussions = results.querySelector('.DiscussionList-discussions > li');
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (maxScroll >= pending.scrollTop) window.scrollTo(0, pending.scrollTop);

      const appRoot = document.getElementById('app');
      const appRect = appRoot && appRoot.getBoundingClientRect();
      const contentMaxScroll = appRect
        ? Math.max(0, appRect.bottom + window.scrollY - window.innerHeight)
        : 0;
      if (hasDiscussions && contentMaxScroll >= pending.scrollTop) {
        clearHomeSortScrollRestore(pending, true);
      }
    };

    observer = new MutationObserver(restoreWhenReady);
    flarum9hzXyzSortScrollRestoreObserver = observer;
    observer.observe(results, { childList: true, subtree: true });
    if (typeof ResizeObserver !== 'undefined') {
      flarum9hzXyzSortScrollResizeObserver = new ResizeObserver(restoreWhenReady);
      flarum9hzXyzSortScrollResizeObserver.observe(document.getElementById('app') || results);
    }
    restoreWhenReady();
  }

  function clearHomeSortScrollRestore(pending, restoreScroll) {
    if (flarum9hzXyzSortScrollRestore !== pending) return;

    document.documentElement.style.minHeight = pending.previousRootMinHeight;
    flarum9hzXyzSortScrollRestore = null;
    if (flarum9hzXyzSortScrollRestoreTimer) {
      window.clearTimeout(flarum9hzXyzSortScrollRestoreTimer);
      flarum9hzXyzSortScrollRestoreTimer = null;
    }
    if (flarum9hzXyzSortScrollRestoreObserver) {
      flarum9hzXyzSortScrollRestoreObserver.disconnect();
      flarum9hzXyzSortScrollRestoreObserver = null;
    }
    if (flarum9hzXyzSortScrollResizeObserver) {
      flarum9hzXyzSortScrollResizeObserver.disconnect();
      flarum9hzXyzSortScrollResizeObserver = null;
    }

    if (restoreScroll) {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo(0, Math.min(pending.scrollTop, maxScroll));
    }
  }

  function initializeNotificationCountPolling() {
    if (app.flarum9hzXyzNotificationCountTimer) return;

    const configuredInterval = Number(app.forum.attribute('flarum9hzXyzPollInterval'));
    const intervalSeconds = Number.isFinite(configuredInterval)
      ? Math.max(5, Math.min(3600, configuredInterval))
      : 30;

    app.flarum9hzXyzNotificationCountTimer = window.setInterval(() => {
      if (
        app.session.user &&
        document.visibilityState === 'visible' &&
        (isHomepage() || isMobileViewport())
      ) {
        refreshNotificationCounts();
      }
    }, intervalSeconds * 1000);
  }

  function refreshNotificationCounts() {
    if (app.flarum9hzXyzNotificationCountRequest || !app.session.user) return;

    const userId = String(app.session.user.id());
    app.flarum9hzXyzNotificationCountRequest = app
      .request({
        method: 'GET',
        url: `${app.forum.attribute('apiUrl')}/users/${encodeURIComponent(userId)}`,
        timeout: 10000,
        errorHandler: () => {},
      })
      .then((payload) => {
        if (!app.session.user || String(app.session.user.id()) !== userId) return;

        app.store.pushPayload(payload);
        m.redraw();
      })
      .catch(() => {
        // Keep the last successful notification counts and retry next interval.
      })
      .finally(() => {
        app.flarum9hzXyzNotificationCountRequest = null;
      });
  }

  function initializeUnreadPolling(page) {
    if (!app.session.user || !isHomepage() || page.flarum9hzXyzPollTimer) return;

    const configuredInterval = Number(app.forum.attribute('flarum9hzXyzPollInterval'));
    const intervalSeconds = Number.isFinite(configuredInterval)
      ? Math.max(5, Math.min(3600, configuredInterval))
      : 30;

    page.flarum9hzXyzUnreadSince = Date.now() - 1000;
    page.flarum9hzXyzUnreadCount = 0;
    page.flarum9hzXyzUnreadLoading = false;
    page.flarum9hzXyzPollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && isHomepage()) {
        pollUnreadDiscussionCount(page);
      }
    }, intervalSeconds * 1000);
  }

  function getDisplayedDiscussionIds(page) {
    const ids = new Set();
    const pages = app.discussions && typeof app.discussions.getPages === 'function'
      ? app.discussions.getPages()
      : [];

    pages.forEach((discussionPage) => {
      (discussionPage.items || []).forEach((discussion) => {
        if (discussion && typeof discussion.id === 'function') {
          ids.add(String(discussion.id()));
        }
      });
    });

    return ids;
  }

  function pollUnreadDiscussionCount(page) {
    if (page.flarum9hzXyzPollRequest) return page.flarum9hzXyzPollRequest;

    const params = new URLSearchParams();
    params.set('since', String(page.flarum9hzXyzUnreadSince));
    getDisplayedDiscussionIds(page).forEach((id) => params.append('exclude[]', id));

    page.flarum9hzXyzPollRequest = app
      .request({
        method: 'GET',
        url: `${app.forum.attribute('apiUrl')}/flarum-9hz-xyz/unread-count?${params.toString()}`,
        timeout: 10000,
        errorHandler: () => {}, // Suppress Flarum's global alert for background polling failures.
      })
      .then((response) => {
        page.flarum9hzXyzUnreadCount = Number(response.count) || 0;
        m.redraw();
      })
      .catch(() => {
        // Keep the last successful count; the next interval will retry.
      })
      .finally(() => {
        page.flarum9hzXyzPollRequest = null;
      });

    return page.flarum9hzXyzPollRequest;
  }

  function refreshUnreadDiscussions(page) {
    if (page.flarum9hzXyzUnreadLoading) return;

    page.flarum9hzXyzUnreadLoading = true;
    m.redraw();

    const refresh = app.discussions.refresh();
    if (app.session.user) app.store.find('users', app.session.user.id());

    return refresh
      .then(() => {
        // The native refresh replaces the current list, so start a new unread
        // window from this successful refresh and remove the notice.
        page.flarum9hzXyzUnreadSince = Date.now();
        page.flarum9hzXyzUnreadCount = 0;
      })
      .catch((error) => {
        console.error('Unable to refresh discussions.', error);
        app.alerts.show({ type: 'error' }, '刷新帖子失败，请稍后重试。');
      })
      .finally(() => {
        page.flarum9hzXyzUnreadLoading = false;
        m.redraw();
      });
  }

  function initializeHomeComposer(page) {
    if (
      !isHomepage() ||
      !app.session.user ||
      page.flarum9hzXyzComposerState ||
      page.flarum9hzXyzComposerLoading ||
      page.flarum9hzXyzComposerFailed
    ) {
      return;
    }

    function setDefaultTag() {
      const tag = app.store.all('tags').find((candidate) => candidate.slug() === 'news');

      if (!tag) {
        page.flarum9hzXyzComposerFailed = true;
        app.alerts.show({ type: 'error' }, '无法找到默认标签“大杂烩”（news），请检查标签设置。');
        return;
      }

      const composer = new ComposerState();
      composer.fields.tags = [tag];
      composer.load(loadDiscussionComposer, { user: app.session.user });
      page.flarum9hzXyzDefaultTag = tag;
      page.flarum9hzXyzComposerState = composer;
      m.redraw();
    }

    const tag = app.store.all('tags').find((candidate) => candidate.slug() === 'news');
    if (tag) {
      const composer = new ComposerState();
      composer.fields.tags = [tag];
      composer.load(loadDiscussionComposer, { user: app.session.user });
      page.flarum9hzXyzDefaultTag = tag;
      page.flarum9hzXyzComposerState = composer;
      return;
    }

    page.flarum9hzXyzComposerLoading = true;
    app.tagList.load(['parent']).then(
      () => {
        page.flarum9hzXyzComposerLoading = false;
        setDefaultTag();
      },
      (error) => {
        page.flarum9hzXyzComposerLoading = false;
        page.flarum9hzXyzComposerFailed = true;
        if (typeof error?.status === 'number') return;
        throw error;
      }
    );
  }

  function setupHomeComposerDefaults(page, composer) {
    if (page && page.flarum9hzXyzDefaultTag) {
      composer.fields.tags = [page.flarum9hzXyzDefaultTag];
    }
  }

  async function focusHomeComposerEditor(composer) {
    if (typeof composer.editorReady === 'function') await composer.editorReady();

    window.setTimeout(() => {
      if (!composer.isVisible()) return;

      const editor = document.querySelector('#composer .TextEditor-editor');
      if (editor) editor.focus();
    }, 250);
  }

  async function openHomeComposer(page, fullScreen = false) {
    if (!app.session.user) {
      showLoginModal();
      return;
    }

    page ||= flarum9hzXyzIndexPage;
    if (!page) return;
    initializeHomeComposer(page);

    const composer = page.flarum9hzXyzComposerState;
    if (!composer) return;
    if (!composer.bodyMatches('flarum/forum/components/DiscussionComposer')) {
      await composer.load(loadDiscussionComposer, { user: app.session.user });
    }
    setupHomeComposerDefaults(page, composer);
    await composer.show();
    if (fullScreen && typeof composer.fullScreen === 'function') {
      composer.fullScreen();
    }
    await focusHomeComposerEditor(composer);
  }

  function updateHomeComposerOverlay(composer) {
    const appRoot = document.getElementById('app');
    const composerRoot = document.getElementById('composer');
    const isOpen = composer.isVisible();

    if (appRoot) appRoot.classList.toggle('Flarum9HzXyz-homeComposerOpen', isOpen);
    if (!composerRoot) return;

    composerRoot.setAttribute('aria-hidden', String(!isOpen));
    if (isOpen) {
      composerRoot.setAttribute('role', 'dialog');
      composerRoot.setAttribute('aria-modal', 'true');
      composerRoot.setAttribute('aria-label', '发帖');
    } else {
      composerRoot.removeAttribute('role');
      composerRoot.removeAttribute('aria-modal');
      composerRoot.removeAttribute('aria-label');
    }
  }

  function extractPlainText(html) {
    const temp = document.createElement('div');
    temp.innerHTML = html || '';
    return (temp.textContent || temp.innerText || '').replace(/\s+/g, ' ').trim();
  }

  function truncateHtmlAtCharacterLimit(html, limit) {
    const container = document.createElement('div');
    container.innerHTML = html || '';

    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.parentElement && node.parentElement.closest('script, style')
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      },
    });
    let characterCount = 0;
    let started = false;
    let inWhitespace = false;
    let cutoffNode = null;
    let cutoffOffset = 0;

    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = node.nodeValue || '';

      for (let offset = 0; offset < text.length; offset++) {
        if (/\s/.test(text[offset])) {
          if (!started || inWhitespace) continue;
          inWhitespace = true;
        } else {
          started = true;
          inWhitespace = false;
        }

        characterCount++;
        if (characterCount === limit) {
          cutoffNode = node;
          cutoffOffset = offset + 1;
          break;
        }
      }

      if (cutoffNode) break;
    }

    if (!cutoffNode) return container.innerHTML;

    const firstImageAfterCutoff = [...container.querySelectorAll('img')].find(
      (image) =>
        (cutoffNode.compareDocumentPosition(image) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
    );

    cutoffNode.nodeValue = `${(cutoffNode.nodeValue || '')
      .slice(0, cutoffOffset)
      .replace(/\s+$/, '')}…`;

    let currentNode = cutoffNode;
    while (currentNode && currentNode !== container) {
      let sibling = currentNode.nextSibling;
      while (sibling) {
        const nextSibling = sibling.nextSibling;
        if (sibling.nodeType !== Node.ELEMENT_NODE || sibling.tagName !== 'SCRIPT') {
          sibling.parentNode.removeChild(sibling);
        }
        sibling = nextSibling;
      }
      currentNode = currentNode.parentNode;
    }

    if (firstImageAfterCutoff) {
      const imageHolder = document.createElement('p');
      imageHolder.appendChild(firstImageAfterCutoff.cloneNode(true));
      container.appendChild(imageHolder);
    }

    return container.innerHTML;
  }

  function formatTime(date) {
    if (!date) return '';
    if (typeof humanTime === 'function') {
      return humanTime(date);
    }
    return date.toLocaleString ? date.toLocaleString() : String(date);
  }

  function resizeTextEditor(editor) {
    const textarea =
      editor instanceof HTMLTextAreaElement ? editor : editor.querySelector('.TextEditor-editor');

    if (!textarea) return;

    textarea.style.height = 'auto';
    textarea.style.height = `${Math.max(textarea.scrollHeight, 64)}px`;
  }

  function postNumber(post) {
    return Number(typeof post.number === 'function' ? post.number() : 0);
  }

  function getReplyCount(discussion) {
    return Number(typeof discussion.replyCount === 'function' ? discussion.replyCount() : 0);
  }

  function redrawDiscussionItem(item) {
    if (item.subtree && typeof item.subtree.invalidate === 'function') {
      item.subtree.invalidate();
    }

    m.redraw();
  }

  function initializeReplyState(item, discussion) {
    const replyCount = getReplyCount(discussion);
    if (!item.flarum9hzXyzReplyState) {
      item.flarum9hzXyzReplyState = {
        posts: [],
        visibleCount: 5,
        nextOffset: 0,
        loaded: false,
        loading: false,
        error: false,
        hasMore: false,
        replyCount,
        localPostsCreated: 0,
      };
    } else {
      item.flarum9hzXyzReplyState.replyCount = Math.max(item.flarum9hzXyzReplyState.replyCount, replyCount);
    }

    return item.flarum9hzXyzReplyState;
  }

  function addReplies(state, posts) {
    const existingIds = new Set(state.posts.map((post) => String(post.id())));

    posts.forEach((post) => {
      if (postNumber(post) > 1 && !existingIds.has(String(post.id()))) {
        existingIds.add(String(post.id()));
        state.posts.push(post);
      }
    });

    state.posts.sort((a, b) => postNumber(b) - postNumber(a));
  }

  function loadReplies(item, discussion) {
    const state = initializeReplyState(item, discussion);
    if (state.loading) return;

    const initialLoad = !state.loaded;
    const offset = initialLoad ? 0 : state.nextOffset;
    const limit = initialLoad ? 6 : 5;
    const localPostsCreated = state.localPostsCreated;
    state.loading = true;
    state.error = false;
    redrawDiscussionItem(item);

    return app.store
      .find('posts', {
        filter: { discussion: discussion.id() },
        sort: '-number',
        page: { limit, offset },
      })
      .then(
        (posts) => {
          state.loading = false;
          state.loaded = true;
          addReplies(state, posts);
          state.nextOffset = offset + posts.length + (state.localPostsCreated - localPostsCreated);
          state.hasMore = posts.length === limit && state.posts.length < state.replyCount;
          state.visibleCount = initialLoad ? Math.min(5, state.posts.length) : state.posts.length;
          redrawDiscussionItem(item);
        },
        (error) => {
          state.loading = false;
          state.error = true;
          redrawDiscussionItem(item);

          if (typeof error?.status !== 'number') throw error;
        }
      );
  }

  function showMoreReplies(item, discussion) {
    const state = initializeReplyState(item, discussion);
    if (state.loading) return;

    if (!state.hasMore || state.posts.length >= state.replyCount) {
      state.visibleCount = state.posts.length;
      redrawDiscussionItem(item);
      return;
    }

    loadReplies(item, discussion);
  }

  function toggleReplyPanel(item, discussion) {
    if (!app.session.user) {
      showLoginModal();
      return;
    }

    if (typeof discussion.canReply === 'function' && !discussion.canReply()) return;

    if (item.flarum9hzXyzReplyTargetPostId) {
      const currentContent = item.flarum9hzXyzReplyComposer.fields.content() || '';
      const previousMention = item.flarum9hzXyzReplyMention || '';
      item.flarum9hzXyzReplyPrefill =
        previousMention && currentContent.startsWith(previousMention)
          ? currentContent.slice(previousMention.length)
          : currentContent;
      item.flarum9hzXyzReplyComposer.fields.content(item.flarum9hzXyzReplyPrefill);
      item.flarum9hzXyzReplyMention = '';
      item.flarum9hzXyzReplyTargetPostId = null;
    }

    item.flarum9hzXyzReplyOpen = !item.flarum9hzXyzReplyOpen;
    redrawDiscussionItem(item);
    if (!item.flarum9hzXyzReplyOpen) return;

    item.flarum9hzXyzReplyComposer = item.flarum9hzXyzReplyComposer || new ComposerState();
    const state = initializeReplyState(item, discussion);
    if (!state.loaded && !state.loading) loadReplies(item, discussion);
  }

  function focusInlineReplyEditor(card, isReplyTo = false) {
    if (!card || window.matchMedia('(max-width: 767px)').matches) return;

    const selector = isReplyTo
      ? '.Flarum9HzXyz-replyToEditor .TextEditor-editor'
      : '.Flarum9HzXyz-replyPanel > .Flarum9HzXyz-inlineReplyEditor .TextEditor-editor';
    const focus = () => {
      const editor = card.querySelector(selector);
      if (!editor) return false;

      editor.focus();
      if (typeof editor.setSelectionRange === 'function') {
        editor.setSelectionRange(editor.value.length, editor.value.length);
      }
      return true;
    };

    window.requestAnimationFrame(() => {
      if (!focus()) window.setTimeout(focus, 60);
    });
  }

  // Inline reply editor used inside the homepage reply panel (`createReplyPanel`).
  // It reuses Flarum's TextEditor with the composer state stored on the card item,
  // so drafts, mentions and submission behave like the core composer.
  // Card items are redrawn through Flarum's SubtreeRetainer, which ignores the
  // extra `m.redraw.sync()` that TextEditor relies on to swap its loading spinner
  // for the textarea. Start without the loading phase so the editor container is
  // in the first render and `TextEditor.onbuild` can build the textarea in place.
  class InlineReplyTextEditor extends TextEditor {
    oninit(vnode) {
      super.oninit(vnode);
      this.loading = false;
    }
  }

  class InlineReplyComposer extends Component {
    oninit(vnode) {
      super.oninit(vnode);

      this.composer = this.attrs.composer;
      this.submitting = false;
      this.editor = null;
      this.composer.fields.content(this.attrs.originalContent || '');
    }

    onremove() {
      if (!this.editor) return;

      if (this.composer && this.composer.editor === this.editor) {
        this.composer.editor = null;
        this.editor.destroy();
      }

      this.editor = null;
    }

    view() {
      return m('div.ComposerBody.Flarum9HzXyz-inlineReplyEditorBody', [
        m(InlineReplyTextEditor, {
          composer: this.composer,
          submitLabel: this.attrs.submitLabel || '发布',
          placeholder: this.attrs.placeholder || '写下你的回复…',
          disabled: this.submitting,
          value: this.composer.fields.content(),
          onchange: this.composer.fields.content,
          onsubmit: this.onsubmit.bind(this),
          onTextEditorBuilt: () => {
            this.editor = this.composer.editor;
            const textarea = this.element && this.element.querySelector('.TextEditor-editor');
            if (textarea) resizeTextEditor(textarea);
          },
        }),
      ]);
    }

    onsubmit() {
      const content = this.composer.fields.content();
      if (this.submitting || !content || !content.trim()) return;

      this.submitting = true;
      if (typeof this.attrs.redrawCard === 'function') {
        this.attrs.redrawCard();
      } else {
        m.redraw();
      }

      app.store
        .createRecord('posts')
        .save({
          content,
          relationships: { discussion: this.attrs.discussion },
        })
        .then(
          (post) => {
            this.submitting = false;
            if (typeof this.attrs.onPosted === 'function') {
              this.attrs.onPosted(post);
            } else {
              m.redraw();
            }
          },
          (error) => {
            this.submitting = false;
            if (typeof this.attrs.redrawCard === 'function') {
              this.attrs.redrawCard();
            } else {
              m.redraw();
            }

            if (typeof error?.status === 'number') return;
            throw error;
          }
        );
    }
  }

  function createReplyPanel(item, discussion) {
    const state = initializeReplyState(item, discussion);
    const replyComposer = item.flarum9hzXyzReplyComposer;

    function renderReplyEditor(isReplyTo) {
      return m(
        `div.Flarum9HzXyz-inlineReplyEditor${isReplyTo ? '.Flarum9HzXyz-replyToEditor' : ''}`,
        {
          oncreate: (vnode) => resizeTextEditor(vnode.dom),
          oninput: (event) => {
            if (event.target.matches('.TextEditor-editor')) resizeTextEditor(event.target);
          },
        },
        m(InlineReplyComposer, {
          key: `${item.flarum9hzXyzReplyComposerVersion || 0}-${item.flarum9hzXyzReplyTargetPostId || 'general'}`,
          composer: replyComposer,
          discussion,
          user: app.session.user,
          originalContent: item.flarum9hzXyzReplyPrefill || '',
          submitLabel: '发布',
          redrawCard: () => redrawDiscussionItem(item),
          onPosted: (post) => {
            addReplies(state, [post]);
            state.replyCount = Math.max(state.replyCount + 1, getReplyCount(discussion));
            state.visibleCount = Math.max(state.visibleCount, Math.min(5, state.posts.length));
            state.localPostsCreated++;
            if (state.loaded) state.nextOffset++;
            state.hasMore = state.posts.length < state.replyCount && state.hasMore;
            item.flarum9hzXyzReplyComposer.clear();
            item.flarum9hzXyzReplyTargetPostId = null;
            item.flarum9hzXyzReplyMention = '';
            item.flarum9hzXyzReplyPrefill = '';
            item.flarum9hzXyzReplyComposerVersion = (item.flarum9hzXyzReplyComposerVersion || 0) + 1;
            redrawDiscussionItem(item);
          },
        })
      );
    }

    function renderReplies() {
      const visibleReplies = state.posts.slice(0, state.visibleCount);
      const replyItems = visibleReplies.map((post) => {
        const replyUser = typeof post.user === 'function' ? post.user() : null;
        const replyUserUrl = replyUser ? app.route.user(replyUser) : null;
        const contentHtml = typeof post.contentHtml === 'function' ? post.contentHtml() : '';
        const postId = String(post.id());

        return m('div.Flarum9HzXyz-replyItem', { key: postId }, [
          m('div.Flarum9HzXyz-replyHeader', [
            replyUser
              ? m(
                  Link,
                  { href: replyUserUrl, className: 'Flarum9HzXyz-replyAvatarLink' },
                  m(Avatar, { user: replyUser, className: 'Flarum9HzXyz-replyAvatar' })
                )
              : null,
            replyUser
              ? m(Link, { href: replyUserUrl, className: 'Flarum9HzXyz-replyAuthor' }, replyUser.displayName())
              : m('span.Flarum9HzXyz-replyAuthor', '未知用户'),
            replyUser ? usernameHandleNode(replyUser) : null,
            m('span.Flarum9HzXyz-replyTime', formatTime(typeof post.createdAt === 'function' ? post.createdAt() : null)),
            m(
              'button.Button.Button--link.Flarum9HzXyz-replyTo',
              {
                type: 'button',
                onclick: (event) => {
                  event.stopPropagation();

                  if (!app.session.user) {
                    showLoginModal();
                    return;
                  }
                  if (typeof discussion.canReply === 'function' && !discussion.canReply()) return;

                  item.flarum9hzXyzReplyComposer = item.flarum9hzXyzReplyComposer || new ComposerState();
                  const currentContent = item.flarum9hzXyzReplyComposer.fields.content() || '';
                  const previousMention = item.flarum9hzXyzReplyMention || '';
                  const remainingContent =
                    previousMention && currentContent.startsWith(previousMention)
                      ? currentContent.slice(previousMention.length)
                      : currentContent;
                  const mention = `${app.mentionFormats.mentionable('post').replacement(post)} `;
                  item.flarum9hzXyzReplyMention = mention;
                  item.flarum9hzXyzReplyPrefill = `${mention}${remainingContent}`;
                  item.flarum9hzXyzReplyComposer.fields.content(item.flarum9hzXyzReplyPrefill);

                  item.flarum9hzXyzReplyTargetPostId = postId;
                  item.flarum9hzXyzReplyOpen = true;
                  const card = event.currentTarget.closest('.Flarum9HzXyz-cardItem');
                  redrawDiscussionItem(item);

                  const replyState = initializeReplyState(item, discussion);
                  if (!replyState.loaded && !replyState.loading) loadReplies(item, discussion);
                  focusInlineReplyEditor(card, true);
                },
              },
              '回复TA'
            ),
          ]),
          m(
            'div.Flarum9HzXyz-replyContent.Post-body',
            {
              oncreate: (vnode) => processPostBody(vnode.dom),
              onupdate: (vnode) => processPostBody(vnode.dom),
            },
            m.trust(contentHtml || '')
          ),
          item.flarum9hzXyzReplyTargetPostId === postId ? renderReplyEditor(true) : null,
        ]);
      });

      const controls = [];
      if (state.loading) {
        controls.push(
          m(
            'div.Flarum9HzXyz-replyStatus',
            { key: 'loading' },
            state.loaded ? '正在加载更多回复…' : '正在加载回复…'
          )
        );
      } else if (state.error) {
        controls.push(
          m(
            'button.Button.Button--link.Flarum9HzXyz-replyMore',
            {
              key: 'error',
              type: 'button',
              onclick: () => loadReplies(item, discussion),
            },
            '加载回复失败，点击重试'
          )
        );
      } else if (state.visibleCount < state.posts.length || state.hasMore) {
        controls.push(
          m(
            'button.Button.Button--link.Flarum9HzXyz-replyMore',
            {
              key: 'more',
              type: 'button',
              onclick: () => showMoreReplies(item, discussion),
            },
            '更多回复'
          )
        );
      } else if (state.loaded && state.posts.length === 0) {
        controls.push(m('div.Flarum9HzXyz-replyStatus', { key: 'empty' }, '暂无回复'));
      }

      return m('div.Flarum9HzXyz-replyList', [...replyItems, ...controls]);
    }

    const replyCount = Math.max(getReplyCount(discussion), state.replyCount);
    state.replyCount = replyCount;

    return m('div.Flarum9HzXyz-replyPanel', [
      item.flarum9hzXyzReplyTargetPostId ? null : renderReplyEditor(false),
      renderReplies(),
    ]);
  }

  extend(IndexPage.prototype, 'view', function (vnode) {
    if (!vnode) return;

    const classNames = new Set((vnode.attrs?.className || '').split(/\s+/).filter(Boolean));
    classNames.delete('Flarum9HzXyz-homeIndex');
    if (isHomepage()) classNames.add('Flarum9HzXyz-homeIndex');

    vnode.attrs = Object.assign({}, vnode.attrs || {}, {
      className: [...classNames].join(' '),
    });

    if (isHomepage()) moveHomepageComposerAndWrapFeed(vnode);
  });

  extend(IndexPage.prototype, 'oninit', function () {
    initializeHomeComposer(this);
    initializeUnreadPolling(this);
    if (isHomepage()) {
      flarum9hzXyzIndexPage = this;
      this.flarum9hzXyzDiscussionParamsKey = JSON.stringify(searchState.params());
      this.flarum9hzXyzInitialDefaultSortRefresh = !app.initialRoute && !m.route.param('sort');
    }
  });

  extend(IndexPage.prototype, 'onupdate', function () {
    if (isHomepage()) synchronizeHomepageDiscussionList(this);
  });

  extend(IndexPage.prototype, 'onremove', function () {
    if (this.flarum9hzXyzPollTimer) {
      window.clearInterval(this.flarum9hzXyzPollTimer);
      this.flarum9hzXyzPollTimer = null;
    }
    if (this.flarum9hzXyzToolbarMutationObserver) {
      this.flarum9hzXyzToolbarMutationObserver.disconnect();
      this.flarum9hzXyzToolbarMutationObserver = null;
    }
    if (this.flarum9hzXyzToolbarResizeObserver) {
      this.flarum9hzXyzToolbarResizeObserver.disconnect();
      this.flarum9hzXyzToolbarResizeObserver = null;
    }
    if (this.flarum9hzXyzToolbarResizeHandler) {
      window.removeEventListener('resize', this.flarum9hzXyzToolbarResizeHandler);
      this.flarum9hzXyzToolbarResizeHandler = null;
    }
    if (this.flarum9hzXyzToolbarVisualViewport) {
      this.flarum9hzXyzToolbarVisualViewport.removeEventListener(
        'resize',
        this.flarum9hzXyzToolbarResizeHandler
      );
      this.flarum9hzXyzToolbarVisualViewport = null;
    }
    if (this.flarum9hzXyzToolbarPositionFrame) {
      window.cancelAnimationFrame(this.flarum9hzXyzToolbarPositionFrame);
      this.flarum9hzXyzToolbarPositionFrame = null;
    }
    if (flarum9hzXyzSortScrollRestoreObserver) {
      flarum9hzXyzSortScrollRestoreObserver.disconnect();
      flarum9hzXyzSortScrollRestoreObserver = null;
    }
    if (flarum9hzXyzSortScrollResizeObserver) {
      flarum9hzXyzSortScrollResizeObserver.disconnect();
      flarum9hzXyzSortScrollResizeObserver = null;
    }
    if (!isHomepage()) {
      if (flarum9hzXyzSortScrollRestore) clearHomeSortScrollRestore(flarum9hzXyzSortScrollRestore, false);
    }
    if (flarum9hzXyzIndexPage === this) flarum9hzXyzIndexPage = null;
  });

  extend(IndexPage.prototype, 'setTitle', function () {
    if (isHomepage()) app.setTitle('');
  });

  extend(IndexPage.prototype, 'actionItems', function (items) {
    if (isHomepage()) items.remove('markAllAsRead');
  });

  extend(IndexPage.prototype, 'oncreate', function () {
    if (!isHomepage()) return;

    initializeHomeSortScrollRestoration();

    const params = searchState.params();
    const isPhone = window.matchMedia('(max-width: 767px)').matches;

    if (isPhone && params.sort && params.sort !== 'newest') {
      app.preloadedApiDocument();
      params.sort = 'newest';
      m.route.set(app.route(app.current.get('routeName'), params), null, {
        replace: true,
      });
    }

    if (!params.sort) {
      app.preloadedApiDocument();
      params.sort = 'newest';
      m.route.set(app.route(app.current.get('routeName'), params), null, {
        replace: true,
      });
    }

    if (params.sort === 'newest') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('sort')) {
        app.preloadedApiDocument();
        url.searchParams.delete('sort');
        window.history.replaceState(
          window.history.state,
          '',
          `${url.pathname}${url.search}${url.hash}`
        );
      }
    }

    if (this.flarum9hzXyzInitialDefaultSortRefresh) {
      app.preloadedApiDocument();
      app.discussions.refresh(1);
      this.flarum9hzXyzInitialDefaultSortRefresh = false;
    }

    initializeHomeToolbarPositioning(this);
  });

  extend(IndexPage.prototype, 'contentItems', function (items) {
    if (!isHomepage()) return;

    items.setPriority('toolbar', 107);

    if (app.session.user) initializeHomeComposer(this);

    const page = this;
    const canStartDiscussion = app.forum.attribute('canStartDiscussion') || !app.session.user;
    const isPhone = window.matchMedia('(max-width: 767px)').matches;

    const openCenterComposer = () => openHomeComposer(page, isPhone);

    items.add(
      'flarum9hzXyzMobilePostButton',
      m(
        'div.Flarum9HzXyz-mobilePostControl',
        m(
          'button.Button.Button--primary.Flarum9HzXyz-mobilePostButton',
          {
            type: 'button',
            disabled: !canStartDiscussion || (app.session.user && !page.flarum9hzXyzComposerState),
            onclick: openCenterComposer,
          },
          '发帖'
        )
      ),
      120
    );

    if (app.session.user) {
      if (page.flarum9hzXyzUnreadCount > 0) {
        items.add(
          'flarum9hzXyzUnreadNotice',
          m(
            'button.Button.Flarum9HzXyz-newMessages',
            {
              type: 'button',
              disabled: page.flarum9hzXyzUnreadLoading,
              onclick: () => refreshUnreadDiscussions(page),
            },
            page.flarum9hzXyzUnreadLoading
              ? '正在刷新帖子…'
              : `有 ${page.flarum9hzXyzUnreadCount} 个新的帖子，点击查看`
          ),
          108
        );
      }
    }

    if (!isPhone) {
      const homepageTags = renderHomepageTags();

      if (homepageTags) {
        items.add('flarum9hzXyzHomepageTags', homepageTags, 104);
      }
    }

    if (!app.session.user || !this.flarum9hzXyzComposerState) return;

    const composer = this.flarum9hzXyzComposerState;

    items.add(
      'flarum9hzXyzComposerModal',
      m(
        'div.Flarum9HzXyz-composerModal',
        {
          className: [
            composer.isVisible() ? 'isOpen' : '',
            composer.position === ComposerState.Position.FULLSCREEN ? 'isFullScreen' : '',
          ]
            .filter(Boolean)
            .join(' '),
          role: 'presentation',
          'aria-hidden': 'true',
          onclick: (event) => {
            if (event.target === event.currentTarget) composer.close();
          },
          oncreate: (vnode) => {
            vnode.dom._previousBodyOverflow = document.body.style.overflow;
            updateHomeComposerOverlay(composer);
            if (composer.isVisible()) {
              document.body.style.overflow = 'hidden';
              scheduleHomeToolbarPositioning(page);
            }
          },
          onupdate: (vnode) => {
            updateHomeComposerOverlay(composer);
            const bodyOverflow = composer.isVisible()
              ? 'hidden'
              : vnode.dom._previousBodyOverflow || '';
            if (document.body.style.overflow !== bodyOverflow) {
              document.body.style.overflow = bodyOverflow;
              scheduleHomeToolbarPositioning(page);
            }
          },
          onremove: (vnode) => {
            const appRoot = document.getElementById('app');
            const composerRoot = document.getElementById('composer');
            if (appRoot) appRoot.classList.remove('Flarum9HzXyz-homeComposerOpen');
            if (composerRoot) {
              composerRoot.setAttribute('aria-hidden', 'true');
              composerRoot.removeAttribute('role');
              composerRoot.removeAttribute('aria-modal');
              composerRoot.removeAttribute('aria-label');
            }
            document.body.style.overflow = vnode.dom._previousBodyOverflow || '';
          },
        }
      ),
      100
    );
  });

  extend(Navigation.prototype, 'view', function (vnode) {
    if (!this.attrs.drawer || !window.matchMedia('(max-width: 767px)').matches) return;

    if (app.session.user) {
      vnode.children.push(
        m(NotificationsDropdown, {
          state: app.notifications,
          className: 'NotificationsDropdown Flarum9HzXyz-mobileNotifications',
          buttonClassName: 'Button Button--icon',
        })
      );
    }
  });

  extend(DiscussionListItem.prototype, 'view', function (vnode) {
    if (!isHomepage()) return;

    const discussionListItem = this;
    const discussion = this.attrs.discussion;
    if (!discussion) return;

    const user = discussion.user();
    const userProfileUrl = user ? app.route.user(user) : null;
    const createdAt = discussion.createdAt();
    const firstPost =
      typeof discussion.firstPost === 'function' ? discussion.firstPost() : null;
    const contentHtml = firstPost ? firstPost.contentHtml() : '';
    const discussionUrl = app.route.discussion(discussion);
    const discussionTitle = String(discussion.title() || '').trim();
    const hasUserProvidedTitle =
      typeof discussion.attribute === 'function' &&
      discussion.attribute('flarum9hzXyzUserProvidedTitle') === true;

    const openDiscussionFromBody = (event) => {
      const target = event.target;

      if (
        target &&
        typeof target.closest === 'function' &&
        target.closest(
          'a, button, input, textarea, select, video, audio, img, figure, iframe, canvas, svg, [role="button"]'
        )
      ) {
        return;
      }

      if (window.getSelection && window.getSelection().toString()) return;

      m.route.set(discussionUrl);
    };

    let bodyNode = null;

    if (contentHtml) {
      const plainText = extractPlainText(contentHtml);
      const hasMedia = /<(?:img|video|iframe)\b/i.test(contentHtml);
      if (plainText || hasMedia) {
        const LIMIT = 300;
        const isOverLimit = plainText.length > LIMIT;

        bodyNode = isOverLimit
          ? m(
              'div.Flarum9HzXyz-excerpt.Post-body',
              {
                onclick: openDiscussionFromBody,
                oncreate: (vnode) => processPostBody(vnode.dom),
                onupdate: (vnode) => processPostBody(vnode.dom),
              },
              [
                m.trust(truncateHtmlAtCharacterLimit(contentHtml, LIMIT)),
                m(
                  'a.Flarum9HzXyz-readMore',
                  {
                    href: discussionUrl,
                    onclick: (e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      m.route.set(discussionUrl);
                    },
                  },
                  '阅读全文'
                ),
              ]
            )
          : m(
              'div.Flarum9HzXyz-fullContent.Post-body',
              {
                onclick: openDiscussionFromBody,
                oncreate: (vnode) => processPostBody(vnode.dom),
                onupdate: (vnode) => processPostBody(vnode.dom),
              },
              m.trust(contentHtml)
            );
      }
    }

    const titleNode = hasUserProvidedTitle
      ? m('div.Flarum9HzXyz-cardTitle', discussionTitle)
      : null;
    const middleNode = m('div.Flarum9HzXyz-middle', [titleNode, bodyNode]);

    const tags = typeof discussion.tags === 'function' ? discussion.tags() : [];
    const tagNodes = Array.isArray(tags)
      ? tags.map((tag) => {
          const color = typeof tag.color === 'function' ? tag.color() : null;

          return m(
            Link,
            {
              href: app.route.tag(tag),
              className: 'Flarum9HzXyz-tag',
              style: color ? { borderColor: color, color } : null,
            },
            tag.name()
          );
        })
      : [];

    const replyState = discussionListItem.flarum9hzXyzReplyState;
    const replyCount = Math.max(getReplyCount(discussion), replyState ? replyState.replyCount : 0);
    const likesValue = firstPost && typeof firstPost.likes === 'function' ? firstPost.likes() : null;
    const likes = Array.isArray(likesValue) ? likesValue : [];
    let isLiked = !!app.session.user && likes.some((like) => like === app.session.user);
    const likesCount =
      firstPost && typeof firstPost.likesCount === 'function' ? firstPost.likesCount() : 0;
    const canLike =
      !!app.session.user &&
      firstPost &&
      typeof firstPost.canLike === 'function' &&
      firstPost.canLike();
    const likeRequestPending = discussionListItem.likeRequestPending === true;

    const likeButton = m(
      'button',
      {
        type: 'button',
        className: `Button Button--link Flarum9HzXyz-actionLink Flarum9HzXyz-likeButton${isLiked ? ' isLiked' : ''}`,
        disabled: likeRequestPending || (!!app.session.user && !canLike),
        'aria-label': isLiked ? '取消点赞' : '点赞',
        'aria-pressed': isLiked,
        onclick: (e) => {
          e.stopPropagation();

          if (!app.session.user) {
            showLoginModal();
            return;
          }
          if (!canLike || !firstPost || discussionListItem.likeRequestPending) return;

          const nextIsLiked = !isLiked;
          discussionListItem.likeRequestPending = true;
          discussionListItem.subtree.invalidate();
          m.redraw();

          return firstPost.save({ isLiked: nextIsLiked }).then(
            () => {
              discussionListItem.likeRequestPending = false;
              discussionListItem.subtree.invalidate();
              m.redraw();
            },
            (error) => {
              discussionListItem.likeRequestPending = false;
              discussionListItem.subtree.invalidate();
              m.redraw();

              if (typeof error?.status === 'number') return;
              throw error;
            }
          );
        },
      },
      [
        m('i', {
          className: `${isLiked ? 'fas' : 'far'} fa-heart`,
          'aria-hidden': 'true',
        }),
        m('span', likesCount),
      ]
    );

    const replyButton = m(
      'button',
      {
        type: 'button',
        className: 'Button Button--link Flarum9HzXyz-actionLink Flarum9HzXyz-replyButton',
        disabled:
          !!app.session.user &&
          typeof discussion.canReply === 'function' &&
          !discussion.canReply(),
        'aria-expanded': discussionListItem.flarum9hzXyzReplyOpen === true,
        onclick: (e) => {
          e.stopPropagation();
          const card = e.currentTarget.closest('.Flarum9HzXyz-cardItem');
          toggleReplyPanel(discussionListItem, discussion);
          if (discussionListItem.flarum9hzXyzReplyOpen === true) focusInlineReplyEditor(card);
        },
      },
      discussionListItem.flarum9hzXyzReplyOpen ? '收起回复' : `回复 (${replyCount})`
    );

    const discussionControls =
      DiscussionControls && typeof DiscussionControls.controls === 'function'
        ? DiscussionControls.controls(discussion, discussionListItem).toArray()
        : [];
    const managementNode = discussionControls.length
      ? m(
          Dropdown,
          {
            icon: 'fas fa-ellipsis-h',
            className: 'Flarum9HzXyz-managementDropdown',
            buttonClassName: 'Button Button--icon Button--flat Flarum9HzXyz-managementButton',
            accessibleToggleLabel: '打开讨论管理菜单',
          },
          discussionControls
        )
      : null;

    const headerNode = m('div.Flarum9HzXyz-header', [
      m('div.Flarum9HzXyz-author', [
        user
          ? m(
              Link,
              { href: userProfileUrl, className: 'Flarum9HzXyz-avatarLink' },
              m(Avatar, { user, className: 'Flarum9HzXyz-avatar' })
            )
          : null,
        user
          ? m(Link, { href: userProfileUrl, className: 'Flarum9HzXyz-authorName' }, user.displayName())
          : m('span.Flarum9HzXyz-authorName', '未知用户'),
        user ? usernameHandleNode(user) : null,
        m('span.Flarum9HzXyz-time', formatTime(createdAt)),
      ]),
      managementNode,
    ]);

    const cardStack = m('div.Flarum9HzXyz-cardStack', [
      headerNode,
      middleNode,
      m(
        `div.Flarum9HzXyz-actionRow${discussionListItem.flarum9hzXyzReplyOpen ? '.isExpanded' : ''}`,
        [m('div.Flarum9HzXyz-tags', tagNodes), m('div.Flarum9HzXyz-actions', [likeButton, replyButton])]
      ),
      discussionListItem.flarum9hzXyzReplyOpen ? createReplyPanel(discussionListItem, discussion) : null,
    ]);

    if (!vnode) return;

    vnode.attrs = Object.assign({}, vnode.attrs || {}, {
      className: `${(vnode.attrs && vnode.attrs.className) || ''} Flarum9HzXyz-cardItem`.trim(),
    });

    vnode.children = [cardStack];
  });

});

module.exports = {};
