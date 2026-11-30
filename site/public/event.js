(() => {
  const el = (id) => document.getElementById(id);
  const staticHosting = document.documentElement.hasAttribute('data-static-hosting');
  const standalone = location.protocol === 'file:' || document.documentElement.hasAttribute('data-standalone-demo');
  const samples = {
    recruit: {
      title: '活动招募 · 页面示例',
      meta: '页面示例 · 非真实活动',
      summary: '这里将展示活动主题、流程、适龄范围与参与方式。',
      body: '这是活动介绍页面的版式示例，并非真实活动。正式内容发布后，这里会显示对应活动的完整介绍，并按实际情况提供报名入口与公众号原文。',
    },
    recap: {
      title: '活动回顾 · 页面示例',
      meta: '页面示例 · 非真实活动',
      summary: '这里将汇总现场记录、孩子的作品与活动复盘。',
      body: '这是活动回顾页面的版式示例，并非真实活动。正式内容发布后，这里会保留同一个活动网址，并补充现场照片、作品介绍与公众号原文。',
    },
  };

  if (standalone && !staticHosting) {
    const inPreview = location.pathname.split('/').includes('preview');
    document.querySelectorAll('[data-back-home]').forEach((link) => {
      link.href = inPreview ? './index.html#events' : './site-demo.html#events';
    });
  } else if (!staticHosting) {
    document.querySelectorAll('[data-back-home]').forEach((link) => { link.href = '/index.html#events'; });
  }

  function httpsUrl(value, host) {
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password) return '';
      if (host && url.hostname !== host) return '';
      return url.href;
    } catch { return ''; }
  }

  function timeLabel(value) {
    if (!value) return '';
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: 'long', day: 'numeric',
    }).format(new Date(value));
  }

  function metadata(event) {
    if (event.cancelled) return '已取消';
    if (event.postponed) return '时间待定';
    const now = Date.now();
    const state = now < event.start ? '即将开始' : now < event.end ? '进行中' : '已结束';
    const start = timeLabel(event.start);
    const end = timeLabel(event.end ? event.end - 1 : null);
    return [state, end && start !== end ? `${start} 至 ${end}` : start].filter(Boolean).join(' · ');
  }

  /* 照片墙：点击任意一张打开灯箱，原图尺寸查看。 */
  function openLightbox(src, alt) {
    const dialog = el('event-lightbox');
    if (!dialog || typeof dialog.showModal !== 'function') return;
    const image = el('event-lightbox-img');
    image.src = src;
    image.alt = alt || '';
    dialog.showModal();
  }

  /* 视频区放在照片上面：站内 mp4 直接播，只有视频号链接时用封面 + 播放入口，
     点开新窗口看视频号。 */
  function renderVideo(event) {
    const box = el('event-video');
    if (!box) return '';
    box.replaceChildren();
    const poster = event.videoPoster || event.cover || (event.photos?.[0]?.src) || '';
    const local = typeof event.video === 'string' && event.video.trim() ? event.video.trim() : '';

    if (local) {
      const player = document.createElement('video');
      player.controls = true;
      player.preload = 'metadata';
      player.playsInline = true;
      if (poster) player.poster = poster;
      player.src = local;
      box.append(player);
      box.hidden = false;
      return poster;
    }

    const channels = httpsUrl(event.channelsUrl, 'weixin.qq.com');
    if (!channels) {
      box.hidden = true;
      return '';
    }
    const link = document.createElement('a');
    link.className = 'event-video-card';
    link.href = channels;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    if (!poster) link.classList.add('is-bare');
    if (poster) {
      const image = document.createElement('img');
      image.src = poster;
      image.alt = '';
      image.loading = 'eager';
      image.decoding = 'sync';
      link.append(image);
    }
    const play = document.createElement('span');
    play.className = 'event-video-play';
    play.setAttribute('aria-hidden', 'true');
    play.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>';
    const meta = document.createElement('span');
    meta.className = 'event-video-meta';
    meta.innerHTML = '<strong>观看活动视频</strong><small>视频号 · 点开在微信里继续看</small>';
    link.append(play, meta);
    box.append(link);
    box.hidden = false;
    return poster;
  }

  function renderGallery(event, skipSrc = '') {
    const gallery = el('event-gallery');
    if (!gallery) return 0;
    const photos = (Array.isArray(event.photos) ? event.photos : [])
      .filter((photo) => photo.src !== skipSrc);
    gallery.replaceChildren();
    gallery.hidden = !photos.length;
    gallery.replaceChildren();
    if (!photos.length) {
      const hint = document.createElement('p');
      hint.className = 'event-gallery-empty';
      hint.textContent = '现场照片整理中，稍后补充。';
      gallery.hidden = false;
      gallery.append(hint);
      return 0;
    }
    gallery.hidden = !photos.length;
    for (const photo of photos) {
      const figure = document.createElement('figure');
      const img = document.createElement('img');
      img.src = photo.src;
      img.alt = photo.alt || `${event.title}现场照片`;
      if (photo.w && photo.h) {
        img.width = photo.w;
        img.height = photo.h;
      }
      img.loading = 'eager';
      img.decoding = 'sync';
      img.fetchPriority = 'high';
      img.addEventListener('click', () => openLightbox(photo.src, img.alt));
      figure.append(img);
      gallery.append(figure);
    }
    return photos.length;
  }

  function render(event, real = false) {
    el('general-event').hidden = false;
    el('event-detail-title').textContent = event.title;
    el('event-detail-meta').textContent = real ? (event.date || metadata(event)) : event.meta;
    el('event-detail-summary').textContent = real
      ? (event.summary || (event.body ? event.body.slice(0, 120) : '活动介绍待补充。'))
      : event.summary;
    el('event-detail-body').textContent = real ? (event.body || '') : event.body;
    document.title = `${event.title}｜少年创想家`;

    if (!real) {
      const gallery = el('event-gallery');
      if (gallery) gallery.hidden = true;
      const video = el('event-video');
      if (video) video.hidden = true;
      return;
    }

    document.body.classList.add('is-recap');
    const poster = renderVideo(event);
    renderGallery(event, poster);

    const article = httpsUrl(event.articleUrl, 'mp.weixin.qq.com');
    const signup = !event.cancelled && !event.postponed && Date.now() < event.start ? httpsUrl(event.signupUrl) : '';
    const articleLink = el('event-article');
    const signupLink = el('event-signup');
    articleLink.hidden = !article;
    signupLink.hidden = !signup;
    if (article) articleLink.href = article;
    if (signup) signupLink.href = signup;

    const audio = httpsUrl(event.audioUrl);
    const player = el('event-detail-audio');
    player.hidden = !audio;
    if (audio) player.src = audio;
  }

  async function readPastEvents() {
    if (standalone) {
      try {
        return JSON.parse(el('offline-past-events')?.textContent || '{}').events || [];
      } catch { return []; }
    }
    try {
      const response = await fetch('./data/past-events.json', { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('往期活动读取失败');
      const result = await response.json();
      return Array.isArray(result.events) ? result.events : [];
    } catch { return []; }
  }

  async function load() {
    const params = new URLSearchParams(location.search);
    const sample = params.get('sample');
    if (sample && samples[sample]) {
      render(samples[sample]);
      return;
    }
    const pathMatch = location.pathname.match(/\/events\/([^/]+)\/?$/);
    const slug = params.get('slug') || (pathMatch ? decodeURIComponent(pathMatch[1]) : '');
    if (!slug) {
      render(samples.recap);
      return;
    }

    const past = await readPastEvents();
    const history = past.find((item) => item.id === slug);
    if (history) {
      render(history, true);
      return;
    }

    if (staticHosting) {
      el('event-detail-title').textContent = '暂时找不到这个活动';
      el('event-detail-meta').textContent = '内容不可用或活动尚未发布';
      el('event-detail-summary').textContent = '请返回活动列表查看当前公开的内容。';
      el('event-detail-body').textContent = '';
      return;
    }

    try {
      const response = await fetch('/api/events', { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('活动读取失败');
      const result = await response.json();
      const event = Array.isArray(result.events) ? result.events.find((item) => item.id === slug) : null;
      if (!event) throw new Error('活动不存在');
      render(event, true);
    } catch {
      el('event-detail-title').textContent = '暂时找不到这个活动';
      el('event-detail-meta').textContent = '内容不可用或活动尚未发布';
      el('event-detail-summary').textContent = '请返回活动列表查看当前公开的内容。';
      el('event-detail-body').textContent = '';
    }
  }

  const lightbox = el('event-lightbox');
  if (lightbox) {
    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) lightbox.close();
    });
  }
  el('event-lightbox-close')?.addEventListener('click', () => lightbox?.close());

  load();
})();
