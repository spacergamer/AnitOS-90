(() => {
  if (window.__anitosModerationPopupLoaded) return;
  window.__anitosModerationPopupLoaded = true;

  const style = document.createElement("style");
  style.textContent = `
    .anitos-warning-backdrop{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.78);display:flex;align-items:center;justify-content:center;padding:18px;overflow-y:auto;isolation:isolate}
    .anitos-warning-backdrop::before,.anitos-warning-backdrop::after{content:"";position:fixed;inset:0;pointer-events:none;background:linear-gradient(rgba(18,16,16,0) 50%,rgba(0,0,0,.25) 50%);background-size:100% 4px}
    .anitos-warning-backdrop::before{z-index:5;animation:anitos-popup-scroll-lines 8s linear infinite}
    .anitos-warning-backdrop::after{z-index:4}
    @keyframes anitos-popup-scroll-lines{0%{background-position:0 0}100%{background-position:0 100%}}
    @media(prefers-reduced-motion:reduce){.anitos-warning-backdrop::before{animation:none}}
    .anitos-warning-window{position:relative;z-index:1;width:min(680px,100%);max-height:min(90vh,900px);overflow:auto;background:#c0c0c0;color:#111;border:3px solid;border-color:#fff #000 #000 #fff;box-shadow:8px 8px 0 rgba(0,0,0,.45);font-family:"VT323",monospace;font-size:22px;filter:contrast(1.04) saturate(.92)}
    .anitos-warning-titlebar{background:linear-gradient(90deg,#000080,#1084d0);color:#fff;padding:5px 10px;font-weight:700;font-size:25px;letter-spacing:.04em;text-shadow:1px 1px #000}
    .anitos-warning-content{padding:15px 18px;line-height:1.25;font-size:22px}
    .anitos-warning-content h2{font-size:30px;margin:0 0 10px;color:#000080}
    .anitos-warning-meta{margin:0 0 14px;color:#333;font-size:19px}
    .anitos-warning-count{font-weight:700;margin:10px 0 16px;color:#000080}
    .anitos-warning-section{margin:14px 0}
    .anitos-warning-section strong{display:block;margin-bottom:5px}
    .anitos-warning-section p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
    .anitos-warning-rule{border:0;border-top:1px solid #777;border-bottom:1px solid #fff;margin:14px 0}
    .anitos-warning-footer{margin:18px 0 8px}
    .anitos-warning-actions{display:flex;justify-content:flex-end;margin-top:18px}
    .anitos-warning-close{min-width:100px;padding:5px 18px;background:#c0c0c0;border:2px outset #fff;color:#111;font:22px "VT323",monospace;font-weight:700;cursor:pointer}
    .anitos-warning-close:disabled{opacity:.65;cursor:wait}
    .anitos-warning-error{color:#8b0000;margin-top:10px}
    body.anitos-warning-open{overflow:hidden}
  `;
  document.head.append(style);

  const getUserRegionLabel = () => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const city = timeZone.split("/").pop().replace(/_/g, " ");
    const knownRegions = {
      "Sao Paulo": "São Paulo",
      "Rio Branco": "Rio Branco",
      "Porto Velho": "Porto Velho",
      "Boa Vista": "Boa Vista",
      "Manaus": "Manaus",
      "Belem": "Belém",
      "Fortaleza": "Fortaleza",
      "Recife": "Recife",
      "Maceio": "Maceió",
      "Araguaina": "Araguaína",
      "Bahia": "Bahia",
      "Campo Grande": "Campo Grande",
      "Cuiaba": "Cuiabá",
      "Santarem": "Santarém",
      "Noronha": "Fernando de Noronha"
    };
    if (!city) return "região local";
    return knownRegions[city] || city.replace(/\\b\\w/g, letter => letter.toLocaleUpperCase("pt-BR"));
  };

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
    const windowTitle = metadata.autoSuspended || metadata.penaltyType === "suspend" ? "SUSPENSÃO" : metadata.penaltyType === "ban" ? "BANIMENTO" : "AVISO";
    const titlebar = textNode("div", windowTitle, "anitos-warning-titlebar");
    const content = document.createElement("div");
    content.className = "anitos-warning-content";
    const headingText = metadata.penaltyType === "ban" ? "Sua conta foi banida." : metadata.penaltyType === "suspend" || metadata.autoSuspended ? "Sua conta foi suspensa." : "Você foi avisado.";
    const heading = textNode("h2", headingText);
    heading.id = "anitosWarningHeading";
    content.append(heading);
    content.append(textNode("p", "Nossos moderadores determinaram que seu comportamento na Anitope Network violou nossos Termos de Uso."));
    const reviewedAt = metadata.reviewedAt || notice.created_at;
    const reviewedDate = reviewedAt ? new Date(reviewedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "Não informado";
    content.append(textNode("p", "Revisão: " + reviewedDate + " - " + getUserRegionLabel(), "anitos-warning-meta"));
    if (notice.notice_type === "moderation_warning") content.append(textNode("p", "Avisos: " + Math.min(3, Number(metadata.warningCount) || 1) + "/3", "anitos-warning-count"));

    const section = (label, value) => {
      const wrapper = document.createElement("div");
      wrapper.className = "anitos-warning-section";
      wrapper.append(textNode("strong", label));
      wrapper.append(textNode("p", value || "Não informado."));
      return wrapper;
    };
    const defaultNote = metadata.penaltyType === "ban" ? "A equipe de moderação aplicou um banimento a esta conta." : metadata.penaltyType === "suspend" || metadata.autoSuspended ? "A equipe de moderação aplicou uma suspensão a esta conta." : "A equipe de moderação emitiu um aviso para esta conta.";
    const moderatorNote = metadata.moderatorNote === "A equipe DEV emitiu um aviso para esta conta." ? "A equipe de moderação emitiu um aviso para esta conta." : (metadata.moderatorNote || defaultNote);
    content.append(section("Nota do moderador:", moderatorNote));
    content.append(textNode("hr", "", "anitos-warning-rule"));
    content.append(section("Razão:", metadata.reportReason || "Não informada."));
    content.append(section("Transcrição:", typeof metadata.transcription === "string" ? metadata.transcription : (metadata.reportDetails || "Não fornecida.")));
    content.append(textNode("hr", "", "anitos-warning-rule"));
    content.append(textNode("p", "Por favor, esteja por dentro dos nossos guias e comunidade para que RPGs possam ser divertidos para todos.", "anitos-warning-footer"));
    if (metadata.autoSuspended) {
      content.append(textNode("p", "Sua conta foi suspensa por 14 dias."));
    } else if (metadata.penaltyType === "suspend") {
      content.append(textNode("p", "Sua conta foi suspensa por " + (Number(metadata.suspensionDays) || 7) + " dias."));
    } else if (metadata.penaltyType === "ban") {
      content.append(textNode("p", "O acesso à sua conta foi encerrado permanentemente."));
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