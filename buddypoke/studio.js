(function() {
    "use strict";
    const B = "buddypoke:studio:v1"
      , v = "orkut-94-v1"
      , k = {
        studio: {
            name: "Original · branco",
            top: "#ffffff",
            bottom: "#ffffff",
            ink: "#465064"
        },
        orkut: {
            name: "Saudade do Orkut",
            top: "#fdf4fa",
            bottom: "#dfc3dc",
            ink: "#6e4265"
        },
        garden: {
            name: "Fim de tarde",
            top: "#fff1d9",
            bottom: "#b9d4c3",
            ink: "#405b49"
        },
        night: {
            name: "Depois das oito",
            top: "#333b66",
            bottom: "#151a30",
            ink: "#d2d8f1"
        },
        flash: {
            name: "Fundo personalizado",
            top: "#ffffff",
            bottom: "#ffffff",
            ink: "#465064"
        }
    }
      , E = l => JSON.parse(JSON.stringify(l))
      , A = (l, t, n) => new Promise(a => {
        const e = o("confirm-modal")
          , s = document.activeElement;
        o("confirm-title").textContent = l,
        o("confirm-text").textContent = t || "",
        o("confirm-yes").textContent = n || "sim, apagar";
        const r = h => {
            e.hidden = !0,
            e.onclick = e.onkeydown = o("confirm-yes").onclick = o("confirm-no").onclick = null,
            s && s.focus && s.focus(),
            a(h)
        }
        ;
        o("confirm-yes").onclick = () => r(!0),
        o("confirm-no").onclick = () => r(!1),
        e.onclick = h => {
            h.target === e && r(!1)
        }
        ,
        e.onkeydown = h => {
            h.key === "Escape" ? r(!1) : P(e, h)
        }
        ,
        e.hidden = !1,
        o("confirm-no").focus()
    }
    )
      , P = (l, t) => {
        if (t.key !== "Tab")
            return;
        const n = Array.from(l.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')).filter(s => !s.disabled && s.offsetParent !== null);
        if (!n.length)
            return;
        const a = n[0]
          , e = n[n.length - 1];
        t.shiftKey && document.activeElement === a ? (t.preventDefault(),
        e.focus()) : !t.shiftKey && document.activeElement === e && (t.preventDefault(),
        a.focus())
    }
      , o = l => document.getElementById(l)
      , y = (l, t) => window.BuddyI18n ? window.BuddyI18n.F(l, t) : l;
    function C(l, t) {
        const n = {};
        Object.entries(t.materials).forEach( ([e,s]) => {
            n[e] = {},
            s.layers.forEach(r => {
                const h = l.layerState[e][r.name];
                n[e][r.name] = {
                    symbol: r.tex[h.tex],
                    color: h.color
                }
            }
            )
        }
        );
        const a = {};
        return Object.keys(l.selection).sort().forEach(e => {
            a[e] = l.selection[e]
        }
        ),
        {
            model: v,
            selection: a,
            layers: n
        }
    }
    function S(l, t, n, a) {
        if (!l || l.model !== v || !l.layers || !l.selection)
            return !1;
        const e = {};
        return a.categories.forEach(s => s.items.forEach(r => {
            r.visGroup && Object.prototype.hasOwnProperty.call(l.selection, r.visGroup) && (r.visGroup in e || (e[r.visGroup] = ""),
            l.selection[r.visGroup] === r.name && (e[r.visGroup] = r.name))
        }
        )),
        t.selection = e,
        Object.entries(n.materials).forEach( ([s,r]) => {
            r.layers.forEach(h => {
                const u = l.layers[s] && l.layers[s][h.name];
                if (!u)
                    return;
                const g = t.layerState[s][h.name]
                  , b = s === "Head" && h.name === "Brows" && ["Brows_Thin", "Brows_Thick"].includes(u.symbol) ? "BlankClip" : u.symbol
                  , p = h.tex.indexOf(b);
                p >= 0 && (g.tex = p),
                typeof u.color == "string" && /^#[a-f0-9]{6}$/i.test(u.color) && (g.color = u.color)
            }
            ),
            t.refreshMaterial(s)
        }
        ),
        t.applyLook(),
        !0
    }
    function O(l) {
        const t = l && typeof l == "object" ? l : {};
        return {
            scene: t.layout === "retro" && k[t.scene] ? t.scene : "studio",
            layout: "retro",
            background: t.background && typeof t.background == "object" ? t.background : {},
            captions: t.captions && typeof t.captions == "object" ? t.captions : {},
            intensity: Number.isFinite(t.intensity) ? Math.max(0, Math.min(150, t.intensity)) : 100,
            quality: t.quality === "low" ? "low" : "high",
            reduced: typeof t.reduced == "boolean" ? t.reduced : matchMedia("(prefers-reduced-motion: reduce)").matches,
            noPerfil: t.noPerfil === !0,
            life: t.life !== !1,
            humor: typeof t.humor == "string" && /^mood_[A-Za-z0-9_]{1,40}$/.test(t.humor) ? t.humor : null
        }
    }
    class T {
        constructor() {
            this.storageKey = new URLSearchParams(location.search).has("embed") && parent !== window ? null : B,
            this.data = {
                looks: []
            },
            this.storageOK = !0;
            try {
                const t = JSON.parse(this.storageKey && localStorage.getItem(this.storageKey) || "null");
                t && typeof t == "object" && (this.data = t)
            } catch {
                this.storageOK = !1
            }
            Array.isArray(this.data.looks) || (this.data.looks = []),
            this.data.looks = this.data.looks.filter(t => t && typeof t.name == "string" && t.look && t.look.model === v).slice(0, 12),
            this.settings = O(this.data.settings),
            this.remote = null,
            this.history = [],
            this.cursor = -1,
            this.backgrounds = {}
        }
        setAccount(t) {
            this.storageKey = null,
            this.remote = {
                client: t,
                look: null,
                settings: JSON.stringify(t.settings || null),
                timers: {}
            },
            this.data.looks = t.looks.map(n => ({
                id: n.id,
                name: n.name,
                look: n.look
            })).slice(0, 23),
            t.settings && (this.settings = O(t.settings)),
            this.remote.settings = JSON.stringify(this.settings),
            this.history = [],
            this.cursor = -1
        }
        sync(t, n, a) {
            const e = this.remote
              , s = JSON.stringify(n);
            e[t] !== s && (clearTimeout(e.timers[t]),
            e.timers[t] = setTimeout( () => this.flush(t, n, a), 400),
            e.pending = e.pending || {},
            e.pending[t] = {
                value: n,
                write: a
            })
        }
        flush(t, n, a) {
            const e = this.remote
              , s = JSON.stringify(n);
            return clearTimeout(e.timers[t]),
            e.pending && delete e.pending[t],
            e[t] === s ? Promise.resolve(!0) : e.busy && e.busy[t] ? (e.again = e.again || {},
            new Promise(r => {
                e.again[t] = {
                    value: n,
                    write: a,
                    resolve: r
                }
            }
            )) : (e.busy = e.busy || {},
            e.busy[t] = !0,
            a(n).then( () => (e[t] = s,
            !0)).catch(r => (this.api && this.api.toast && this.api.toast(r.message, !0),
            t === "look" && o("look-status") && (o("look-status").textContent = r.message),
            !1)).finally( () => {
                e.busy[t] = !1;
                const r = e.again && e.again[t];
                if (r) {
                    delete e.again[t];
                    const h = this.flush(t, r.value, r.write);
                    r.resolve && h.then(r.resolve)
                }
            }
            ))
        }
        persistNow() {
            return this.remote ? this.flush("settings", E(this.settings), t => this.remote.client.saveSettings(t)) : (this.persist(),
            Promise.resolve(!0))
        }
        flushAll() {
            const t = this.remote && this.remote.pending;
            t && Object.entries(t).forEach( ([n,a]) => this.flush(n, a.value, a.write))
        }
        markSaved(t) {
            this.remote && (this.remote.look = JSON.stringify(t))
        }
        restoreAvatar(t, n, a) {
            return S(this.data.current, t, n, a)
        }
        persist() {
            if (this.remote) {
                this.sync("settings", this.settings, t => this.remote.client.saveSettings(t));
                return
            }
            if (this.storageKey) {
                this.data.settings = this.settings;
                try {
                    localStorage.setItem(this.storageKey, JSON.stringify(this.data)),
                    this.storageOK = !0
                } catch {
                    this.storageOK = !1
                }
                !this.storageOK && o("look-status") && (o("look-status").textContent = "O navegador não permitiu salvar. Seu visual continua disponível nesta sessão.")
            }
        }
        remember() {
            const t = C(this.api.avatar, this.api.textures);
            JSON.stringify(this.history[this.cursor]) !== JSON.stringify(t) && (this.history = this.history.slice(0, this.cursor + 1),
            this.history.push(t),
            this.history.length > 40 && this.history.shift(),
            this.cursor = this.history.length - 1,
            this.data.current = t,
            this.remote && this.remote.look !== null && this.sync("look", t, n => this.remote.client.save(n)),
            this.persist(),
            this.historyButtons())
        }
        historyButtons() {
            o("look-undo").disabled = this.cursor <= 0,
            o("look-redo").disabled = this.cursor >= this.history.length - 1
        }
        restore(t) {
            S(t, this.api.avatar, this.api.textures, this.api.catalog) && this.api.refreshLook()
        }
        historyStep(t) {
            this.remember();
            const n = this.cursor + t;
            n < 0 || n >= this.history.length || (this.cursor = n,
            this.restore(this.history[n]),
            this.data.current = this.history[n],
            this.persist(),
            this.historyButtons())
        }
        sceneBackground() {
            const t = this.settings.scene;
            if (!this.backgrounds[t]) {
                const n = k[t]
                  , a = document.createElement("canvas");
                a.width = t === "flash" ? 692 : 16,
                a.height = 512;
                const e = a.getContext("2d")
                  , s = e.createLinearGradient(0, 0, 0, 512);
                s.addColorStop(0, n.top),
                s.addColorStop(1, n.bottom),
                e.fillStyle = s,
                e.fillRect(0, 0, 16, 512),
                t === "flash" && this.api.drawBackground(a, this.settings.background);
                const r = new THREE.CanvasTexture(a);
                r.encoding = THREE.sRGBEncoding,
                this.backgrounds[t] = r
            }
            return this.backgrounds[t]
        }
        applySettings() {
            const t = k[this.settings.scene];
            this.api.scene.background = this.sceneBackground(),
            o("stage").style.background = t.bottom,
            o("scene-name").textContent = t.name,
            document.querySelector(".stage-caption").style.color = t.ink,
            document.documentElement.dataset.reducedMotion = String(this.settings.reduced),
            this.api.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.settings.quality === "low" ? 1 : 2)),
            this.api.resize(),
            this.api.motion(this.settings.reduced),
            o("t-spin").disabled = o("t-idle").disabled = this.settings.reduced,
            this.settings.intensity === 0 && this.api.resetFx(),
            this.persist()
        }
        connect(t) {
            this.api = t,
            this.remember(),
            this.applySettings();
            let n;
            const a = i => {
                i.target.closest(".wardrobe,#look-undo,#look-redo") || (clearTimeout(n),
                n = setTimeout( () => this.remember(), 160))
            }
            ;
            o("pane-look").addEventListener("click", a),
            o("pane-look").addEventListener("input", a),
            o("pane-look").addEventListener("change", a),
            document.querySelector(".look-tools").addEventListener("click", a),
            addEventListener("pagehide", () => {
                this.remember(),
                this.flushAll()
            }
            ),
            document.addEventListener("visibilitychange", () => {
                document.hidden && this.flushAll()
            }
            ),
            o("look-undo").onclick = () => {
                clearTimeout(n),
                this.historyStep(-1)
            }
            ,
            o("look-redo").onclick = () => {
                clearTimeout(n),
                this.historyStep(1)
            }
            ;
            const e = () => {
                o("look-saved").replaceChildren(new Option("Selecione um visual","")),
                this.data.looks.forEach( (i, d) => {
                    const c = new Option(i.name,String(d));
                    c.setAttribute("translate", "no"),
                    o("look-saved").add(c)
                }
                ),
                o("look-load").disabled = o("look-delete").disabled = !o("look-saved").value
            }
            ;
            this.renderLooks = e,
            o("look-saved").onchange = () => {
                o("look-load").disabled = o("look-delete").disabled = o("look-saved").value === ""
            }
            ,
            o("look-save").onclick = async () => {
                this.remember();
                const i = o("look-name").value.trim()
                  , d = this.remote ? 23 : 12;
                if (!i) {
                    o("look-status").textContent = "Dê um nome ao visual para guardar na coleção.",
                    o("look-name").focus();
                    return
                }
                if (this.data.looks.length >= d) {
                    o("look-status").textContent = y("colecaoCheia", {
                        n: d
                    });
                    return
                }
                if (this.remote) {
                    o("look-save").disabled = !0;
                    try {
                        const c = await this.remote.client.saveLook(i, this.data.current);
                        this.data.looks.push({
                            id: c.id,
                            name: c.name,
                            look: c.look
                        })
                    } catch (c) {
                        o("look-status").textContent = c.message;
                        return
                    } finally {
                        o("look-save").disabled = !1
                    }
                } else
                    this.data.looks.push({
                        name: i,
                        look: E(this.data.current)
                    }),
                    this.persist();
                e(),
                o("look-name").value = "",
                o("look-saved").value = String(this.data.looks.length - 1),
                o("look-saved").onchange(),
                o("look-status").textContent = this.remote ? y("guardadoConta", {
                    x: i
                }) : this.storageOK ? y("guardadoNavegador", {
                    x: i
                }) : "Visual guardado só nesta sessão: armazenamento indisponível."
            }
            ,
            o("look-load").onclick = () => {
                const i = o("look-saved").value;
                i !== "" && (this.remember(),
                this.restore(this.data.looks[Number(i)].look),
                this.remember(),
                o("look-status").textContent = "Visual aplicado.")
            }
            ,
            o("look-delete").onclick = async () => {
                const i = o("look-saved").value;
                if (i === "")
                    return;
                const d = this.data.looks[Number(i)];
                if (await A(y("excluirVisual", {
                    x: d.name
                }), "Ele sai de “Meus visuais”. Não dá para desfazer.", "sim, excluir")) {
                    if (this.remote)
                        try {
                            await this.remote.client.deleteLook(d.id)
                        } catch (c) {
                            o("look-status").textContent = c.message;
                            return
                        }
                    this.data.looks.splice(Number(i), 1),
                    this.persist(),
                    e(),
                    o("look-status").textContent = "Visual removido da coleção."
                }
            }
            ,
            e();
            const s = [];
            Object.entries(k).forEach( ([i,d]) => {
                const c = document.createElement("button");
                c.className = "scene-preset",
                c.type = "button";
                const m = document.createElement("span");
                m.className = "scene-preview",
                m.style.background = `linear-gradient(${d.top}, ${d.bottom})`,
                c.append(m, document.createTextNode(d.name)),
                c.dataset.scene = i,
                c.setAttribute("aria-pressed", String(i === this.settings.scene)),
                c.onclick = () => {
                    this.settings.scene = i,
                    this.applySettings(),
                    s.forEach(f => f.setAttribute("aria-pressed", String(f === c)))
                }
                ,
                s.push(c),
                o("scene-presets").append(c)
            }
            );
            const r = document.createElement("details");
            r.className = "background-editor",
            r.open = this.settings.scene === "flash";
            const h = document.createElement("summary");
            h.textContent = "Personalizar fundo",
            r.append(h);
            const u = {
                Solid: "Cor de fundo",
                Pattern1: "Base",
                Pattern2: "Listras e fitas",
                Pattern3: "Desenhos",
                Pattern4: "Arco-íris"
            }
              , g = {
                Solid: "Liso",
                Grad: "Gradiente",
                Splat: "Manchas",
                Camouflage: "Camuflagem",
                Diag: "Diagonal",
                Ribbon: "Fitas",
                Plaid: "Xadrez",
                Flower: "Flores",
                Heart: "Corações",
                Skull: "Caveiras",
                Star: "Estrelas",
                Rainbow: "Arco-íris"
            }
              , b = () => {
                const i = this.backgrounds.flash;
                i && (i.dispose(),
                delete this.backgrounds.flash),
                this.settings.scene = "flash",
                this.applySettings(),
                s.forEach(d => d.setAttribute("aria-pressed", String(d.dataset.scene === "flash")))
            }
            ;
            this.flashBackground.layers.filter(i => !i.name.endsWith("Color")).forEach(i => {
                const d = document.createElement("label");
                d.className = "background-row",
                d.append(document.createTextNode(u[i.name]));
                const c = this.settings.background[i.name] || {}
                  , m = {
                    symbol: i.tex.includes(c.symbol) ? c.symbol : i.tex[0],
                    color: /^#[0-9a-f]{6}$/i.test(c.color || "") ? c.color : i.name === "Solid" ? "#ffffff" : "#91b5dc"
                };
                if (this.settings.background[i.name] = m,
                i.tex.length > 1) {
                    const f = document.createElement("select");
                    f.setAttribute("aria-label", u[i.name]),
                    i.tex.forEach(x => {
                        const w = document.createElement("option");
                        w.value = x,
                        w.textContent = x === "BlankClip" ? "Nenhum" : x.replace(/^Bkg_/, "").split("_").map(N => g[N] || N).join(" "),
                        f.append(w)
                    }
                    ),
                    f.value = m.symbol,
                    f.onchange = () => {
                        m.symbol = f.value,
                        b()
                    }
                    ,
                    d.append(f)
                }
                if (i.pal) {
                    const f = document.createElement("input");
                    f.type = "color",
                    f.value = m.color,
                    f.setAttribute("aria-label", y("corDe", {
                        x: window.BuddyI18n ? window.BuddyI18n.T(u[i.name]) : u[i.name]
                    })),
                    f.oninput = () => {
                        m.color = f.value,
                        b()
                    }
                    ,
                    d.append(f)
                }
                r.append(d)
            }
            ),
            o("scene-presets").after(r),
            o("fx-intensity").value = this.settings.intensity,
            o("fx-value").textContent = this.settings.intensity + "%",
            o("fx-intensity").oninput = i => {
                this.settings.intensity = Number(i.target.value),
                o("fx-value").textContent = this.settings.intensity + "%",
                this.settings.intensity === 0 && t.resetFx(),
                this.persist()
            }
            ,
            o("render-quality").value = this.settings.quality,
            o("render-quality").onchange = i => {
                this.settings.quality = i.target.value,
                this.applySettings()
            }
            ,
            o("show-on-profile-row").hidden = !this.remote,
            o("show-on-profile").checked = this.settings.noPerfil,
            o("show-on-profile").onchange = i => {
                const d = i.target.checked
                  , c = i.target;
                this.settings.noPerfil = d,
                c.disabled = !0,
                o("show-on-profile-status").textContent = "Salvando…",
                this.persistNow().then(m => {
                    if (m) {
                        o("show-on-profile-status").textContent = d ? "Seu Buddy vai aparecer no seu perfil." : "Seu Buddy não aparece mais no seu perfil.";
                        return
                    }
                    this.settings.noPerfil = !d,
                    c.checked = !d,
                    o("show-on-profile-status").textContent = "Não deu para salvar agora. Tente de novo."
                }
                ).finally( () => {
                    c.disabled = !1
                }
                )
            }
            ,
            o("less-motion").checked = this.settings.reduced,
            o("less-motion").onchange = i => {
                this.settings.reduced = i.target.checked,
                t.resetFx(),
                this.applySettings()
            }
            ,
            o("t-camera").onclick = t.resetCamera;
            const p = t.renderer.domElement;
            p.tabIndex = 0,
            p.setAttribute("aria-label", "Seu Buddy em 3D. Setas giram a câmera; mais e menos ajustam o zoom; R reenquadra."),
            p.addEventListener("keydown", i => {
                t.cameraKey(i.key) && i.preventDefault()
            }
            ),
            document.querySelectorAll(".opt").forEach(i => i.setAttribute("aria-label", i.title))
        }
    }
    class M {
        constructor(t, n, a) {
            this.textureFor = n,
            this.settings = a,
            this.seed = 93217,
            this.timers = [0, 0],
            this.pool = Array.from({
                length: 64
            }, () => {
                const e = new THREE.SpriteMaterial({
                    transparent: !0,
                    depthTest: !0,
                    depthWrite: !1,
                    opacity: 0
                })
                  , s = new THREE.Sprite(e);
                return s.visible = !1,
                s.renderOrder = 2,
                t.add(s),
                s
            }
            )
        }
        random() {
            return this.seed = Math.imul(this.seed, 1664525) + 1013904223 >>> 0,
            this.seed / 4294967296
        }
        reset() {
            this.pool.forEach(t => {
                t.visible = !1
            }
            ),
            this.timers = [0, 0],
            this.seed = 93217
        }
        emit(t, n) {
            const a = this.pool.find(g => !g.visible);
            if (!a)
                return;
            const e = t.d === -1
              , s = () => this.random()
              , r = this.textureFor(t.g, t.c);
            a.material.map !== r && (a.material.map = r,
            a.material.needsUpdate = !0),
            a.position.copy(n);
            const h = s() * Math.PI * 2
              , u = e ? 32 : 40 + s() * 14;
            a.position.x += Math.cos(h) * u,
            a.position.y += e ? 38 : 32 + s() * 12,
            a.position.z += Math.sin(h) * u,
            a.userData = {
                age: 0,
                life: e ? .95 : 1.6 + s() * .7,
                vx: (s() - .5) * 12,
                vy: e ? -25 : 14 + s() * 12,
                vz: (s() - .5) * 10,
                gravity: e ? -34 : -2,
                size: (t.s || 1) * (8 + s() * 6),
                rotation: (s() - .5) * .7,
                turn: (s() - .5) * 1.2,
                phase: s() * Math.PI * 2,
                sway: t.g === "heart" || t.g === "z" ? 4 : 1.5
            },
            a.material.opacity = 0,
            a.visible = !0
        }
        update(t, n) {
            const a = this.settings.intensity / 100 * (this.settings.reduced ? .2 : 1) * (this.settings.quality === "low" ? .6 : 1);
            n.forEach( (e, s) => {
                if (!e.fx || a <= 0) {
                    this.timers[s] = 0;
                    return
                }
                for (this.timers[s] = (this.timers[s] || 0) + t * (e.fx.r || 2) * a; this.timers[s] >= 1; )
                    this.timers[s]--,
                    this.emit(e.fx, e.position)
            }
            ),
            this.pool.forEach(e => {
                if (!e.visible)
                    return;
                const s = e.userData;
                if (s.age += t,
                s.age >= s.life || a === 0) {
                    e.visible = !1;
                    return
                }
                const r = s.age / s.life;
                s.vy += s.gravity * t;
                const h = this.settings.reduced ? .35 : 1;
                e.position.x += (s.vx + Math.sin(s.age * 4 + s.phase) * s.sway) * t * h,
                e.position.y += s.vy * t * h,
                e.position.z += s.vz * t * h;
                const u = s.size * (.6 + .4 * Math.min(1, r * 6));
                e.scale.set(u, u, 1),
                e.material.rotation = s.rotation + s.age * s.turn * h,
                e.material.opacity = Math.min(1, r / .16) * Math.pow(1 - r, .7) * .92
            }
            )
        }
    }
    window.BuddyStudio = {
        Workspace: T,
        Effects: M,
        snapshot: C,
        applySnapshot: S
    }
}
)();
