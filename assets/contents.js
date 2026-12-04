(() => {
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
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js";
    script.async = true;
    script.onload = () => {
      if (window.mermaid) {
        window.mermaid.initialize({ startOnLoad: false, theme: "neutral" });
        window.mermaid.run({ nodes: mermaidTargets });
      }
    };
    document.head.appendChild(script);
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
