(function() {
    "use strict";
    if (/[?&]perfil=/.test(location.search) && (document.documentElement.classList.add("visit-mode"),
    document.addEventListener("DOMContentLoaded", function() {
        var t = document.querySelector("#boot span");
        t && (t.textContent = "Carregando BuddyPoke…")
    })),
    !!/^\/buddypoke\//.test(location.pathname)) {
        var e = !1;
        try {
            e = parent !== window && parent.location.origin === location.origin && /^\/(aplicativos|perfil)(\/|$)/.test(parent.location.pathname)
        } catch {}
        e || location.replace("/aplicativos/buddypoker")
    }
}
)();
