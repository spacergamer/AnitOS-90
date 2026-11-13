(() => {
  if (window.__anitosMailModerationDialogLoaded) return;
  window.__anitosMailModerationDialogLoaded = true;

  const style = document.createElement("style");
  style.textContent = `
    .moderation-review-backdrop{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.78);isolation:isolate}
    .moderation-review-backdrop::before,.moderation-review-backdrop::after{content:"";position:fixed;inset:0;pointer-events:none;background:linear-gradient(rgba(18,16,16,0) 50%,rgba(0,0,0,.25) 50%);background-size:100% 4px}
    .moderation-review-backdrop::before{z-index:5;animation:anitos-popup-scroll-lines 8s linear infinite}
    .moderation-review-backdrop::after{z-index:4}
    @keyframes anitos-popup-scroll-lines{0%{background-position:0 0}100%{background-position:0 100%}}
    @media(prefers-reduced-motion:reduce){.moderation-review-backdrop::before{animation:none}}
    .moderation-review-window{position:relative;z-index:1;width:min(560px,100%);max-height:90vh;overflow:auto;background:#c0c0c0;color:#111;border:3px solid;border-color:#fff #000 #000 #fff;box-shadow:8px 8px 0 rgba(0,0,0,.5);font:22px 'VT323',monospace;filter:contrast(1.04) saturate(.92)}
    .moderation-review-title{padding:5px 10px;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-size:25px;font-weight:bold;text-shadow:1px 1px #000}
    .moderation-review-body{padding:14px 16px;display:grid;gap:9px}
    .moderation-review-body p{margin:0;line-height:1.2}
    .moderation-review-body label{display:block;margin:3px 0;font-weight:bold}
    .moderation-review-body textarea,.moderation-review-body input{display:block;width:100%;min-width:0;padding:7px;border:2px inset #888;border-radius:0;background:#fff;color:#111;font:21px 'VT323',monospace}
    .moderation-review-body textarea{min-height:110px;resize:vertical}
    .moderation-review-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:5px}
    .moderation-review-actions button{min-width:90px;padding:5px 12px;border:2px outset #fff;border-radius:0;background:#c0c0c0;color:#111;font:21px 'VT323',monospace;cursor:pointer}
    .moderation-review-actions .primary{background:#000080;color:#fff}
    .moderation-review-actions button:disabled{opacity:.6;cursor:wait}
    .moderation-review-error{color:#8b0000;white-space:pre-wrap}
  `;
  document.head.append(style);

  function openReviewDialog(report, action, buttons) {
    const labels = { ban: "BANIMENTO", suspend: "SUSPENSÃO", warn: "AVISO" };
    const backdrop = document.createElement("div");
    backdrop.className = "moderation-review-backdrop";
    const dialog = document.createElement("section");
    dialog.className = "moderation-review-window";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "moderationReviewTitle");

    const title = document.createElement("div");
    title.className = "moderation-review-title";
    title.id = "moderationReviewTitle";
    title.textContent = "APLICAR " + labels[action];

    const body = document.createElement("form");
    body.className = "moderation-review-body";
    const description = document.createElement("p");
    description.textContent = "Conta: @" + report.target_username + " — " + labels[action].toLowerCase() + ".";
    body.append(description);

    const noteLabel = document.createElement("label");
    noteLabel.textContent = "Nota do moderador (opcional):";
    const note = document.createElement("textarea");
    note.maxLength = 1000;
    note.placeholder = "Descreva a decisão da equipe de moderação...";
    noteLabel.append(note);
    body.append(noteLabel);

    const transcriptionLabel = document.createElement("label");
    transcriptionLabel.textContent = "Transcrição (opcional):";
    const transcription = document.createElement("textarea");
    transcription.maxLength = 1500;
    transcription.value = typeof report.details === "string" ? report.details : "";
    transcription.placeholder = "Texto que será exibido ao usuário na decisão...";
    transcriptionLabel.append(transcription);
    body.append(transcriptionLabel);

    let daysInput = null;
    if (action === "suspend") {
      const daysLabel = document.createElement("label");
      daysLabel.textContent = "Duração da suspensão (dias):";
      daysInput = document.createElement("input");
      daysInput.type = "number";
      daysInput.min = "1";
      daysInput.max = "365";
      daysInput.step = "1";
      daysInput.value = "7";
      daysInput.required = true;
      daysLabel.append(daysInput);
      body.append(daysLabel);
    }

    const error = document.createElement("p");
    error.className = "moderation-review-error";
    error.hidden = true;
    const actions = document.createElement("div");
    actions.className = "moderation-review-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancelar";
    const apply = document.createElement("button");
    apply.type = "submit";
    apply.className = "primary";
    apply.textContent = "Aplicar penalidade";
    actions.append(cancel, apply);
    body.append(error, actions);
    dialog.append(title, body);
    backdrop.append(dialog);
    document.body.append(backdrop);

    const close = () => backdrop.remove();
    cancel.addEventListener("click", close);
    backdrop.addEventListener("click", event => { if (event.target === backdrop) close(); });
    body.addEventListener("submit", async event => {
      event.preventDefault();
      let days = 7;
      if (action === "suspend") {
        days = Number.parseInt(daysInput.value, 10);
        if (!Number.isInteger(days) || days < 1 || days > 365) {
          error.textContent = "Informe um prazo entre 1 e 365 dias.";
          error.hidden = false;
          daysInput.focus();
          return;
        }
      }
      if (action === "ban" && !window.confirm("Confirmar o banimento permanente de @" + report.target_username + "?")) return;

      apply.disabled = true;
      cancel.disabled = true;
      buttons.forEach(button => { button.disabled = true; });
      error.hidden = true;
      try {
        await api("/api/reports/" + encodeURIComponent(report.id) + "/review", {
          method: "POST",
          body: JSON.stringify({ action, days, note: note.value, transcription: transcription.value })
        });
        close();
        await window.loadDevReports();
      } catch (err) {
        error.textContent = err.message || "Não foi possível aplicar a penalidade.";
        error.hidden = false;
        apply.disabled = false;
        cancel.disabled = false;
        buttons.forEach(button => { button.disabled = false; });
      }
    });
    (action === "suspend" ? daysInput : note).focus();
  }

  window.loadDevReports = async function loadDevReports() {
    const panel = document.getElementById("devReportsPanel");
    const host = document.getElementById("devReportsList");
    if (!panel || !host || !currentUser?.dev) return;
    panel.hidden = false;
    host.replaceChildren();

    try {
      const result = await api("/api/reports", { cache: "no-store" });
      const reports = Array.isArray(result.reports) ? result.reports : [];
      if (!reports.length) {
        const empty = document.createElement("p");
        empty.className = "empty-state";
        empty.textContent = "Nenhuma denúncia recebida.";
        host.append(empty);
        return;
      }

      reports.forEach(report => {
        const card = document.createElement("article");
        card.className = "mail-update";
        const heading = document.createElement("h3");
        heading.className = "mail-update-title";
        heading.textContent = "@" + report.target_username + " — " + report.reason;
        const meta = document.createElement("p");
        meta.className = "mail-update-meta";
        meta.textContent = "Denunciante: @" + report.reporter_username + " · " + new Date(report.created_at).toLocaleString("pt-BR") + " · " + (report.status === "pending" ? "Pendente" : "Revisada");
        const details = document.createElement("p");
        details.textContent = report.details || "Nenhuma descrição adicional.";
        card.append(heading, meta, details);

        if (report.status === "resolved") {
          const resolution = document.createElement("p");
          resolution.textContent = "Decisão: " + ({ ban: "Banimento", suspend: "Suspensão", warn: "Aviso", dismiss: "Arquivada" }[report.resolution] || report.resolution || "Revisada") + (report.reviewer_username ? " · DEV: @" + report.reviewer_username : "") + (report.review_note ? " · " + report.review_note : "");
          card.append(resolution);
        } else {
          const actions = document.createElement("div");
          actions.className = "mail-update-actions";
          const actionButtons = [];
          [["ban", "Banir"], ["suspend", "Suspender"], ["warn", "Avisar"], ["dismiss", "Arquivar"]].forEach(([action, label]) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = label;
            button.addEventListener("click", async () => {
              if (action !== "dismiss") {
                openReviewDialog(report, action, actionButtons);
                return;
              }
              if (!window.confirm("Arquivar a denúncia de @" + report.target_username + "?")) return;
              actionButtons.forEach(item => { item.disabled = true; });
              try {
                await api("/api/reports/" + encodeURIComponent(report.id) + "/review", {
                  method: "POST",
                  body: JSON.stringify({ action: "dismiss", note: "" })
                });
                await window.loadDevReports();
              } catch (err) {
                window.alert(err.message);
                actionButtons.forEach(item => { item.disabled = false; });
              }
            });
            actionButtons.push(button);
            actions.append(button);
          });
          card.append(actions);
        }
        host.append(card);
      });
    } catch (error) {
      const message = document.createElement("p");
      message.className = "empty-state";
      message.textContent = "Não foi possível carregar a fila: " + error.message;
      host.append(message);
    }
  };
})();
