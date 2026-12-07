(() => {
  const CURRENT_SCRIPT_SRC = document.currentScript ? document.currentScript.src : "";
  const COPY_ICON =
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.5" stroke="currentColor" stroke-width="1.4"/><path d="M3.5 10.5H3A1.5 1.5 0 0 1 1.5 9V3A1.5 1.5 0 0 1 3 1.5H9A1.5 1.5 0 0 1 10.5 3V3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
  const CHECK_ICON =
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // 0. Pointer-tracking subtle sheen on glow cards
  const glowCards = document.querySelectorAll(".glow-card");
  for (const card of glowCards) {
    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      card.style.setProperty("--my", `${e.clientY - rect.top}px`);
    });
  }

  // 0.2 Fallback: resolve GitHub commit author for newly pushed posts not yet in _data/authors.yml
  const authorSlots = document.querySelectorAll("[data-author-path]");
  if (authorSlots.length > 0) {
    const REPO = "czydyy/margin-blog";
    const renderAuthorSlot = (slot, info) => {
      if (!info || !info.login) return;
      const isPostHeader = Boolean(slot.closest(".story-title"));
      const img = document.createElement("img");
      img.className = "author-avatar";
      img.src = info.avatar || `https://github.com/${encodeURIComponent(info.login)}.png?size=64`;
      img.alt = "";
      img.width = 18;
      img.height = 18;
      img.loading = "lazy";
      slot.appendChild(img);

      if (isPostHeader && info.url) {
        const a = document.createElement("a");
        a.href = info.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = info.login;
        slot.appendChild(a);
      } else {
        const span = document.createElement("span");
        span.textContent = info.login;
        slot.appendChild(span);
      }
      slot.hidden = false;
    };

    for (const slot of authorSlots) {
      const path = slot.getAttribute("data-author-path");
      if (!path) continue;
      const cacheKey = `gh-author:${path}`;
      try {
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) {
          renderAuthorSlot(slot, JSON.parse(cached));
          continue;
        }
      } catch {}

      fetch(`https://api.github.com/repos/${REPO}/commits?path=${encodeURIComponent(path)}&per_page=100`)
        .then((r) => (r.ok ? r.json() : null))
        .then((commits) => {
          if (!Array.isArray(commits) || commits.length === 0) return;
          const first = commits[commits.length - 1];
          const actor = first.author || first.committer;
          if (!actor || !actor.login) return;
          const info = {
            login: actor.login,
            url: actor.html_url || `https://github.com/${actor.login}`,
            avatar: `https://github.com/${actor.login}.png?size=64`,
          };
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify(info));
          } catch {}
          renderAuthorSlot(slot, info);
        })
        .catch(() => {});
    }
  }

  // 0.5 On-demand Mermaid diagram rendering
  const mermaidTargets = [];
  const mermaidBlocks = document.querySelectorAll(
    "article .language-mermaid, article pre > code.language-mermaid, .guide .language-mermaid, .guide pre > code.language-mermaid"
  );
  const seenMermaid = new Set();
  for (const el of mermaidBlocks) {
    const container = el.closest("div.language-mermaid") || el.closest("pre") || el;
    if (!container || seenMermaid.has(container)) continue;
    seenMermaid.add(container);
    const codeEl = container.querySelector("code") || el;
    const diagramText = (codeEl.textContent || "").trim();
    if (!diagramText) continue;

    const frame = document.createElement("div");
    frame.className = "mermaid-diagram";
    const mDiv = document.createElement("div");
    mDiv.className = "mermaid";
    mDiv.textContent = diagramText;
    frame.appendChild(mDiv);
    container.replaceWith(frame);
    mermaidTargets.push(mDiv);
  }

  if (mermaidTargets.length > 0) {
    const localMermaidSrc = CURRENT_SCRIPT_SRC
      ? new URL("mermaid.min.js", CURRENT_SCRIPT_SRC).href
      : "/margin-blog/assets/mermaid.min.js";
    const renderMermaid = () => {
      if (window.mermaid) {
        window.mermaid.initialize({ startOnLoad: false, theme: "neutral" });
        window.mermaid.run({ nodes: mermaidTargets });
      }
    };
    const loadScript = (src, fallbackSrc) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = renderMermaid;
      if (fallbackSrc) {
        script.onerror = () => loadScript(fallbackSrc, null);
      }
      document.head.appendChild(script);
    };
    loadScript(localMermaidSrc, "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js");
  }

  // 1. Code block copy buttons (works on posts & guide pages)
  const preBlocks = document.querySelectorAll("article pre, .guide pre");
  for (const pre of preBlocks) {
    if (pre.parentElement && pre.parentElement.classList.contains("code-block")) continue;
    const wrapper = document.createElement("div");
    wrapper.className = "code-block";
    pre.parentNode.insertBefore(wrapper, pre);
    wrapper.appendChild(pre);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy-code-btn";
    btn.setAttribute("aria-label", "复制代码");
    btn.innerHTML = `${COPY_ICON}<span>复制</span>`;

    let resetTimer = null;
    btn.addEventListener("click", async () => {
      const code = pre.querySelector("code");
      const text = (code ? code.textContent : pre.textContent) || "";
      try {
        await navigator.clipboard.writeText(text);
        btn.classList.add("is-copied");
        btn.innerHTML = `${CHECK_ICON}<span>已复制</span>`;
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          btn.classList.remove("is-copied");
          btn.innerHTML = `${COPY_ICON}<span>复制</span>`;
        }, 1800);
      } catch {
        btn.querySelector("span").textContent = "复制失败";
      }
    });

    wrapper.appendChild(btn);
  }

  // Article-only enhancements
  const story = document.querySelector(".story");
  if (!story) return;

  const article = story.querySelector("article");
  const sidebar = story.querySelector("aside");
  const progressBar = document.querySelector(".reading-progress-bar");
  const readingTimeEl = document.getElementById("reading-time");

  // 2. Estimated reading time (CJK characters + Latin words)
  if (article && readingTimeEl) {
    const raw = (article.textContent || "").trim();
    const cjkMatches = raw.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g);
    const cjkCount = cjkMatches ? cjkMatches.length : 0;
    const nonCjkWords = raw
      .replace(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    const minutes = Math.max(1, Math.round((cjkCount + nonCjkWords) / 350));
    readingTimeEl.textContent = `· 约 ${minutes} 分钟阅读`;
    readingTimeEl.hidden = false;
  }

  // 3. Reading progress bar
  if (progressBar) {
    let ticking = false;
    const updateProgress = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
      progressBar.style.width = `${(ratio * 100).toFixed(2)}%`;
      ticking = false;
    };
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          requestAnimationFrame(updateProgress);
          ticking = true;
        }
      },
      { passive: true }
    );
    updateProgress();
  }

  // 4. Table of contents + heading anchor links + scroll-spy active highlight
  if (!sidebar || !article) return;
  const headings = Array.from(article.querySelectorAll("h2, h3, h4"));
  if (headings.length === 0) {
    sidebar.hidden = true;
    return;
  }

  const tocList = sidebar.querySelector("ol");
  const tocLinks = [];

  for (const [index, heading] of headings.entries()) {
    if (!heading.id) {
      let id = "section-" + (index + 1);
      while (document.getElementById(id)) id += "-";
      heading.id = id;
    }

    const labelText = heading.textContent.trim();
    const level = heading.tagName.toLowerCase();

    // Subtle clickable # anchor on heading hover
    if (!heading.querySelector(".heading-anchor")) {
      const anchor = document.createElement("a");
      anchor.className = "heading-anchor";
      anchor.href = "#" + encodeURIComponent(heading.id);
      anchor.setAttribute("aria-label", `链接到 ${labelText}`);
      anchor.textContent = "#";
      heading.append(anchor);
    }

    const item = document.createElement("li");
    item.className = `toc-${level}`;
    const link = document.createElement("a");
    link.href = "#" + encodeURIComponent(heading.id);
    link.textContent = labelText;
    item.append(link);
    tocList.append(item);
    tocLinks.push({ id: heading.id, link, heading });
  }
  sidebar.hidden = false;

  const setActive = (activeId) => {
    for (const entry of tocLinks) {
      entry.link.classList.toggle("is-active", entry.id === activeId);
    }
  };

  let spyTicking = false;
  const updateActiveHeading = () => {
    const offset = 110;
    let currentId = tocLinks[0].id;
    for (const entry of tocLinks) {
      const top = entry.heading.getBoundingClientRect().top;
      if (top <= offset) {
        currentId = entry.id;
      } else {
        break;
      }
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24) {
      currentId = tocLinks[tocLinks.length - 1].id;
    }
    setActive(currentId);
    spyTicking = false;
  };

  window.addEventListener(
    "scroll",
    () => {
      if (!spyTicking) {
        requestAnimationFrame(updateActiveHeading);
        spyTicking = true;
      }
    },
    { passive: true }
  );
  updateActiveHeading();
})();
