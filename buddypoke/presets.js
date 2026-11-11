(function() {
    "use strict";
    const t = "#1b1d22";
    window.BuddyPresets = [{
        name: "Emo",
        hair: "Hair_Simple_EmoMop",
        tex: {
            Eyes: "Eyes_Goth",
            ShrtLength: "Shrt_TeeLong",
            ShrtLayer1: "Shrt_Stripe_1",
            ShrtLayer2: "Shrt_Logo_Skull",
            PantLength: "Pant_Low_Long",
            Belt: "Belt_Low",
            Shoe: "Shoe_Reg",
            ShoeRegLaces: "Shoe_Reg_Laces_Thin"
        },
        colors: {
            Hair: "#1c1410",
            Eyes: "#40454d",
            ShrtLength: t,
            ShrtLayer1: "#e8476b",
            ShrtLayer2: "#ffffff",
            PantLength: t,
            Belt: "#111111",
            Shoe: t,
            ShoeRegLaces: "#e8476b"
        }
    }, {
        name: "Punk",
        hair: "Hair_Simple_Mohawk",
        tex: {
            ShrtLength: "Shrt_Tank",
            ShrtLayer2: "Shrt_Logo_Anarchy",
            PantLength: "Pant_Low_Long",
            PantPattern: "Pant_Stripe_2",
            Shoe: "Shoe_Boot",
            ShoeBootLaces: "Shoe_Boot_Buckle_1",
            Glve: "Glve_Fngr",
            Belt: "Belt_X"
        },
        colors: {
            Hair: "#8d1f14",
            ShrtLength: t,
            ShrtLayer2: "#c0392b",
            PantLength: "#2b2b2b",
            PantPattern: "#c0392b",
            Shoe: t,
            Glve: t,
            Belt: "#3a3f4a"
        }
    }, {
        name: "Executivo",
        hair: "Hair_Simple_SlickBack",
        tex: {
            ShrtLength: "Shrt_TeeLong",
            ShrtLayer1: "Shrt_Tie_1",
            ShrtLayer2: "Shrt_SportsCoat",
            PantLength: "Pant_High_Long",
            Belt: "Belt_Reg",
            Shoe: "Shoe_Reg"
        },
        colors: {
            Hair: "#1c1410",
            ShrtLength: "#ffffff",
            ShrtLayer1: "#c0392b",
            ShrtLayer2: "#2b3138",
            PantLength: "#2b3138",
            Belt: t,
            Shoe: t
        }
    }, {
        name: "Super-herói",
        hair: "Hair_Simple_FlatTop",
        tex: {
            ShrtLength: "Shrt_TeeLong",
            ShrtLayer2: "Shrt_Logo_Star",
            PantLength: "Pant_High_Long",
            PantPattern: "Pant_Hero",
            Shoe: "Shoe_Boot",
            Glve: "Glve_Med",
            Belt: "Belt_Reg"
        },
        colors: {
            Hair: "#1c1410",
            ShrtLength: "#2f5fb5",
            ShrtLayer2: "#ffffff",
            PantLength: "#2f5fb5",
            PantPattern: "#c0392b",
            Shoe: "#c0392b",
            Glve: "#c0392b",
            Belt: "#f5c542"
        }
    }, {
        name: "Gótica",
        hair: "Hair_Simple_PartMidOilyLong",
        skirt: "Skrt",
        tex: {
            Eyes: "Eyes_Goth",
            Mouth: "Mouth_Vamp",
            ShrtLength: "Shrt_DrShoulderLong",
            ShrtLayer2: "Shrt_Lace_1",
            SkrtPattern2: "Skrt_Slip_1",
            PantLength: "Pant_Low_Panties",
            SockLength: "Sock_Long",
            SockPattern: "Sock_Stripe_1",
            Shoe: "Shoe_Boot"
        },
        colors: {
            Hair: t,
            Eyes: "#8e6fb0",
            ShrtLength: t,
            ShrtLayer2: "#8e6fb0",
            Skrt: t,
            SkrtPattern2: "#8e6fb0",
            PantLength: t,
            SockLength: t,
            SockPattern: "#8e6fb0",
            Shoe: t
        }
    }, {
        name: "Esportista",
        hair: "Hair_Simple_Spike",
        tex: {
            ShrtLength: "Shrt_Tee",
            ShrtLayer1: "Shrt_Sport_2",
            ShrtLayer2: "Shrt_Blank",
            PantLength: "Pant_High_Shorts",
            PantPattern: "Pant_Sport_1",
            SockLength: "Sock_Med",
            SockPattern: "Sock_Sport_1",
            Shoe: "Shoe_Reg",
            ShoeRegDesign: "Shoe_Reg_Sport_1"
        },
        colors: {
            Hair: "#7a4a24",
            ShrtLength: "#ffffff",
            ShrtLayer1: "#2f5fb5",
            PantLength: "#2f5fb5",
            PantPattern: "#ffffff",
            SockLength: "#ffffff",
            SockPattern: "#2f5fb5",
            Shoe: "#ffffff",
            ShoeRegDesign: "#2f5fb5"
        }
    }, {
        name: "Nerd",
        hair: "Hair_Simple_RiceBowl",
        tex: {
            Glas: "Glas_1",
            ShrtLength: "Shrt_TeeLong",
            ShrtLayer1: "Shrt_Argyle_1",
            ShrtLayer2: "Shrt_Blank",
            PantLength: "Pant_High_Long",
            Belt: "Belt_Reg",
            Shoe: "Shoe_Reg"
        },
        colors: {
            Hair: "#4a2f22",
            Glas: t,
            ShrtLength: "#f2e6c9",
            ShrtLayer1: "#2f5fb5",
            PantLength: "#7a6a4f",
            Belt: "#4a3527",
            Shoe: "#4a3527"
        }
    }, {
        name: "Surfista",
        hair: "Hair_Simple_ScruffySide",
        tex: {
            ShrtLength: "Shrt_Tank",
            ShrtLayer2: "Shrt_Logo_Flower_1",
            PantLength: "Pant_Low_Shorts",
            PantPattern: "Pant_Stripe_1",
            Shoe: "Shoe_FlipFlop"
        },
        colors: {
            Head: "#d99f6c",
            Skin: "#d99f6c",
            Hair: "#d9a441",
            ShrtLength: "#f5c542",
            ShrtLayer2: "#e8622a",
            PantLength: "#2f8fb0",
            PantPattern: "#ffffff",
            Shoe: "#e8622a"
        }
    }, {
        name: "Roqueiro",
        hair: "Hair_Simple_LayeredTipsLong",
        tex: {
            Beard: "Berd_Goat",
            ShrtLength: "Shrt_Tee",
            ShrtLayer2: "Shrt_Logo_Skull",
            PantLength: "Pant_Low_Long",
            PantPattern2: "Pant_Buckle_1",
            Shoe: "Shoe_Boot",
            Glve: "Glve_Fngr"
        },
        colors: {
            Hair: "#1c1410",
            Beard: "#1c1410",
            ShrtLength: t,
            ShrtLayer2: "#ffffff",
            PantLength: "#3a3f4a",
            PantPattern2: "#c0c6cf",
            Shoe: t,
            Glve: t
        }
    }, {
        name: "Coelhinha",
        hair: "Hair_Tied_Pig",
        skirt: "Skrt",
        ears: "Ears_Bunny",
        tex: {
            Spot: "Spot_Freckles_1",
            ShrtLength: "Shrt_TankHeart",
            ShrtLayer2: "Shrt_Blank",
            SkrtPattern: "Skrt_Stripe_1",
            PantLength: "Pant_Low_Panties",
            SockLength: "Sock_Long",
            Shoe: "Shoe_Sling_1"
        },
        colors: {
            Hair: "#e8d59a",
            ShrtLength: "#f070a0",
            Skrt: "#f2a0bb",
            SkrtPattern: "#ffffff",
            PantLength: "#f070a0",
            SockLength: "#ffffff",
            Shoe: "#f070a0"
        }
    }, {
        name: "Gatinho",
        hair: "Hair_Simple_Twiggy",
        ears: "Ears_Cat",
        tex: {
            Mustache: "Must_CatWhiskers",
            ShrtLength: "Shrt_TeeLong",
            ShrtLayer1: "Shrt_Stripe_2",
            ShrtLayer2: "Shrt_Blank",
            PantLength: "Pant_Low_Long",
            Shoe: "Shoe_Reg"
        },
        colors: {
            Hair: "#7a7f8a",
            Mustache: t,
            ShrtLength: "#7a7f8a",
            ShrtLayer1: "#3a3f4a",
            PantLength: "#3a3f4a",
            Shoe: t
        }
    }, {
        name: "Elfo",
        hair: "Hair_Simple_PartSideOilyLong",
        ears: "Ears_Elf",
        tex: {
            ShrtLength: "Shrt_TeeLong",
            ShrtLayer2: "Shrt_V",
            PantLength: "Pant_High_Long",
            Belt: "Belt_Reg",
            Shoe: "Shoe_Boot"
        },
        colors: {
            Hair: "#e8d59a",
            ShrtLength: "#3b7a3e",
            ShrtLayer2: "#6b4a2b",
            PantLength: "#6b4a2b",
            Belt: "#4a3527",
            Shoe: "#4a3527"
        }
    }, {
        name: "Lobisomem",
        hair: "Hair_Simple_Porcupine",
        ears: "Ears_Wolf",
        tex: {
            Beard: "Berd_Full",
            Mouth: "Mouth_Monst",
            ShrtLength: "Shrt_Tank",
            ShrtLayer1: "Shrt_Stitch",
            ShrtLayer2: "Shrt_Blank",
            PantLength: "Pant_Low_Knickers",
            PantPattern: "Pant_Stitch",
            Shoe: "Shoe_Blank"
        },
        colors: {
            Hair: "#4a2f22",
            Beard: "#4a2f22",
            ShrtLength: "#6b6b6b",
            ShrtLayer1: "#3a3f4a",
            PantLength: "#3a3f4a",
            PantPattern: "#6b6b6b"
        }
    }, {
        name: "Marinheiro",
        hair: "Hair_Simple_PartSideShort",
        tex: {
            ShrtLength: "Shrt_Tee",
            ShrtLayer2: "Shrt_Sailor_1",
            PantLength: "Pant_High_Long",
            Shoe: "Shoe_Reg"
        },
        colors: {
            Hair: "#1c1410",
            ShrtLength: "#ffffff",
            ShrtLayer2: "#2f5fb5",
            PantLength: "#ffffff",
            Shoe: t
        }
    }, {
        name: "Cavaleiro",
        hair: "Hair_Simple_PartMid",
        tex: {
            ShrtLength: "Shrt_TeeLong",
            ShrtLayer1: "Shrt_ChainMail_1",
            ShrtLayer2: "Shrt_Armor_1",
            PantLength: "Pant_High_Long",
            PantPattern: "Pant_ChainMail",
            Shoe: "Shoe_Boot",
            Glve: "Glve_Long"
        },
        colors: {
            Hair: "#7a4a24",
            ShrtLength: "#9aa3ad",
            ShrtLayer1: "#6b7280",
            ShrtLayer2: "#c0c6cf",
            PantLength: "#6b7280",
            PantPattern: "#9aa3ad",
            Shoe: "#3a3f4a",
            Glve: "#9aa3ad"
        }
    }, {
        name: "Maromba",
        hair: "Hair_Shave",
        tex: {
            ShrtLength: "Shrt_Tank",
            ShrtLayer2: "Shrt_Blank",
            PantLength: "Pant_High_Shorts",
            PantPattern: "Pant_Sport_2",
            Shoe: "Shoe_Reg",
            ShoeRegDesign: "Shoe_Reg_Sport_2"
        },
        colors: {
            Head: "#c07f4a",
            Skin: "#c07f4a",
            Hair: "#1c1410",
            ShrtLength: "#ffffff",
            PantLength: "#c0392b",
            PantPattern: "#ffffff",
            Shoe: t,
            ShoeRegDesign: "#c0392b"
        }
    }, {
        name: "Esportiva",
        hair: "Hair_Tied_Pony",
        tex: {
            ShrtLength: "Shrt_TeeCrop",
            ShrtLayer2: "Shrt_Logo_Star",
            PantLength: "Pant_High_Shorts",
            SockLength: "Sock_Med",
            SockPattern: "Sock_Stripe_2",
            Shoe: "Shoe_Reg"
        },
        colors: {
            Hair: "#b4762f",
            ShrtLength: "#7fd4ff",
            ShrtLayer2: "#ffffff",
            PantLength: "#e8476b",
            SockLength: "#ffffff",
            SockPattern: "#7fd4ff",
            Shoe: "#ffffff"
        }
    }, {
        name: "Músico",
        hair: "Hair_Reg_MainMed_PartSweepLeft",
        tex: {
            Glas: "Glas_2",
            ShrtLength: "Shrt_TeeLong",
            ShrtLayer2: "Shrt_CardiganTight",
            PantLength: "Pant_Low_Long",
            Shoe: "Shoe_Reg"
        },
        colors: {
            Hair: "#4a2f22",
            Glas: t,
            ShrtLength: "#6b4a8a",
            ShrtLayer2: "#3a3f4a",
            PantLength: "#2f4b8f",
            Shoe: t
        }
    }, {
        name: "Boné",
        hair: "BCap_Hair",
        tex: {
            BCapPattern2: "BCap_Logo_Star",
            ShrtLength: "Shrt_Tank",
            ShrtLayer1: "Shrt_Sport_3",
            ShrtLayer2: "Shrt_Blank",
            PantLength: "Pant_High_Shorts",
            Shoe: "Shoe_Reg",
            ShoeRegDesign: "Shoe_Reg_Sport_3"
        },
        colors: {
            Head: "#9b5f33",
            Skin: "#9b5f33",
            BCap: "#c0392b",
            BCapHair: "#1c1410",
            BCapPattern2: "#ffffff",
            ShrtLength: "#2f5fb5",
            ShrtLayer1: "#ffffff",
            PantLength: "#2f5fb5",
            Shoe: "#ffffff",
            ShoeRegDesign: "#c0392b"
        }
    }, {
        name: "Descolado",
        hair: "Hair_Reg_MainShort_PartSide",
        tex: {
            ShrtLength: "Shrt_Tee",
            ShrtLayer2: "Shrt_Logo_Happy",
            PantLength: "Pant_Low_Long",
            PantPattern: "Pant_Fade_1",
            Shoe: "Shoe_Reg",
            ShoeRegDesign: "Shoe_Reg_Sport_4"
        },
        colors: {
            Hair: "#b4762f",
            ShrtLength: "#f5c542",
            ShrtLayer2: t,
            PantLength: "#2f4b8f",
            PantPattern: "#6f8fc9",
            Shoe: "#ffffff",
            ShoeRegDesign: "#2f5fb5"
        }
    }, {
        name: "Princesa",
        hair: "Hair_Reg_MainMed_PartMid",
        skirt: "SkrtLong",
        tex: {
            Mouth: "Mouth",
            ShrtLength: "Shrt_Spaghetti",
            ShrtLayer2: "Shrt_Lace_2",
            SkrtPattern2: "Skrt_Slip_2",
            PantLength: "Pant_Low_Panties",
            Shoe: "Shoe_Sling_2"
        },
        colors: {
            Hair: "#d9a441",
            ShrtLength: "#b57fe0",
            ShrtLayer2: "#ffffff",
            Skrt: "#b57fe0",
            SkrtPattern2: "#ffffff",
            PantLength: "#b57fe0",
            Shoe: "#f5c542"
        }
    }, {
        name: "Camuflado",
        hair: "Hair_Simple_FauxHawk",
        tex: {
            ShrtLength: "Shrt_Tee",
            ShrtLayer1: "Shrt_Camouflage",
            ShrtLayer2: "Shrt_Blank",
            PantLength: "Pant_High_Long",
            PantPattern: "Pant_Camouflage",
            Belt: "Belt_Para",
            Shoe: "Shoe_Boot"
        },
        colors: {
            Hair: "#4a2f22",
            ShrtLength: "#5b6b3a",
            ShrtLayer1: "#3a4a2a",
            PantLength: "#5b6b3a",
            PantPattern: "#3a4a2a",
            Belt: t,
            Shoe: "#4a3527"
        }
    }, {
        name: "Hippie",
        hair: "Hair_Simple_PartMidOilyPony",
        tex: {
            Glas: "Glas_4",
            ShrtLength: "Shrt_TeeLong",
            ShrtLayer1: "Shrt_Gradient_1",
            ShrtLayer2: "Shrt_Logo_Peace",
            PantLength: "Pant_Low_Long",
            PantPattern: "Pant_Gradient_1",
            Shoe: "Shoe_Sling_1"
        },
        colors: {
            Hair: "#7a4a24",
            Glas: "#e8622a",
            ShrtLength: "#f5c542",
            ShrtLayer1: "#e8476b",
            ShrtLayer2: "#ffffff",
            PantLength: "#2f8fb0",
            PantPattern: "#8e6fb0",
            Shoe: "#7a4a24"
        }
    }, {
        name: "Palhaço",
        hair: "Hair_Simple_Spike",
        tex: {
            Mouth: "Mouth_Open",
            ShrtLength: "Shrt_TeeLong",
            ShrtLayer1: "Shrt_Jester",
            ShrtLayer2: "Shrt_Blank",
            PantLength: "Pant_High_Long",
            PantPattern: "Pant_Jester",
            SockPattern: "Sock_Jester",
            Shoe: "Shoe_Reg",
            ShoeRegDesign: "Shoe_Reg_Jester_1"
        },
        colors: {
            Hair: "#e8622a",
            ShrtLength: "#c0392b",
            ShrtLayer1: "#f5c542",
            PantLength: "#2f5fb5",
            PantPattern: "#f5c542",
            Shoe: "#c0392b",
            ShoeRegDesign: "#f5c542"
        }
    }]
}
)();
