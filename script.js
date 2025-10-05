/**
 * Soul's Paradise — main front-end logic
 * - posts saved to localStorage
 * - initial posts attempted to load from posts.json (if available)
 * - supports create/edit/delete, anonymous posting
 * - search/filter, petal animation (lightweight)
 */

(() => {
  // DOM references
  const form = document.getElementById('postForm');
  const postsContainer = document.getElementById('postsContainer');
  const searchInput = document.getElementById('searchInput');
  const clearBtn = document.getElementById('clearBtn');
  const charCount = document.getElementById('charCount');

  // Local state
  let posts = [];
  let editId = null; // if editing a post, holds its id
  const LOCAL_KEY = 'souls_paradise_posts_v1';

  // Utility: generate id
  const uid = () => 'p_' + Math.random().toString(36).slice(2,9);

  // Sample fallback posts
  const samplePosts = [
    {
      id: uid(),
      title: "Morning Reflections",
      author: "Elena",
      content: "Today the sunrise felt like a gentle reminder to start fresh.",
      anonymous: false,
      date: "2025-10-01"
    },
    {
      id: uid(),
      title: "Whispers of the Wind",
      author: "",
      content: "Sometimes, words are lighter than clouds. The world listens anyway.",
      anonymous: true,
      date: "2025-10-02"
    }
  ];

  // Save and load
  function savePosts() {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(posts));
    } catch (e) {
      console.error('Saving to localStorage failed', e);
    }
  }
  function loadPostsFromStorage() {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      console.warn('Failed parsing localStorage posts', e);
      return null;
    }
  }

  // Try fetch posts.json; if fails, use localStorage or sample
  async function initializePosts() {
    // prefer posts in localStorage
    const stored = loadPostsFromStorage();
    if (stored && Array.isArray(stored) && stored.length) {
      posts = stored;
      renderPosts();
      return;
    }

    // else try to fetch posts.json (optional file)
    try {
      const res = await fetch('posts.json', {cache: "no-store"});
      if (res.ok) {
        const data = await res.json();
        posts = (data || []).map(p => ({...p, id: uid()}));
        savePosts();
        renderPosts();
        return;
      }
    } catch (e) {
      // fetch failed; fallback
    }

    // fallback to sample
    posts = samplePosts;
    savePosts();
    renderPosts();
  }

  // DOM: create single post card
  function makePostCard(post) {
    const col = document.createElement('div');
    col.className = 'col-12 col-md-6';
    const card = document.createElement('article');
    card.className = 'post-card';
    card.setAttribute('data-id', post.id);
    card.innerHTML = `
      <div class="d-flex justify-content-between align-items-start mb-2">
        <div>
          <div class="post-title">${escapeHtml(post.title)}</div>
          <div class="post-meta">${post.anonymous ? 'Anonymous' : (escapeHtml(post.author) || 'Guest')} • ${escapeHtml(post.date)}</div>
        </div>
        <div class="btn-group ms-2">
          <button class="btn btn-sm btn-outline-secondary btn-sm-round btn-edit" title="Edit post"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger btn-sm-round btn-delete" title="Delete post"><i class="bi bi-trash"></i></button>
        </div>
      </div>
      <p class="post-content mb-3">${escapeHtml(post.content)}</p>
      <div class="card-actions">
        <button class="btn btn-sm btn-outline-success btn-like" title="Like"><i class="bi bi-heart"></i></button>
      </div>
    `;

    // event listeners for edit/delete
    card.querySelector('.btn-delete').addEventListener('click', () => {
      if (confirm('Delete this post?')) {
        posts = posts.filter(p => p.id !== post.id);
        savePosts(); renderPosts();
        showToast('Post deleted');
      }
    });

    card.querySelector('.btn-edit').addEventListener('click', () => startEdit(post.id));
    card.querySelector('.btn-like').addEventListener('click', (e) => {
      e.currentTarget.classList.toggle('active');
      showToast('Nice ❤️');
    });

    col.appendChild(card);
    return col;
  }

  // Escape HTML to prevent injection
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  // Render posts with optional filter
  function renderPosts(filter = '') {
    postsContainer.innerHTML = '';
    const q = (filter || '').trim().toLowerCase();
    let visible = posts.filter(p => {
      if (!q) return true;
      return (p.title || '').toLowerCase().includes(q) || (p.author || '').toLowerCase().includes(q) || (p.content || '').toLowerCase().includes(q);
    });

    if (visible.length === 0) {
      postsContainer.innerHTML = `<div class="col-12"><div class="p-4 text-center text-muted">No posts yet. Be the first to share your thoughts 🌱</div></div>`;
      return;
    }

    visible.forEach(p => postsContainer.appendChild(makePostCard(p)));
  }

  // Form submit: create or update
  function onFormSubmit(e) {
    e.preventDefault();
    const t = document.getElementById('title').value.trim();
    const a = document.getElementById('author').value.trim();
    const c = document.getElementById('content').value.trim();
    const anonymous = document.getElementById('anonymous').checked;

    if (!t || !c) {
      showToast('Title and content are required', {autohide: true, delay: 2200});
      return;
    }

    if (editId) {
      // update
      posts = posts.map(p => p.id === editId ? {...p, title: t, author: a, content: c, anonymous} : p);
      editId = null;
      showToast('Post updated');
    } else {
      const newPost = {
        id: uid(),
        title: t,
        author: a,
        content: c,
        anonymous,
        date: new Date().toLocaleDateString()
      };
      posts.unshift(newPost);
      showToast('Published ✔️');
    }

    savePosts();
    renderPosts(searchInput.value);
    form.reset();
    charCount.innerText = `0 / 3000`;
  }

  // Editing a post: load into form
  function startEdit(id) {
    const p = posts.find(x => x.id === id);
    if (!p) return;
    document.getElementById('title').value = p.title;
    document.getElementById('author').value = p.author || '';
    document.getElementById('content').value = p.content;
    document.getElementById('anonymous').checked = !!p.anonymous;
    editId = id;
    window.scrollTo({top: 0, behavior: 'smooth'});
    showToast('Editing post — update and publish');
  }

  // Search with debounce
  let searchTimer = null;
  function onSearch(e) {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderPosts(e.target.value), 220);
  }

  // Clear search
  function clearSearch() {
    searchInput.value = '';
    renderPosts();
  }

  // Character count
  function updateCharCount() {
    const n = document.getElementById('content').value.length;
    charCount.innerText = `${n} / 3000`;
  }

  // Lightweight toast helper
  function showToast(message, opts = {}) {
    const toastArea = document.getElementById('toastArea');
    const id = 't_' + Math.random().toString(36).slice(2,8);
    const delay = opts.delay || 1800;
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div id="${id}" class="toast align-items-center text-bg-light border-0 mb-2" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="d-flex">
          <div class="toast-body">${escapeHtml(message)}</div>
          <button type="button" class="btn-close btn-close-small me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
        </div>
      </div>`;
    toastArea.appendChild(wrapper.firstChild);
    const toastEl = document.getElementById(id);
    const bsToast = new bootstrap.Toast(toastEl, { delay });
    bsToast.show();
    // cleanup after hidden
    toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
  }

  // Petal animation manager — creates only few petals and reuses them to avoid perf issues
  function initPetals() {
    const count = 10; // light
    for (let i=0;i<count;i++){
      createPetal();
      setTimeout(createPetal, 800 + i*200);
    }

    function createPetal() {
      const p = document.createElement('div');
      p.className = 'petal';
      document.body.appendChild(p);
      // random start
      const startX = Math.random() * window.innerWidth;
      const startY = -20 - Math.random()*80;
      p.style.left = startX + 'px';
      p.style.top = startY + 'px';
      // target
      const endX = startX + (Math.random()*200 - 100);
      const endY = window.innerHeight - 80 - Math.random()*100;
      const rot = Math.random()*720 - 360;
      const dur = 5000 + Math.random()*5000;
      // trigger animation via transition
      requestAnimationFrame(()=> {
        p.style.transition = `transform ${dur}ms linear, opacity ${dur}ms linear`;
        p.style.transform = `translate(${endX - startX}px, ${endY - startY}px) rotate(${rot}deg)`;
        p.style.opacity = '0.02';
      });
      // cleanup after done
      setTimeout(()=> { try{ p.remove(); } catch(e){} }, dur + 300);
      // schedule a new petal occasionally
      setTimeout(createPetal, 4000 + Math.random()*6000);
    }
  }

  // Bind events
  function bind() {
    form.addEventListener('submit', onFormSubmit);
    searchInput.addEventListener('input', onSearch);
    clearBtn.addEventListener('click', clearSearch);
    document.getElementById('content').addEventListener('input', updateCharCount);
  }

  // Initialize
  function init() {
    bind();
    initializePosts();
    initPetals(); // subtle petals
    // accessibility: allow Enter to submit in content via ctrl+enter
    document.getElementById('content').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault(); form.requestSubmit();
      }
    });
  }

  // Start
  init();

})();
