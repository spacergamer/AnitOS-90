(function() {
    "use strict";
    var G = document.getElementById("stage")
      , Le = document.getElementById("boot")
      , ie = window.BuddyI18n || {
        LANG: "pt",
        LOCALE: "pt-BR",
        T: function(e) {
            return e
        },
        F: function(e) {
            return e
        },
        frasePoke: null,
        traduzirMapa: function(e) {
            return e
        }
    }
      , Z = ie.T
      , R = ie.F
      , K = function() {
        var e = new URLSearchParams(location.search).get("perfil");
        return e && /^[0-9a-f-]{36}$/i.test(e) ? e : null
    }()
      , Kt = function() {
        var e = new URLSearchParams(location.search).get("amigo");
        return e && /^[0-9a-f-]{36}$/i.test(e) ? e : null
    }()
      , qe = function() {
        var e = new URLSearchParams(location.search).get("poke");
        return e && /^[0-9a-f-]{36}$/i.test(e) ? e : null
    }()
      , Xt = new URLSearchParams(location.search).has("celular");
    if (Xt && document.documentElement.classList.add("modo-celular"),
    K) {
        document.documentElement.classList.add("visit-mode");
        var Yt = document.querySelector("#boot span");
        Yt && (Yt.textContent = "Carregando BuddyPoke…")
    }
    function Jt(e) {
        if (Le) {
            Le.replaceChildren();
            var t = document.createElement("div");
            t.className = "err",
            t.textContent = e,
            Le.appendChild(t)
        }
        try {
            parent !== window && /[?&]embed=/.test(location.search) && parent.postMessage({
                channel: "buddypoke:v1",
                type: "falha",
                value: String(e).slice(0, 300)
            }, location.origin)
        } catch {}
    }
    if (!window.THREE) {
        Jt("three.js não carregou.");
        return
    }
    var Qt = {
        Head: "Cor da cabeça",
        Skin: "Cor do corpo",
        Hair: "Cor do cabelo",
        HairPattern: "Mecha",
        HairPattern2: "Mecha 2",
        Eyes: "Olhos",
        EyeShadow: "Sombra dos olhos",
        Brows: "Sobrancelhas",
        Mouth: "Boca",
        Spot: "Sardas / pinta",
        Mustache: "Bigode",
        Beard: "Barba",
        "5OClock": "Barba por fazer",
        Glas: "Óculos",
        Mask: "Máscara",
        ShrtLength: "Camisa",
        ShrtLayer1: "Estampa da camisa",
        ShrtLayer2: "Logo da camisa",
        PantLength: "Calça",
        PantPattern: "Estampa da calça",
        PantPattern2: "Detalhe da calça",
        Belt: "Cinto",
        BeltRegPattern: "Fivela",
        BeltLowPattern: "Fivela baixa",
        Shoe: "Sapato",
        ShoeRegDesign: "Detalhe do sapato",
        ShoeSlingDesign: "Detalhe da sandália",
        ShoeBootDesign: "Detalhe da bota",
        ShoeRegLaces: "Cadarço",
        ShoeBootLaces: "Cadarço da bota",
        ShoeSole: "Solado",
        SockLength: "Meias",
        SockPattern: "Estampa das meias",
        Glve: "Luvas",
        Skrt: "Cor da saia",
        SkrtPattern: "Estampa da saia",
        SkrtPattern2: "Detalhe da saia",
        BCap: "Cor do boné",
        BCapPattern1: "Estampa do boné",
        BCapPattern2: "Detalhe do boné"
    }
      , Zt = {
        Tee: "Camiseta",
        TeeCrop: "Cropped",
        TeeLong: "Manga longa",
        TeeLongCrop: "Manga longa cropped",
        Tank: "Regata",
        TankCrop: "Regata cropped",
        Blank: "Nenhum",
        Solid: "Liso",
        Low: "Cós baixo",
        High: "Cós alto",
        Reg: "Normal",
        Long: "Longo",
        Med: "Médio",
        Short: "Curto",
        Shorts: "Bermuda",
        Knickers: "Capri",
        Panties: "Calcinha",
        Boot: "Bota",
        Sling: "Sandália",
        FlipFlop: "Chinelo",
        Sole: "Solado",
        Laces: "Cadarço",
        Thin: "Fino",
        Thick: "Grosso",
        Velcro: "Velcro",
        Side: "Lateral",
        Sport: "Esporte",
        Plaid: "Xadrez",
        Stripe: "Listra",
        Hor: "Horizontal",
        Ver: "Vertical",
        Logo: "Estampa",
        Skull: "Caveira",
        Heart: "Coração",
        Star: "Estrela",
        Peace: "Paz",
        Flower: "Flor",
        Anarchy: "Anarquia",
        Cancel: "Proibido",
        Question: "Interrogação",
        Happy: "Feliz",
        Sad: "Triste",
        Alien: "Alien",
        Butterfly: "Borboleta",
        Nuclear: "Radioativo",
        FleurDeLis: "Flor de lis",
        Freckles: "Sardas",
        Beauty: "Pinta",
        Biker: "Motoqueiro",
        FuManchu: "Fu Manchu",
        Full: "Cheia",
        ChinPatch: "Cavanhaque",
        Chops: "Costeletas",
        Goat: "Cavanhaque",
        SoulPatch: "Pingente",
        Lucifer: "Lucifer",
        Goth: "Gótico",
        Fem: "Feminino",
        Male: "Masculino",
        Lake: "Lago",
        Rio: "Rio",
        Azn: "Oriental",
        Gradient: "Degradê",
        Jester: "Bufão",
        Camouflage: "Camuflado",
        Lace: "Renda",
        Buckle: "Fivela",
        Military: "Militar",
        Oval: "Oval",
        Stud: "Tacha",
        Para: "Paraquedas",
        Slip: "Anágua",
        Rim: "Aba",
        Hair: "Cabelo",
        Cap: "Boné",
        Simple: "",
        Tied: "Preso",
        CrispBob: "Chanel",
        Main: "",
        Part: "Repartido",
        Mid: "no meio",
        Rice: "cuia",
        Bob: "Chanel",
        FlatTop: "Topete reto",
        RiceBowl: "Cuia",
        ScruffySide: "Bagunçado",
        SlickBack: "Pra trás",
        Twiggy: "Curtinho",
        Pig: "Maria-chiquinha",
        Pony: "Rabo de cavalo",
        Shave: "Raspado",
        EmoMop: "Emo",
        FauxHawk: "Moicano falso",
        Mohawk: "Moicano",
        Spike: "Espetado",
        LayeredTips: "Repicado",
        Porcupine: "Porco-espinho",
        Oily: "Oleoso",
        Ears: "orelhas",
        SweepLeft: "Franja",
        SCap: "Touca",
        BCap: "Boné",
        Vesp: "Lambreta",
        Strat: "Guitarra",
        Mic: "Microfone",
        Rose: "Rosa",
        Sword: "Espada",
        Mallet: "Marreta",
        Ball: "Bola",
        SideCar: "Sidecar",
        Tire: "Roda",
        Body: "Corpo",
        Sock: "Meia",
        Glve: "Luva",
        Belt: "Cinto",
        Shrt: "Camisa",
        Pant: "Calça",
        Shoe: "Sapato",
        Skrt: "Saia",
        Must: "Bigode",
        Berd: "Barba",
        Glas: "Óculos",
        Mask: "Máscara",
        Spot: "Marca",
        Eyes: "Olhos",
        Mouth: "Boca",
        Head: "Cabeça",
        Brows: "Sobrancelha",
        EyeShadow: "Sombra",
        None: "Nenhum"
    }
      , ea = {
        happy: "feliz",
        inLove: "apaixonado",
        giggle: "risonho",
        meditative: "meditando",
        bashful: "tímido",
        lookingForLove: "procurando amor",
        dreaming: "nas nuvens",
        sneaky: "sorrateiro",
        impatient: "impaciente",
        confused: "confuso",
        sleeping: "dormindo",
        swordTwirl: "girando a espada",
        angry: "bravo",
        gonnaSoarNow: "vou decolar",
        tired: "cansado",
        sad: "triste",
        bored: "entediado",
        applause: "aplaudindo",
        zombie: "zumbi",
        evil: "malvado",
        terrified: "apavorado",
        talkToHand: "falando com a mão",
        flying: "voando",
        cry: "chorando"
    }
      , V = {
        hug: "Abraço",
        bearHug: "Abraço de urso",
        handshakeHug: "Aperto e abraço",
        kiss: "Beijo",
        kissCheek: "Beijo no rosto",
        blowKiss: "Beijo soprado",
        rubNoses: "Esfregar narizes",
        holdHands: "De mãos dadas",
        handshake: "Aperto de mão",
        highTen: "Toca aqui",
        gimmeFive: "Toca cinco",
        hipBump: "Esbarrão de quadril",
        pattyCakes: "Bater palminhas",
        tickle: "Cócegas",
        poke: "Cutucar",
        punch: "Soco",
        kick: "Chute",
        slapFace: "Tapa na cara",
        slapButt: "Tapa no bumbum",
        mock: "Zoar",
        gossip: "Fofoca",
        waveAt: "Aceno",
        celebrate: "Comemorar",
        idolize: "Idolatrar",
        rose: "Dar uma rosa",
        jamA: "Tocar guitarra",
        jamB: "Banda",
        swordA: "Duelo de espadas",
        standBreathe: "Parado"
    }
      , ta = {
        joinNow: "Entre agora",
        contra: "Contraposto",
        contra_attention: "Atenção",
        contra_bow: "Reverência",
        contra_canCan: "Can-can",
        contra_lookFeet: "Olhar os pés",
        contra_shift: "Trocar o peso",
        contra_toStand: "Voltar a ficar em pé",
        stand: "Em pé",
        stand_lookAround: "Olhar em volta",
        stand_model: "Pose de modelo",
        stand_stretch: "Espreguiçar",
        stand_toContra: "Mudar de pose"
    };
    [Qt, Zt, ea, V, ta].forEach(ie.traduzirMapa);
    var Oa = {
        inLove: {
            g: "heart",
            c: "#e8476b",
            r: 2.6
        },
        lookingForLove: {
            g: "heart",
            c: "#f070a0",
            r: 2.2
        },
        bashful: {
            g: "heart",
            c: "#f2a0bb",
            r: 1.4,
            s: .7
        },
        happy: {
            g: "star",
            c: "#f5c542",
            r: 2.4
        },
        giggle: {
            g: "note",
            c: "#f2a93b",
            r: 2
        },
        applause: {
            g: "star",
            c: "#ffd569",
            r: 3
        },
        gonnaSoarNow: {
            g: "star",
            c: "#7fd4ff",
            r: 2.2
        },
        flying: {
            g: "star",
            c: "#bfe4ff",
            r: 2.6
        },
        swordTwirl: {
            g: "spark",
            c: "#cfd6e6",
            r: 2.4
        },
        sleeping: {
            g: "z",
            c: "#8f9ab3",
            r: 1.1,
            s: 1.2
        },
        tired: {
            g: "z",
            c: "#96a0b6",
            r: .9
        },
        bored: {
            g: "dot",
            c: "#98a0b2",
            r: 1.3
        },
        dreaming: {
            g: "cloud",
            c: "#cfe0f5",
            r: 1,
            s: 1.3
        },
        meditative: {
            g: "ring",
            c: "#6fd3c0",
            r: 1.2,
            s: 1.2
        },
        confused: {
            g: "quest",
            c: "#8b93ff",
            r: 1.6
        },
        talkToHand: {
            g: "bang",
            c: "#f2734b",
            r: 1.8
        },
        impatient: {
            g: "bang",
            c: "#f0a03c",
            r: 1.6
        },
        angry: {
            g: "bang",
            c: "#e04d3c",
            r: 2.6
        },
        evil: {
            g: "spark",
            c: "#8a4bd0",
            r: 2
        },
        zombie: {
            g: "spark",
            c: "#7bbf5a",
            r: 1.8
        },
        sneaky: {
            g: "dot",
            c: "#6b7286",
            r: 1.4
        },
        terrified: {
            g: "drop",
            c: "#9ec9f0",
            r: 2.2
        },
        sad: {
            g: "drop",
            c: "#6fa8dc",
            r: 1.4,
            d: -1
        },
        cry: {
            g: "drop",
            c: "#5b9bd5",
            r: 3.4,
            d: -1
        }
    }
      , Fa = ["#f7dcc4", "#f3caa4", "#eab98d", "#d99f6c", "#c07f4a", "#9b5f33", "#71401f", "#4b2a13"]
      , Da = ["#1c1410", "#4a2f22", "#7a4a24", "#b4762f", "#d9a441", "#e8d59a", "#8d1f14", "#7a7f8a"];
    function xt(e) {
        var t = y && y.palettes;
        return t && t[1] && e === "skin" ? t[1] : t && t[3] ? t[3].filter(function(a, r) {
            return r % 1 === 0
        }).slice(0, 36) : e === "skin" ? Fa : Da
    }
    function Be(e) {
        var t = {
            Ears_Bunny: "Orelhas de coelho",
            Ears_Elf: "Orelhas de elfo",
            Ears_Cat: "Orelhas de gato",
            Ears_Wolf: "Orelhas de lobo",
            Bike: "Bicicleta",
            Car: "Carro",
            Mech: "Robô",
            Drum: "Bateria",
            Synth_Keyboard: "Teclado",
            Synth_Stand: "Suporte do teclado",
            Drum_Sticks: "Baquetas",
            Socc_Ball: "Bola de futebol",
            Gift: "Presente",
            Bskt: "Bola de basquete",
            Cell: "Celular",
            Dbel: "Halteres",
            Game: "Controle de videogame",
            Pzza: "Pizza",
            Skte_Board: "Skate",
            Skte: "Patins",
            Sdkc: "Smartphone",
            Skte_Wheel: "Rodas do skate"
        };
        if (t[e])
            return Z(t[e]);
        var a = {
            SkrtNone: "Sem saia",
            Skrt: "Saia curta",
            SkrtLong: "Saia longa",
            Eyes_Fem: "Clássicos",
            Eyes_Male: "Redondos",
            Eyes_Lake: "Lago",
            Eyes_Rio: "Rio",
            Eyes_Goth: "Góticos",
            Eyes_Azn1: "Amendoados",
            Eyes_Azn2: "Amendoados 2"
        };
        if (a[e])
            return Z(a[e]);
        if (!e || e === "BlankClip" || /_Blank$/.test(e))
            return Z("Nenhum");
        var r = [];
        e.split("_").forEach(function(n) {
            if (/^\d+$/.test(n)) {
                r.push(n);
                return
            }
            var i = Zt[n];
            i === void 0 && (i = n.replace(/([a-z])([A-Z])/g, "$1 $2")),
            i && r.push(i)
        });
        var o = r.join(" ").replace(/\s+/g, " ").trim();
        return o ? o.charAt(0).toUpperCase() + o.slice(1) : e
    }
    var I, W, y, Ce, Ue, P, N, se, aa, He, Ve = {}, xn = {}, Tt = {}, xe = !1, fe = !0, ee = !0, H = !1, na = null, ce = 0, X = .025, j = 315, We = new THREE.Vector3(0,78,0), h = null, B = null, ot = [], Mt = {}, ra = {}, k = new BuddyStudio.Workspace, it, be = !1, st = -1, te = null, ct = null;
    function za() {
        var e = y && y.bitmaps || {}
          , t = Object.keys(e);
        return Promise.all(t.map(function(a) {
            return new Promise(function(r) {
                var o = new Image;
                o.onload = function() {
                    ra[a] = o,
                    r()
                }
                ,
                o.onerror = function() {
                    r()
                }
                ,
                o.src = e[a]
            }
            )
        }))
    }
    var oa = ["Strat", "Rose", "Mic", "Sword", "Mallet", "Ball", "SpBalloon"]
      , $e = {
        Eyes: "Eyes_Fem",
        Mouth: "Mouth",
        Brows: "BlankClip",
        Spot: "BlankClip",
        EyeShadow: "BlankClip",
        ShrtLength: "Shrt_Tee",
        ShrtLayer1: "Shrt_Blank",
        ShrtLayer2: "Shrt_Logo_Question",
        PantLength: "Pant_Low_Long",
        PantPattern: "Pant_Blank",
        PantPattern2: "Pant_Blank",
        Shoe: "Shoe_Reg",
        ShoeRegDesign: "Shoe_Blank",
        SockLength: "Sock_Blank",
        Glas: "BlankClip",
        SkrtPattern: "BlankClip",
        HairPattern: "BlankClip"
    }
      , It = {
        Head: "#f3caa4",
        Skin: "#f3caa4",
        Hair: "#4a2f22",
        Eyes: "#40454d",
        Mouth: "#ffffff",
        Brows: "#4a2f22",
        Beard: "#4a2f22",
        Mustache: "#4a2f22",
        "5OClock": "#4a2f22",
        ShrtLength: "#ffffff",
        ShrtLayer1: "#3f6fb5",
        ShrtLayer2: "#c0392b",
        PantLength: "#2f4b8f",
        PantPattern: "#2f4b8f",
        Shoe: "#1b1d22",
        ShoeSole: "#1b1d22",
        SockLength: "#ffffff",
        Skrt: "#39558f",
        Glas: "#3a3f4a",
        Glve: "#333333",
        Belt: "#4a3527",
        BCap: "#c0392b",
        Mask: "#e8622a",
        EyeShadow: "#8e6fb0",
        Spot: "#a9764f",
        HairPattern: "#d9a441",
        HairPattern2: "#8d1f14",
        BCapPattern1: "#ffffff",
        BCapPattern2: "#ffffff",
        SockPattern: "#c0392b",
        Solid: "#c0392b",
        PickGuard: "#f2f2f2",
        Misc: "#d9c07a",
        Layer1: "#ffffff",
        Layer2: "#ffffff",
        SkrtPattern: "#ffffff",
        ShoeRegDesign: "#ffffff"
    }
      , Ga = {
        colors: {
            Head: "#f0c39b",
            Skin: "#f0c39b",
            Hair: "#2a2f8c",
            Eyes: "#c0392b",
            ShrtLength: "#1b1d22",
            ShrtLayer2: "#ffffff",
            PantLength: "#1b1d22",
            Shoe: "#d98aa0",
            SockLength: "#ffffff"
        },
        tex: {
            Eyes: "Eyes_Goth",
            ShrtLength: "Shrt_Tank",
            ShrtLayer2: "Shrt_Logo_Skull",
            PantLength: "Pant_Low_Shorts",
            Shoe: "Shoe_Reg"
        },
        hair: "Hair_Simple_SpikeBack"
    };
    function At(e) {
        return /Color$|Shadow$|Lock$/.test(e)
    }
    var Na = [{
        id: "rosto",
        label: "Rosto",
        mat: "Head",
        layers: ["Head", "Eyes", "Mouth", "EyeShadow", "Spot", "Glas", "Mask", "Mustache", "Beard", "5OClock"]
    }, {
        id: "cabelo",
        label: "Cabelo",
        mat: "Hair",
        geo: "HeadTop",
        layers: ["Hair", "HairPattern", "HairPattern2"]
    }, {
        id: "roupa",
        label: "Roupa",
        mat: "Body",
        geo: "Skrt",
        layers: ["Skin", "ShrtLength", "ShrtLayer1", "ShrtLayer2", "PantLength", "PantPattern", "PantPattern2", "Belt", "BeltRegPattern"]
    }, {
        id: "pes",
        label: "Calçados",
        mat: "Body",
        layers: ["Shoe", "ShoeRegDesign", "ShoeSlingDesign", "ShoeBootDesign", "ShoeRegLaces", "ShoeSole", "SockLength", "SockPattern", "Glve"]
    }, {
        id: "bone",
        label: "Boné",
        mat: "BCap",
        geo: "HeadTop",
        layers: ["BCap", "BCapPattern1", "BCapPattern2"]
    }]
      , ia = {
        Strt: "Guitarra",
        Rose: "Rosa",
        Mic: "Microfone",
        Sword: "Espada",
        Mallet: "Marreta",
        Ball: "Bola",
        Vesp: "Lambreta",
        VespTire: "Roda da lambreta"
    }
      , Pt = {
        Solid: "Corpo",
        PickGuard: "Escudo",
        Misc: "Detalhes",
        Layer1: "Cor",
        Layer2: "Detalhe"
    };
    [ia, Pt].forEach(ie.traduzirMapa);
    var sa = (document.querySelector('meta[name="buddypoke-version"]') || {}).content || "";
    function ja(e) {
        var t = sa ? e + "?v=" + sa : e;
        return fetch(t).then(function(a) {
            if (!a.ok)
                throw new Error(e + " (HTTP " + a.status + ")");
            return a
        })
    }
    function qa() {
        if (!BuddySocial.embedded)
            return Promise.resolve(null);
        var e = new BuddySocial.Client;
        return e.connect(K ? {
            leve: !0
        } : void 0).then(function(t) {
            return {
                client: e,
                session: t
            }
        }, function(t) {
            return e.dispose(),
            {
                error: t
            }
        })
    }
    var ca = qa()
      , Ua = K ? ca.then(function(e) {
        return e && e.client ? e.client.visit(K).then(function(t) {
            return {
                visit: t
            }
        }, function(t) {
            return {
                error: t
            }
        }) : null
    }) : null
      , la = ["buddy.json", "catalog.json", "textures.json", "buddy.bin", "setting.json", "flash2009.json"];
    function Va() {
        if (!BuddySocial.embedded)
            return Promise.all(la.map(function(t) {
                return ja(t).then(function(a) {
                    return a.arrayBuffer()
                })
            }));
        var e = new BuddySocial.Client;
        return e.request("dados", {}, 12e4).then(function(t) {
            return e.dispose(),
            la.map(function(a) {
                if (!t || !(t[a] instanceof ArrayBuffer))
                    throw new Error(R("naoChegou", {
                        n: a
                    }));
                return t[a]
            })
        }, function(t) {
            throw e.dispose(),
            t
        })
    }
    function Ke(e) {
        return JSON.parse(new TextDecoder().decode(e))
    }
    Va().then(function(e) {
        return [Ke(e[0]), Ke(e[1]), Ke(e[2]), e[3], Ke(e[4]), Ke(e[5])]
    }).then(function(e) {
        return I = e[0],
        W = e[1],
        y = e[2],
        Ce = e[3],
        Ue = e[4],
        Ka(e[5]),
        za()
    }).then(function() {
        return ca
    }).then(function(e) {
        if (Ja(),
        e && e.client && !K && k.setAccount(e.client),
        sn(),
        wn(),
        _a(),
        Xt) {
            var t = new URLSearchParams(location.search).get("aba")
              , a = t && /^[a-z]{2,10}$/.test(t) && document.getElementById("tab-" + t);
            a && a.click()
        }
        if (K)
            return Promise.resolve(Aa(e)).then(function() {
                Le.remove(),
                kn()
            }, function() {
                Le.remove()
            });
        Aa(e),
        Le.remove()
    }).catch(function(e) {
        Jt(R("falhaCarregar", {
            e: e.message
        }))
    });
    function Xe(e, t) {
        return new Float32Array(Ce,e,t)
    }
    function Wa(e, t) {
        return new Uint16Array(Ce,e,t)
    }
    function Rt(e, t) {
        return new Uint8Array(Ce,e,t)
    }
    function $a(e, t) {
        return new Int16Array(Ce,e,t)
    }
    function Ka(e) {
        y.effects = e.effects || {},
        ["symbols", "meta", "frames", "bitmaps"].forEach(function(t) {
            y[t] = y[t] || {},
            Object.keys(e[t] || {}).forEach(function(a) {
                a in y[t] || (y[t][a] = e[t][a])
            })
        }),
        Object.keys(e.symbols).forEach(function(t) {
            if (y.symbols[t] === e.symbols[t]) {
                var a = e.symbols[t].some(function(r) {
                    var o = r.g ? r.g.s.map(function(n) {
                        return n[1]
                    }) : [r.f || r.s || "#000000"];
                    return o.some(function(n) {
                        return ua(_e(n)) > 0
                    })
                });
                a && y.meta[t] && (y.meta[t].k = 1)
            }
        }),
        W.categories.forEach(function(t) {
            t.items.forEach(function(a) {
                a.mat && !y.materials[a.mat] && e.materials[a.mat] && (y.materials[a.mat] = e.materials[a.mat])
            })
        }),
        Object.keys(y.materials).forEach(function(t) {
            var a = y.materials[t]
              , r = e.materials[t];
            !r || a.w !== r.w || a.h !== r.h || a.layers.forEach(function(o) {
                var n = r.layers.find(function(s) {
                    return s.name === o.name
                });
                if (n) {
                    if (o.masks = n.masks,
                    o.grabMask = n.grabMask,
                    o.lockTexture = n.lockTexture,
                    o.lockTexture) {
                        o.lockedTextures = n.tex;
                        var i = r.layers.find(function(s) {
                            return s.name === o.lockTexture
                        });
                        o.lockSource = i && i.tex
                    }
                    At(o.name) || (o.pals || (o.pals = o.tex.map(function() {
                        return o.pal
                    })),
                    n.tex.forEach(function(s, c) {
                        o.tex.indexOf(s) < 0 && y.symbols[s] && (o.tex.push(s),
                        o.pals.push(n.pals[c]))
                    }))
                }
            })
        }),
        k.flashBackground = e.materials.Bkg
    }
    function E(e, t, a) {
        var r = document.createElement(e);
        return t && (r.className = t),
        a !== void 0 && (r.textContent = a),
        r
    }
    var me = 3
      , da = {};
    function _e(e) {
        return [parseInt(e.substr(1, 2), 16), parseInt(e.substr(3, 2), 16), parseInt(e.substr(5, 2), 16)]
    }
    function Lt(e) {
        return "#" + e.map(function(t) {
            return t = Math.max(0, Math.min(255, Math.round(t))),
            (t < 16 ? "0" : "") + t.toString(16)
        }).join("")
    }
    function Xa(e, t) {
        if (!t || t === "#ffffff")
            return e;
        var a = _e(e)
          , r = _e(t);
        return Lt([a[0] * r[0] / 255, a[1] * r[1] / 255, a[2] * r[2] / 255])
    }
    function ua(e) {
        var t = Math.max(e[0], e[1], e[2]);
        return t < 40 ? 0 : e[1] === t && e[0] <= e[1] * .35 && e[2] <= e[1] * .35 ? 1 : e[0] === t && e[1] <= e[0] * .35 && e[2] <= e[0] * .35 ? 2 : 0
    }
    function Ht(e, t, a) {
        if (!t || t === "#ffffff" && !a)
            return e;
        var r = _e(e);
        if (a) {
            var o = ua(r);
            if (!o)
                return e;
            var n = Math.max(r[0], r[1], r[2]) / 255;
            if (o === 1)
                return Lt([255 * n, 255 * n, 255 * n]);
            var i = _e(t);
            return Lt([i[0] * n, i[1] * n, i[2] * n])
        }
        return Xa(e, t)
    }
    function Te(e, t, a, r) {
        var o = y.effects && y.effects[t.split("#")[0]];
        if (!o) {
            fa(e, t, a, r);
            return
        }
        var n = document.createElement("canvas");
        n.width = e.canvas.width,
        n.height = e.canvas.height;
        var i = n.getContext("2d")
          , s = e.getTransform();
        i.setTransform(s),
        fa(i, t, a, r);
        var c = 20 * Math.max(Math.hypot(s.a, s.b), Math.hypot(s.c, s.d))
          , l = Math.max(o.x, o.y) * c / 2;
        if (e.save(),
        e.setTransform(1, 0, 0, 1, 0, 0),
        o.kind === 1)
            e.filter = "blur(" + l + "px)",
            e.drawImage(n, 0, 0);
        else {
            var f = o.color;
            e.shadowColor = "rgba(" + f.slice(0, 3).join(",") + "," + f[3] / 255 + ")",
            e.shadowBlur = l;
            for (var d = 0; d < Math.min(10, Math.ceil(o.strength)); d++)
                e.drawImage(n, 0, 0)
        }
        e.restore()
    }
    function fa(e, t, a, r) {
        var o = y.symbols[t];
        if (o) {
            for (var n = e.globalCompositeOperation, i = r !== void 0 ? r : (y.meta[t] || {}).k ? 1 : 0, s = 0; s < o.length; s++) {
                var c = o[s]
                  , l = new Path2D(c.d);
                if (e.globalCompositeOperation = c.blend || n,
                e.globalAlpha = c.o === void 0 ? 1 : c.o,
                c.g) {
                    e.save(),
                    e.clip(l, "evenodd");
                    var f = c.g.m;
                    e.transform(f[0], f[1], f[2], f[3], f[4], f[5]);
                    var d = c.g.r ? e.createRadialGradient(0, 0, 0, 0, 0, 16384) : e.createLinearGradient(-16384, 0, 16384, 0);
                    c.g.s.forEach(function(g) {
                        var v = _e(Ht(g[1], a, i));
                        d.addColorStop(Math.max(0, Math.min(1, g[0])), "rgba(" + v[0] + "," + v[1] + "," + v[2] + "," + g[2] + ")")
                    }),
                    e.fillStyle = d,
                    e.fillRect(-1e6, -1e6, 2e6, 2e6),
                    e.restore()
                } else if (c.b !== void 0) {
                    var m = ra[c.b];
                    if (m) {
                        var p = e.createPattern(m, "repeat");
                        try {
                            p.setTransform(new DOMMatrix(c.m))
                        } catch {}
                        e.fillStyle = p,
                        e.fill(l, "evenodd")
                    }
                } else
                    c.f !== void 0 ? (e.fillStyle = Ht(c.f, a, i),
                    e.fill(l, "evenodd")) : (e.strokeStyle = Ht(c.s, a, i),
                    e.lineWidth = c.w || 20,
                    e.lineJoin = "round",
                    e.lineCap = "round",
                    e.stroke(l))
            }
            e.globalAlpha = 1,
            e.globalCompositeOperation = n
        }
    }
    function ma(e, t, a) {
        var r = "Icon_" + t
          , o = y.symbols[r]
          , n = y.meta[r];
        if (!o || !n)
            return !1;
        var i = e.getContext("2d")
          , s = n.b
          , c = s[2] - s[0] || 1
          , l = s[3] - s[1] || 1
          , f = Math.max(c, l) * .08;
        c += f * 2,
        l += f * 2,
        i.setTransform(1, 0, 0, 1, 0, 0),
        i.clearRect(0, 0, e.width, e.height),
        i.fillStyle = "#ffffff",
        i.fillRect(0, 0, e.width, e.height);
        var d = Math.min(e.width / c, e.height / l);
        return i.setTransform(d, 0, 0, d, (e.width - c * d) / 2 - (s[0] - f) * d, (e.height - l * d) / 2 - (s[1] - f) * d),
        Te(i, r, a, 2),
        i.setTransform(1, 0, 0, 1, 0, 0),
        !0
    }
    function lt(e) {
        var t = e.getContext("2d")
          , a = e.width
          , r = e.height;
        t.setTransform(1, 0, 0, 1, 0, 0),
        t.clearRect(0, 0, a, r),
        t.fillStyle = "#ffffff",
        t.fillRect(0, 0, a, r),
        t.strokeStyle = "#c0392b",
        t.lineWidth = Math.max(2, a * .045);
        var o = Math.min(a, r) * .28
          , n = a / 2
          , i = r / 2;
        t.beginPath(),
        t.arc(n, i, o, 0, Math.PI * 2),
        t.stroke(),
        t.beginPath(),
        t.moveTo(n - o * .72, i - o * .72),
        t.lineTo(n + o * .72, i + o * .72),
        t.stroke()
    }
    function Ya() {
        if (ct)
            return ct;
        var e = document.createElement("canvas");
        e.width = e.height = 128;
        var t = e.getContext("2d")
          , a = t.createRadialGradient(64, 64, 4, 64, 64, 62);
        return a.addColorStop(0, "rgba(20,25,40,.65)"),
        a.addColorStop(.4, "rgba(20,25,40,.32)"),
        a.addColorStop(1, "rgba(20,25,40,0)"),
        t.fillStyle = a,
        t.fillRect(0, 0, 128, 128),
        ct = new THREE.CanvasTexture(e),
        ct
    }
    function Y(e) {
        var t = this;
        this.group = new THREE.Group,
        N.add(this.group),
        this.objs = [],
        this.meshRecs = [],
        this.layerState = {},
        this.matCanvas = {},
        this.matTexture = {},
        this.selection = {
            HeadTop: e.hair || "Hair_Simple_PartSide",
            Skrt: ""
        },
        this.propsOn = {},
        this.action = null,
        this.curAnim = null,
        this.geoMat = {},
        W.categories.forEach(function(n) {
            n.items.forEach(function(i) {
                (i.geo || []).forEach(function(s) {
                    i.mat && (t.geoMat[s] = i.mat)
                })
            })
        }),
        Object.keys(y.materials).forEach(function(n) {
            var i = {};
            t.layerState[n] = i,
            y.materials[n].layers.forEach(function(s) {
                var c = e.tex && e.tex[s.name] || $e[s.name]
                  , l = 0;
                if (c) {
                    var f = s.tex.indexOf(c);
                    f >= 0 && (l = f)
                }
                i[s.name] = {
                    tex: l,
                    color: e.colors && e.colors[s.name] || It[s.name] || "#ffffff"
                }
            })
        }),
        I.nodes.forEach(function(n, i) {
            var s = new THREE.Bone;
            s.name = n.name || "node_" + i,
            s.position.fromArray(n.t),
            s.quaternion.set(n.q[0], n.q[1], n.q[2], n.q[3]),
            t.objs.push(s)
        }),
        I.nodes.forEach(function(n, i) {
            n.parent === null || n.parent === void 0 ? t.group.add(t.objs[i]) : t.objs[n.parent].add(t.objs[i])
        }),
        this.group.updateMatrixWorld(!0);
        var a = I.boneNodes.map(function(n) {
            return t.objs[n]
        })
          , r = Xe(I.ibm, a.length * 16)
          , o = new THREE.Skeleton(a,a.map(function(n, i) {
            return new THREE.Matrix4().fromArray(r, i * 16)
        }));
        Object.keys(y.materials).forEach(function(n) {
            t.refreshMaterial(n)
        }),
        I.meshes.forEach(function(n) {
            var i = new THREE.BufferGeometry;
            i.setAttribute("position", new THREE.BufferAttribute(Xe(n.pos, n.numVerts * 3).slice(),3));
            for (var s = Xe(n.uv, n.numVerts * 2).slice(), c = 1; c < s.length; c += 2)
                s[c] = 1 - s[c];
            i.setAttribute("uv", new THREE.BufferAttribute(s,2));
            var l = Wa(n.idx, n.numFaces * 3).slice();
            i.setIndex(new THREE.BufferAttribute(l,1)),
            n.skinned && (i.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(Rt(n.ji, n.numVerts * 4).slice(),4)),
            i.setAttribute("skinWeight", new THREE.BufferAttribute(Xe(n.jw, n.numVerts * 4).slice(),4))),
            i.computeVertexNormals(),
            (n.name === "Head" || n.name === "Skin_Head") && (i.computeBoundingBox(),
            t.headCenter = i.boundingBox.getCenter(new THREE.Vector3),
            t.headNode = n.node);
            var f = t.geoMat[n.name]
              , d = /Shadow/.test(n.name)
              , m = new THREE.MeshBasicMaterial({
                color: 16777215,
                skinning: !!n.skinned,
                side: THREE.DoubleSide,
                map: !d && t.matTexture[f] ? t.matTexture[f] : null,
                transparent: !0,
                alphaTest: .5
            });
            m.map || m.color.set(14277860);
            var p;
            n.skinned ? (p = new THREE.SkinnedMesh(i,m),
            t.group.add(p),
            p.bind(o, new THREE.Matrix4)) : (p = new THREE.Mesh(i,m),
            t.objs[n.node].add(p)),
            d && (m.map = null,
            m.color.set(724242),
            m.opacity = .11,
            m.alphaTest = 0,
            m.depthWrite = !1,
            p.renderOrder = -1),
            p.frustumCulled = !1,
            p.visible = !1,
            t.meshRecs.push({
                def: n,
                obj: p,
                mat: m,
                geo: i,
                fullIndex: l,
                matName: f,
                cull: n.cullCount ? Rt(n.cull, n.cullCount).slice() : null,
                cullAll: n.cullAll === void 0 ? -1 : n.cullAll
            })
        }),
        this.mixer = new THREE.AnimationMixer(this.group),
        this.contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(85,68),new THREE.MeshBasicMaterial({
            map: Ya(),
            transparent: !0,
            depthWrite: !1,
            opacity: .6
        })),
        this.contactShadow.rotation.x = -Math.PI / 2,
        this.contactShadow.position.y = .1,
        this.contactShadow.renderOrder = -2,
        this.group.add(this.contactShadow),
        this.footNodes = ["Bip01_L_Foot", "Bip01_R_Foot"].map(function(n) {
            return t.objs[I.nodes.findIndex(function(i) {
                return i.name === n
            })]
        }),
        this._footA = new THREE.Vector3,
        this._footB = new THREE.Vector3,
        this.applyLook()
    }
    Y.prototype.updateShadow = function() {
        if (!(!this.footNodes[0] || !this.footNodes[1])) {
            this.group.updateMatrixWorld(!0),
            this.group.worldToLocal(this.footNodes[0].getWorldPosition(this._footA)),
            this.group.worldToLocal(this.footNodes[1].getWorldPosition(this._footB));
            var e = Math.max(0, Math.min(this._footA.y, this._footB.y) - 8);
            this.contactShadow.position.set((this._footA.x + this._footB.x) / 2, .1, (this._footA.z + this._footB.z) / 2),
            this.contactShadow.material.opacity = .6 / (1 + e * .025),
            this.contactShadow.scale.setScalar(1 + Math.min(e, 100) * .005)
        }
    }
    ,
    Y.prototype.compose = function(e) {
        var t = y.materials[e];
        if (!t)
            return null;
        var a = this.matCanvas[e];
        a || (a = document.createElement("canvas"),
        a.width = Math.max(2, t.w * me),
        a.height = Math.max(2, t.h * me),
        this.matCanvas[e] = a);
        var r = a.getContext("2d");
        r.setTransform(1, 0, 0, 1, 0, 0),
        r.clearRect(0, 0, a.width, a.height),
        r.setTransform(me / 20, 0, 0, me / 20, 0, 0);
        var o = this.layerState[e] || {}
          , n = Math.max(0, (this.faceFrame || 1) - 1);
        function i(l) {
            var f = o[l.name] || {}
              , d = l.tex[f.tex || 0];
            if (l.lockTexture && l.lockSource) {
                var m = t.layers.find(function(v) {
                    return v.name === l.lockTexture
                })
                  , p = m.tex[(o[m.name] || {}).tex || 0]
                  , g = l.lockSource.indexOf(p);
                g >= 0 && (d = l.lockedTextures[Math.min(g, l.lockedTextures.length - 1)])
            }
            return d
        }
        if (t.layers.forEach(function(l) {
            if (!/Color$|Lock$/.test(l.name)) {
                var f = o[l.name] || {}
                  , d = i(l)
                  , m = d;
                if (!(!d || d === "BlankClip" || /_Blank$/.test(d))) {
                    var p = y.frames && y.frames[d];
                    p && p.length && (d = p[Math.min(n, p.length - 1)] || d),
                    r.globalCompositeOperation = ["multiply", "screen", "overlay", "hard-light", "darken", "lighten"].indexOf(l.blend) >= 0 ? l.blend : "source-over";
                    var g = (l.pals ? l.pals[f.tex || 0] : l.pal) ? f.color : null
                      , v = l.grabMask ? t.layers.find(function(O) {
                        return O.name === l.grabMask
                    }) : l
                      , A = v === l ? m : v && i(v)
                      , T = v && v.masks && v.masks[A];
                    if (T && T.length) {
                        var F = document.createElement("canvas");
                        F.width = a.width,
                        F.height = a.height;
                        var L = F.getContext("2d");
                        L.setTransform(me / 20, 0, 0, me / 20, 0, 0),
                        Te(L, d, g);
                        var Q = document.createElement("canvas");
                        Q.width = a.width,
                        Q.height = a.height;
                        var ve = Q.getContext("2d");
                        ve.setTransform(me / 20, 0, 0, me / 20, 0, 0),
                        T.forEach(function(O) {
                            Te(ve, O, null)
                        }),
                        L.setTransform(1, 0, 0, 1, 0, 0),
                        L.globalCompositeOperation = "destination-in",
                        L.drawImage(Q, 0, 0),
                        r.drawImage(F, 0, 0, t.w * 20, t.h * 20)
                    } else
                        Te(r, d, g)
                }
            }
        }),
        t.light) {
            var s = da[e];
            if (!s) {
                s = document.createElement("canvas"),
                s.width = a.width,
                s.height = a.height;
                var c = s.getContext("2d");
                c.setTransform(me / 20, 0, 0, me / 20, 0, 0),
                Te(c, t.light, null),
                da[e] = s
            }
            r.globalAlpha = .5,
            r.globalCompositeOperation = "hard-light",
            r.drawImage(s, 0, 0, t.w * 20, t.h * 20),
            r.globalCompositeOperation = "overlay",
            r.drawImage(s, 0, 0, t.w * 20, t.h * 20),
            r.globalAlpha = 1
        }
        return r.globalCompositeOperation = "source-over",
        a
    }
    ,
    Y.prototype.refreshMaterial = function(e) {
        var t = this.compose(e);
        if (t) {
            if (!this.matTexture[e]) {
                var a = new THREE.CanvasTexture(t);
                a.encoding = THREE.sRGBEncoding,
                a.anisotropy = 4,
                this.matTexture[e] = a
            }
            this.matTexture[e].needsUpdate = !0
        }
    }
    ,
    Y.prototype.applyLook = function() {
        var e = this
          , t = {}
          , a = {};
        W.categories.forEach(function(o) {
            o.items.forEach(function(n) {
                var i = n.alwaysVis || (n.visGroup ? e.selection[n.visGroup] === n.name : !!e.propsOn[n.name]);
                i && ((n.geo || []).forEach(function(s) {
                    t[s] = !0
                }),
                (n.cull || []).forEach(function(s) {
                    (W.cullGroups[s] || []).forEach(function(c) {
                        a[c] = !0
                    })
                }))
            })
        });
        var r = {};
        I.cullRegions.forEach(function(o, n) {
            a[o] && (r[n] = !0)
        }),
        this.meshRecs.forEach(function(o) {
            var n = !!t[o.def.name] && !/Shadow/.test(o.def.name);
            if (n && o.cullAll >= 0 && r[o.cullAll] && (n = !1),
            o.obj.visible = n,
            o.wanted = n,
            !!n) {
                if (!o.cull) {
                    o.geo.setIndex(new THREE.BufferAttribute(o.fullIndex,1));
                    return
                }
                for (var i = [], s = 0; s < o.cull.length; s++)
                    r[o.cull[s]] || i.push(o.fullIndex[s * 3], o.fullIndex[s * 3 + 1], o.fullIndex[s * 3 + 2]);
                o.geo.setIndex(new THREE.BufferAttribute(new Uint16Array(i),1))
            }
        }),
        this.syncProps()
    }
    ,
    Y.prototype.syncProps = function() {
        var e = this.curAnim !== null && Tt[this.curAnim] || {};
        this.meshRecs.forEach(function(t) {
            oa.indexOf(t.def.name) < 0 && !/^Vesp/.test(t.def.name) || (t.obj.visible = !!e[t.def.name] || !!t.wanted)
        })
    }
    ,
    Y.prototype.matTrack = function(e) {
        for (var t = I.anims[e], a = 0; a < t.tracks.length; a++) {
            var r = t.tracks[a];
            if (r.m !== void 0 && /^(Head|Skin_Head)$/.test(I.nodes[r.node].name))
                return new Uint8Array(Ce,r.m,r.mn)
        }
        return null
    }
    ,
    Y.prototype.updateFace = function() {
        if (!(this.curAnim === null || !this.action)) {
            var e = this._mat
              , t = I.anims[this.curAnim].fps || 30
              , a = Math.max(0, Math.floor(this.action.time * t + 1e-6))
              , r = e && e.length ? e[a < e.length ? a : 0] : 1;
            r !== this.faceFrame && (this.faceFrame = r,
            this.refreshMaterial("Head")),
            this.updateVisibility(a)
        }
    }
    ,
    Y.prototype.updateVisibility = function(e) {
        var t = this;
        (this._visibility || []).forEach(function(a) {
            var r = Rt(a.v, a.vn)
              , o = r[e < r.length ? e : 0] === 1;
            t.meshRecs.forEach(function(n) {
                for (var i = n.def.node, s = !1; i != null; ) {
                    if (i === a.node) {
                        s = !0;
                        break
                    }
                    i = I.nodes[i].parent
                }
                s && (n.obj.visible = o && (n.wanted || !!t.propsOn[n.def.name] || !!(Tt[t.curAnim] || {})[n.def.name]))
            })
        })
    }
    ,
    Y.prototype.play = function(e, t) {
        var a = this.action
          , r = this.mixer.clipAction(ha(e))
          , o = a ? a.time : 0;
        if (clearTimeout(this._fadeTimer),
        this.mixer.stopAllAction(),
        r.reset(),
        r.setLoop(THREE.LoopRepeat, 1 / 0),
        r.clampWhenFinished = !1,
        r.enabled = !0,
        r.setEffectiveWeight(1),
        r.play(),
        a && a !== r && t && !k.settings.reduced) {
            a.enabled = !0,
            a.setEffectiveWeight(1),
            a.play(),
            a.time = o,
            a.crossFadeTo(r, .25, !1);
            var n = a;
            this._fadeTimer = setTimeout(function() {
                n.stop()
            }, 280)
        }
        this.action = r,
        this.curAnim = e,
        this._mat = this.matTrack(e),
        this.meshRecs.forEach(function(i) {
            i.obj.visible = i.wanted
        }),
        this.syncProps(),
        this._visibility = I.anims[e].tracks.filter(function(i) {
            return i.v !== void 0
        }),
        this.updateFace()
    }
    ;
    function Ja() {
        P = new THREE.WebGLRenderer({
            antialias: !0,
            alpha: !0,
            preserveDrawingBuffer: !0
        }),
        P.setPixelRatio(Math.min(devicePixelRatio, 2)),
        P.outputEncoding = THREE.sRGBEncoding,
        G.appendChild(P.domElement),
        N = new THREE.Scene,
        se = new THREE.PerspectiveCamera(32,16 / 9,1,4e3),
        I.anims.forEach(function(t, a) {
            var r = {};
            t.tracks.forEach(function(o) {
                var n = I.nodes[o.node].name;
                (oa.indexOf(n) >= 0 || /^Vesp/.test(n)) && (r[n] = !0)
            }),
            Tt[a] = r
        }),
        h = new Y({}),
        B = new Y(Ga),
        B.group.visible = !1,
        k.restoreAvatar(h, y, W),
        st = I.nodes.findIndex(function(t) {
            return t.name === "Bip01_Head"
        });
        var e = 0;
        I.meshes.forEach(function(t) {
            e += t.numFaces
        }),
        document.getElementById("s-tri").textContent = e.toLocaleString(ie.LOCALE),
        document.getElementById("s-anim").textContent = I.anims.length,
        document.getElementById("s-sym").textContent = Object.keys(y.symbols).length,
        document.getElementById("s-size").textContent = ((Ce.byteLength + 86e4) / 1048576).toFixed(1).replace(".", ","),
        He = new THREE.SkeletonHelper(h.group),
        He.visible = !1,
        N.add(He),
        Za(),
        aa = new THREE.Clock,
        dt(),
        addEventListener("resize", dt),
        Bn()
    }
    function dt() {
        var e = G.clientWidth
          , t = G.clientHeight || e * .5625
          , a = document.querySelector(".inspector");
        a && (a.style.height = matchMedia("(min-width:781px)").matches ? G.offsetHeight + "px" : ""),
        P.setSize(e, t, !1),
        se.aspect = e / t,
        se.updateProjectionMatrix()
    }
    function ha(e) {
        if (Ve[e])
            return Ve[e];
        var t = I.anims[e]
          , a = t.fps || 30
          , r = [];
        t.tracks.forEach(function(n) {
            var i = I.nodes[n.node].name || "node_" + n.node;
            if (n.q !== void 0) {
                for (var s = n.qn, c = $a(n.q, s * 4), l = new Float32Array(s * 4), f = new Float32Array(s), d = 0; d < s * 4; d++)
                    l[d] = c[d] / 32767;
                for (var m = 0; m < s * 4; m += 4)
                    for (var p = Math.hypot(l[m], l[m + 1], l[m + 2], l[m + 3]) || 1, g = 0; g < 4; g++)
                        l[m + g] /= p;
                for (var v = 0; v < s; v++)
                    f[v] = v / a;
                s === 1 && (f = new Float32Array([0, 1 / a]),
                l = new Float32Array([l[0], l[1], l[2], l[3], l[0], l[1], l[2], l[3]])),
                r.push(new THREE.QuaternionKeyframeTrack(i + ".quaternion",f,l))
            }
            if (n.p !== void 0) {
                for (var A = n.pn, T = Xe(n.p, A * 3).slice(), F = new Float32Array(A), L = 0; L < A; L++)
                    F[L] = L / a;
                A === 1 && (F = new Float32Array([0, 1 / a]),
                T = new Float32Array([T[0], T[1], T[2], T[0], T[1], T[2]])),
                r.push(new THREE.VectorKeyframeTrack(i + ".position",F,T))
            }
        });
        var o = new THREE.AnimationClip(t.name,Math.max(t.frames - 1, 1) / a,r);
        return Ve[e] = o,
        o
    }
    function Ye(e) {
        if (e.indexOf("mood_") === 0)
            return ea[e.slice(5)] || e.slice(5);
        if (e.indexOf("pose_") === 0)
            return ta[e.slice(5)] || e.slice(5);
        var t = e.replace(/[12]$/, "");
        return V[t] || t
    }
    function ae(e) {
        return I.anims.findIndex(function(t) {
            return t.name === e
        })
    }
    function J(e, t) {
        h.play(e, t);
        var a = I.anims[e];
        document.getElementById("t-name").textContent = Ye(a.name),
        document.getElementById("t-total").textContent = a.frames,
        document.getElementById("scrub").max = Math.max(a.frames - 1, 1),
        document.getElementById("book-anim").value = String(e),
        [].forEach.call(document.querySelectorAll(".anim,.moodb"), function(r) {
            r.dataset.i !== void 0 && r.setAttribute("aria-pressed", String(+r.dataset.i === e))
        }),
        Je()
    }
    function Qa(e, t) {
        var a = e + t;
        if (Mt[a])
            return Mt[a];
        var r = 96
          , o = document.createElement("canvas");
        o.width = o.height = r;
        var n = o.getContext("2d");
        n.fillStyle = t,
        n.strokeStyle = t,
        n.lineWidth = r * .09,
        n.lineCap = "round",
        n.lineJoin = "round";
        var i = r / 2;
        if (e === "heart")
            n.beginPath(),
            n.moveTo(i, r * .82),
            n.bezierCurveTo(r * .02, r * .5, r * .16, r * .1, i, r * .32),
            n.bezierCurveTo(r * .84, r * .1, r * .98, r * .5, i, r * .82),
            n.fill();
        else if (e === "star" || e === "spark") {
            var s = e === "star" ? 5 : 4
              , c = r * .44
              , l = r * (e === "star" ? .19 : .12);
            n.beginPath();
            for (var f = 0; f < s * 2; f++) {
                var d = -Math.PI / 2 + f * Math.PI / s
                  , m = f % 2 ? l : c;
                n[f ? "lineTo" : "moveTo"](i + Math.cos(d) * m, i + Math.sin(d) * m)
            }
            n.closePath(),
            n.fill()
        } else
            e === "drop" ? (n.beginPath(),
            n.moveTo(i, r * .14),
            n.bezierCurveTo(r * .86, r * .52, r * .78, r * .88, i, r * .88),
            n.bezierCurveTo(r * .22, r * .88, r * .14, r * .52, i, r * .14),
            n.fill()) : e === "cloud" ? (n.beginPath(),
            n.arc(r * .34, r * .58, r * .2, 0, 7),
            n.arc(r * .52, r * .46, r * .25, 0, 7),
            n.arc(r * .7, r * .6, r * .18, 0, 7),
            n.rect(r * .34, r * .58, r * .36, r * .16),
            n.fill()) : e === "ring" ? (n.beginPath(),
            n.arc(i, i, r * .33, 0, 7),
            n.stroke()) : e === "dot" ? (n.beginPath(),
            n.arc(i, i, r * .2, 0, 7),
            n.fill()) : (n.font = "bold " + Math.round(r * .78) + 'px "IBM Plex Sans",system-ui,sans-serif',
            n.textAlign = "center",
            n.textBaseline = "middle",
            n.fillText(e === "z" ? "z" : e === "quest" ? "?" : e === "bang" ? "!" : "♪", i, i + r * .04));
        var p = new THREE.CanvasTexture(o);
        return p.encoding = THREE.sRGBEncoding,
        Mt[a] = p,
        p
    }
    function Za() {
        it = new BuddyStudio.Effects(N,Qa,k.settings)
    }
    function Je() {
        it && it.reset()
    }
    function en() {
        if (h.curAnim === null)
            return null;
        var e = I.anims[h.curAnim].name;
        return e.indexOf("mood_") === 0 ? Oa[e.slice(5)] || null : !H || h.action.paused && B.action.paused ? null : /hug|kiss|rose|holdHands|rubNoses/i.test(e) ? {
            g: "heart",
            c: "#e85f86",
            r: 2.5
        } : /jam/.test(e) ? {
            g: "note",
            c: "#bd8beb",
            r: 2.7
        } : /celebrate|highTen|gimmeFive|tickle/.test(e) ? {
            g: "star",
            c: "#edb537",
            r: 3
        } : /sword/.test(e) ? {
            g: "spark",
            c: "#b3d9ef",
            r: 2
        } : null
    }
    var _t = new THREE.Vector3
      , pa = new THREE.Vector3;
    function ga(e) {
        je(),
        N.updateMatrixWorld(!0),
        h.updateShadow(),
        H && B.updateShadow(),
        st >= 0 ? h.objs[st].getWorldPosition(_t) : _t.set(0, 120, 0);
        var t = en()
          , a = [{
            fx: t,
            position: _t
        }];
        H && (B.objs[st].getWorldPosition(pa),
        a.push({
            fx: t,
            position: pa
        })),
        it.update(e, a)
    }
    function tn(e, t) {
        var a = 1 << t
          , r = a + 1
          , o = t + 1
          , n = r + 1
          , i = new Map
          , s = []
          , c = 0
          , l = 0;
        function f(v) {
            for (c |= v << l,
            l += o; l >= 8; )
                s.push(c & 255),
                c >>= 8,
                l -= 8
        }
        f(a);
        for (var d = e[0], m = 1; m < e.length; m++) {
            var p = e[m]
              , g = d * 4096 + p;
            if (i.has(g)) {
                d = i.get(g);
                continue
            }
            f(d),
            i.set(g, n++),
            n > 1 << o && (o < 12 ? o++ : (f(a),
            i.clear(),
            o = t + 1,
            n = r + 1)),
            d = p
        }
        return f(d),
        f(r),
        l > 0 && s.push(c & 255),
        s
    }
    function an(e, t, a) {
        var r = new Uint32Array(32768);
        e.forEach(function(O) {
            for (var D = 0; D < O.length; D += 4)
                r[O[D] >> 3 << 10 | O[D + 1] >> 3 << 5 | O[D + 2] >> 3]++
        });
        for (var o = [], n = 0; n < 32768; n++)
            r[n] && o.push(n);
        o.sort(function(O, D) {
            return r[D] - r[O]
        });
        for (var i = o.slice(0, 256); i.length < 2; )
            i.push(0);
        var s = new Uint8Array(i.length)
          , c = new Uint8Array(i.length)
          , l = new Uint8Array(i.length);
        i.forEach(function(O, D) {
            s[D] = (O >> 10 & 31) << 3,
            c[D] = (O >> 5 & 31) << 3,
            l[D] = (O & 31) << 3
        });
        for (var f = new Uint8Array(32768), d = 0; d < 32768; d++) {
            for (var m = (d >> 10 & 31) << 3, p = (d >> 5 & 31) << 3, g = (d & 31) << 3, v = 0, A = 1e9, T = 0; T < i.length; T++) {
                var F = m - s[T]
                  , L = p - c[T]
                  , Q = g - l[T]
                  , ve = F * F + L * L + Q * Q;
                if (ve < A && (A = ve,
                v = T,
                !ve))
                    break
            }
            f[d] = v
        }
        return {
            pr: s,
            pg: c,
            pb: l,
            n: i.length,
            lut: f
        }
    }
    function nn(e, t, a, r) {
        var o = an(e, t, a)
          , n = [];
        function i(d) {
            for (var m = 0; m < d.length; m++)
                n.push(d.charCodeAt(m))
        }
        function s(d) {
            n.push(d & 255, d >> 8 & 255)
        }
        i("GIF89a"),
        s(t),
        s(a);
        var c = Math.max(1, Math.ceil(Math.log(o.n) / Math.LN2))
          , l = 1 << c;
        n.push(240 | c - 1, 0, 0);
        for (var f = 0; f < l; f++)
            n.push(f < o.n ? o.pr[f] : 0, f < o.n ? o.pg[f] : 0, f < o.n ? o.pb[f] : 0);
        return i("!"),
        n.push(255, 11),
        i("NETSCAPE2.0"),
        n.push(3, 1, 0, 0, 0),
        e.forEach(function(d) {
            i("!"),
            n.push(249, 4, 4, r & 255, r >> 8 & 255, 0, 0),
            i(","),
            s(0),
            s(0),
            s(t),
            s(a),
            n.push(0);
            for (var m = new Uint8Array(t * a), p = 0, g = 0; p < d.length; p += 4,
            g++)
                m[g] = o.lut[d[p] >> 3 << 10 | d[p + 1] >> 3 << 5 | d[p + 2] >> 3];
            var v = Math.max(2, c);
            n.push(v);
            for (var A = tn(m, v), T = 0; T < A.length; T += 255) {
                var F = A.slice(T, T + 255);
                n.push(F.length);
                for (var L = 0; L < F.length; L++)
                    n.push(F[L])
            }
            n.push(0)
        }),
        i(";"),
        new Uint8Array(n)
    }
    var Qe = null;
    function ut(e) {
        be = e,
        document.querySelector(".game").classList.toggle("exporting", e),
        document.querySelector(".game").setAttribute("aria-busy", String(e)),
        document.querySelectorAll(".game button,.game input,.game select").forEach(function(t) {
            e ? (t.dataset.beforeExportDisabled = String(t.disabled),
            t.disabled = !0) : (t.disabled = t.dataset.beforeExportDisabled === "true",
            delete t.dataset.beforeExportDisabled)
        })
    }
    function va(e) {
        return {
            width: e,
            height: Math.round(e / se.aspect)
        }
    }
    function ya(e) {
        if (e.action) {
            var t = e.action.time;
            clearTimeout(e._fadeTimer),
            e.mixer.stopAllAction(),
            e.action.reset().setEffectiveWeight(1).play(),
            e.action.time = t,
            e.mixer.update(0),
            e.updateFace()
        }
    }
    function Ea(e, t, a) {
        Qe && URL.revokeObjectURL(Qe),
        Qe = URL.createObjectURL(e),
        document.getElementById("book-img").src = Qe;
        var r = document.getElementById("book-download");
        r.href = Qe,
        r.download = "buddypoke-" + I.anims[h.curAnim].name + "." + t,
        r.textContent = R("baixar", {
            x: t.toUpperCase()
        }),
        document.getElementById("capture-title").textContent = t === "gif" ? "Seu GIF do BuddyPoke" : "Sua imagem do BuddyPoke",
        document.getElementById("capture-info").textContent = a + " · " + Math.round(e.size / 1024) + " KB",
        document.getElementById("book-msg").textContent = "",
        document.getElementById("book-code").hidden = !0;
        var o = document.getElementById("capture-modal");
        o.hidden = !1,
        o.style.paddingTop = Math.max(12, Math.min(G.offsetTop + 20, 200)) + "px",
        document.getElementById("capture-done").focus()
    }
    function ba(e, t, a) {
        var r = Math.max(12, Math.round(t * .06))
          , o = t - r * .5
          , n = a - r * .35;
        e.save(),
        e.font = "bold " + r + "px Verdana, Tahoma, sans-serif",
        e.textAlign = "right",
        e.textBaseline = "bottom",
        e.lineJoin = "round",
        e.lineWidth = Math.max(2, r * .2),
        e.strokeStyle = "rgba(255,255,255,.92)",
        e.strokeText("okut", o, n),
        e.fillStyle = "#ed1c94",
        e.fillText("okut", o, n),
        e.restore()
    }
    async function ka() {
        if (!be) {
            var e = va(Math.min(2048, Math.round(G.clientWidth * 2)))
              , t = N.background
              , a = P.getPixelRatio();
            ut(!0);
            try {
                document.getElementById("book-transparent").checked && (N.background = null),
                P.setPixelRatio(1),
                P.setSize(e.width, e.height, !1),
                P.render(N, se);
                var r = document.createElement("canvas");
                r.width = e.width,
                r.height = e.height;
                var o = r.getContext("2d");
                o.drawImage(P.domElement, 0, 0),
                La(o, e.width, e.height),
                ba(o, e.width, e.height);
                var n = await new Promise(function(i, s) {
                    r.toBlob(function(c) {
                        c ? i(c) : s(new Error("Não foi possível criar a imagem."))
                    }, "image/png")
                }
                );
                Ea(n, "png", e.width + " × " + e.height + " pixels")
            } catch (i) {
                document.getElementById("book-msg").textContent = R("naoCapturou", {
                    e: i.message
                })
            } finally {
                N.background = t,
                P.setPixelRatio(a),
                dt(),
                ut(!1),
                P.render(N, se)
            }
        }
    }
    async function Sa(e) {
        if (e = e || {},
        !(be || !h.action)) {
            var t = ha(h.curAnim)
              , a = Math.max(2, Math.min(e.maxFrames || 60, Math.ceil(t.duration * (e.fps || 15))))
              , r = t.duration / a
              , o = Math.max(2, Math.round(r * 100))
              , n = va(e.width || 400)
              , i = document.createElement("canvas");
            i.width = n.width,
            i.height = n.height;
            var s = i.getContext("2d", {
                willReadFrequently: !0
            })
              , c = h.action.time
              , l = B.action ? B.action.time : 0
              , f = []
              , d = e.status || document.getElementById("book-msg")
              , m = null
              , p = n.width * 2
              , g = n.height * 2
              , v = new THREE.WebGLRenderTarget(p,g);
            v.texture.encoding = THREE.sRGBEncoding;
            var A = new Uint8Array(p * g * 4)
              , T = document.createElement("canvas");
            T.width = p,
            T.height = g;
            var F = T.getContext("2d")
              , L = F.createImageData(p, g)
              , Q = document.getElementById("stage-recording")
              , ve = document.getElementById("stage-recording-text");
            ut(!0),
            Q.hidden = !1;
            try {
                ya(h),
                H && ya(B),
                Je();
                for (var O = 0, D = 0; D < a; D++) {
                    for (var at = D * r; O < at - 1e-8; ) {
                        var Bt = Math.min(.03333333333333333, at - O);
                        O += Bt,
                        h.action.time = O,
                        h.mixer.update(0),
                        h.updateFace(),
                        H && B.action && (B.action.time = O,
                        B.mixer.update(0),
                        B.updateFace()),
                        ga(Bt)
                    }
                    D === 0 && (h.action.time = 0,
                    h.mixer.update(0),
                    h.updateFace(),
                    H && B.action && (B.action.time = 0,
                    B.mixer.update(0),
                    B.updateFace())),
                    je(),
                    h.updateShadow(),
                    H && B.updateShadow(),
                    P.setRenderTarget(v),
                    P.render(N, se),
                    P.readRenderTargetPixels(v, 0, 0, p, g, A),
                    P.setRenderTarget(null);
                    for (var Re = 0; Re < g; Re++)
                        L.data.set(A.subarray((g - 1 - Re) * p * 4, (g - Re) * p * 4), Re * p * 4);
                    F.putImageData(L, 0, 0),
                    s.clearRect(0, 0, n.width, n.height),
                    s.drawImage(T, 0, 0, n.width, n.height),
                    La(s, n.width, n.height),
                    ba(s, n.width, n.height),
                    f.push(s.getImageData(0, 0, n.width, n.height).data);
                    var nt = Math.round((D + 1) / a * 100);
                    d.textContent = R("gravando", {
                        p: nt
                    }),
                    ve.textContent = R("gravando", {
                        p: nt
                    }),
                    await new Promise(function(b) {
                        setTimeout(b, 0)
                    }
                    )
                }
                d.textContent = "Finalizando GIF…",
                await new Promise(function(b) {
                    setTimeout(b, 0)
                }
                );
                var u = nn(f, n.width, n.height, o);
                m = new Blob([u],{
                    type: "image/gif"
                }),
                e.done || Ea(m, "gif", R("quadros", {
                    n: a,
                    s: (a * o / 100).toFixed(1).replace(".", ie.LANG === "en" ? "." : ",")
                }))
            } catch (b) {
                d.textContent = R("naoGerouGif", {
                    e: b.message
                })
            } finally {
                h.action.time = c,
                h.mixer.update(0),
                h.updateFace(),
                B.action && (B.action.time = l,
                B.mixer.update(0),
                B.updateFace()),
                je(),
                h.updateShadow(),
                H && B.updateShadow(),
                Je(),
                v.dispose(),
                Q.hidden = !0,
                ut(!1),
                P.render(N, se)
            }
            m && e.done && await e.done(m)
        }
    }
    function rn() {
        var e = {
            image: document.getElementById("book-mode-image"),
            scrap: document.getElementById("book-mode-scrap")
        };
        Object.keys(e).forEach(function(o) {
            e[o].onclick = function() {
                Object.keys(e).forEach(function(n) {
                    e[n].setAttribute("aria-selected", String(n === o)),
                    document.getElementById("book-" + n).hidden = n !== o
                })
            }
        });
        var t = document.getElementById("scrap-anim")
          , a = document.getElementById("scrap-msg")
          , r = document.getElementById("scrap-make");
        BuddyMoods.forEach(function(o) {
            var n = ae(o.name);
            n >= 0 && t.add(new Option(o.label,String(n)))
        }),
        t.onchange = function() {
            ue(),
            Nt(),
            J(+t.value, !0)
        }
        ,
        r.onclick = async function() {
            if (!x) {
                a.textContent = Fe ? "Não foi possível abrir sua conta." : "Abra o BuddyPoke pelo okut para gerar o código.";
                return
            }
            ue(),
            J(+t.value, !1),
            r.disabled = !0,
            document.getElementById("scrap-code-box").hidden = !0;
            try {
                await Sa({
                    width: 240,
                    fps: 10,
                    maxFrames: 36,
                    status: a,
                    done: async function(o) {
                        if (o.size > 28e5)
                            throw new Error("O GIF ficou grande demais. Escolha uma animação mais curta.");
                        var n = await new Promise(function(l, f) {
                            var d = new FileReader;
                            d.onload = function() {
                                l(d.result)
                            }
                            ,
                            d.onerror = f,
                            d.readAsDataURL(o)
                        }
                        );
                        a.textContent = "Enviando para a sua conta…";
                        var i = I.anims[+t.value]
                          , s = await x.createCard(n, i.name, Ye(i.name))
                          , c = document.getElementById("scrap-preview");
                        c.src.indexOf("blob:") === 0 && URL.revokeObjectURL(c.src),
                        c.src = URL.createObjectURL(o),
                        c.hidden = !1,
                        document.getElementById("scrap-code").value = s.code,
                        document.getElementById("scrap-code-box").hidden = !1,
                        a.textContent = "Pronto! Copie o código e cole no scrap do seu amigo."
                    }
                })
            } catch (o) {
                a.textContent = o.message
            } finally {
                r.disabled = !1
            }
        }
        ,
        document.getElementById("scrap-copy").onclick = function() {
            var o = document.getElementById("scrap-code");
            o.focus(),
            o.select();
            var n = !1;
            try {
                n = document.execCommand("copy")
            } catch {}
            a.textContent = n ? "Código copiado." : "Selecione o código e copie com Ctrl+C."
        }
    }
    var he = null, Ot = function() {}, ne = null, ft, le, mt, Ft = {};
    function ke() {
        he && (he.anchor.setAttribute("aria-expanded", "false"),
        he.element.remove(),
        he = null)
    }
    document.addEventListener("pointerdown", function(e) {
        he && !he.element.contains(e.target) && !he.anchor.contains(e.target) && ke()
    }),
    addEventListener("resize", ke);
    function Dt(e, t, a, r, o, n, i) {
        if (he && he.anchor === e) {
            ke();
            return
        }
        ke();
        var s = E("div", "option-picker")
          , c = E("div", "option-grid" + (i ? " palette-grid" : ""));
        s.setAttribute("role", "dialog"),
        s.setAttribute("aria-label", t),
        s.appendChild(E("p", "picker-heading", t)),
        s.appendChild(c);
        var l = E("p", "picker-caption", a[r] ? a[r].label : "");
        s.appendChild(l),
        a.forEach(function(m, p) {
            var g = E("button");
            g.type = "button",
            g.title = m.label,
            g.setAttribute("aria-label", m.label),
            g.setAttribute("aria-pressed", String(p === r)),
            o(g, m, p),
            g.onfocus = g.onpointerenter = function() {
                l.textContent = m.label
            }
            ,
            g.onclick = function() {
                k.remember(),
                n(m, p),
                k.remember(),
                ke(),
                e.focus()
            }
            ,
            g.onkeydown = function(v) {
                var A = i ? 8 : 4
                  , T = {
                    ArrowLeft: -1,
                    ArrowRight: 1,
                    ArrowUp: -A,
                    ArrowDown: A
                }[v.key];
                T && (v.preventDefault(),
                c.children[Math.max(0, Math.min(a.length - 1, p + T))].focus())
            }
            ,
            c.appendChild(g)
        }),
        s.onkeydown = function(m) {
            m.key === "Escape" && (m.preventDefault(),
            ke(),
            e.focus())
        }
        ,
        document.body.appendChild(s),
        e.setAttribute("aria-expanded", "true"),
        he = {
            element: s,
            anchor: e
        };
        var f = e.getBoundingClientRect()
          , d = Math.min(s.offsetHeight, innerHeight - 20);
        s.style.left = Math.max(8, Math.min(innerWidth - s.offsetWidth - 8, f.left)) + "px",
        s.style.top = Math.max(8, Math.min(innerHeight - d - 8, f.bottom + 3)) + "px",
        c.children[r] && c.children[r].focus({
            preventScroll: !0
        })
    }
    function zt(e) {
        var t = E("button", "picker-button");
        return t.type = "button",
        t.setAttribute("aria-label", e),
        t.setAttribute("aria-haspopup", "dialog"),
        t.setAttribute("aria-expanded", "false"),
        t
    }
    function on(e, t, a, r) {
        var o = y.materials[t];
        if (!o)
            return null;
        var n = o.layers.find(function(p) {
            return p.name === a
        });
        if (!n)
            return null;
        var i = e.layerState[t][a]
          , s = r || Qt[a] || Be(a)
          , c = E("div", "look-row");
        if (c.appendChild(E("span", "row-label", s)),
        n.pal) {
            let p = function(g) {
                i.color = g,
                l.value = g,
                a === "Head" && (e.layerState.Body.Skin.color = g,
                e.refreshMaterial("Body")),
                a === "Skin" && (e.layerState.Head.Head.color = g,
                e.refreshMaterial("Head")),
                e.refreshMaterial(t)
            };
            var l = E("input");
            l.type = "color",
            l.value = i.color,
            l.id = "c-" + t + "-" + a,
            l.setAttribute("aria-label", s),
            l.oninput = function() {
                p(l.value)
            }
            ,
            c.appendChild(l);
            var f = zt(R("paleta", {
                x: s
            }));
            f.textContent = "▦",
            f.onclick = function() {
                var g = xt(a === "Head" || a === "Skin" ? "skin" : "any");
                Dt(f, R("cores", {
                    x: s
                }), g.map(function(v) {
                    return {
                        value: v,
                        label: v
                    }
                }), g.indexOf(i.color), function(v, A) {
                    v.style.background = A.value
                }, function(v) {
                    p(v.value)
                }, !0)
            }
            ,
            c.appendChild(f)
        }
        if (new Set(n.tex).size > 1) {
            let p = function() {
                var g = n.tex[i.tex];
                ma(m, g, "#555555") || lt(m),
                d.title = Be(g)
            };
            var d = zt(R("escolher", {
                x: Z(s)
            }))
              , m = E("canvas");
            m.width = 64,
            m.height = 56,
            d.appendChild(m),
            p(),
            d.onclick = function() {
                Dt(d, s, n.tex.map(function(g) {
                    return {
                        value: g,
                        label: Be(g)
                    }
                }), i.tex, function(g, v) {
                    var A = E("canvas");
                    A.width = 64,
                    A.height = 64,
                    g.appendChild(A),
                    ma(A, v.value, "#555555") || lt(A)
                }, function(g, v) {
                    i.tex = v,
                    e.refreshMaterial(t),
                    p()
                })
            }
            ,
            c.appendChild(d)
        }
        return c.children.length > 1 ? c : null
    }
    function wa(e, t, a) {
        if (!t || !t.name || t.name === "SkrtNone" || /_None$/.test(t.name)) {
            lt(e);
            return
        }
        var r = a + ":" + t.name;
        if (Ft[r]) {
            e.getContext("2d").drawImage(Ft[r], 0, 0, e.width, e.height);
            return
        }
        ne || (ne = new Y({}),
        N.remove(ne.group),
        ft = new THREE.Scene,
        ft.background = new THREE.Color(16777215),
        ft.add(ne.group),
        ne.play(Math.max(0, ae("standBreathe")), !1),
        ne.mixer.update(0),
        ne.updateFace(),
        ne.contactShadow.visible = !1,
        le = new THREE.OrthographicCamera(-44,44,44,-44,1,1e3),
        le.position.set(0, 116, 300),
        le.lookAt(0, 116, 0),
        mt = new THREE.WebGLRenderTarget(64,64),
        mt.texture.encoding = THREE.sRGBEncoding),
        ne.selection = {
            HeadTop: a === "HeadTop" ? t.name : "",
            Skrt: a === "Skrt" ? t.name : ""
        },
        ne.applyLook();
        var o = new THREE.Box3
          , n = new Set(t.geo || []);
        if (ne.group.updateMatrixWorld(!0),
        ne.meshRecs.forEach(function(v) {
            v.obj.visible = n.has(v.def.name) || a === "HeadTop" && v.def.name === "Head",
            n.has(v.def.name) && (v.obj.geometry.computeBoundingBox(),
            o.union(v.obj.geometry.boundingBox.clone().applyMatrix4(v.obj.matrixWorld)))
        }),
        o.isEmpty()) {
            lt(e);
            return
        }
        var i = o.getCenter(new THREE.Vector3)
          , s = o.getSize(new THREE.Vector3)
          , c = Math.max(s.x, s.y) * .62;
        a === "HeadTop" && (i.set(0, 120, 0),
        c = 45),
        le.left = le.bottom = -c,
        le.right = le.top = c,
        le.updateProjectionMatrix(),
        le.position.set(i.x, i.y, i.z + 300),
        le.lookAt(i);
        var l = P.getRenderTarget();
        P.setRenderTarget(mt),
        P.render(ft, le);
        var f = new Uint8Array(64 * 64 * 4);
        P.readRenderTargetPixels(mt, 0, 0, 64, 64, f),
        P.setRenderTarget(l);
        var d = E("canvas");
        d.width = d.height = 64;
        for (var m = d.getContext("2d"), p = m.createImageData(64, 64), g = 0; g < 64; g++)
            p.data.set(f.subarray((63 - g) * 256, (64 - g) * 256), g * 256);
        m.putImageData(p, 0, 0),
        Ft[r] = d,
        e.getContext("2d").drawImage(d, 0, 0, e.width, e.height)
    }
    function sn() {
        document.getElementById("quick-camera").onclick = function() {
            document.getElementById("t-camera").click()
        }
        ,
        document.getElementById("quick-photo").onclick = function() {
            ka()
        }
        ;
        var e = document.getElementById("capture-modal");
        function t() {
            e.hidden = !0
        }
        document.getElementById("capture-close").onclick = t,
        document.getElementById("capture-done").onclick = t,
        e.onclick = function(u) {
            u.target === e && t()
        }
        ,
        e.onkeydown = function(u) {
            u.key === "Escape" && t()
        }
        ;
        var a = ["home", "poke", "mood", "look", "create", "book", "scene", "config", "help"]
          , r = a.concat(["anim"]);
        r.forEach(function(u) {
            var b = document.getElementById("tab-" + u)
              , M = document.getElementById("pane-" + u);
            b.setAttribute("aria-controls", M.id),
            b.tabIndex = u === "mood" || u === "anim" ? 0 : -1,
            M.setAttribute("role", "tabpanel"),
            M.setAttribute("aria-labelledby", b.id),
            M.tabIndex = -1,
            b.onkeydown = function(S) {
                var w = S.key === "ArrowRight" ? 1 : S.key === "ArrowLeft" ? -1 : 0;
                if (!(!w && S.key !== "Home" && S.key !== "End")) {
                    S.preventDefault();
                    var C = b.closest(".nav") ? a : ["anim"]
                      , q = S.key === "Home" ? 0 : S.key === "End" ? C.length - 1 : (C.indexOf(u) + w + C.length) % C.length
                      , z = document.getElementById("tab-" + C[q]);
                    z.click(),
                    z.focus()
                }
            }
            ,
            document.getElementById("tab-" + u).onclick = function() {
                ke(),
                r.forEach(function(S) {
                    document.getElementById("tab-" + S).setAttribute("aria-selected", String(S === u)),
                    document.getElementById("pane-" + S).hidden = S !== u,
                    document.getElementById("tab-" + S).tabIndex = S === u ? 0 : -1
                }),
                document.getElementById(a.indexOf(u) >= 0 ? "tab-anim" : "tab-create").tabIndex = 0,
                (u === "home" || u === "look" || u === "mood" || u === "anim") && ue()
            }
        }),
        document.querySelectorAll("[data-open]").forEach(function(u) {
            u.onclick = function() {
                document.getElementById("tab-" + u.dataset.open).click(),
                document.getElementById("pane-" + u.dataset.open).focus()
            }
        }),
        document.querySelectorAll("[data-collection]").forEach(function(u) {
            u.onclick = function() {
                document.getElementById("tab-look").click(),
                document.getElementById("look-mode-mine").click(),
                document.getElementById("look-name").focus()
            }
        });
        var o = document.getElementById("subtabs")
          , n = document.getElementById("lookbody")
          , i = {};
        W.categories.forEach(function(u) {
            u.items.forEach(function(b) {
                b.alwaysVis || !b.visGroup || (i[b.visGroup] = i[b.visGroup] || []).push(b)
            })
        });
        function s(u, b) {
            var M = E("div", "look-row");
            M.appendChild(E("span", "row-label", b));
            var S = [{
                name: "",
                label: "Nenhum"
            }].concat((i[u] || []).filter(function(z) {
                return !/None$/.test(z.name)
            }))
              , w = zt(R("escolher", {
                x: Z(b)
            }))
              , C = E("canvas");
            C.width = 64,
            C.height = 64,
            w.appendChild(C);
            function q() {
                var z = S.find(function($) {
                    return $.name === (h.selection[u] || "")
                }) || S[0];
                wa(C, z, u),
                w.title = Be(z.name)
            }
            return q(),
            w.onclick = function() {
                var z = S.map(function($) {
                    return {
                        value: $,
                        label: $.name ? Be($.name) : "Nenhum"
                    }
                });
                Dt(w, b, z, Math.max(0, S.findIndex(function($) {
                    return $.name === (h.selection[u] || "")
                })), function($, Ct) {
                    var rt = E("canvas");
                    rt.width = rt.height = 64,
                    rt.style.filter = "grayscale(1)",
                    $.appendChild(rt),
                    wa(rt, Ct.value, u)
                }, function($) {
                    h.selection[u] = $.value.name,
                    h.applyLook(),
                    q(),
                    (u === "Ears" || u === "Accessory") && c()
                })
            }
            ,
            M.appendChild(w),
            M
        }
        function c() {
            n.replaceChildren();
            var u = {};
            function b(M, S, w) {
                var C = M + S;
                if (!u[C]) {
                    u[C] = !0;
                    var q = on(h, M, S, w);
                    q && n.appendChild(q)
                }
            }
            Na.forEach(function(M) {
                n.appendChild(E("h3", "look-section", M.label)),
                M.id === "cabelo" && n.appendChild(s("HeadTop", "Cabelo")),
                M.sets ? M.sets.forEach(function(S) {
                    S[1].forEach(function(w) {
                        b(S[0], w, (ia[S[0]] || S[0]) + " · " + (Pt[w] || w))
                    })
                }) : (M.layers || []).forEach(function(S) {
                    b(M.mat, S)
                }),
                M.id === "roupa" && (n.appendChild(s("Skrt", "Saia")),
                ["Skrt", "SkrtPattern", "SkrtPattern2"].forEach(function(S) {
                    b("Skrt", S)
                }))
            }),
            n.appendChild(E("h3", "look-section", "Orelhas")),
            [["Ears", "Orelhas"]].forEach(function(M) {
                var S = M[0];
                n.appendChild(s(S, M[1]));
                var w = (i[S] || []).find(function(q) {
                    return q.name === h.selection[S]
                })
                  , C = [];
                (w ? w.geo : []).forEach(function(q) {
                    var z = h.geoMat[q];
                    z && C.indexOf(z) < 0 && C.push(z)
                }),
                C.forEach(function(q) {
                    y.materials[q].layers.forEach(function(z) {
                        At(z.name) || b(q, z.name, Be(w.name) + " · " + (Pt[z.name] || Be(z.name)))
                    })
                })
            })
        }
        Ot = c,
        c(),
        document.getElementById("look-apply").onclick = function() {
            k.remember(),
            pn()
        }
        ,
        document.getElementById("look-classic").onclick = function() {
            k.remember(),
            Gt(h, {}),
            J(Math.max(0, ae("standBreathe")), !1),
            c(),
            k.remember()
        }
        ,
        ln(c);
        var l = document.getElementById("life-auto");
        l.checked = k.settings.life !== !1,
        ee = l.checked && !k.settings.reduced,
        l.onchange = function() {
            k.settings.life = l.checked,
            ee = l.checked && !H && !k.settings.reduced,
            re("t-idle", ee),
            k.persist()
        }
        ;
        var f = document.getElementById("moods");
        function d() {
            Array.from(f.children).forEach(function(u) {
                u.setAttribute("aria-pressed", String((u.dataset.mood || "") === (k.settings.humor || "")))
            })
        }
        var m = E("button", "moodb");
        m.type = "button",
        m.dataset.mood = "",
        m.appendChild(E("span", null, "Variado (vida própria)")),
        m.onclick = function() {
            Oe(null),
            wt = 1e9
        }
        ,
        f.appendChild(m),
        BuddyMoods.forEach(function(u) {
            var b = ae(u.name);
            if (!(b < 0)) {
                var M = I.anims[b]
                  , S = E("button", "moodb");
                S.type = "button",
                S.dataset.i = b,
                S.dataset.mood = u.name,
                S.setAttribute("aria-pressed", "false");
                var w = u.icon;
                if (w) {
                    var C = E("img", "action-icon");
                    C.src = w,
                    C.alt = "",
                    S.appendChild(C)
                }
                S.appendChild(E("span", null, u.label)),
                S.onclick = function() {
                    J(b, !0),
                    Oe(u.name)
                }
                ,
                f.appendChild(S)
            }
        }),
        d(),
        Oe.mark = d,
        document.getElementById("mood-apply").onclick = function() {
            if (h.curAnim !== null) {
                var u = I.anims[h.curAnim].name;
                J(h.curAnim, !0),
                u.indexOf("mood_") === 0 && Oe(u)
            }
        }
        ,
        document.getElementById("mood-filter").oninput = function() {
            var u = this.value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
            Array.from(f.children).forEach(function(b) {
                b.hidden = !b.textContent.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(u)
            })
        }
        ;
        var p = [];
        I.anims.forEach(function(u) {
            /[1]$/.test(u.name) && ae(u.name.slice(0, -1) + "2") >= 0 && p.push(u.name.slice(0, -1))
        }),
        p.sort(function(u, b) {
            return (V[u] || u).localeCompare(V[b] || b, "pt")
        });
        var g = document.getElementById("poke-act");
        p.forEach(function(u) {
            var b = document.createElement("option");
            b.value = u,
            b.textContent = V[u] || u,
            g.appendChild(b)
        }),
        g.value = p.indexOf("hug") >= 0 ? "hug" : p[0],
        Pe(),
        document.getElementById("poke-send").onclick = bn,
        document.getElementById("poke-stop").onclick = function() {
            ue()
        }
        ,
        document.getElementById("poke-repeat").onchange = function() {
            H && Ge && we(Ge, Wt)
        }
        ,
        g.onchange = function() {
            Se(),
            kt()
        }
        ,
        Sn();
        var v = document.getElementById("book-anim");
        I.anims.forEach(function(u, b) {
            var M = document.createElement("option");
            M.value = b,
            M.textContent = Ye(u.name) + (/[12]$/.test(u.name) ? " " + u.name.slice(-1) : ""),
            v.appendChild(M)
        }),
        v.value = String(Math.max(0, ae("mood_happy"))),
        v.onchange = function() {
            ue(),
            Nt(),
            J(+this.value, !0)
        }
        ,
        document.getElementById("book-gif").onclick = function() {
            Sa()
        }
        ,
        rn(),
        document.getElementById("book-shot").onclick = ka;
        var A = document.getElementById("animlist")
          , T = [{
            k: "",
            t: "Pokes & interações"
        }, {
            k: "pose_",
            t: "Poses"
        }, {
            k: "mood_",
            t: "Humores"
        }];
        function F(u) {
            A.innerHTML = "";
            var b = (u || "").toLowerCase();
            T.forEach(function(M) {
                var S = I.anims.map(function(w, C) {
                    return {
                        a: w,
                        i: C
                    }
                }).filter(function(w) {
                    var C = M.k === "" ? w.a.name.indexOf("pose_") !== 0 && w.a.name.indexOf("mood_") !== 0 : w.a.name.indexOf(M.k) === 0;
                    return C ? b ? (w.a.name + " " + Ye(w.a.name)).toLowerCase().indexOf(b) >= 0 : !0 : !1
                });
                S.length && (A.appendChild(E("div", "grp", M.t)),
                S.forEach(function(w) {
                    var C = E("button", "anim");
                    C.type = "button",
                    C.dataset.i = w.i,
                    C.setAttribute("aria-pressed", String(w.i === h.curAnim)),
                    C.appendChild(E("span", null, Ye(w.a.name) + (/[12]$/.test(w.a.name) ? " " + w.a.name.slice(-1) : ""))),
                    C.appendChild(E("em", null, w.a.frames + "q")),
                    C.onclick = function() {
                        Nt(),
                        J(w.i, !0)
                    }
                    ,
                    A.appendChild(C)
                }))
            })
        }
        document.getElementById("anim-filter").oninput = function() {
            F(this.value)
        }
        ,
        F("");
        function L(u) {
            return u[Math.floor(Math.random() * u.length)]
        }
        function Q(u) {
            var b = xt(u);
            return L(b)
        }
        var ve = {
            ShrtLength: 1,
            ShrtLayer1: 1,
            ShrtLayer2: 1,
            PantLength: 1,
            PantPattern: 1,
            Belt: 1,
            Shoe: 1,
            ShoeRegDesign: 1,
            SockLength: 1,
            SockPattern: 1,
            Glve: 1,
            BCapPattern1: 1,
            BCapPattern2: 1
        }
          , O = {
            Eyes: 1,
            Mouth: 1,
            Spot: 1,
            EyeShadow: 1,
            Glas: 1,
            Mustache: 1,
            Beard: 1,
            "5OClock": 1,
            Mask: 1
        };
        function D(u) {
            if (Object.keys(y.materials).forEach(function(S) {
                y.materials[S].layers.forEach(function(w) {
                    if (!At(w.name)) {
                        var C = h.layerState[S][w.name]
                          , q = !!O[w.name]
                          , z = !!ve[w.name];
                        if (!(u === "face" && !q && w.name !== "Head") && !(u === "cloth" && !z)) {
                            if (w.tex.length > 1) {
                                var $ = Math.floor(Math.random() * w.tex.length);
                                /Mask|Mustache|Beard|5OClock|Spot|EyeShadow|Glas/.test(w.name) && Math.random() < .78 && ($ = 0),
                                C.tex = $
                            }
                            if (w.name === "Head" || w.name === "Skin") {
                                var Ct = Q("skin");
                                h.layerState.Head.Head.color = Ct,
                                h.layerState.Body.Skin.color = Ct
                            } else
                                w.name === "Hair" ? C.color = L(xt("hair").slice(0, 16)) : /Glas|Mask|Brows|Beard|Mustache|5OClock/.test(w.name) ? C.color = L(["#3a3f4a", "#1b1d22", "#5a4033", "#4a2f22", "#2b3138"]) : (C.color !== "#ffffff" || w.tex.length > 1) && (C.color = Q("any"))
                        }
                    }
                }),
                h.refreshMaterial(S)
            }),
            u !== "cloth") {
                var b = i.HeadTop || [];
                b.length && (h.selection.HeadTop = L(b).name)
            }
            if (u !== "face") {
                var M = i.Skrt || [];
                h.selection.Skrt = Math.random() < .5 ? "" : M.length ? L(M).name : ""
            }
            h.applyLook(),
            c()
        }
        document.getElementById("rnd-all").onclick = function() {
            D("all")
        }
        ,
        document.getElementById("rnd-face").onclick = function() {
            D("face")
        }
        ,
        document.getElementById("rnd-cloth").onclick = function() {
            D("cloth")
        }
        ,
        Ut("t-spin", function(u) {
            xe = u
        }),
        Ut("t-skel", function(u) {
            He.visible = u
        }),
        Ut("t-idle", function(u) {
            ee = u
        });
        var at = document.getElementById("play")
          , Bt = document.getElementById("playicon")
          , Re = document.getElementById("scrub");
        function nt() {
            Bt.innerHTML = fe ? '<rect x="1.5" y="1" width="3" height="10" rx="1"/><rect x="7.5" y="1" width="3" height="10" rx="1"/>' : '<path d="M2 1l9 5-9 5z"/>',
            at.setAttribute("aria-label", fe ? "Pausar" : "Tocar")
        }
        at.onclick = function() {
            fe = !fe,
            fe && [h, H ? B : null].forEach(function(u) {
                u && u.action && (u.action.paused = !1)
            }),
            nt()
        }
        ,
        Re.oninput = function() {
            h.action && (fe = !1,
            nt(),
            h.action.time = Math.min(+this.value / (I.anims[h.curAnim].fps || 30), Math.max(0, h.action.getClip().duration - 1e-6)),
            h.mixer.update(0),
            h.updateFace(),
            H && B.action && (B.action.time = Math.min(h.action.time, Math.max(0, B.action.getClip().duration - 1e-6)),
            B.mixer.update(0),
            B.updateFace()),
            je(),
            h.updateShadow(),
            H && B.updateShadow(),
            Je())
        }
        ,
        ot = I.anims.map(function(u, b) {
            return {
                a: u,
                i: b
            }
        }).filter(function(u) {
            return /^(mood_|pose_stand|pose_contra)/.test(u.a.name) || u.a.name === "standBreathe"
        }).map(function(u) {
            return u.i
        }),
        J(Me() >= 0 ? Me() : Math.max(0, ae("standBreathe")), !1)
    }
    function Gt(e, t) {
        var a = t.tex || {}
          , r = t.colors || {};
        Object.keys(y.materials).forEach(function(n) {
            y.materials[n].layers.forEach(function(i) {
                var s = a[i.name] || $e[i.name]
                  , c = i.tex.indexOf(s);
                a[i.name] && c < 0 && (c = i.tex.indexOf($e[i.name])),
                e.layerState[n][i.name] = {
                    tex: c < 0 ? 0 : c,
                    color: r[i.name] || It[i.name] || "#ffffff"
                }
            }),
            e.refreshMaterial(n)
        });
        function o(n, i) {
            return !!i && W.categories.some(function(s) {
                return s.items.some(function(c) {
                    return c.visGroup === n && c.name === i
                })
            })
        }
        e.selection = {
            HeadTop: o("HeadTop", t.hair) ? t.hair : "Hair_Simple_PartSide",
            Skrt: o("Skrt", t.skirt) ? t.skirt : ""
        },
        o("Ears", t.ears) && (e.selection.Ears = t.ears),
        e.applyLook()
    }
    var pe = null
      , ht = null
      , pt = null
      , gt = null
      , vt = {};
    function cn(e) {
        if (vt[e])
            return vt[e];
        var t = 96
          , a = 128;
        pe || (pe = new Y({}),
        N.remove(pe.group),
        ht = new THREE.Scene,
        ht.background = new THREE.Color(16777215),
        ht.add(pe.group),
        pe.play(Math.max(0, ae("standBreathe")), !1),
        pe.mixer.update(0),
        pe.contactShadow.visible = !1,
        pt = new THREE.OrthographicCamera(-66,66,88,-88,1,2e3),
        pt.position.set(0, 72, 600),
        pt.lookAt(0, 72, 0),
        gt = new THREE.WebGLRenderTarget(t,a),
        gt.texture.encoding = THREE.sRGBEncoding),
        Gt(pe, BuddyPresets[e]),
        pe.faceFrame = null,
        pe.updateFace();
        var r = P.getRenderTarget();
        P.setRenderTarget(gt),
        P.render(ht, pt);
        var o = new Uint8Array(t * a * 4);
        P.readRenderTargetPixels(gt, 0, 0, t, a, o),
        P.setRenderTarget(r);
        var n = E("canvas");
        n.width = t,
        n.height = a;
        for (var i = n.getContext("2d"), s = i.createImageData(t, a), c = 0; c < a; c++)
            s.data.set(o.subarray((a - 1 - c) * t * 4, (a - c) * t * 4), c * t * 4);
        return i.putImageData(s, 0, 0),
        vt[e] = n.toDataURL("image/png"),
        vt[e]
    }
    function ln(e) {
        var t = 12
          , a = 0
          , r = -1
          , o = document.getElementById("preset-grid")
          , n = Math.max(1, Math.ceil(BuddyPresets.length / t))
          , i = {
            create: document.getElementById("look-mode-create"),
            pick: document.getElementById("look-mode-pick"),
            mine: document.getElementById("look-mode-mine")
        };
        function s(l) {
            Object.keys(i).forEach(function(f) {
                i[f].setAttribute("aria-selected", String(f === l)),
                document.getElementById("look-" + f).hidden = f !== l
            }),
            ke(),
            l === "pick" ? c() : l === "create" && e()
        }
        Object.keys(i).forEach(function(l) {
            i[l].onclick = function() {
                s(l)
            }
        });
        function c() {
            o.replaceChildren();
            var l = ++c.request;
            BuddyPresets.slice(a * t, (a + 1) * t).forEach(function(f, d) {
                var m = a * t + d
                  , p = E("button", "preset");
                p.type = "button",
                p.title = f.name,
                p.setAttribute("aria-pressed", String(m === r));
                var g = E("img");
                g.alt = "",
                p.appendChild(g),
                p.appendChild(E("span", null, f.name)),
                p.onclick = function() {
                    ue(),
                    k.remember(),
                    Gt(h, f),
                    h.updateFace(),
                    k.remember(),
                    r = m,
                    Array.from(o.children).forEach(function(v) {
                        v.setAttribute("aria-pressed", String(v === p))
                    }),
                    document.getElementById("look-status").textContent = R("visualAplicado", {
                        x: Z(f.name)
                    })
                }
                ,
                o.appendChild(p),
                setTimeout(function() {
                    l === c.request && (g.src = cn(m))
                }, d * 16)
            }),
            document.getElementById("preset-page").textContent = R("pagina", {
                p: a + 1,
                t: n
            }),
            document.getElementById("preset-prev").disabled = a <= 0,
            document.getElementById("preset-next").disabled = a >= n - 1
        }
        c.request = 0,
        document.getElementById("preset-prev").onclick = function() {
            a > 0 && (a--,
            c())
        }
        ,
        document.getElementById("preset-next").onclick = function() {
            a < n - 1 && (a++,
            c())
        }
    }
    function dn(e, t) {
        var a = e.getContext("2d");
        a.fillStyle = "#eef1f7",
        a.fillRect(0, 0, e.width, e.height);
        var r = y.materials.Head
          , o = e.width / (r.w * 20) * 1.9;
        a.setTransform(o, 0, 0, o, -r.w * 20 * o * .24, -r.h * 20 * o * .28),
        ["Head", "Eyes", "Mouth"].forEach(function(n) {
            var i = r.layers.filter(function(d) {
                return d.name === n
            })[0];
            if (i) {
                var s = t && t.layers.Head[n]
                  , c = B.layerState.Head[n]
                  , l = s ? s.symbol : i.tex[c.tex || 0]
                  , f = y.frames && y.frames[l];
                Te(a, f ? f[0] : l, i.pal ? s ? s.color : c.color : null)
            }
        }),
        a.setTransform(1, 0, 0, 1, 0, 0)
    }
    function Me() {
        var e = K ? U && U.mood : k.settings.humor;
        return e ? ae(e) : -1
    }
    var Ba = null;
    function Oe(e) {
        k.settings.humor = e || null,
        k.persist(),
        Oe.mark && Oe.mark(),
        k.settings.life !== !1 && !k.settings.reduced && !H && (ee = !0,
        re("t-idle", !0)),
        !(!x || K) && (x.mood = k.settings.humor,
        clearTimeout(Ba),
        Ba = setTimeout(function() {
            x.save(BuddyStudio.snapshot(h, y)).catch(function(t) {
                ye(t.message, !0)
            })
        }, 600))
    }
    function Nt() {
        ee = !1,
        re("t-idle", !1),
        clearTimeout(na),
        na = setTimeout(function() {
            !H && !k.settings.reduced && k.settings.life !== !1 && (ee = !0,
            re("t-idle", !0))
        }, 3e4)
    }
    var Ca = null;
    function ye(e, t) {
        var a = document.getElementById("bp-toast");
        a.textContent = e,
        a.classList.toggle("erro", !!t),
        a.hidden = !1,
        clearTimeout(Ca),
        Ca = setTimeout(function() {
            a.hidden = !0
        }, t ? 5e3 : 3500)
    }
    var un = 15e3
      , yt = {}
      , jt = null;
    function Ie(e) {
        return e && yt[e] ? Math.max(0, Math.ceil((yt[e] - Date.now()) / 1e3)) : 0
    }
    function xa(e) {
        yt[e] = Date.now() + un,
        clearInterval(jt),
        jt = setInterval(function() {
            Se(),
            K && Et(),
            Object.keys(yt).some(function(t) {
                return Ie(t) > 0
            }) || clearInterval(jt)
        }, 1e3)
    }
    function qt(e, t, a) {
        if (ie.frasePoke)
            return ie.frasePoke(e, t, a, V[e] || e);
        var r = vn[e] || "mandou " + (V[e] || e).toLowerCase() + " para";
        return t ? "Você " + r + " " + a : a + " " + r + " você"
    }
    function Ta(e, t) {
        return R("pokeEnviado", {
            frase: qt(e, !0, t)
        })
    }
    function Ut(e, t) {
        var a = document.getElementById(e);
        a.onclick = function() {
            var r = a.getAttribute("aria-pressed") !== "true";
            a.setAttribute("aria-pressed", String(r)),
            t(r)
        }
    }
    function re(e, t) {
        document.getElementById(e).setAttribute("aria-pressed", String(t))
    }
    var x = null
      , Fe = !1
      , _ = {
        id: "local",
        name: Z("Buddy de teste")
    }
      , ge = []
      , Ee = []
      , Ze = ""
      , oe = 0
      , De = 8
      , Ma = null
      , Vt = 0
      , ze = null
      , et = null
      , tt = null
      , Ge = null
      , Wt = !0
      , Ia = null;
    function Ae(e) {
        var t = BuddySocial.appearance(e)
          , a = {}
          , r = {};
        return Object.keys(t.selection).forEach(function(o) {
            var n = t.selection[o]
              , i = W.categories.some(function(s) {
                return s.items.some(function(c) {
                    return c.visGroup === o && c.name === n
                })
            });
            i && (a[o] = n)
        }),
        a.HeadTop || (a.HeadTop = "Hair_Simple_PartSide"),
        "Skrt" in a || (a.Skrt = ""),
        Object.keys(y.materials).forEach(function(o) {
            r[o] = {},
            y.materials[o].layers.forEach(function(n) {
                var i = t.layers[o] && t.layers[o][n.name]
                  , s = n.tex.indexOf($e[n.name]) >= 0 ? $e[n.name] : n.tex[0];
                r[o][n.name] = {
                    symbol: i && n.tex.indexOf(i.symbol) >= 0 ? i.symbol : s,
                    color: i ? i.color : It[n.name] || "#ffffff"
                }
            })
        }),
        t.selection = a,
        t.layers = r,
        t
    }
    function de(e) {
        var t = Ae(e || et);
        BuddyStudio.applySnapshot(t, B, y, W),
        B.updateFace()
    }
    function Pe() {
        ze || (ze = BuddyStudio.snapshot(B, y)),
        et || (et = ze);
        var e = document.getElementById("friends");
        e.replaceChildren();
        var t = x ? ge : [{
            id: "local",
            name: Z("Buddy de teste"),
            appearance: ze
        }];
        if (t.forEach(function(r) {
            var o = E("button", "friend");
            if (o.type = "button",
            o.setAttribute("aria-pressed", String(_ && _.id === r.id)),
            x) {
                var n = E("img", "friend-photo");
                n.alt = "",
                n.loading = "lazy",
                n.referrerPolicy = "no-referrer",
                n.src = r.photo || "/silhueta.png",
                n.onerror = function() {
                    n.onerror = null,
                    n.src = "/silhueta.png"
                }
                ,
                o.appendChild(n)
            } else {
                var i = E("canvas");
                i.width = i.height = 68,
                dn(i, r.appearance || et),
                o.appendChild(i)
            }
            var s = E("b", null, r.name);
            s.setAttribute("translate", "no"),
            o.appendChild(s),
            x ? x.presence[r.id] && o.appendChild(E("small", null, "No BuddyPoke agora")) : o.appendChild(E("small", null, "Teste local")),
            o.onclick = function() {
                ue(),
                _ = r,
                de(r.appearance),
                Array.from(e.querySelectorAll(".friend")).forEach(function(c) {
                    c.setAttribute("aria-pressed", String(c === o))
                }),
                Se(),
                kt()
            }
            ,
            e.appendChild(o)
        }),
        !x) {
            var a = E("select");
            a.id = "friend-look",
            a.setAttribute("aria-label", "Visual do segundo Buddy"),
            a.add(new Option("Visual de teste","")),
            k.data.looks.forEach(function(r, o) {
                var n = new Option(r.name,String(o));
                n.setAttribute("translate", "no"),
                a.add(n)
            }),
            a.onchange = function() {
                ue(),
                ze = a.value === "" ? et : k.data.looks[+a.value].look,
                de(ze)
            }
            ,
            e.appendChild(a)
        }
    }
    var Ne = null
      , U = null;
    function Et() {
        var e = document.getElementById("visit-send");
        if (U) {
            var t = Ie(U.id);
            e.textContent = t ? t + " s" : "Enviar",
            e.disabled = t > 0 || H
        }
    }
    async function fn(e) {
        var t = document.getElementById("visit-bar")
          , a = document.getElementById("visit-status")
          , r = document.getElementById("visit-name");
        if (t.hidden = !1,
        !e || e.error) {
            a.textContent = e && e.error ? e.error.message : "Entre no okut para ver.";
            return
        }
        var o = e.client;
        x = o,
        Fe = !0;
        var n = BuddyStudio.snapshot(h, y), i = o.user.appearance ? Ae(o.user.appearance) : n, s, c = await Ua;
        if (c && c.error) {
            a.textContent = c.error.message;
            return
        }
        try {
            s = c && c.visit ? c.visit : await o.visit(K)
        } catch (d) {
            a.textContent = d.message;
            return
        }
        U = s.peer;
        var l = U.appearance ? Ae(U.appearance) : n;
        if (Ne = function() {
            BuddyStudio.applySnapshot(l, h, y, W),
            h.updateFace(),
            Et()
        }
        ,
        Ne(),
        ee = !k.settings.reduced,
        Me() >= 0 && J(Me(), !0),
        r.setAttribute("translate", "no"),
        r.textContent = s.self ? Z("Seu BuddyPoke") : R("buddyDe", {
            n: U.name
        }),
        s.self) {
            a.textContent = "É assim que seus amigos veem seu Buddy.";
            return
        }
        if (!s.friend) {
            a.textContent = R("soAmigos", {
                n: U.name
            });
            return
        }
        a.textContent = R("mandeAcao", {
            n: U.name
        });
        var f = document.getElementById("visit-act");
        Ue.interactions.map(function(d) {
            return d.clips[0].replace(/1$/, "")
        }).filter(function(d) {
            return o.supports(d)
        }).sort(function(d, m) {
            return (V[d] || d).localeCompare(V[m] || m, "pt")
        }).forEach(function(d) {
            f.add(new Option(V[d] || d,d))
        }),
        f.value = "hug",
        document.getElementById("visit-controls").hidden = !1,
        Et(),
        document.getElementById("poke-repeat").checked = !1,
        document.getElementById("visit-send").onclick = async function() {
            var d = f.value
              , m = this;
            if (Ie(U.id)) {
                ye(R("espereOutro", {
                    s: Ie(U.id)
                }), !0);
                return
            }
            m.disabled = !0,
            m.textContent = "…";
            try {
                await o.send(U.id, d, i),
                xa(U.id),
                ye("💌 " + Ta(d, U.name)),
                BuddyStudio.applySnapshot(i, h, y, W),
                h.updateFace(),
                de(l),
                we(d)
            } catch (p) {
                ye(p.message, !0)
            } finally {
                Et()
            }
        }
    }
    async function Aa(e) {
        if (K)
            return fn(e);
        var t = document.getElementById("social-status");
        if (!BuddySocial.embedded) {
            t.textContent = "Teste local. A lista de amigos reais aparece quando conectado ao okut.";
            return
        }
        if (Fe = !0,
        document.getElementById("poke-send").disabled = !0,
        !e || e.error) {
            t.textContent = e && e.error ? e.error.message : "Não foi possível abrir sua conta.";
            return
        }
        var a = e.client;
        try {
            var r = {
                user: a.user,
                friends: a.friends
            };
            if (r.user.appearance && (r.user.appearance = Ae(r.user.appearance)),
            r.friends.forEach(function(n) {
                try {
                    n.appearance && (n.appearance = Ae(n.appearance))
                } catch {
                    n.appearance = null
                }
            }),
            x = a,
            ge = r.friends,
            tt = r.user.appearance,
            hn(),
            tt && BuddyStudio.applySnapshot(tt, h, y, W),
            h.updateFace(),
            Ot(),
            k.remember(),
            Me() >= 0 && !qe && J(Me(), !0),
            a.mood = k.settings.humor,
            tt)
                k.markSaved(k.data.current);
            else {
                var o = k.data.current;
                a.save(o).then(function() {
                    tt = o,
                    k.markSaved(o),
                    k.remember()
                }).catch(function(n) {
                    document.getElementById("look-status").textContent = n.message
                })
            }
            _ = ge.find(function(n) {
                return !!n.appearance
            }) || ge[0] || null,
            _ && de(_.appearance),
            Pe(),
            Se(),
            Pa(),
            Kt && !qe && await mn(Kt),
            window.addEventListener("buddypoke:presence", Pe),
            window.addEventListener("buddypoke:poke", function() {
                var n = {};
                Ee.forEach(function(i) {
                    n[i.id] = !0
                }),
                St().then(function() {
                    var i = Ee.find(function(s) {
                        return !n[s.id] && x && s.actor.id !== x.user.id
                    });
                    ye("💌 " + (i ? qt(i.action, !1, i.actor.name) + "!" : Z("Novo poke! Veja em “Suas mensagens”.")))
                })
            }),
            await St()
        } catch (n) {
            a.dispose(),
            x = null,
            t.textContent = n.message,
            document.getElementById("poke-send").disabled = !0
        }
    }
    async function mn(e) {
        var t;
        try {
            t = await x.visit(e)
        } catch {
            return
        }
        if (!(!t || t.self)) {
            if (document.getElementById("tab-poke").click(),
            t.friend) {
                var a = ge.find(function(o) {
                    return o.id === t.peer.id
                }) || t.peer;
                ge = [a].concat(ge.filter(function(o) {
                    return o.id !== a.id
                })),
                _ = a,
                Pe(),
                Se(),
                kt(),
                document.getElementById("social-status").textContent = R("mandeAcao", {
                    n: a.name
                });
                var r = document.querySelector('#friends .friend[aria-pressed="true"]');
                r && r.scrollIntoView({
                    block: "nearest"
                });
                return
            }
            _ = null,
            Pe(),
            Se(),
            de(t.peer.appearance),
            document.getElementById("social-status").textContent = R("soAmigos", {
                n: t.peer.name
            })
        }
    }
    function Pa() {
        var e = document.getElementById("social-status")
          , t = x ? x.friendsTotal : 0;
        t ? e.textContent = Ze ? R(t === 1 ? "amigoEncontrado" : "amigosEncontrados", {
            n: t
        }) : "Escolha um amigo." : e.textContent = Ze ? "Nenhum amigo com esse nome tem o BuddyPoke." : "Nenhum amigo seu instalou o BuddyPoke ainda. Chame seus amigos pelo okut.";
        var a = document.getElementById("friend-pager");
        a.hidden = t <= De,
        document.getElementById("friend-search").hidden = !t && !Ze,
        document.getElementById("friend-prev").disabled = oe <= 0,
        document.getElementById("friend-next").disabled = oe + De >= t,
        document.getElementById("friend-count").textContent = t ? R("faixaAmigos", {
            a: oe + 1,
            b: Math.min(t, oe + ge.length),
            t
        }) : ""
    }
    async function bt() {
        if (x) {
            var e = ++Vt;
            try {
                var t = await x.searchFriends(Ze, oe);
                if (e !== Vt)
                    return;
                if (!t.friends.length && oe > 0)
                    return oe = Math.max(0, oe - (t.limit || De)),
                    bt();
                De = t.limit,
                ge = t.friends,
                ge.forEach(function(a) {
                    try {
                        a.appearance && (a.appearance = Ae(a.appearance))
                    } catch {
                        a.appearance = null
                    }
                }),
                Pe(),
                Pa()
            } catch (a) {
                e === Vt && (document.getElementById("social-status").textContent = a.message)
            }
        }
    }
    function hn() {
        var e = document.getElementById("friend-search");
        e.oninput = function() {
            clearTimeout(Ma),
            Ma = setTimeout(function() {
                Ze = e.value.trim(),
                oe = 0,
                bt()
            }, 350)
        }
        ,
        document.getElementById("friend-prev").onclick = function() {
            oe = Math.max(0, oe - De),
            bt()
        }
        ,
        document.getElementById("friend-next").onclick = function() {
            oe += De,
            bt()
        }
    }
    function kt() {
        if (_) {
            var e = document.getElementById("poke-act").value;
            de(_.appearance),
            we(e),
            document.getElementById("poke-msg").textContent = R("previa", {
                n: _.name,
                acao: V[e] || e
            })
        }
    }
    function Se() {
        var e = document.getElementById("poke-send")
          , t = document.getElementById("poke-act").value
          , a = _ && x ? Ie(_.id) : 0;
        e.textContent = a ? R("aguarde", {
            s: a
        }) : x ? x.supports(t) ? "Enviar poke" : "Experimentar no palco" : "Experimentar poke",
        e.disabled = !_ || Fe && !x || a > 0,
        document.getElementById("poke-msg").textContent = x && !x.supports(t) ? "Esta ação ainda não é recebida pelo site. A prévia acontece somente aqui." : ""
    }
    async function pn() {
        var e = document.getElementById("look-status");
        if (!x) {
            e.textContent = Fe ? "Salvo neste navegador. Entre na sua conta para salvar no site." : "Modificações salvas neste navegador.";
            return
        }
        var t = document.getElementById("look-apply");
        t.disabled = !0;
        try {
            var a = BuddyStudio.snapshot(h, y);
            await x.save(a),
            k.markSaved(a),
            e.textContent = "Modificações salvas na sua conta."
        } catch (r) {
            e.textContent = r.message
        } finally {
            t.disabled = !1
        }
    }
    var $t = null
      , gn = {
        idolize: "worship"
    }
      , vn = {
        hug: "deu um abraço em",
        bearHug: "deu um abraço de urso em",
        handshakeHug: "deu um aperto e abraço em",
        kiss: "deu um beijo em",
        kissCheek: "deu um beijo no rosto de",
        blowKiss: "mandou um beijo para",
        rubNoses: "esfregou o nariz com",
        holdHands: "deu as mãos para",
        handshake: "apertou a mão de",
        highTen: "bateu um toca aqui com",
        gimmeFive: "bateu na mão de",
        hipBump: "deu um esbarrão em",
        pattyCakes: "bateu palminhas com",
        tickle: "fez cócegas em",
        poke: "pokeou",
        punch: "deu um soco em",
        kick: "deu um chute em",
        slapFace: "deu um tapa na cara de",
        slapButt: "deu um tapa no bumbum de",
        mock: "zoou",
        gossip: "fofocou com",
        waveAt: "acenou para",
        celebrate: "comemorou com",
        idolize: "idolatrou",
        rose: "deu uma rosa para",
        jamA: "tocou guitarra para",
        jamB: "chamou para a banda",
        swordA: "duelou com"
    };
    function yn(e) {
        var t = new Date;
        t.setHours(0, 0, 0, 0);
        var a = new Date(e);
        a.setHours(0, 0, 0, 0);
        var r = Math.round((t - a) / 864e5)
          , o = a.toLocaleDateString(ie.LOCALE, {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
        return r === 0 ? [Z("Hoje"), o] : r === 1 ? [Z("Ontem"), o] : [a.toLocaleDateString(ie.LOCALE, {
            weekday: "long"
        }).replace(/^./, function(n) {
            return n.toUpperCase()
        }), o]
    }
    function Ra() {
        var e = document.getElementById("messages")
          , t = document.getElementById("message-reply");
        if (e.replaceChildren(),
        !x) {
            e.appendChild(E("p", "messages-empty", "Suas mensagens aparecem quando o BuddyPoke é aberto pelo okut.")),
            t.disabled = !0;
            return
        }
        if (!Ee.length) {
            var a = E("div", "messages-empty");
            a.appendChild(E("p", null, "Nenhuma mensagem ainda."));
            var r = E("button", "text-button", "Mande um poke para um amigo");
            r.type = "button",
            r.onclick = function() {
                document.getElementById("tab-poke").click()
            }
            ,
            a.appendChild(r),
            e.appendChild(a),
            t.disabled = !0;
            return
        }
        var o = "";
        Ee.forEach(function(n) {
            var i = yn(n.createdAt);
            if (i[0] !== o) {
                o = i[0];
                var s = E("div", "messages-day", i[0]);
                i[1] && s.appendChild(E("span", null, i[1])),
                e.appendChild(s)
            }
            var c = n.actor.id === x.user.id
              , l = c ? n.recipient : n.actor
              , f = V[n.action] || n.action
              , d = E("button", "message");
            d.type = "button",
            d.dataset.poke = n.id,
            d.setAttribute("aria-pressed", String($t === n.id));
            var m = E("img");
            m.alt = "",
            m.src = "icons/anim_" + (gn[n.action] || n.action) + ".png",
            m.onerror = function() {
                m.onerror = null,
                m.src = "icons/anim_poke.png"
            }
            ,
            d.appendChild(m);
            var p = E("span", null, qt(n.action, c, l.name));
            p.appendChild(E("small", null, new Date(n.createdAt).toLocaleTimeString(ie.LOCALE, {
                hour: "2-digit",
                minute: "2-digit"
            }))),
            d.appendChild(p),
            d.onclick = function() {
                $t = n.id,
                Array.from(e.querySelectorAll(".message")).forEach(function(g) {
                    g.setAttribute("aria-pressed", String(g === d))
                }),
                de(l.appearance),
                we(n.action, c),
                t.disabled = !1,
                t.onclick = function() {
                    _ = l,
                    document.getElementById("tab-poke").click(),
                    document.getElementById("poke-act").value = n.action,
                    Pe(),
                    Se(),
                    kt()
                }
            }
            ,
            e.appendChild(d)
        }),
        Ee.some(function(n) {
            return n.id === $t
        }) || (t.disabled = !0),
        En()
    }
    function En() {
        if (!(!qe || K)) {
            var e = document.querySelector('#messages .message[data-poke="' + qe + '"]');
            document.getElementById("tab-home").click(),
            qe = null,
            e && (e.click(),
            e.scrollIntoView({
                block: "nearest"
            }))
        }
    }
    async function St() {
        if (clearTimeout(Ia),
        !!x) {
            try {
                var e = await x.history();
                e = e.filter(function(a) {
                    try {
                        return a.actor.appearance = Ae(a.actor.appearance),
                        !0
                    } catch {
                        return !1
                    }
                });
                var t = {};
                Ee = e.concat(Ee).filter(function(a) {
                    return t[a.id] ? !1 : (t[a.id] = !0,
                    !0)
                }).sort(function(a, r) {
                    return Date.parse(r.createdAt) - Date.parse(a.createdAt)
                }).slice(0, 100),
                Ra()
            } catch (a) {
                if (document.getElementById("social-status").textContent = a.message,
                a.status === 401 || a.status === 403)
                    return
            }
            Ia = setTimeout(function() {
                if (!document.hidden) {
                    St();
                    return
                }
                document.addEventListener("visibilitychange", function a() {
                    document.hidden || (document.removeEventListener("visibilitychange", a),
                    St())
                })
            }, 12e4)
        }
    }
    async function bn() {
        if (_) {
            var e = document.getElementById("poke-act").value;
            if (!x) {
                Fe || we(e);
                return
            }
            if (!x.supports(e)) {
                de(_.appearance),
                we(e),
                document.getElementById("poke-msg").textContent = "Prévia local — esta ação ainda não é recebida pelo site.";
                return
            }
            if (Ie(_.id)) {
                ye(R("espereOutroPara", {
                    s: Ie(_.id),
                    n: _.name
                }), !0);
                return
            }
            var t = document.getElementById("poke-send")
              , a = _;
            t.disabled = !0,
            t.textContent = "Enviando…";
            try {
                var r = await x.send(a.id, e, BuddyStudio.snapshot(h, y));
                de(r.recipient.appearance),
                Ee = [r].concat(Ee.filter(function(o) {
                    return o.id !== r.id
                })).slice(0, 100),
                Ra(),
                we(e),
                xa(a.id),
                ye("💌 " + Ta(e, r.recipient.name)),
                document.getElementById("poke-msg").textContent = ""
            } catch (o) {
                ye(o.message, !0)
            } finally {
                Se()
            }
        }
    }
    function je() {
        H && [h, B].forEach(function(e, t) {
            var a = Ue.actors[Wt ? t : 1 - t];
            e.group.position.fromArray(a.position),
            e.group.quaternion.fromArray(a.quaternion),
            e.group.updateMatrixWorld(!0)
        })
    }
    function we(e, t) {
        var a = Ue.interactions.find(function(c) {
            return c.clips[0] === e + "1"
        });
        if (a) {
            var r = t !== !1
              , o = ae(a.clips[r ? 0 : 1])
              , n = ae(a.clips[r ? 1 : 0]);
            if (!(o < 0 || n < 0)) {
                Wt = r,
                Ge = e,
                H = !0,
                ee = !1,
                re("t-idle", !1),
                B.group.visible = !0,
                te = null,
                je(),
                We.set(0, 78, 0),
                j = 355,
                ce = 0,
                X = .025,
                xe = !1,
                re("t-spin", !1),
                J(o, !1),
                B.play(n, !1);
                var i = document.getElementById("poke-repeat").checked;
                [h, B].forEach(function(c) {
                    c.action.setLoop(i ? THREE.LoopRepeat : THREE.LoopOnce, i ? 1 / 0 : 1),
                    c.action.clampWhenFinished = !i
                }),
                h.mixer.update(0),
                B.mixer.update(0),
                je(),
                fe || document.getElementById("play").click(),
                document.getElementById("poke-msg").textContent = R("voceE", {
                    n: _ ? _.name : R("seuAmigo"),
                    acao: V[e] || e
                });
                var s = document.getElementById("pair-caption");
                s.textContent = V[e] || e,
                s.hidden = !1
            }
        }
    }
    function kn() {
        var e = 0;
        addEventListener("message", function(t) {
            var a = t.data;
            if (t.source !== parent || t.origin !== location.origin || !a || a.channel !== "buddypoke:v1" || a.type !== "tocarPoke")
                return;
            var r = String(a.par || "");
            if (!/^[A-Za-z]{2,20}$/.test(r) || !Ue.interactions.some(function(l) {
                return l.clips[0] === r + "1"
            }))
                return;
            var o = null;
            try {
                o = a.amigo && typeof a.amigo == "object" ? BuddySocial.unpack(a.amigo) : null
            } catch {
                o = null
            }
            var n = a.ator !== !1;
            function i() {
                ue(),
                Ne && Ne();
                try {
                    de(o)
                } catch {
                    de(null)
                }
                var l = document.getElementById("poke-repeat");
                l && (l.checked = !1),
                we(r, n)
            }
            clearTimeout(e),
            i();
            var s = h.action && h.action.getClip ? h.action.getClip().duration : 0
              , c = Date.now() + Math.min(12e3, Math.max(4500, (s || 0) * 1e3 + 300));
            (function l() {
                e = setTimeout(function() {
                    if (Date.now() >= c) {
                        Ge === r && ue();
                        return
                    }
                    Ge !== r && i(),
                    l()
                }, 200)
            }
            )()
        });
        try {
            parent.postMessage({
                channel: "buddypoke:v1",
                type: "pokePronto"
            }, location.origin)
        } catch {}
    }
    function ue() {
        H && (H = !1,
        B.group.visible = !1,
        h.group.position.set(0, 0, 0),
        h.group.rotation.y = 0,
        j = 315,
        ce = 0,
        Ge = null,
        document.getElementById("pair-caption").hidden = !0,
        document.getElementById("poke-msg").textContent = "",
        J(Math.max(0, ae("standBreathe")), !0),
        !k.settings.reduced && k.settings.life !== !1 && (ee = !0,
        re("t-idle", !0)),
        K && Ne && Ne())
    }
    function Sn() {
        var e = k.settings.captions || {};
        k.settings.captions = {
            top: typeof e.top == "string" ? e.top.slice(0, 100) : "",
            bottom: typeof e.bottom == "string" ? e.bottom.slice(0, 100) : "",
            color: /^#[0-9a-f]{6}$/i.test(e.color || "") ? e.color : "#315b8e"
        };
        var t = document.querySelector(".book-controls");
        ["top", "bottom"].forEach(function(n) {
            var i = E("label", null, n === "top" ? "Texto acima (opcional)" : "Texto abaixo (opcional)")
              , s = E("input");
            s.type = "text",
            s.maxLength = 100,
            s.id = "caption-" + n,
            s.value = k.settings.captions[n],
            i.htmlFor = s.id,
            t.append(i, s);
            var c = E("div", "capture-caption caption-" + n);
            c.textContent = s.value,
            G.append(c),
            s.oninput = function() {
                k.settings.captions[n] = s.value,
                c.textContent = s.value,
                k.persist()
            }
        });
        var a = E("label", null, "Cor do texto")
          , r = E("input");
        r.type = "color",
        r.id = "caption-color",
        r.value = k.settings.captions.color,
        a.htmlFor = r.id,
        t.append(a, r);
        function o() {
            G.querySelectorAll(".capture-caption").forEach(function(n) {
                n.style.color = r.value
            })
        }
        r.oninput = function() {
            k.settings.captions.color = r.value,
            o(),
            k.persist()
        }
        ,
        o()
    }
    function La(e, t, a) {
        var r = k.settings.captions || {}
          , o = Math.max(12, t * .036)
          , n = o * 1.16;
        e.save(),
        e.font = "bold " + o + "px Tahoma, sans-serif",
        e.textAlign = "center",
        e.textBaseline = "top",
        e.fillStyle = r.color || "#315b8e",
        e.shadowColor = "rgba(255,255,255,.9)",
        e.shadowBlur = 2,
        ["top", "bottom"].forEach(function(i) {
            var s = (r[i] || "").slice(0, 100)
              , c = []
              , l = "";
            Array.from(s).forEach(function(d) {
                e.measureText(l + d).width > t * .9 && l && (c.push(l),
                l = ""),
                l += d
            }),
            l && c.push(l);
            var f = i === "top" ? a * .025 : a * .975 - c.length * n;
            c.forEach(function(d, m) {
                e.fillText(d, t / 2, f + m * n)
            })
        }),
        e.restore()
    }
    function wn() {
        k.connect({
            toast: ye,
            refreshLook: Ot,
            avatar: h,
            textures: y,
            catalog: W,
            scene: N,
            renderer: P,
            resize: dt,
            resetFx: Je,
            drawBackground: function(e, t) {
                var a = e.getContext("2d")
                  , r = k.flashBackground;
                a.setTransform(e.width / (r.w * 20), 0, 0, e.height / (r.h * 20), 0, 0),
                r.layers.forEach(function(o) {
                    if (!/Color$/.test(o.name)) {
                        var n = t[o.name] || {}
                          , i = o.tex.indexOf(n.symbol) >= 0 ? n.symbol : o.tex[0]
                          , s = /^#[0-9a-f]{6}$/i.test(n.color || "") ? n.color : o.name === "Solid" ? "#ffffff" : "#91b5dc";
                        Te(a, i, o.pal ? s : null)
                    }
                })
            },
            motion: function(e) {
                e && (xe = !1,
                ee = !1,
                re("t-spin", !1),
                re("t-idle", !1))
            },
            resetCamera: function() {
                xe = !1,
                re("t-spin", !1),
                te = {
                    yaw: 0,
                    pitch: .025,
                    dist: H ? 355 : 315
                }
            },
            cameraKey: function(e) {
                var t = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "r", "R"].indexOf(e) >= 0;
                return !t || be ? !1 : (xe = !1,
                re("t-spin", !1),
                te = null,
                e === "ArrowLeft" && (ce -= .12),
                e === "ArrowRight" && (ce += .12),
                e === "ArrowUp" && (X = Math.min(1.1, X + .1)),
                e === "ArrowDown" && (X = Math.max(-.9, X - .1)),
                (e === "+" || e === "=") && (j = Math.max(120, j * .9)),
                e === "-" && (j = Math.min(900, j * 1.1)),
                e.toLowerCase() === "r" && document.getElementById("t-camera").click(),
                !0)
            }
        })
    }
    function Bn() {
        var e = new Map
          , t = 0;
        function a() {
            var r = Array.from(e.values());
            return Math.hypot(r[0].x - r[1].x, r[0].y - r[1].y)
        }
        G.addEventListener("pointerdown", function(r) {
            r.target.closest(".stagetools") || be || (e.set(r.pointerId, {
                x: r.clientX,
                y: r.clientY
            }),
            G.classList.add("dragging"),
            G.setPointerCapture(r.pointerId),
            te = null,
            e.size === 2 && (t = a()))
        }),
        G.addEventListener("pointermove", function(r) {
            var o = e.get(r.pointerId);
            if (!(!o || be)) {
                if (e.set(r.pointerId, {
                    x: r.clientX,
                    y: r.clientY
                }),
                e.size === 2) {
                    var n = a();
                    t && n && (j = Math.max(120, Math.min(900, j * t / n))),
                    t = n
                } else
                    ce -= (r.clientX - o.x) * .008,
                    X += (r.clientY - o.y) * .006,
                    X = Math.max(-.9, Math.min(1.1, X));
                xe = !1,
                re("t-spin", !1)
            }
        }),
        ["pointerup", "pointercancel", "lostpointercapture"].forEach(function(r) {
            G.addEventListener(r, function(o) {
                e.delete(o.pointerId),
                t = 0,
                e.size || G.classList.remove("dragging")
            })
        }),
        G.addEventListener("wheel", function(r) {
            r.preventDefault(),
            !be && (te = null,
            j = Math.max(120, Math.min(900, j * (1 + Math.sign(r.deltaY) * .09))))
        }, {
            passive: !1
        })
    }
    var wt = 0;
    function Cn(e) {
        if (h.action && (h.mixer.update(e),
        h.updateFace()),
        H && B.action && (B.mixer.update(e),
        B.updateFace()),
        H && [h, B].every(function(r) {
            return r.action && r.action.loop === THREE.LoopOnce && r.action.paused && r.action.time >= r.action.getClip().duration
        }) && (ue(),
        document.getElementById("poke-msg").textContent = "Interação concluída. Você pode experimentar novamente."),
        ee && !H && ot.length) {
            wt += e;
            var t = Ve[h.curAnim] ? Ve[h.curAnim].duration : 5;
            if (wt > Math.max(t, 3.5)) {
                var a = Me();
                wt = 0,
                J(a >= 0 ? a : ot[Math.floor(Math.random() * ot.length)], !0)
            }
        }
        ga(e)
    }
    var Ha = !0;
    typeof IntersectionObserver == "function" && new IntersectionObserver(function(e) {
        Ha = e[e.length - 1].isIntersecting
    }
    ,{
        threshold: 0
    }).observe(G);
    function _a() {
        requestAnimationFrame(_a);
        var e = Math.min(aa.getDelta(), .1);
        if (!(be || document.hidden || !Ha)) {
            if (fe && Cn(e),
            xe && fe && !k.settings.reduced && (ce += e * .3),
            te) {
                var t = k.settings.reduced ? 1 : 1 - Math.exp(-e * 9);
                ce += (te.yaw - ce) * t,
                X += (te.pitch - X) * t,
                j += (te.dist - j) * t,
                Math.abs(j - te.dist) < .1 && Math.abs(ce - te.yaw) < .001 && (te = null)
            }
            if (se.position.set(We.x + Math.sin(ce) * Math.cos(X) * j, We.y + Math.sin(X) * j, We.z + Math.cos(ce) * Math.cos(X) * j),
            se.lookAt(We),
            He.visible && He.update(),
            P.render(N, se),
            h.action && h.curAnim !== null) {
                var a = I.anims[h.curAnim]
                  , r = Math.round(h.action.time * (a.fps || 30));
                document.getElementById("t-frame").textContent = r,
                fe && (document.getElementById("scrub").value = Math.min(r, a.frames - 1))
            }
        }
    }
}
)();
