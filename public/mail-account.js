"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const state = {
    user: null,
    inbox: [],
    updates: [],
    sent: [],
    selected: new Set(),
    page: { inbox: 1, updates: 1 },
    activeFolder: "account",
    loading: new Map(),
    pageSize: 10,
    initialized: false,
    authenticated: false,
    updateRevision: 0,
    updateRequest: 0,
    sessionPromise: null
  };
  const labels = { mail: "CORREIO", system: "SISTEMA", moderation: "MODERAÇÃO / DEV", support: "SUPORTE / DEV" };
  const el = (tag, className, value) => {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (value !== undefined) item.textContent = String(value);
    return item;
  };
  const api = async (url, options = {}) => {
    const request = { credentials: "same-origin", cache: "no-store", ...options };
    request.headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    const response = await fetch(url, request);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || "Falha ao consultar o Correio (HTTP " + response.status + ").");
      error.status = response.status;
      throw error;
    }
    return payload;
  };
  const setMessage = (id, message, kind = "", retry) => {
    const host = $(id);
    if (!host) return;
    const notice = el("p", kind || "empty-state", message);
    host.replaceChildren(notice);
    if (typeof retry === "function") {
      const button = el("button", "mail-retry-button", "Tentar novamente");
      button.type = "button";
      button.addEventListener("click", retry);
      host.append(button);
    }
  };
  const dateLabel = value => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "data indisponível" : date.toLocaleString("pt-BR");
  };
  const runOnce = async (key, task) => {
    if (state.loading.has(key)) return state.loading.get(key);
    const pending = Promise.resolve().then(task).finally(() => state.loading.delete(key));
    state.loading.set(key, pending);
    return pending;
  };
  function paginate(items, page, host, pager, render, type) {
    if (!host || !pager) return;
    const pages = Math.max(1, Math.ceil(items.length / state.pageSize));
    const current = Math.min(Math.max(1, page), pages);
    state.page[type] = current;
    host.replaceChildren();
    const visible = items.slice((current - 1) * state.pageSize, current * state.pageSize);
    if (!visible.length) host.append(el("p", "empty-state", type === "updates"
      ? "Ainda não há atualizações publicadas no Anitope Network."
      : "Ainda não há correspondências nesta pasta."));
    else visible.forEach(render);
    pager.replaceChildren();
    const add = (label, target, disabled) => {
      const button = el("button", "", label);
      button.type = "button";
      button.disabled = disabled;
      button.addEventListener("click", () => {
        state.page[type] = target;
        type === "updates" ? renderUpdates() : renderInbox();
      });
      pager.append(button);
    };
    add("<<", 1, current === 1);
    add("< anterior", current - 1, current === 1);
    pager.append(el("span", "mail-page-status", current + " / " + pages));
    add("próxima >", current + 1, current === pages);
    add(">>", pages, current === pages);
  }
  function updateBulkControls() {
    const button = $("mailDeleteSelected");
    if (button) button.disabled = state.selected.size === 0;
  }
  function renderInbox() {
    const host = $("mailAccountMessages"), pager = $("mailAccountPagination");
    if (!host || !pager) return;
    const count = $("mailAccountCount");
    if (count) count.textContent = String(state.inbox.length);
    paginate(state.inbox, state.page.inbox, host, pager, message => {
      const item = el("article", message.message_type === "support" ? "mail-update mail-support-alert" : "mail-update");
      const heading = el("div", "mail-message-heading");
      const checkbox = el("input", "mail-message-select");
      checkbox.type = "checkbox";
      checkbox.value = message.id;
      checkbox.checked = state.selected.has(message.id);
      checkbox.disabled = message.can_delete === false;
      checkbox.setAttribute("aria-label", "Selecionar " + message.title);
      checkbox.addEventListener("change", () => {
        checkbox.checked ? state.selected.add(message.id) : state.selected.delete(message.id);
        updateBulkControls();
      });
      heading.append(checkbox, el("h3", "mail-update-title", message.title));
      item.append(heading,
        el("p", "mail-update-meta", (labels[message.message_type] || "CORREIO") + " · " + dateLabel(message.created_at) + " · " + (message.read_at ? "Lida" : "Não lida")),
        el("p", "mail-update-meta", "Remetente: " + (message.sender_name || "@anitope.network")));
      const body = el("div", "mail-update-body");
      if (message.message_type === "support") body.textContent = message.content || "";
      else body.innerHTML = message.content || "";
      item.append(body);
      if (message.message_type === "support" && message.support_email) {
        const contact = el("p", "mail-update-meta", "E-mail para resposta: " + message.support_email);
        item.append(contact);
      }
      if (message.message_type === "report") {
        item.append(el("p", "mail-update-meta", "Conta denunciada: @" + (message.report_target_username || "")));
        item.append(el("p", "mail-update-meta", "Motivo: " + (message.report_reason || "")));
        if (message.report_status === "resolved") {
          item.append(el("p", "mail-update-meta", "Status: Revisada · Decisão: " + (message.report_resolution || "Revisada")));
          if (message.report_review_note) item.append(el("p", "mail-update-body", "Nota da moderação: " + message.report_review_note));
        } else if (state.user?.dev) {
          const note = el("textarea");
          note.maxLength = 1000;
          note.placeholder = "Observação da moderação (opcional)";
          item.append(note);
          const actions = el("div", "mail-update-actions");
          [["ban", "Banir"], ["suspend", "Suspender"], ["warn", "Avisar"], ["dismiss", "Arquivar"]].forEach(([action, label]) => {
            const button = el("button", "", label);
            button.type = "button";
            button.addEventListener("click", async () => {
              let days = 7;
              if (action === "ban" && !window.confirm("Banir permanentemente @" + message.report_target_username + "?")) return;
              if (action === "suspend") {
                const value = window.prompt("Duração da suspensão em dias:", "7");
                if (value === null) return;
                days = Number.parseInt(value, 10);
                if (!Number.isInteger(days) || days < 1 || days > 365) return window.alert("Informe um prazo entre 1 e 365 dias.");
              }
              button.disabled = true;
              try {
                await api("/api/reports/" + encodeURIComponent(message.report_id) + "/review", { method: "POST", body: JSON.stringify({ action, days, note: note.value }) });
                await loadInbox(true);
              } catch (error) { button.disabled = false; window.alert(error.message); }
            });
            actions.append(button);
          });
          item.append(actions);
        }
      }
      const actions = el("div", "mail-update-actions");
      if (message.message_type === "support" && message.support_email) {
        const reply = el("a", "mail-reply-link", "Responder por e-mail");
        reply.href = "mailto:" + message.support_email;
        actions.append(reply);
      }
      if (!message.read_at) {
        const read = el("button", "", "Marcar como lida");
        read.type = "button";
        read.addEventListener("click", async () => {
          read.disabled = true;
          try { await api("/api/mail/messages/" + encodeURIComponent(message.id) + "/read", { method: "POST", body: "{}" }); await loadInbox(true); }
          catch (error) { read.disabled = false; window.alert(error.message); }
        });
        actions.append(read);
      }
      if (message.message_type !== "report") {
        const remove = el("button", "", "Apagar");
        remove.type = "button";
        remove.addEventListener("click", async () => {
          if (!window.confirm("Apagar esta correspondência da sua caixa?")) return;
          remove.disabled = true;
          try { await api("/api/mail/messages/" + encodeURIComponent(message.id), { method: "DELETE" }); await loadInbox(true); }
          catch (error) { remove.disabled = false; window.alert(error.message); }
        });
        actions.append(remove);
      }
      if (actions.childNodes.length) item.append(actions);
      host.append(item);
    }, "inbox");
    updateBulkControls();
  }
  function renderUpdates() {
    const host = $("mailSiteUpdates"), pager = $("mailSitePagination");
    if (!host || !pager) return;
    paginate(state.updates, state.page.updates, host, pager, update => {
      const item = el("article", "mail-update");
      const head = el("div", "mail-update-head");
      head.append(el("h3", "mail-update-title", update.title));
      head.append(el("p", "mail-update-meta", "Atualização do Site · " + (update.author_name || "ANITOPE NETWORK") + " · " + dateLabel(update.edited_at || update.created_at)));
      const body = el("div", "mail-update-body");
      body.innerHTML = update.content || "";
      item.append(head, body);
      if (state.user?.dev) {
        const actions = el("div", "mail-update-actions");
        const edit = el("button", "", "Editar");
        edit.type = "button";
        edit.addEventListener("click", () => beginEdit(update));
        const remove = el("button", "", "Excluir");
        remove.type = "button";
        remove.addEventListener("click", async () => {
          if (!window.confirm("Excluir esta atualização do site para todos?")) return;
          remove.disabled = true;
          try { await api("/api/mail/updates/" + encodeURIComponent(update.id), { method: "DELETE" }); await loadUpdates(true); }
          catch (error) { remove.disabled = false; window.alert(error.message); }
        });
        actions.append(edit, remove);
        item.append(actions);
      }
      host.append(item);
    }, "updates");
  }
  function beginEdit(update) {
    const tab = $("mailMainTabs")?.querySelector('[data-mail-folder="send"]');
    if (!tab) return;
    tab.click();
    if (typeof editingMailUpdateId !== "undefined") editingMailUpdateId = update.id;
    $("mailComposerHeading").textContent = "Editar atualização";
    $("mailUpdateSubmit").textContent = "Salvar edição";
    $("mailUpdateCancel").hidden = false;
    $("mailUpdateCategory").value = "site";
    $("mailUpdateTitle").value = update.title || "";
    $("mailUpdateContent").innerHTML = update.content || "";
    $("mailUpdateFeedback").textContent = "Editando comunicado.";
    $("mailDevComposer").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function loadInbox(force = false) {
    return runOnce("inbox", async () => {
      try {
        const data = await api("/api/mail/messages");
        state.inbox = Array.isArray(data.messages) ? data.messages : [];
        state.page.inbox = force ? 1 : state.page.inbox;
        state.selected.clear();
        renderInbox();
        const unread = $("summaryMailUnreadCount");
        if (unread) unread.textContent = String(Number(data.unreadCount) || 0);
      } catch (error) {
        setMessage("mailAccountMessages", "Não foi possível carregar sua correspondência: " + error.message, "error", () => loadInbox(true));
      }
    });
  }
  async function ensureAuthenticated(user) {
    if (state.authenticated) return state.user;
    if (!state.sessionPromise) {
      state.sessionPromise = (async () => {
        const session = await api("/api/auth/me");
        state.user = session.user || user || null;
        if (!state.user?.id) throw new Error("A sessão autenticada não retornou um usuário válido.");
        state.authenticated = true;
        const isDev = Boolean(state.user.dev);
        ["mailPrivateComposer", "mailDevComposer"].forEach(id => {
          const composer = $(id);
          if (composer) composer.hidden = !isDev;
        });
        ["sent", "send"].forEach(folder => {
          const tab = $("mailMainTabs")?.querySelector('[data-mail-folder="' + folder + '"]');
          if (tab) tab.hidden = !isDev;
        });
        if (isDev) {
          const updateTab = $("mailMainTabs")?.querySelector('[data-mail-folder="site"]');
          if (updateTab) updateTab.hidden = false;
        }
        return state.user;
      })().finally(() => { state.sessionPromise = null; });
    }
    return state.sessionPromise;
  }
  async function loadUpdates(force = false) {
    try {
      await ensureAuthenticated();
    } catch (error) {
      setMessage("mailSiteUpdates", "Não foi possível validar sua sessão: " + error.message, "error", () => loadUpdates(true));
      return;
    }
    const revision = state.updateRevision;
    const request = ++state.updateRequest;
    try {
      const data = await api("/api/mail/updates");
      if (request !== state.updateRequest || revision !== state.updateRevision) return;
      if (!Array.isArray(data.updates)) throw new Error("Resposta inválida do servidor: a lista de atualizações não foi recebida.");
      state.updates = data.updates.filter(update => update && typeof update === "object" && update.id !== undefined && update.id !== null);
      state.page.updates = force ? 1 : state.page.updates;
      renderUpdates();
    } catch (error) {
      if (request !== state.updateRequest || revision !== state.updateRevision) return;
      setMessage("mailSiteUpdates", "Não foi possível carregar as atualizações: " + error.message, "error", () => loadUpdates(true));
      const pager = $("mailSitePagination");
      if (pager) pager.replaceChildren();
    }
  }
  async function loadSent() {
    return runOnce("sent", async () => {
      const host = $("mailSentMessages");
      if (!host) return;
      try {
        const data = await api("/api/mail/sent");
        state.sent = Array.isArray(data.messages) ? data.messages : [];
        host.replaceChildren();
        if (!state.sent.length) { host.append(el("p", "empty-state", "Você ainda não enviou mensagens.")); return; }
        state.sent.forEach(message => {
          const item = el("article", "mail-update");
          item.append(el("h3", "mail-update-title", message.title),
            el("p", "mail-update-meta", (labels[message.message_type] || "CORREIO") + " · " + dateLabel(message.created_at) + " · " + (message.read_at ? "Lida pelo destinatário" : "Ainda não lida")),
            el("p", "mail-update-meta", "Destinatário: @" + message.recipient_username),
            el("p", "mail-update-body", message.content));
          const remove = el("button", "", "Apagar");
          remove.type = "button";
          remove.addEventListener("click", async () => {
            if (!window.confirm("Apagar esta mensagem da pasta Enviados? A cópia do destinatário será preservada.")) return;
            remove.disabled = true;
            try { await api("/api/mail/sent/" + encodeURIComponent(message.id), { method: "DELETE" }); await loadSent(); }
            catch (error) { remove.disabled = false; window.alert(error.message); }
          });
          const actions = el("div", "mail-update-actions");
          actions.append(remove);
          item.append(actions);
          host.append(item);
        });
      } catch (error) { setMessage("mailSentMessages", "Não foi possível carregar as mensagens enviadas: " + error.message, "error"); }
    });
  }
  function selectFolder(folder, skipUpdateLoad = false) {
    const tabs = $("mailMainTabs");
    const tab = tabs?.querySelector('[data-mail-folder="' + folder + '"]');
    if (!tab || tab.hidden) return;
    state.activeFolder = folder;
    tabs.querySelectorAll("[data-mail-folder]").forEach(button => {
      const active = button === tab;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll("[data-mail-folder-panel]").forEach(panel => { panel.hidden = panel.dataset.mailFolderPanel !== folder; });
    const sending = folder === "send";
    ["mailPrivateComposer", "mailDevComposer"].forEach(id => { const composer = $(id); if (composer) composer.open = sending; });
    if (folder === "site" && !skipUpdateLoad) void loadUpdates(true);
    if (folder === "sent") loadSent();
  }
  function setupTabs() {
    const tabs = $("mailMainTabs");
    if (!tabs || tabs.dataset.bound === "true") return;
    tabs.dataset.bound = "true";
    tabs.addEventListener("click", event => {
      const tab = event.target.closest("[data-mail-folder]");
      if (tab) selectFolder(tab.dataset.mailFolder);
    });
    $("mailSiteUpdates")?.addEventListener("click", event => {
      if (event.target.closest("button")?.textContent.trim() === "Editar") selectFolder("send");
    });
    window.selectMailFolder = selectFolder;
    const requested = new URLSearchParams(location.search).get("folder");
    selectFolder(requested === "site" ? "site" : "account");
  }
  function setupBulkActions() {
    $("mailSelectAll")?.addEventListener("click", () => {
      state.inbox.forEach(message => { if (message.can_delete !== false) state.selected.add(message.id); });
      renderInbox();
    });
    $("mailSelectNone")?.addEventListener("click", () => { state.selected.clear(); renderInbox(); });
    $("mailDeleteSelected")?.addEventListener("click", async () => {
      const ids = [...state.selected];
      if (!ids.length || !window.confirm("Apagar " + ids.length + " correspondência(s) selecionada(s) da sua caixa?")) return;
      const button = $("mailDeleteSelected");
      button.disabled = true;
      try {
        for (const id of ids) await api("/api/mail/messages/" + encodeURIComponent(id), { method: "DELETE" });
        state.selected.clear();
        await loadInbox(true);
      } catch (error) { window.alert(error.message || "Não foi possível apagar todas as correspondências."); await loadInbox(true); }
      finally { updateBulkControls(); }
    });
  }
  function setupComposers() {
    const privateForm = $("mailPrivateForm");
    privateForm?.addEventListener("submit", async event => {
      event.preventDefault();
      const button = privateForm.querySelector('button[type="submit"]');
      const feedback = $("mailPrivateFeedback");
      button.disabled = true;
      feedback.textContent = "Enviando...";
      try {
        await api("/api/mail/messages", { method: "POST", body: JSON.stringify({
          recipientUsername: $("mailPrivateRecipient").value,
          title: $("mailPrivateTitle").value,
          content: $("mailPrivateContent").value,
          messageType: $("mailPrivateType").value
        }) });
        privateForm.reset();
        feedback.textContent = "Mensagem enviada.";
        await loadSent();
      } catch (error) { feedback.textContent = error.message; }
      finally { button.disabled = false; }
    });

  }
  async function initialize(user) {
    if (state.initialized) {
      try {
        await ensureAuthenticated(user);
        if (state.activeFolder === "site") await loadUpdates(true);
        else if (state.activeFolder === "account") await loadInbox(true);
      } catch (error) {
        setMessage("mailSiteUpdates", "Não foi possível validar sua sessão: " + error.message, "error", () => initialize(user));
      }
      return;
    }
    state.initialized = true;
    setupTabs();
    setupBulkActions();
    setupComposers();
    try {
      await ensureAuthenticated(user);
      if (state.activeFolder === "account") loadInbox();
      // Always hydrate the updates feed after authentication. The tab may have
      // been selected before session validation finished.
      await loadUpdates(true);
    } catch (error) {
      setMessage("mailAccountMessages", "Não foi possível validar sua sessão: " + error.message, "error", () => initialize(user));
      setMessage("mailSiteUpdates", "Entre novamente para consultar as atualizações: " + error.message, "error", () => initialize(user));
    }
  }
  window.reloadMailSiteUpdates = () => loadUpdates(true);
  window.showPublishedMailUpdate = update => {
    if (!update || update.id === undefined || update.id === null) return false;
    state.updateRevision += 1;
    state.updates = [update, ...state.updates.filter(item => item.id !== update.id)];
    state.updates.sort((a, b) => new Date(b.edited_at || b.created_at || 0) - new Date(a.edited_at || a.created_at || 0));
    state.page.updates = 1;
    renderUpdates();
    selectFolder("site", true);
    // Reconcile the optimistic item with the database after POST/PATCH.
    // This prevents a stale in-memory list from masking a successful publication.
    void loadUpdates(true);
    return true;
  };
  window.addEventListener("focus", () => { if (!document.hidden) loadInbox(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) loadInbox(); });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initialize(), { once: true });
  } else {
    initialize();
  }
})();