(() => {
  'use strict';
  const get = (id) => document.getElementById(id);
  const dialog = get('details'),
    menu = get('menu'),
    toggle = get('menu-open');
  const email = 'aniketsidhu425@gmail.com';
  let opener = null,
    healthRequest = null,
    chatReady = false,
    chatBusy = false;
  const chatHistory = [];
  const profile = fetchJSON('profile.json');
  window.profileReady = profile;
  const link = (url, text) => '<a href="' + url + '" rel="noopener" target="_blank">' + text + ' ↗</a>';
  function buildResume(data) {
    const blocks = [
      ['Experience', data.experience],
      ['Education', data.education],
      ['Skills', data.skills],
      [
        'Projects',
        data.projects
          .slice(0, 7)
          .map((p) => [link(p.url, p.title), p.tags.join(' · '), p.description, p.detail]),
      ],
      ['More projects', data.additional.map(([title, info, url]) => [url ? link(url, title) : title, info])],
      ['Achievements', data.achievements],
      ['Participation', data.participation],
      ['Certifications', data.certifications],
    ];
    const cv = get('resume');
    cv.innerHTML =
      '<div class="cv-head"><strong>Aniket Sidhu</strong><a href="assets/Aniket-Sidhu-Resume.pdf" download>Download PDF ↓</a></div>' +
      '<p>' +
      data.summary +
      '</p><div class="chat-links">' +
      data.city +
      ' ' +
      link('mailto:' + email, 'Email') +
      link(data.github, 'GitHub') +
      link(data.linkedin, 'LinkedIn') +
      '</div>' +
      '<div class="cv-jump">' +
      blocks.map(([name], i) => '<button data-cv="' + i + '">' + name + '</button>').join('') +
      '</div>' +
      blocks
        .map(
          ([name, items], i) =>
            '<h3 tabindex="-1" id="cv-' +
            i +
            '">' +
            name +
            '</h3>' +
            items
              .map(
                ([title, subtitle, ...body]) =>
                  '<article><h4>' +
                  title +
                  '</h4><p class="meta">' +
                  subtitle +
                  '</p>' +
                  body.map((line) => '<p>' + line + '</p>').join('') +
                  '</article>'
              )
              .join('')
        )
        .join('');
    const intern = cv.querySelectorAll('article')[1],
      code = data.projects.find((p) => p.id === 'code');
    intern.insertAdjacentHTML(
      'beforeend',
      '<div class="project-links">' +
        link(code.url, 'MedPredict AI') +
        link(code.credit, 'Credit scoring') +
        '</div>'
    );
    cv.insertAdjacentHTML(
      'beforeend',
      '<h3>GitHub</h3><article><p id="github-stats"></p><p>' +
        link(data.github + '?tab=repositories', 'Explore all repositories') +
        '</p></article>'
    );
    if (window.GITHUB_SNAPSHOT) renderProfileMetrics(window.GITHUB_SNAPSHOT);
  }
  function renderProfileMetrics({ publicRepos, followers, totalStars }) {
    const line = get('github-stats');
    if (line)
      line.textContent =
        publicRepos + ' public repositories · ' + totalStars + ' stars · ' + followers + ' followers';
  }
  const cacheKey = 'aniket-github-signal-v1';
  async function refreshGitHub() {
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
      if (
        cached &&
        Date.now() - cached.time < 1800000 &&
        [cached.publicRepos, cached.followers, cached.totalStars].every(Number.isFinite)
      ) {
        renderProfileMetrics(cached);
        return;
      }
    } catch {
      /* A private browser may block storage. */
    }
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 8000);
    try {
      const responses = await Promise.all([
        fetch('https://api.github.com/users/aniketsidhu123', { signal: abort.signal }),
        fetch('https://api.github.com/users/aniketsidhu123/repos?per_page=100&sort=updated', {
          signal: abort.signal,
        }),
      ]);
      if (responses.some((response) => !response.ok)) return;
      const [user, repos] = await Promise.all(responses.map((response) => response.json()));
      if (!Array.isArray(repos)) return;
      const profile = {
        time: Date.now(),
        publicRepos: user.public_repos,
        followers: user.followers,
        totalStars: repos.reduce((sum, repo) => sum + repo.stargazers_count, 0),
      };
      renderProfileMetrics(profile);
      try {
        localStorage.setItem(cacheKey, JSON.stringify(profile));
      } catch {
        /* Snapshot remains available. */
      }
    } catch {
      /* Offline and rate-limited sessions keep the verified snapshot. */
    } finally {
      clearTimeout(timeout);
    }
  }
  profile.then(buildResume).catch(() => {
    get('resume').innerHTML = '<a href="assets/Aniket-Sidhu-Resume.pdf">Open résumé PDF ↗</a>';
  });
  function openProject(project) {
    const panel = get('project');
    const { title, id, category, description, detail, tags, url, credit } = project;
    get('panel-title').textContent = title;
    panel.innerHTML =
      '<p class="meta">' +
      window.work.demos[id] +
      ' · ' +
      category +
      '</p><h3>' +
      description +
      '</h3><p>' +
      detail +
      '</p><p class="meta">' +
      tags.join(' / ') +
      '</p>' +
      '<div class="project-links">' +
      link(url, credit ? 'MedPredict AI' : 'View on GitHub') +
      (credit ? link(credit, 'Credit scoring') : '') +
      '</div>';
    const art = window.work.preview(id, true);
    panel.prepend(art);
    art.play?.();
  }
  toggle.onclick = () => {
    toggle.setAttribute('aria-expanded', 'true');
    menu.showModal();
  };
  menu.querySelectorAll('nav>*').forEach((e, i) => (e.style.animationDelay = 80 + i * 42 + 'ms'));
  menu.addEventListener('close', () => toggle.setAttribute('aria-expanded', 'false'));
  dialog.addEventListener('close', () => {
    get('project').querySelector('.art')?.stop?.();
    opener?.focus({ preventScroll: true });
  });
  for (const d of [dialog, menu]) {
    d.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) d.close();
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    });
  }
  document.addEventListener('click', async (event) => {
    const control = event.target.closest('[data-panel],[data-project],[data-cv],a[href^="#"]');
    if (!control) return;
    if (control.matches('a')) {
      if (menu.open) menu.close();
      if (dialog.open) {
        opener = null;
        dialog.close();
      }
      return;
    }
    const { panel, project, cv } = control.dataset;
    if (cv !== undefined) {
      const heading = get('cv-' + cv);
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start' });
      return;
    }
    if (!dialog.open) opener = menu.open ? toggle : control;
    if (menu.open) menu.close();
    const view = panel || 'project';
    for (const section of dialog.querySelectorAll('section')) section.hidden = section.id !== view;
    get('panel-title').textContent =
      view === 'resume' ? 'Résumé' : view === 'assistant' ? 'Ask AI' : 'Project';
    if (project) {
      try {
        const data = await profile;
        openProject(data.projects.find((p) => p.id === project));
      } catch {
        get('project').innerHTML =
          '<p>Project details are temporarily unavailable. ' +
          link('https://github.com/aniketsidhu123', 'See my work on GitHub') +
          '</p>';
      }
    }
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    if (view === 'assistant') {
      void checkHealth();
      get('detail-chat-input').focus({ preventScroll: true });
    }
    if (view === 'resume') void refreshGitHub();
  });

  async function fetchJSON(url, options = {}, timeoutMs = 20000) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      const body = response.status === 204 ? {} : await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(`Request failed (${response.status})`);
        error.publicMessage = typeof body.error === 'string' ? body.error : null;
        error.status = response.status;
        error.code = body.code;
        throw error;
      }
      return body;
    } finally {
      clearTimeout(timeout);
    }
  }

  function checkHealth() {
    if (healthRequest) return healthRequest;
    const status = get('detail-chat-status');
    status.textContent = 'Checking availability…';
    healthRequest = fetchJSON('/api/health')
      .then((health) => {
        chatReady = health.gemini_ready === true;
        const labels = {
          configured: 'Ready',
          available: 'Available',
          quota_exceeded: 'Usage limit reached',
          temporarily_unavailable: 'Connection issue',
        };
        status.textContent = labels[health.gemini_status] || (chatReady ? 'Ready' : 'Currently unavailable');
      })
      .catch(() => {
        chatReady = false;
        status.textContent = 'Currently unavailable';
      })
      .finally(() => {
        healthRequest = null;
      });
    return healthRequest;
  }

  function appendMessage(message, role) {
    const item = document.createElement('div');
    item.className = role;
    item.textContent = message;
    const messages = get('detail-chat-messages');
    messages.append(item);
    messages.scrollTop = messages.scrollHeight;
    return item;
  }

  // Suggestions can still show their verified résumé entry during an outage.
  // Keep those extracts separate from Gemini's conversation history.
  async function showProfileEntry(question, reply, error) {
    const suggestion = [...get('detail-chat-suggestions').children].find(
      (button) => button.textContent === question
    );
    const data = suggestion && (await profile.catch(() => null));
    if (!data) {
      reply.textContent = error;
      return;
    }
    const key = suggestion.dataset.question;
    const project = data.projects.find((item) => item.id === key);
    const role = data.experience.find(([title]) => title.includes(key));
    const text = role ? role.join('\n') : project?.detail;
    reply.textContent = text ? 'From my résumé (Gemini unavailable)\n\n' + text : error;
  }

  async function askGemini(question) {
    const request = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: question, history: chatHistory.slice(-6) }),
    };
    const start = performance.now();
    try {
      return await fetchJSON('/api/chat', request, 60000);
    } catch (error) {
      // Only retry a fast, temporary upstream refusal, never an auth or quota error.
      if (error.code !== 'gemini_unavailable' || performance.now() - start > 8000) throw error;
      get('detail-chat-status').textContent = 'Reconnecting…';
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return fetchJSON('/api/chat', request, 48000);
    }
  }

  async function sendChat(question) {
    question = question.trim();
    if (!question || chatBusy) return;
    chatBusy = true;
    get('detail-chat-send').disabled = true;
    dialog.querySelectorAll('[data-question]').forEach((button) => {
      button.disabled = true;
    });
    appendMessage(question, 'user');
    get('detail-chat-input').value = '';
    const reply = appendMessage('Thinking…', 'assistant');
    try {
      if (healthRequest) await healthRequest;
      if (!chatReady) {
        await showProfileEntry(question, reply, `I can’t connect to Gemini right now. You can still explore my résumé or email ${email}.`);
        return;
      }
      const result = await askGemini(question);
      reply.textContent =
        typeof result.response === 'string' && result.response.trim()
          ? result.response
          : 'I could not answer that just now. Please try again.';
      get('detail-chat-status').textContent = 'Available';
      chatHistory.push(
        { role: 'user', content: question },
        { role: 'assistant', content: reply.textContent }
      );
      if (chatHistory.length > 12) chatHistory.splice(0, chatHistory.length - 12);
    } catch (error) {
      await showProfileEntry(question, reply, error.publicMessage ||
        `The assistant could not respond just now. Please try again or email ${email}.`);
      get('detail-chat-status').textContent =
        error.status === 429 ? 'Usage limit reached' : 'Connection issue';
      if ([401, 403, 404].includes(error.status)) chatReady = false;
    } finally {
      chatBusy = false;
      get('detail-chat-send').disabled = false;
      dialog.querySelectorAll('[data-question]').forEach((button) => {
        button.disabled = false;
      });
      const messages = get('detail-chat-messages');
      messages.scrollTop = messages.scrollHeight;
    }
  }
  get('detail-chat-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (event.currentTarget.reportValidity()) void sendChat(get('detail-chat-input').value);
  });
  get('detail-chat-suggestions').addEventListener('click', (event) => {
    const button = event.target.closest('[data-question]');
    if (button) void sendChat(button.textContent);
  });

  const form = get('detail-contact-form');
  const status = get('detail-form-status');
  // Show the fallback before a visitor spends time composing an enquiry.
  fetchJSON('/api/config')
    .then((config) => {
      if (!config.formspree_endpoint && !status.textContent) {
        status.textContent = 'Direct delivery is offline. You can still email me using the link here.';
      }
    })
    .catch(() => {}); // Retry when the visitor submits.

  function offerEmail(message) {
    const draft = document.createElement('a');
    draft.textContent = 'Open draft in email ↗';
    draft.addEventListener('click', () => {
      const { name, email: from, message: body } = Object.fromEntries(new FormData(form));
      draft.href = 'mailto:' + email + '?subject=Portfolio%20enquiry&body=' +
        encodeURIComponent([body, '', name, from].join('\n'));
    });
    draft.href = 'mailto:' + email;
    status.replaceChildren(message + ' ', draft);
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled || !form.reportValidity()) return;
    const values = Object.fromEntries(new FormData(form));
    for (const key of Object.keys(values)) {
      values[key] = values[key].trim();
      if (!values[key]) {
        status.textContent = 'Please complete all three fields.';
        return;
      }
    }
    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      const config = await fetchJSON('/api/config');
      if (!config.formspree_endpoint) {
        offerEmail('Your message hasn’t been sent.');
        return;
      }
      const result = await fetchJSON(config.formspree_endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...values, _subject: 'Portfolio enquiry' }),
      });
      if (result.error || result.errors?.length || result.ok === false) throw Error();
      status.textContent = 'Thank you. Your message was sent.';
      form.reset();
    } catch {
      offerEmail('I couldn’t confirm delivery. Please try again.');
    } finally {
      button.disabled = false;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        status.animate(
          [
            { opacity: 0, transform: 'translateY(5px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 320 }
        );
    }
  });
})();
