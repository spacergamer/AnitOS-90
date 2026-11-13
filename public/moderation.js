(() => {
  if (window.__anitosModerationPopupLoaded) return;
  window.__anitosModerationPopupLoaded = true;

  const style = document.createElement("style");
  style.textContent = `
    .anitos-warning-backdrop{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.76);display:flex;align-items:center;justify-content:center;padding:18px;overflow-y:auto}
    .anitos-warning-window{width:min(680px,100%);max-height:min(90vh,900px);overflow:auto;background:#c0c0c0;color:#111;border:2px solid #fff;border-right-color:#404040;border-bottom-color:#404040;box-shadow:8px 8px 0 rgba(0,0,0,.45);font-family:Tahoma,Arial,sans-serif}
    .anitos-warning-titlebar{background:#000080;color:#fff;padding:9px 12px;font-weight:700;font-size:15px}
    .anitos-warning-content{padding:18px;line-height:1.5;font-size:14px}
    .anitos-warning-content h2{font-size:20px;margin:0 0 12px}
    .anitos-warning-meta{margin:0 0 14px;color:#333}
    .anitos-warning-count{font-weight:700;margin:10px 0 16px}
    .anitos-warning-section{margin:14px 0}
    .anitos-warning-section strong{display:block;margin-bottom:5px}
    .anitos-warning-section p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
    .anitos-warning-rule{border:0;border-top:1px solid #777;border-bottom:1px solid #fff;margin:14px 0}
    .anitos-warning-footer{margin:18px 0 8px}
    .anitos-warning-actions{display:flex;justify-content:flex-end;margin-top:18px}
    .anitos-warning-close{min-width:100px;padding:7px 18px;background:#c0c0c0;border:2px solid #fff;border-right-color:#404040;border-bottom-color:#404040;color:#111;font-weight:700;cursor:pointer}
    .anitos-warning-close:disabled{opacity:.65;cursor:wait}
    .anitos-warning-error{color:#8b0000;margin-top:10px}
    body.anitos-warning-open{overflow:hidden}
  `;
  document.head.append(style);

  const textNode = (tag, text, className) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  };

  let warningDialogOpen = false;
  async function showPendingWarning() {
    if (warningDialogOpen) return;
    let result;
    try {
      const response = await fetch("/api/moderation/notices/pending", {
        credentials: "same-origin",
        cache: "no-store"
      });
      if (!response.ok) return;
      result = await response.json();
    } catch (_) { return; }
    const notice = result.notice;
    if (!notice) return;
    warningDialogOpen = true;

    const metadata = notice.metadata && typeof notice.metadata === "object" ? notice.metadata : {};
    const backdrop = document.createElement("div");
    backdrop.className = "anitos-warning-backdrop";
    backdrop.setAttribute("role", "presentation");
    const dialog = document.createElement("section");
    dialog.className = "anitos-warning-window";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "anitosWarningHeading");
    const titlebar = textNode("div", "ANITOPE NETWORK — MODERAÇÃO", "anitos-warning-titlebar");
    const content = document.createElement("div");
    content.className = "anitos-warning-content";
    const heading = textNode("h2", "Você foi avisado.");
    heading.id = "anitosWarningHeading";
    content.append(heading);
    content.append(textNode("p", "Nossos moderadores determinaram que seu comportamento na Anitope Network violaram nossos Termos de Uso."));
    const reviewedAt = metadata.reviewedAt || notice.created_at;
    const reviewedDate = reviewedAt ? new Date(reviewedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "Não informado";
    content.append(textNode("p", "Revisão: " + reviewedDate + " · " + (Intl.DateTimeFormat().resolvedOptions().timeZone || "região local"), "anitos-warning-meta"));
    content.append(textNode("p", "Avisos: " + Math.min(3, Number(metadata.warningCount) || 1) + "/3", "anitos-warning-count"));

    const section = (label, value) => {
      const wrapper = document.createElement("div");
      wrapper.className = "anitos-warning-section";
      wrapper.append(textNode("strong", label));
      wrapper.append(textNode("p", value || "Não informado."));
      return wrapper;
    };
    content.append(section("Nota do moderador:", metadata.moderatorNote || notice.content));
    content.append(textNode("hr", "", "anitos-warning-rule"));
    content.append(section("Razão:", metadata.reportReason || "Não informada."));
    content.append(section("Transcrição:", metadata.reportDetails || "Não fornecida."));
    content.append(textNode("hr", "", "anitos-warning-rule"));
    content.append(textNode("p", "Por favor, esteja por dentro dos nossos guias e comunidade para que RPGs possam ser divertidos para todos.", "anitos-warning-footer"));
    if (metadata.autoSuspended) {
      content.append(textNode("p", "Sua conta foi suspensa por 14 dias."));
    }
    content.append(textNode("p", "Sua conta foi penalizada."));

    const actions = document.createElement("div");
    actions.className = "anitos-warning-actions";
    const close = textNode("button", "Fechar", "anitos-warning-close");
    close.type = "button";
    const error = textNode("p", "", "anitos-warning-error");
    error.hidden = true;
    close.addEventListener("click", async () => {
      close.disabled = true;
      error.hidden = true;
      try {
        const response = await fetch("/api/moderation/notices/" + encodeURIComponent(notice.id) + "/dismiss", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: "{}"
        });
        if (!response.ok) throw new Error("Não foi possível registrar o fechamento. Tente novamente.");
        backdrop.remove();
        document.body.classList.remove("anitos-warning-open");
        warningDialogOpen = false;
        await showPendingWarning();
      } catch (err) {
        error.textContent = err.message || "Não foi possível fechar o aviso.";
        error.hidden = false;
        close.disabled = false;
      }
    });
    actions.append(close);
    content.append(error, actions);
    dialog.append(titlebar, content);
    backdrop.append(dialog);
    document.body.append(backdrop);
    document.body.classList.add("anitos-warning-open");
    close.focus();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", showPendingWarning, { once: true });
  } else {
    showPendingWarning();
  }
  window.setInterval(showPendingWarning, 12000);
})();