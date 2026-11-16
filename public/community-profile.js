"use strict";

(() => {
  const match = location.pathname.match(/^\/community\/([^/]+)\/?$/);
  if (!match) return;
  let communityId;
  try { communityId = decodeURIComponent(match[1]); } catch { return; }

  const $ = id => document.getElementById(id);
  async function api(url) {
    const response = await fetch(url, {credentials: "same-origin", cache: "no-store", headers: {"Accept": "application/json"}});
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || "Não foi possível carregar as informações da comunidade.");
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  function profileLink(username, displayName) {
    const label = String(displayName || username || "").trim();
    if (!label) return document.createTextNode("—");
    if (!username) return document.createTextNode(label);
    const link = document.createElement("a");
    link.href = "/profiles/" + encodeURIComponent(username);
    link.textContent = label;
    return link;
  }

  function formatCreatedAt(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Não informado";
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "America/Sao_Paulo"
    }).format(date);
  }

  async function renderCommunityProfile() {
    try {
      const result = await api("/api/communities/" + encodeURIComponent(communityId));
      const community = result.community || {};
      const image = $("communityProfileImage");
      if (image) {
        image.src = community.image_url || "data:image/svg+xml;charset=UTF-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="116" height="116"><rect width="116" height="116" fill="#008080"/><rect x="12" y="12" width="92" height="92" fill="#c0c0c0" stroke="#fff" stroke-width="4"/><text x="58" y="70" text-anchor="middle" font-family="monospace" font-size="42" fill="#000080">C</text></svg>');
        image.alt = "Imagem de " + (community.name || "comunidade");
        image.onerror = () => { image.removeAttribute("src"); };
      }
      const handle = $("communityProfileHandle");
      if (handle) handle.textContent = (community.category || "Comunidade") + " · " + ({public:"Pública",private:"Privada",secret:"Secreta"}[community.visibility] || "Acesso");
      $("detailCategory").textContent = community.category || "—";
      $("detailVisibility").textContent = ({
        public: "Pública",
        private: "Privada",
        secret: "Secreta"
      })[community.visibility] || "—";
      $("detailCreatedAt").textContent = formatCreatedAt(community.created_at);

      const owner = $("detailOwner");
      owner.replaceChildren(profileLink(community.owner_username, community.owner_display_name));

      const moderators = $("detailModerators");
      moderators.replaceChildren();
      const list = Array.isArray(community.moderators) ? community.moderators : [];
      if (!list.length) {
        moderators.textContent = "nenhum";
      } else {
        list.forEach((moderator, index) => {
          if (index) moderators.append(document.createTextNode(", "));
          moderators.append(profileLink(moderator.username, moderator.display_name));
        });
      }

      const shareButton = $("shareCommunity");
      if (shareButton) {
        shareButton.dataset.communityUrl = location.origin + "/community/" + encodeURIComponent(community.id || communityId);
      }
    } catch (error) {
      if (error.status === 401) {
        location.replace("/login.html");
        return;
      }
      const status = $("detailStatus");
      if (status) {
        status.hidden = false;
        status.textContent = error.message;
      }
    }
  }

  $("shareCommunity")?.addEventListener("click", async event => {
    const button = event.currentTarget;
    const url = button.dataset.communityUrl || location.href;
    const shareData = {title: document.title, text: "Confira esta comunidade na Anitope Network.", url};
    button.disabled = true;
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        button.textContent = "Compartilhado";
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        button.textContent = "Link copiado!";
      } else {
        window.prompt("Copie o link da comunidade:", url);
        button.textContent = "Link pronto";
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        try {
          await navigator.clipboard.writeText(url);
          button.textContent = "Link copiado!";
        } catch {
          button.textContent = "Não foi possível compartilhar";
        }
      }
    } finally {
      button.disabled = false;
      window.setTimeout(() => { button.textContent = "compartilhar"; }, 2200);
    }
  });

  renderCommunityProfile();
})();
