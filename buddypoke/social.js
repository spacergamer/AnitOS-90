(function() {
    "use strict";
    const f = "buddypoke:v1"
      , u = new URLSearchParams(location.search).has("embed") && parent !== window
      , a = r => typeof r == "string" && /^[A-Za-z0-9_-]{1,100}$/.test(r) && !["__proto__", "constructor", "prototype"].includes(r)
      , o = r => r && typeof r == "object" && !Array.isArray(r)
      , w = r => typeof r == "string" && /^mood_[A-Za-z0-9_]{1,40}$/.test(r) ? r : null
      , b = ["bearHug", "hug", "blowKiss", "kiss", "kissCheek", "rose", "rubNoses", "holdHands", "gossip", "celebrate", "gimmeFive", "highTen", "handshake", "handshakeHug", "pattyCakes", "tickle", "waveAt", "hipBump", "idolize", "kick", "mock", "poke", "punch", "slapButt", "slapFace", "swordA", "jamA", "jamB"]
      , v = {
        waveAt: "wave",
        holdHands: "love",
        celebrate: "dance",
        gimmeFive: "highfive"
    }
      , m = Object.fromEntries(b.map(r => [r, v[r] || r]))
      , k = Object.fromEntries(Object.entries(m).map( ([r,t]) => [t, r]));
    function h(r) {
        if (!o(r) || r.model !== "orkut-94-v1" || !o(r.selection) || !o(r.layers))
            throw new Error("Visual incompatível.");
        if (JSON.stringify(r).length > 48e3 || Object.keys(r.layers).length > 40 || Object.keys(r.selection).length > 40)
            throw new Error("Visual muito grande.");
        for (const [i,s] of Object.entries(r.selection))
            if (!a(i) || typeof s != "string" || s.length > 100)
                throw new Error("Seleção inválida.");
        for (const [i,s] of Object.entries(r.layers)) {
            if (!a(i) || !o(s) || Object.keys(s).length > 80)
                throw new Error("Material inválido.");
            for (const [n,c] of Object.entries(s))
                if (!a(n) || !o(c) || !a(c.symbol) || typeof c.color != "string" || !/^#[a-f0-9]{6}$/i.test(c.color))
                    throw new Error("Camada inválida.")
        }
        const t = JSON.parse(JSON.stringify(r))
          , e = t.layers.Head?.Brows;
        return e && ["Brows_Thin", "Brows_Thick"].includes(e.symbol) && (e.symbol = "BlankClip"),
        t
    }
    function p(r, t, e) {
        const i = h(r)
          , s = {};
        for (const [c,g] of Object.entries(i.layers))
            s[c] = Object.fromEntries(Object.entries(g).map( ([A,y]) => [A, [y.symbol, y.color]]));
        const n = {
            engine: "buddypoke-swf",
            version: 1,
            name: String(t || "Meu Buddy").slice(0, 24),
            selection: i.selection,
            layers: s
        };
        if (w(e) && (n.mood = e),
        new TextEncoder().encode(JSON.stringify(n)).length > 11500)
            throw new Error("Visual excede o limite do site.");
        return n
    }
    function l(r) {
        if (!o(r) || r.engine !== "buddypoke-swf" || r.version !== 1)
            return null;
        if (JSON.stringify(r).length > 12e3 || !o(r.layers))
            throw new Error("Visual inválido.");
        const t = {};
        for (const [e,i] of Object.entries(r.layers)) {
            if (!a(e) || !o(i))
                throw new Error("Material inválido.");
            t[e] = Object.fromEntries(Object.entries(i).map( ([s,n]) => {
                if (!Array.isArray(n) || n.length !== 2)
                    throw new Error("Camada inválida.");
                return [s, {
                    symbol: n[0],
                    color: n[1]
                }]
            }
            ))
        }
        return h({
            model: "orkut-94-v1",
            selection: r.selection,
            layers: t
        })
    }
    function E(r) {
        try {
            const t = d(r);
            return t.appearance ? t : null
        } catch {
            return null
        }
    }
    function d(r) {
        if (!o(r) || !a(r.id) || typeof r.name != "string" || !r.name.length || r.name.length > 100)
            throw new Error("Perfil inválido.");
        const t = typeof r.photo == "string" && r.photo.length <= 500 && /^(https:\/\/|\/(?!\/))/.test(r.photo) ? r.photo : null;
        return {
            id: r.id,
            name: r.name,
            photo: t,
            appearance: l(r.avatar),
            mood: o(r.avatar) ? w(r.avatar.mood) : null
        }
    }
    class O {
        constructor() {
            this.pending = new Map,
            this.user = null,
            this.friends = [],
            this.busy = !1,
            this.savedId = null,
            this.presence = {},
            this.looks = [],
            this.settings = null,
            this.friendsTotal = 0,
            this.known = new Map,
            this.mood = null,
            this.saveChain = Promise.resolve(),
            this.receive = t => {
                if (t.source !== parent || t.origin !== location.origin || !o(t.data) || t.data.channel !== f)
                    return;
                const e = t.data;
                if (e.type === "poke") {
                    window.dispatchEvent(new Event("buddypoke:poke"));
                    return
                }
                if (e.type === "presence") {
                    const s = o(e.players) ? e.players : {};
                    this.presence = Object.fromEntries(this.friends.map(n => [n.id, !!e.connected && !!s[n.id]])),
                    window.dispatchEvent(new Event("buddypoke:presence"));
                    return
                }
                const i = this.pending.get(e.id);
                i && (clearTimeout(i.timer),
                this.pending.delete(e.id),
                e.error ? i.reject(new Error(String(e.error).slice(0, 250))) : i.resolve(e.result))
            }
            ,
            u && window.addEventListener("message", this.receive)
        }
        request(t, e={}, i=15e3) {
            return u ? !["load", "save", "delete", "settings", "send", "inbox", "friends", "card", "peer", "dados"].includes(t) || this.pending.size >= 4 ? Promise.reject(new Error("Aguarde a operação atual.")) : new Promise( (s, n) => {
                const c = crypto.randomUUID()
                  , g = setTimeout( () => {
                    this.pending.delete(c),
                    n(new Error("O site não confirmou a operação. Confira antes de tentar novamente."))
                }
                , i);
                this.pending.set(c, {
                    resolve: s,
                    reject: n,
                    timer: g
                }),
                parent.postMessage({
                    channel: f,
                    id: c,
                    method: t,
                    payload: e
                }, location.origin)
            }
            ) : Promise.reject(new Error("Abra o BuddyPoke dentro do okut para usar sua conta."))
        }
        async connect(t) {
            const e = await this.request("load", t && t.leve ? {
                leve: !0
            } : {});
            if (!o(e) || !Array.isArray(e.avatars) || e.avatars.length > 24 || !Array.isArray(e.friends) || e.friends.length > 2e3)
                throw new Error("Sessão inválida.");
            this.user = d(e.profile),
            this.acceptFriends(e.friends, e.friendsTotal);
            const i = e.avatars.find(s => s.is_active && l(s.configuration));
            if (i) {
                if (!a(i.id))
                    throw new Error("Avatar inválido.");
                this.savedId = i.id,
                this.user.appearance = l(i.configuration)
            }
            if (this.looks = e.avatars.flatMap(s => {
                if (s.is_active || !a(s.id) || typeof s.name != "string")
                    return [];
                try {
                    const n = l(s.configuration);
                    return n ? [{
                        id: s.id,
                        name: s.name.slice(0, 24),
                        look: n
                    }] : []
                } catch {
                    return []
                }
            }
            ),
            this.settings = o(e.settings) ? e.settings : null,
            parent.postMessage({
                channel: f,
                type: "ready"
            }, location.origin),
            typeof ResizeObserver == "function") {
                let s = 0;
                this.observer = new ResizeObserver( () => {
                    const n = Math.ceil(document.querySelector("main").getBoundingClientRect().height);
                    Math.abs(n - s) > 7 && (s = n,
                    parent.postMessage({
                        channel: f,
                        type: "height",
                        value: n
                    }, location.origin))
                }
                ),
                this.observer.observe(document.querySelector("main"))
            }
            return {
                user: this.user,
                friends: this.friends
            }
        }
        save(t) {
            if (!this.user)
                return Promise.reject(new Error("Sessão indisponível."));
            const e = async () => {
                const s = await this.request("save", {
                    id: this.savedId,
                    avatar: p(t, this.user.name, this.mood)
                });
                if (!o(s) || !a(s.id))
                    throw new Error("O site não confirmou o salvamento.");
                return this.savedId = s.id,
                this.user.appearance = h(t),
                s
            }
              , i = this.saveChain.catch( () => {}
            ).then(e);
            return this.saveChain = i,
            i
        }
        acceptFriends(t, e) {
            if (!Array.isArray(t) || t.length > 50)
                throw new Error("Lista de amigos inválida.");
            const i = t.map(d);
            if (new Set(i.map(s => s.id)).size !== i.length)
                throw new Error("Lista de amigos inválida.");
            return i.forEach(s => this.known.set(s.id, s)),
            this.friends = i,
            this.friendsTotal = Number.isSafeInteger(e) && e >= 0 ? e : i.length,
            i
        }
        async searchFriends(t, e) {
            const i = await this.request("friends", {
                query: String(t || "").slice(0, 60),
                offset: Math.max(0, e | 0)
            });
            if (!o(i))
                throw new Error("Lista de amigos inválida.");
            return {
                friends: this.acceptFriends(i.friends, i.total),
                total: this.friendsTotal,
                offset: i.offset | 0,
                limit: i.limit | 0 || 8
            }
        }
        async createCard(t, e, i) {
            if (!this.user)
                throw new Error("Sessão indisponível.");
            if (typeof t != "string" || !t.startsWith("data:image/gif;base64,") || t.length > 4e6)
                throw new Error("O GIF ficou grande demais.");
            const s = await this.request("card", {
                id: crypto.randomUUID(),
                gif: t,
                animation: String(e).slice(0, 60),
                label: String(i || "").slice(0, 60)
            }, 9e4);
            if (!o(s) || !/^\[buddypoke:[0-9a-f-]{36}\]$/.test(s.code))
                throw new Error("O site não confirmou o código.");
            return s
        }
        async visit(t) {
            if (!a(t))
                throw new Error("Perfil inválido.");
            const e = await this.request("peer", {
                profileId: t
            });
            if (!o(e))
                throw new Error("Perfil inválido.");
            const i = d(e.profile);
            return this.known.set(i.id, i),
            {
                peer: i,
                friend: e.friend === !0,
                self: e.self === !0
            }
        }
        async saveLook(t, e) {
            if (!this.user)
                throw new Error("Sessão indisponível.");
            const i = String(t || "").trim().slice(0, 24);
            if (!i)
                throw new Error("Dê um nome ao visual.");
            const s = await this.request("save", {
                id: null,
                name: i,
                active: !1,
                avatar: p(e, i)
            });
            if (!o(s) || !a(s.id))
                throw new Error("O site não confirmou o visual.");
            const n = {
                id: s.id,
                name: i,
                look: h(e)
            };
            return this.looks.unshift(n),
            n
        }
        async deleteLook(t) {
            if (!a(t))
                throw new Error("Visual inválido.");
            await this.request("delete", {
                id: t
            }),
            this.looks = this.looks.filter(e => e.id !== t)
        }
        async saveSettings(t) {
            !this.user || !o(t) || await this.request("settings", {
                settings: JSON.parse(JSON.stringify(t))
            })
        }
        supports(t) {
            return Object.hasOwn(m, t)
        }
        async send(t, e, i) {
            const s = this.known.get(t);
            if (!this.user || !s || !this.supports(e))
                throw new Error("Escolha um amigo e uma ação disponível no site.");
            if (this.busy)
                throw new Error("Seu poke já está sendo enviado.");
            this.busy = !0;
            try {
                const n = await this.request("send", {
                    recipientId: t,
                    action: m[e],
                    message: "",
                    avatar: p(i, this.user.name)
                });
                if (!o(n) || !a(n.id) || !Number.isFinite(Date.parse(n.created_at)))
                    throw new Error("O site não confirmou o poke.");
                return {
                    id: n.id,
                    action: e,
                    createdAt: n.created_at,
                    actor: {
                        ...this.user,
                        appearance: h(i)
                    },
                    recipient: s
                }
            } finally {
                this.busy = !1
            }
        }
        async history() {
            const t = await this.request("inbox");
            if (!Array.isArray(t) || t.length > 100)
                throw new Error("Histórico inválido.");
            return this.unavailable = 0,
            t.flatMap(e => {
                if (!o(e) || !a(e.id) || !Number.isFinite(Date.parse(e.created_at)))
                    throw new Error("Interação inválida.");
                const i = o(e.sender) && e.sender.id === this.user.id ? {
                    ...this.user,
                    appearance: l(e.avatar_snapshot)
                } : d({
                    ...e.sender,
                    avatar: e.avatar_snapshot
                })
                  , s = k[e.action];
                if (!i.appearance || !s)
                    return this.unavailable++,
                    [];
                i.id !== this.user.id && !this.known.has(i.id) && this.known.set(i.id, i);
                const n = !o(e.recipient) || e.recipient.id === this.user.id ? this.user : e.recipient.avatar && E({
                    id: e.recipient.id,
                    name: e.recipient.name,
                    avatar: e.recipient.avatar
                }) || this.known.get(e.recipient.id) || d({
                    id: e.recipient.id,
                    name: e.recipient.name,
                    avatar: null
                });
                return n.id !== this.user.id && !this.known.has(n.id) && this.known.set(n.id, n),
                [{
                    id: e.id,
                    action: s,
                    createdAt: e.created_at,
                    actor: i,
                    recipient: n
                }]
            }
            )
        }
        dispose() {
            window.removeEventListener("message", this.receive),
            this.observer?.disconnect(),
            this.pending.forEach(t => {
                clearTimeout(t.timer),
                t.reject(new Error("Sessão encerrada."))
            }
            ),
            this.pending.clear()
        }
    }
    window.BuddySocial = {
        Client: O,
        appearance: h,
        profile: d,
        pack: p,
        unpack: l,
        embedded: u
    }
}
)();
