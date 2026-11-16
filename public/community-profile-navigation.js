"use strict";

(() => {
  const match = location.pathname.match(/^\/community\/([^/]+)\/?$/);
  if (!match) return;

  const grid = document.querySelector(".dashboard-grid");
  const communityPanel = document.getElementById("communityProfilePanel");
  const userPanel = document.getElementById("userProfilePanel");
  const main = document.getElementById("communityDetail");
  if (!grid || !communityPanel || !userPanel || !main) return;

  grid.classList.add("community-detail-layout");
  userPanel.hidden = true;
  communityPanel.hidden = false;
  const collection = document.getElementById("communityCollection");
  if (collection) collection.hidden = true;
  const explore = document.querySelector(".community-sidebar");
  if (explore) explore.hidden = true;
  main.hidden = false;

  const tabs = [...communityPanel.querySelectorAll("[data-community-view]")];
  const panels = [...main.querySelectorAll("[data-community-panel]")];

  function showView(view) {
    const available = panels.some(panel => panel.dataset.communityPanel === view);
    if (!available) return;
    tabs.forEach(tab => {
      const active = tab.dataset.communityView === view;
      tab.classList.toggle("active", active);
      if (active) {
        tab.setAttribute("aria-current", "page");
      } else {
        tab.removeAttribute("aria-current");
      }
    });
    panels.forEach(panel => {
      panel.hidden = panel.dataset.communityPanel !== view;
    });
  }

  tabs.forEach(tab => tab.addEventListener("click", () => showView(tab.dataset.communityView)));

  const actions = document.getElementById("detailActions");
  if (actions) {
    const normalizeLeaveAction = () => {
      actions.querySelectorAll("button").forEach(button => {
        if (button.textContent.trim() === "Sair da comunidade") {
          button.textContent = "deixar comunidade";
        }
      });
    };
    new MutationObserver(normalizeLeaveAction).observe(actions, {childList:true,subtree:true,characterData:true});
    normalizeLeaveAction();
  }

  function showActionNotice(message) {
    const status = document.getElementById("detailStatus");
    if (!status) return;
    status.hidden = false;
    status.textContent = message;
  }

  document.getElementById("inviteCommunityFriends")?.addEventListener("click", () => {
    showActionNotice("O convite de amigos será disponibilizado em uma próxima etapa.");
  });
  document.getElementById("reportCommunityAbuse")?.addEventListener("click", () => {
    showActionNotice("A denúncia de comunidades será disponibilizada em uma próxima etapa.");
  });

  showView("forum");
})();
