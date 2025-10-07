"use strict";
(function () {
  const DEFAULT_CONFIG = {
    name: "Your Name",
    title: "Software Engineer",
    bio: "Write a short bio in config.js",
    education: [
      { school: "University Name", degree: "B.S. in Computer Science", period: "2017 — 2021" },
    ],
    links: [
      { label: "GitHub", url: "https://github.com/yourhandle" },
      { label: "LinkedIn", url: "https://linkedin.com/in/yourhandle" },
      { label: "Email", url: "mailto:you@example.com" },
    ],
    prompt: "guest@site",
    theme: "dark",
  };

  const CONFIG = { ...DEFAULT_CONFIG, ...(window.PERSONAL_CONFIG || {}) };
  const THEMES = ["dark", "light", "matrix", "dracula"];

  function escapeHtml(unsafe) {
    return unsafe
      .replaceAll(/&/g, "&amp;")
      .replaceAll(/</g, "&lt;")
      .replaceAll(/>/g, "&gt;")
      .replaceAll(/\"/g, "&quot;")
      .replaceAll(/'/g, "&#039;");
  }

  function setTheme(theme) {
    const selected = THEMES.includes(theme) ? theme : (localStorage.getItem("terminal_theme") || CONFIG.theme || "dark");
    document.body.setAttribute("data-theme", selected);
    localStorage.setItem("terminal_theme", selected);
    return selected;
  }

  function getPrompt() {
    if (CONFIG.prompt && CONFIG.prompt.trim().length > 0) return CONFIG.prompt.trim();
    const handle = (CONFIG.name || "guest").toLowerCase().replace(/\s+/g, "");
    return `${handle}@site`;
  }

  class TerminalApp {
    constructor() {
      this.outputEl = document.getElementById("output");
      this.inputEl = document.getElementById("cmdline");
      this.promptEl = document.querySelector(".prompt");
      this.history = [];
      this.historyIndex = -1;
      this.commands = this.buildCommands();

      setTheme(localStorage.getItem("terminal_theme") || CONFIG.theme);
      this.promptEl.textContent = `${getPrompt()}:~$`;
      document.title = `${CONFIG.name || "Terminal"} — Terminal`;

      this.bindEvents();
      this.printBanner();
      this.focusInput();
    }

    bindEvents() {
      this.inputEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          const value = this.inputEl.value.trim();
          this.runCommand(value);
          this.inputEl.value = "";
          e.preventDefault();
          return;
        }
        if (e.key === "ArrowUp") {
          this.navigateHistory(-1);
          e.preventDefault();
          return;
        }
        if (e.key === "ArrowDown") {
          this.navigateHistory(1);
          e.preventDefault();
          return;
        }
        if (e.key === "Tab") {
          this.autocomplete();
          e.preventDefault();
          return;
        }
      });

      document.getElementById("terminal").addEventListener("click", () => this.focusInput());
      window.addEventListener("resize", () => this.scrollToBottom());
    }

    focusInput() { this.inputEl.focus(); }

    scrollToBottom() { this.outputEl.scrollTop = this.outputEl.scrollHeight; }

    printLine(html) {
      const line = document.createElement("div");
      line.className = "line";
      line.innerHTML = html;
      this.outputEl.appendChild(line);
      this.scrollToBottom();
    }

    printBanner() {
      const name = escapeHtml(CONFIG.name || "Your Name");
      const title = escapeHtml(CONFIG.title || "Software Engineer");
      const welcome = `Welcome to <span class="accent">${name}</span>'s terminal. Type <span class="accent">help</span> to get started.`;
      this.printLine(welcome);
      this.printLine(`<span class="dim">Hint:</span> Try <span class="accent">about</span>, <span class="accent">education</span>, <span class="accent">links</span>, or <span class="accent">theme list</span>.`);
      this.printLine("\n");
    }

    buildCommands() {
      return {
        help: () => {
          this.printLine("Available commands:\n" +
            [
              "help - Show available commands",
              "about - About me",
              "education - Education background",
              "links - Important links",
              "theme [name|list] - Set or list themes",
              "clear - Clear the screen",
              "history - Show command history",
              "echo [text] - Print text",
            ].map(escapeHtml).join("\n")
          );
        },
        about: () => {
          const name = escapeHtml(CONFIG.name || "Your Name");
          const title = escapeHtml(CONFIG.title || "Software Engineer");
          const bio = escapeHtml(CONFIG.bio || "Write your bio in config.js");
          this.printLine(`${name} — ${title}`);
          this.printLine(bio);
        },
        education: () => {
          const items = Array.isArray(CONFIG.education) ? CONFIG.education : [];
          if (!items.length) { this.printLine("No education details set."); return; }
          this.printLine(items.map((e) => `• ${escapeHtml(e.degree)} @ ${escapeHtml(e.school)} (${escapeHtml(e.period || "")})`).join("\n"));
        },
        links: () => {
          const items = Array.isArray(CONFIG.links) ? CONFIG.links : [];
          if (!items.length) { this.printLine("No links configured."); return; }
          const html = items.map((l) => `• <a href="${escapeHtml(l.url)}" target="_blank" rel="noopener">${escapeHtml(l.label)}</a>`).join("\n");
          this.printLine(html);
        },
        theme: (arg) => {
          if (!arg || arg === "list") {
            this.printLine("Themes: " + THEMES.map(t => t === document.body.getAttribute("data-theme") ? `[${t}]` : t).join(", "));
            return;
          }
          if (!THEMES.includes(arg)) {
            this.printLine(`Unknown theme: ${escapeHtml(arg)}. Try: ${THEMES.join(", ")}`);
            return;
          }
          const applied = setTheme(arg);
          this.printLine(`Theme set to ${applied}.`);
        },
        clear: () => { this.outputEl.innerHTML = ""; },
        history: () => {
          if (!this.history.length) { this.printLine("No history yet."); return; }
          this.printLine(this.history.map((h, i) => `${i + 1}  ${escapeHtml(h)}`).join("\n"));
        },
        echo: (...args) => { this.printLine(escapeHtml(args.join(" "))); },
      };
    }

    runCommand(line) {
      if (line.length === 0) { this.printLine(""); return; }
      this.history.push(line);
      this.historyIndex = this.history.length;

      // Echo the command with prompt
      this.printLine(`<span class="prompt">${escapeHtml(`${getPrompt()}:~$`)}</span> ${escapeHtml(line)}`);

      const tokens = [];
      line.replace(/\"([^\"]*)\"|'([^']*)'|(\S+)/g, (m, dq, sq, bare) => {
        tokens.push(dq ?? sq ?? bare);
        return m;
      });
      const cmd = tokens[0];
      const args = tokens.slice(1);

      const handler = this.commands[cmd];
      if (!handler) {
        this.printLine(`command not found: ${escapeHtml(cmd)}`);
        return;
      }
      handler(...args);
    }

    navigateHistory(direction) {
      if (!this.history.length) return;
      this.historyIndex = Math.max(0, Math.min(this.history.length, this.historyIndex + direction));
      if (this.historyIndex === this.history.length) {
        this.inputEl.value = "";
      } else {
        this.inputEl.value = this.history[this.historyIndex];
      }
      // Move cursor to end
      this.inputEl.setSelectionRange(this.inputEl.value.length, this.inputEl.value.length);
    }

    autocomplete() {
      const value = this.inputEl.value;
      const trimmed = value.trim();
      if (trimmed.length === 0) return;

      // Determine context
      const [first, ...rest] = trimmed.split(/\s+/);
      if (first === "theme") {
        const current = rest.join(" ");
        const choices = THEMES.filter(t => t.startsWith(current));
        this.applyAutocomplete(value, current, choices);
        return;
      }

      const choices = Object.keys(this.commands).filter(c => c.startsWith(first));
      this.applyAutocomplete(value, first, choices);
    }

    applyAutocomplete(originalValue, replaceToken, choices) {
      if (choices.length === 0) return;
      if (choices.length === 1) {
        const newValue = originalValue.replace(new RegExp(`${replaceToken}$`), choices[0]);
        this.inputEl.value = newValue + (originalValue.endsWith(" ") ? "" : " ");
        return;
      }
      this.printLine(choices.join("  "));
    }
  }

  // Boot
  window.addEventListener("DOMContentLoaded", () => {
    new TerminalApp();
  });
})();
