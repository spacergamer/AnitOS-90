        const fontStylePresets = [
            { value: 'char-Ash', label: 'Ash (Médico vermelha)', className: 'char-Ash' },
            { value: 'char-George', label: 'George (Caps verde)', className: 'char-George' },
            { value: 'char-Charles', label: 'Charles (Máquina azul)', className: 'char-Charles' },
            { value: 'char-Alan', label: 'Alan (Assinatura azul)', className: 'char-Alan' },
            { value: 'char-Tony', label: 'Tony (Papyrus dourado)', className: 'char-Tony' },
            { value: 'char-Evan', label: 'Evan (Caps larga laranja)', className: 'char-Evan' },
            { value: 'char-style-1', label: 'Estilo 1 (Mecânico)', className: 'char-style-1' },
            { value: 'char-style-2', label: 'Estilo 2 (Rústico)', className: 'char-style-2' },
            { value: 'char-style-3', label: 'Estilo 3 (Neon)', className: 'char-style-3' },
            { value: 'char-style-4', label: 'Estilo 4 (Futurista)', className: 'char-style-4' },
            { value: 'char-style-5', label: 'Estilo 5 (Elegante)', className: 'char-style-5' },
            { value: 'char-style-6', label: 'Estilo 6 (Técnico)', className: 'char-style-6' },
            { value: 'char-style-7', label: 'Estilo 7 (Noir)', className: 'char-style-7' },
            { value: 'char-style-8', label: 'Estilo 8 (Retro)', className: 'char-style-8' },
            { value: 'char-style-9', label: 'Estilo 9 (Punk)', className: 'char-style-9' },
            { value: 'char-style-10', label: 'Estilo 10 (Cientista)', className: 'char-style-10' },
            { value: 'char-style-11', label: 'Estilo 11 (Brutal)', className: 'char-style-11' },
            { value: 'char-style-12', label: 'Estilo 12 (Arcano)', className: 'char-style-12' },
            { value: 'char-style-13', label: 'Estilo 13 (Sutil)', className: 'char-style-13' },
            { value: 'char-style-14', label: 'Estilo 14 (Monocromático)', className: 'char-style-14' }
        ];

        const skillShop = {
            fisico: [
                { nome: 'Servente', req: { s: 1000, o: 0, c: 0, p: 0 } }, { nome: 'Pulo duplo?', req: { s: 1000, o: 0, c: 0, p: 0 } },
                { nome: 'Casca Grossa', req: { s: 2000, o: 0, c: 0, p: 0 } }, { nome: 'Esquentadinho', req: { s: 2500, o: 0, c: 0, p: 0 } },
                { nome: 'Equilibrista', req: { s: 0, o: 1000, c: 2000, p: 0 } }, { nome: 'Parkour!', req: { s: 3000, o: 1000, c: 0, p: 0 } },
                { nome: 'Maromba', req: { s: 4500, o: 0, c: 0, p: 0 } }, { nome: 'Try Harder', req: { s: 2000, o: 5000, c: 0, p: 0 } },
                { nome: 'Sobrevivente Final', req: { s: 6000, o: 0, c: 0, p: 0 } }, { nome: "You Can't See Me!", req: { s: 0, o: 0, c: -8000, p: 0 } },
                { nome: 'Antivirus', req: { s: 6000, o: 0, c: 0, p: 0 } }, { nome: 'Radiofóbio', req: { s: 7500, o: 0, c: 0, p: 0 } }
            ],
            tecnica: [
                { nome: 'Piloto', req: { s: 0, o: 1200, c: 0, p: 0 } }, { nome: 'Pistoleiro', req: { s: 0, o: 3000, c: 0, p: 0 } },
                { nome: 'Ladino', req: { s: 1000, o: 3000, c: 0, p: 0 } }, { nome: 'Medicina', req: { s: 0, o: 3000, c: 0, p: 500 } },
                { nome: 'Químico', req: { s: 0, o: 3000, c: 0, p: 3000 } }, { nome: 'Armeiro', req: { s: 0, o: 3500, c: 0, p: 500 } },
                { nome: 'Engenheiro', req: { s: 0, o: 3500, c: 0, p: 1000 } }, { nome: 'Mecânico', req: { s: 1000, o: 3500, c: 0, p: 0 } },
                { nome: 'Psicólogo', req: { s: 0, o: 1500, c: 2500, p: 5000 } }, { nome: 'Mafioso', req: { s: 0, o: 5000, c: 1500, p: 500 } },
                { nome: 'Hacker', req: { s: 0, o: 4000, c: 0, p: 5000 } }, { nome: 'Detetive', req: { s: 0, o: 5000, c: 500, p: 1500 } }
            ],
            social: [
                { nome: 'Análise', req: { s: 0, o: 0, c: 1500, p: 500 } }, { nome: 'Extroverso', req: { s: 0, o: 0, c: 2500, p: 0 } },
                { nome: 'Ambiverso', req: { s: 0, o: 0, c: 2500, p: 2500 } }, { nome: 'Líder Nato', req: { s: 0, o: 0, c: 3500, p: 500 } },
                { nome: 'Olhar de Sargento', req: { s: 0, o: 0, c: 3000, p: 0 } }, { nome: 'Diplomata', req: { s: 0, o: 0, c: 3000, p: 3500 } },
                { nome: 'Sensual', req: { s: 0, o: 0, c: 2500, p: 2500 } }, { nome: 'Persuasivo', req: { s: 0, o: 0, c: 3000, p: 3500 } },
                { nome: 'Ousado', req: { s: 0, o: 0, c: 4000, p: 4000 } }, { nome: 'Manipulador', req: { s: 0, o: 0, c: 3500, p: 3500 } },
                { nome: 'Moralista', req: { s: 0, o: 100, c: 2500, p: 4000 } }, { nome: 'Sortudo', req: { s: 0, o: 5000, c: 5000, p: 5000 } }
            ],
            mental: [
                { nome: 'Sagaz', req: { s: 0, o: 0, c: 500, p: 1500 } }, { nome: 'Foca na Foca', req: { s: 0, o: 0, c: 0, p: 3500 } },
                { nome: 'NERD', req: { s: 0, o: 0, c: 0, p: 999 } }, { nome: 'Olho de Escopeta', req: { s: 0, o: 500, c: 0, p: 1500 } },
                { nome: 'Pensa Rápido!', req: { s: 0, o: 1000, c: 0, p: 3000 } }, { nome: 'Ágil na Queimada', req: { s: 2500, o: 0, c: 0, p: 3000 } },
                { nome: 'CDF', req: { s: 0, o: 1400, c: 1500, p: 3000 } }, { nome: 'Veterano', req: { s: 0, o: 0, c: 500, p: 6500 } },
                { nome: 'Memória de Elefante', req: { s: 0, o: 0, c: 0, p: 5000 } }, { nome: 'Frio é Psicólogico', req: { s: 4000, o: 0, c: 0, p: 4000 } },
                { nome: 'Homem Mosca', req: { s: 1000, o: 0, c: 0, p: 7500 } }, { nome: 'Jogada Desiciva', req: { s: 0, o: 0, c: 1000, p: 9000 } }
            ]
        };

        const remoteCampaignId = new URLSearchParams(window.location.search).get('campaign');
        let boardTabletopSprites = [];
        async function loadBoardTabletopSprites() {
            const select = document.getElementById('new-char-sprite');
            const preview = document.getElementById('new-char-sprite-preview');
            if (!select) return;
            select.innerHTML = '<option value="">Sem sprite (adicionar depois)</option>';
            if (!remoteCampaignId) {
                preview.textContent = 'Abra este Board a partir de uma campanha para selecionar sprites.';
                return;
            }
            const response = await fetch('/api/campaigns/' + encodeURIComponent(remoteCampaignId) + '/tabletop', { credentials: 'same-origin' });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || 'Não foi possível carregar os sprites do Tabletop.');
            boardTabletopSprites = (payload.sprites || []).filter(sprite => sprite.asset_category === 'character');
            boardTabletopSprites.forEach(sprite => {
                const option = document.createElement('option');
                option.value = sprite.id;
                option.textContent = sprite.name;
                select.append(option);
            });
            updateNewCharSpritePreview();
            if (!boardTabletopSprites.length) preview.textContent = 'Nenhum sprite de personagem cadastrado no Tabletop. Você pode importar um depois.';
        }
        function updateNewCharSpritePreview() {
            const select = document.getElementById('new-char-sprite');
            const preview = document.getElementById('new-char-sprite-preview');
            if (!select || !preview) return;
            const sprite = boardTabletopSprites.find(item => item.id === select.value);
            preview.replaceChildren();
            if (!sprite) {
                const label = document.createElement('span');
                label.textContent = 'Sem sprite vinculado. Você poderá escolher um depois.';
                preview.append(label);
                return;
            }
            const image = document.createElement('img');
            image.src = sprite.file_url;
            image.alt = '';
            image.style.cssText = 'width:44px;height:44px;object-fit:contain;background:#eee;';
            const label = document.createElement('strong');
            label.textContent = sprite.name;
            preview.append(image, label);
        }
        async function openAddCharModal() {
            document.getElementById('add-char-modal').classList.remove('hidden');
            try { await loadBoardTabletopSprites(); }
            catch (error) { alert(error.message || 'Falha ao carregar sprites.'); }
        }

        const boardMesaTab = document.getElementById('boardMesaTab');
        if (boardMesaTab && remoteCampaignId) {
            boardMesaTab.href = '/tabletop.html?campaign=' + encodeURIComponent(remoteCampaignId);
        }
        const campaignLocalKey = remoteCampaignId ? 'MGR_DATA_CAMPAIGN_' + remoteCampaignId : 'MGR_DATA';
        let appData = JSON.parse(localStorage.getItem(campaignLocalKey)) || {
            acts: [],
            chapters: [],
            snapshots: {},
            extraFriends: [],
            extraEnemies: [],
            extraPets: [],
            shops: []
        };

        let activeAct = null, activeChap = null, activeTab = 'resumo', activeExtraTab = 'som';
        let activePetOwner = '';
        const savedUiState = JSON.parse(localStorage.getItem('MGR_UI_STATE')) || {};

        function normalizeExtraList(list, defaultName) {
            if (!Array.isArray(list)) return [];
            return list.map(item => {
                if (item.resumo) {
                    item.resumo = Object.assign({ hp: 100, hpMax: 100, sta: 50, staMax: 50, atk: 10, def: 10, agi: 10, iq: 100, extraAtk: 0, extraDef: 0 }, item.resumo);
                    item.inv = Object.assign({ cabeca: '', torso: '', pernas: '', maoe: '', maod: '', itens: '', peso: 0, amizade: '', dinheiro: 0 }, item.inv);
                    item.atributos = Object.assign({}, item.atributos || {});
                    return item;
                }
                const normalized = {
                    id: item.nome || defaultName + '_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
                    nome: item.nome || defaultName,
                    classFont: item.classFont || 'char-Custom',
                    color: item.color || '#000000',
                    resumo: {
                        hp: item.hp !== undefined && item.hp !== '' ? Number(item.hp) : 100,
                        hpMax: item.hpMax !== undefined && item.hpMax !== '' ? Number(item.hpMax) : 100,
                        sta: item.sta !== undefined && item.sta !== '' ? Number(item.sta) : 50,
                        staMax: item.staMax !== undefined && item.staMax !== '' ? Number(item.staMax) : 50,
                        atk: item.atk !== undefined && item.atk !== '' ? Number(item.atk) : 10,
                        def: item.def !== undefined && item.def !== '' ? Number(item.def) : 10,
                        agi: item.agi !== undefined && item.agi !== '' ? Number(item.agi) : 10,
                        iq: item.iq !== undefined && item.iq !== '' ? Number(item.iq) : 100,
                        extraAtk: 0,
                        extraDef: 0
                    },
                    status: {
                        cond: item.cond || '',
                        neu: 100,
                        neuMax: 100,
                        o2: 100,
                        o2Max: 100,
                        temp: 0
                    },
                    inv: {
                        cabeca: item.cabeca || '',
                        torso: item.torso || '',
                        pernas: item.pernas || '',
                        maoe: item.maoe || '',
                        maod: item.maod || '',
                        itens: item.itens || '',
                        peso: item.peso !== undefined && item.peso !== '' ? Number(item.peso) : 0,
                        amizade: item.amizade || '',
                        dinheiro: item.dinheiro !== undefined && item.dinheiro !== '' ? Number(item.dinheiro) : 0
                    },
                    skills: { s: 0, o: 0, c: 0, p: 0, nat: '', apr: '', apd: '' },
                    atributos: Object.assign({}, item.atributos || {})
                };
                if (item.obs !== undefined) normalized.obs = item.obs;
                if (item.visible !== undefined) normalized.visible = Boolean(item.visible);
                return normalized;
            });
        }
        appData.extraFriends = normalizeExtraList(appData.extraFriends, 'Amigo');
        appData.extraEnemies = normalizeExtraList(appData.extraEnemies, 'Inimigo');
            appData.extraPets = normalizeExtraList(appData.extraPets, 'Pet');
        // Music Player Globals
        const audioCategories = {
            musicas: [],
            temas: [],
            ambiente: [],
            efeitos: []
        };
        let currentAudioCategory = 'musicas';
        let currentAudioIndex = {
            musicas: 0,
            temas: 0,
            ambiente: 0,
            efeitos: 0
        };
        const audioPlayers = {
            musicas: new Audio(),
            temas: new Audio(),
            ambiente: new Audio(),
            efeitos: new Audio()
        };
        const audioCategoryFolders = { musicas: null, temas: null, ambiente: null, efeitos: null };
        const audioCategoryStatus = { musicas: '', temas: '', ambiente: '', efeitos: '' };
        const audioCategoryNames = { musicas: 'MÚSICA', temas: 'TEMAS', ambiente: 'AMBIENTE', efeitos: 'EFEITOS' };
        const audioMimeByExtension = { mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', webm: 'audio/webm', m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac' };
        const audioMimeTypes = new Set(Object.values(audioMimeByExtension));
        const audioVolumes = {
            musicas: 1,
            temas: 1,
            ambiente: 1,
            efeitos: 1
        };
        // Loop state per category: true = repeat current track, false = auto-advance to next
        const loopEnabled = {
            musicas: false,
            temas: false,
            ambiente: false,
            efeitos: false
        };
        // Set up ended event for auto-advance or repeat
        function setupAudioEnded(category) {
            const player = audioPlayers[category];
            player.onended = () => {
                if (category === 'efeitos') {
                    player.pause();
                    player.currentTime = 0;
                    return;
                }
                if (loopEnabled[category]) {
                    // Loop: replay the same track
                    player.currentTime = 0;
                    player.play();
                } else {
                    // Auto-advance to next track
                    nextMusic(category);
                    playCurrentMusic(category);
                }
            };
        }
        Object.keys(audioPlayers).forEach(category => {
            setupAudioEnded(category);
        });

        // Keep the browser backup while synchronizing only an explicitly selected campaign.
        let remoteCampaignReady = false;
        let remoteSaveQueue = Promise.resolve();
        let remoteSaveFailed = false;
        let remoteSyncFailed = false;
        let remoteSaveRevision = 0;
        const remoteDirtyChapters = new Set();

        // =========================================================
        // CORE & UI UPDATE
        // =========================================================
        // Remote campaign state is initialized above the first possible save.

        function saveData() {
            localStorage.setItem(campaignLocalKey, JSON.stringify(appData));
            if (!remoteCampaignId || !remoteCampaignReady) return;
            const snapshot = JSON.stringify(appData);
            const revision = ++remoteSaveRevision;
            const activeChapterId = activeChap && Array.isArray(appData.snapshots[activeChap]) ? String(activeChap) : null;
            if (activeChapterId) remoteDirtyChapters.add(activeChapterId);
            const statusLabel = document.getElementById('remote-save-label');
            if (statusLabel) statusLabel.textContent = 'SALVANDO ALTERAÇÕES…';
            const campaignFeedback = document.getElementById('campaign-save-feedback');
            if (campaignFeedback) campaignFeedback.textContent = 'Salvando alterações no servidor…';
            remoteSaveQueue = remoteSaveQueue.then(async () => {
                remoteSaveFailed = false;
                const response = await fetch('/api/campaigns/' + encodeURIComponent(remoteCampaignId), {
                    method: 'PATCH',
                    credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ data: JSON.parse(snapshot) })
                });
                if (!response.ok) {
                    const result = await response.json().catch(() => ({}));
                    throw new Error(result.error || 'Falha ao salvar a campanha remota.');
                }
                if (revision !== remoteSaveRevision) return;

                remoteSyncFailed = false;
                try {
                    const savedData = JSON.parse(snapshot);
                    const chaptersToSync = [...remoteDirtyChapters].filter(chapterId =>
                        Array.isArray(savedData.snapshots?.[chapterId]) &&
                        Array.isArray(savedData.chapters) &&
                        savedData.chapters.some(chapter => chapter.id === chapterId)
                    );
                    let totalSynced = 0;
                    if (chaptersToSync.length) {
                        const syncResponse = await fetch('/api/campaigns/' + encodeURIComponent(remoteCampaignId) + '/sync-board-characters', {
                            method: 'POST',
                            credentials: 'same-origin',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ chapterIds: chaptersToSync })
                        });
                        const syncResult = await syncResponse.json().catch(() => ({}));
                        if (!syncResponse.ok) throw new Error(syncResult.error || 'Falha ao sincronizar as fichas da campanha.');
                        totalSynced = Number(syncResult.synced) || 0;
                    }

                    const reconcileResponse = await fetch('/api/campaigns/' + encodeURIComponent(remoteCampaignId) + '/reconcile-board-characters', {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: { 'Content-Type': 'application/json' },
                        body: '{}'
                    });
                    const reconcileResult = await reconcileResponse.json().catch(() => ({}));
                    if (!reconcileResponse.ok) throw new Error(reconcileResult.error || 'Falha ao reconciliar fichas de capítulos excluídos.');

                    if (revision === remoteSaveRevision) {
                        remoteDirtyChapters.clear();
                        const savedAt = new Date().toLocaleTimeString('pt-BR');
                        const label = document.getElementById('remote-save-label');
                        const feedback = document.getElementById('campaign-save-feedback');
                        if (label) label.textContent = 'SALVO + FICHAS SINCRONIZADAS • ' + savedAt;
                        if (feedback) feedback.textContent = 'Campanha salva: ' + totalSynced + ' ficha(s) sincronizada(s) e ' + reconcileResult.removed + ' ficha(s) obsoleta(s) removida(s).';
                    }
                } catch (syncError) {
                    remoteSyncFailed = true;
                    console.error('[ANITOPEBOARD] Campanha salva, mas a sincronização das fichas falhou:', syncError);
                    if (revision === remoteSaveRevision) {
                        const label = document.getElementById('remote-save-label');
                        const feedback = document.getElementById('campaign-save-feedback');
                        if (label) label.textContent = 'CAMPANHA SALVA • FALHA AO SINCRONIZAR FICHAS';
                        if (feedback) feedback.textContent = 'A campanha foi salva, mas nem todas as fichas foram sincronizadas. As alterações pendentes serão tentadas novamente no próximo salvamento.';
                        if (label) label.title = syncError.message || 'Falha de sincronização';
                    }
                }
            }).catch(error => {
                remoteSaveFailed = true;
                console.error('[ANITOPEBOARD] Falha ao salvar campanha:', error);
                const label = document.getElementById('remote-save-label');
                if (revision === remoteSaveRevision) {
                    if (label) label.textContent = 'ERRO AO SALVAR − exporte um backup e confira sua conexão.';
                    const feedback = document.getElementById('campaign-save-feedback');
                    if (feedback) feedback.textContent = 'Falha no servidor. Exporte um backup e tente novamente.';
                }
                if (label) label.title = error.message || 'Falha de sincronização';
            });
        }

        async function saveCampaignNow(scope) {
            const feedback = document.getElementById('save-action-status') || document.getElementById('campaign-save-feedback');
            if (!remoteCampaignId || !remoteCampaignReady) {
                if (feedback) feedback.textContent = 'A campanha ainda está carregando. Tente novamente em instantes.';
                return;
            }
            if (scope === 'chapter' && (!activeChap || !appData.snapshots[activeChap])) {
                if (feedback) feedback.textContent = 'Selecione um capítulo válido antes de salvá-lo.';
                return;
            }
            if (feedback) feedback.textContent = 'Salvando ' + (scope === 'chapter' ? 'capítulo' : 'campanha') + ' no servidor…';
            saveData();
            await remoteSaveQueue;
            if (remoteSaveFailed) {
                if (feedback) feedback.textContent = 'Não foi possível salvar. Exporte um backup JSON antes de tentar novamente.';
                return;
            }
            if (remoteSyncFailed) {
                if (feedback) feedback.textContent = 'A campanha foi salva, mas a sincronização das fichas falhou. Confira a conexão e tente novamente.';
                return;
            }
            const savedAt = new Date().toLocaleTimeString('pt-BR');
            const chapter = scope === 'chapter' ? getActiveChapter() : null;
            feedback && (feedback.textContent = scope === 'chapter' && chapter
                ? 'Capítulo "' + chapter.name + '" salvo na campanha às ' + savedAt + '.'
                : 'Campanha inteira salva às ' + savedAt + '.');
            const label = document.getElementById('remote-save-label');
            if (label) label.textContent = 'SALVO NO SERVIDOR • ' + savedAt;
        }

        function saveUiState() {
            localStorage.setItem('MGR_UI_STATE', JSON.stringify({
                activeAct,
                activeChap,
                activeTab,
                activeExtraTab,
                activePetOwner
            }));
        }

        function getExportFileName() {
            const stamp = new Date().toISOString().slice(0, 10);
            return `light-fade-campanha-${stamp}.json`;
        }

        function exportCampaign() {
            const payload = {
                version: 1,
                exportedAt: new Date().toISOString(),
                appData
            };
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = getExportFileName();
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            logMsg('Backup da campanha exportado.');
            showLog();
        }

        function importCampaign(event) {
            const file = event.target.files && event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const parsed = JSON.parse(e.target.result);
                    const chapterExport = parsed?.type === 'LIGHT_FADE_CHAPTER' && parsed.version === 1
                        && Array.isArray(parsed.snapshot);
                    let importedData;
                    let importedChapterId = null;

                    if (chapterExport) {
                        const now = Date.now();
                        const actId = 'a_imported_' + now;
                        const originalId = String(parsed.chapter?.originalId || '');
                        importedChapterId = /^[a-zA-Z0-9_-]{1,100}$/.test(originalId) ? originalId : 'c_imported_' + now;
                        const chapterName = String(parsed.chapter?.name || file.name.replace(/\\.json$/i, '') || 'Capítulo importado').slice(0, 120);
                        const actName = String(parsed.chapter?.actName || 'Ato importado').slice(0, 120);
                        importedData = {
                            acts: [{ id: actId, name: actName }],
                            chapters: [{ id: importedChapterId, actId, name: chapterName }],
                            snapshots: { [importedChapterId]: parsed.snapshot },
                            extraFriends: [],
                            extraEnemies: [],
                            extraPets: [],
                            shops: []
                        };
                    } else {
                        importedData = parsed.appData || parsed;
                        const isValid = importedData
                            && Array.isArray(importedData.acts)
                            && Array.isArray(importedData.chapters)
                            && importedData.snapshots
                            && typeof importedData.snapshots === 'object'
                            && !Array.isArray(importedData.snapshots);
                        if (!isValid) throw new Error('O arquivo não é um backup de campanha nem um capítulo LIGHT_FADE_CHAPTER v1.');
                    }

                    if (!confirm(chapterExport
                        ? 'Este arquivo contém um capítulo (' + importedData.chapters[0].name + ') com ' + parsed.snapshot.length + ' personagem(ns). Importá-lo como uma nova campanha e substituir os dados atuais?'
                        : 'Importar este backup e substituir a campanha atual?')) return;

                    importedData.extraFriends = normalizeExtraList(importedData.extraFriends || [], 'Amigo');
                    importedData.extraEnemies = normalizeExtraList(importedData.extraEnemies || [], 'Inimigo');
                    importedData.extraPets = normalizeExtraList(importedData.extraPets || [], 'Pet');
                    importedData.shops = Array.isArray(importedData.shops) ? importedData.shops : [];
                    appData = importedData;
                    remoteDirtyChapters.clear();
                    Object.keys(appData.snapshots || {}).forEach(chapterId => {
                        if (Array.isArray(appData.snapshots[chapterId])) remoteDirtyChapters.add(chapterId);
                    });
                    activeAct = appData.acts[0] ? appData.acts[0].id : null;
                    activeChap = importedChapterId;
                    activeTab = 'resumo';
                    activeExtraTab = 'som';
                    saveData();
                    saveUiState();
                    renderSidebar();
                    if (activeChap) openMainWindow();
                    else closeMainWindow();
                    logMsg(chapterExport ? 'Capítulo antigo importado como nova campanha.' : 'Backup importado com sucesso.');
                    showLog();
                } catch (err) {
                    console.error('[ANITOPEBOARD] Falha ao importar JSON:', err);
                    alert('Não foi possível importar o JSON: ' + (err.message || 'arquivo inválido.'));
                } finally {
                    event.target.value = '';
                }
            };
            reader.readAsText(file);
        }

        function slugifyFilePart(value) {
            return String(value || 'capitulo')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/[^a-zA-Z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '')
                .toLowerCase() || 'capitulo';
        }

        function getActiveChapter() {
            return appData.chapters.find(c => c.id === activeChap);
        }

        function exportChapter() {
            const chapter = getActiveChapter();
            if (!chapter || !appData.snapshots[activeChap]) return alert('Selecione um capítulo para exportar.');

            const act = appData.acts.find(a => a.id === chapter.actId);
            const payload = {
                type: 'LIGHT_FADE_CHAPTER',
                version: 1,
                exportedAt: new Date().toISOString(),
                chapter: {
                    name: chapter.name,
                    actName: act ? act.name : '',
                    originalId: chapter.id
                },
                snapshot: appData.snapshots[activeChap]
            };
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `light-fade-${slugifyFilePart(chapter.name)}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            logMsg(`Capítulo exportado: ${chapter.name}.`);
            showLog();
        }

        function importChapter(event, mode) {
            const file = event.target.files && event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const parsed = JSON.parse(e.target.result);
                    const snapshot = parsed.snapshot || parsed.characters || parsed;
                    if (!Array.isArray(snapshot)) throw new Error('Snapshot inválido.');

                    if (mode === 'new') {
                        if (!activeAct) return alert('Selecione um ato antes de importar como novo capítulo.');
                        const importedName = parsed.chapter && parsed.chapter.name ? parsed.chapter.name : file.name.replace(/\.json$/i, '');
                        const newChapter = {
                            id: 'c' + Date.now(),
                            actId: activeAct,
                            name: importedName
                        };
                        appData.chapters.push(newChapter);
                        appData.snapshots[newChapter.id] = JSON.parse(JSON.stringify(snapshot));
                        activeChap = newChapter.id;
                    } else {
                        const chapter = getActiveChapter();
                        if (!chapter) return alert('Selecione um capítulo para receber o JSON.');
                        if (!confirm(`Substituir os dados de "${chapter.name}" por este JSON?`)) return;
                        appData.snapshots[activeChap] = JSON.parse(JSON.stringify(snapshot));
                    }

                    saveData();
                    saveUiState();
                    renderSidebar();
                    openMainWindow();
                    logMsg('JSON de capítulo importado com sucesso.');
                    showLog();
                } catch (err) {
                    alert('Não foi possível importar este JSON de capítulo.');
                } finally {
                    event.target.value = '';
                }
            };
            reader.readAsText(file);
        }

        function escapeHtml(value) {
            return String(value === undefined || value === null ? '' : value)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/\"/g, '&quot;').replace(/'/g, '&#39;');
        }
        function safeBoardClass(value) {
            const name = String(value || 'char-Custom');
            return /^[A-Za-z0-9 _-]{1,80}$/.test(name) ? name : 'char-Custom';
        }
        function safeBoardColor(value, fallback = '') {
            const color = String(value || '');
            return /^#[0-9a-f]{3,8}$/i.test(color) ? color : fallback;
        }
        function clearLog() {
            const div = document.getElementById('log-content');
            if (div) div.innerHTML = '';
        }

        function logMsg(msg) {
            const div = document.getElementById('log-content');
            div.innerHTML = `&gt; ${escapeHtml(msg)}<br>` + div.innerHTML;
        }

        // Mostra o terminal de logs (removido por padrão). Pode ser fechado manualmente.
        function showLog() {
            const el = document.getElementById('log-flutuante');
            if (el) el.classList.remove('hidden');
        }

        function closeLog() {
            const el = document.getElementById('log-flutuante');
            if (el) {
                el.classList.add('hidden');
                clearLog();
            }
        }

        // Extra stats visibility state
        let extraStatsVisible = false;

        function autoHideExtraStats() {
            document.querySelectorAll('.extra-stat').forEach(el => {
                const input = el.querySelector('input');
                const val = input ? Number(input.value) : 0;
                if (extraStatsVisible || val !== 0) {
                    el.style.display = 'inline-flex';
                } else {
                    el.style.display = 'none';
                }
            });
        }

        function toggleExtraStats() {
            extraStatsVisible = !extraStatsVisible;
            autoHideExtraStats();
        }

        async function refreshBoardFromServer() {
            const statusLabel = document.getElementById('remote-save-label');
            if (!remoteCampaignId || !remoteCampaignReady) return;
            if (statusLabel) statusLabel.textContent = 'ATUALIZANDO CAMPANHA…';
            try {
                await remoteSaveQueue;
                if (remoteSaveFailed) throw new Error('Há alterações que ainda não foram salvas. Aguarde e tente novamente.');
                const response = await fetch('/api/campaigns/' + encodeURIComponent(remoteCampaignId), { credentials: 'same-origin' });
                const payload = await response.json().catch(() => ({}));
                if (!response.ok || !payload.campaign) throw new Error(payload.error || 'Não foi possível atualizar a campanha.');
                const remoteData = payload.campaign.data;
                if (!remoteData || !Array.isArray(remoteData.acts) || !Array.isArray(remoteData.chapters) || !remoteData.snapshots) throw new Error('A campanha não retornou dados válidos para atualização.');
                appData = remoteData;
                appData.extraFriends = normalizeExtraList(appData.extraFriends || [], 'Amigo');
                appData.extraEnemies = normalizeExtraList(appData.extraEnemies || [], 'Inimigo');
                appData.extraPets = normalizeExtraList(appData.extraPets || [], 'Pet');
                appData.shops = Array.isArray(appData.shops) ? appData.shops : [];
                if (!appData.snapshots[activeChap]) activeChap = appData.chapters[0]?.id || null;
                localStorage.setItem(campaignLocalKey, JSON.stringify(appData));
                renderSidebar();
                renderTab();
                if (statusLabel) statusLabel.textContent = "CAMPANHA ATUALIZADA • PRESSIONE ' PARA ATUALIZAR";
            } catch (error) {
                if (statusLabel) statusLabel.textContent = 'FALHA AO ATUALIZAR • ' + (error.message || 'tente novamente');
            }
        }

        document.addEventListener('keydown', (e) => {
            const target = e.target;
            const typing = target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
            if (e.key === "'" && !typing && !e.ctrlKey && !e.altKey && !e.metaKey) {
                e.preventDefault();
                refreshBoardFromServer();
            }
            if (e.key === '\\') {
                e.preventDefault();
                toggleExtraStats();
            }
        });

        function updateCharState(charIndex, section, field, value) {
            let val = value;
            if (!isNaN(val) && val !== '') val = Number(val);
            if (section === 'root') appData.snapshots[activeChap][charIndex][field] = val;
            else appData.snapshots[activeChap][charIndex][section][field] = val;
            saveData();
        }

        // Gera input interativo (oninput salva imediatamente)
        function inputBind(charIndex, section, field, isNum = true, isTextarea = false, extraClass = '') {
            const val = section === 'root' ? appData.snapshots[activeChap][charIndex][field] : appData.snapshots[activeChap][charIndex][section][field];
            if (isTextarea) return `<textarea oninput="updateCharState(${charIndex}, '${section}', '${field}', this.value)" rows="3">${escapeHtml(val)}</textarea>`;
            // Special formatting for money fields (dinheiro) -> display as 00,00
            if (field === 'dinheiro') {
                const disp = formatMoneyDisplay(val);
                return `<input type="text" class="${extraClass}" value="${escapeHtml(disp)}" oninput="updateCharMoneyState(${charIndex}, '${section}', '${field}', this.value)">`;
            }
            const classes = `${isNum ? 'num' : ''} ${extraClass}`.trim();
            return `<input type="${isNum ? 'number' : 'text'}" class="${classes}" value="${escapeHtml(val)}" oninput="updateCharState(${charIndex}, '${section}', '${field}', this.value)">`;
        }

        function updateExtraState(type, index, section, field, value) {
            let val = value;
            if (field === 'visible') val = Boolean(value);
            else if (!isNaN(val) && val !== '' && typeof val !== 'boolean') val = Number(val);
            let list;
            if (type === 'friend') list = appData.extraFriends;
            else if (type === 'enemy') list = appData.extraEnemies;
            else if (type === 'pet') list = appData.extraPets;
            if (!list || !list[index]) return;
            if (section === 'root') list[index][field] = val;
            else {
                if (!list[index][section]) list[index][section] = {};
                list[index][section][field] = val;
            }
            saveData();
        }

        // Money formatting helpers (display uses comma decimals: 00,00)
        function formatMoneyDisplay(val) {
            if (val === undefined || val === null || val === '') return '0,00';
            const num = Number(val) || 0;
            return num.toFixed(2).replace('.', ',');
        }

        function parseMoneyInput(str) {
            if (str === undefined || str === null || str === '') return 0;
            // Replace comma with dot, remove non-numeric except minus and dot
            const cleaned = String(str).replace(/\./g, '').replace(/,/g, '.').replace(/[^0-9\-\.]/g, '');
            const n = parseFloat(cleaned);
            return isNaN(n) ? 0 : n;
        }

        function updateCharMoneyState(charIndex, section, field, inputValue) {
            const parsed = parseMoneyInput(inputValue);
            updateCharState(charIndex, section, field, parsed);
            // Re-render to update displayed formatting
            saveData(); renderTab();
        }

        function updateExtraMoneyState(type, index, section, field, inputValue) {
            const parsed = parseMoneyInput(inputValue);
            updateExtraState(type, index, section, field, parsed);
            saveData(); renderTab();
        }

        function extraInputBind(type, index, section, field, isNum = true, isTextarea = false, extraClass = '') {
            let list;
            if (type === 'friend') list = appData.extraFriends;
            else if (type === 'enemy') list = appData.extraEnemies;
            else if (type === 'pet') list = appData.extraPets;
            const item = list ? list[index] : null;
            const val = item ? (section === 'root' ? item[field] : (item[section] ? item[section][field] : '')) : '';
            if (type === 'pet' && field === 'dono') {
                const chars = (appData.snapshots[activeChap] || []).map((c, i) => `<option value="${i}" ${String(i) === String(val) ? 'selected' : ''}>${escapeHtml(c.nome)}</option>`).join('');
                return `
                    <select class="${extraClass}" onchange="updateExtraState('pet', ${index}, 'root', 'dono', this.value)">
                        <option value="">Nenhum</option>
                        ${chars}
                    </select>
                `;
            }
            if (isTextarea) return `<textarea oninput="updateExtraState('${type}', ${index}, '${section}', '${field}', this.value)" rows="2">${escapeHtml(val || '')}</textarea>`;
            // Money formatting for extra entities
            if (field === 'dinheiro') {
                const disp = formatMoneyDisplay(val);
                return `<input type="text" class="${extraClass}" value="${escapeHtml(disp)}" oninput="updateExtraMoneyState('${type}', ${index}, '${section}', '${field}', this.value)">`;
            }
            const classes = `${isNum ? 'num' : ''} ${extraClass}`.trim();
            return `<input type="${isNum ? 'number' : 'text'}" class="${classes}" value="${escapeHtml(val !== undefined && val !== null ? val : '')}" oninput="updateExtraState('${type}', ${index}, '${section}', '${field}', this.value)">`;
        }

        function getPetClassFont(pet) {
            if (pet && pet.dono !== undefined && pet.dono !== '' && appData.snapshots[activeChap]) {
                const owner = appData.snapshots[activeChap][Number(pet.dono)];
                if (owner && owner.classFont) return owner.classFont;
            }
            return pet.classFont || 'char-Custom';
        }

        function rollExtraStats(extraType, index, type) {
            const list = extraType === 'friend' ? appData.extraFriends : appData.extraEnemies;
            const c = list[index];
            const name = c.nome || (extraType === 'friend' ? 'Amigo' : 'Inimigo');
            let result = 0, msg = "";

            const atk = Number(c.resumo?.atk || 0);
            const def = Number(c.resumo?.def || 0);
            const iq = Number(c.resumo?.iq || 0);
            const agi = Number(c.resumo?.agi || 0);

            if (type === 'atk') {
                let d20 = Math.floor(Math.random() * 20) + 1;
                result = atk + d20;
                msg = `${name} [ATK]: D20(${d20}) + ATK(${atk}) = DANOA: ${result}`;
                if (d20 === 20) msg += " (HAZARD CRÍTICO!)";
                else if (d20 > 18) msg += " (HAZARD!)";
            } else if (type === 'def') {
                result = def;
                msg = `${name} [DEF]: ${result} Pronta para aparar.`;
            } else if (type === 'iq') {
                // Apply fractional IQ rule: X = (IQ - 100) / 30; success if d6 <= 3 + X
                const iqVal = Number(iq) || 0;
                const X = (iqVal - 100) / 30;
                const lim = 3 + X; // fractional threshold
                let d6 = Math.floor(Math.random() * 6) + 1;
                msg = `${name} [IQ]: D6(${d6}) vs Alvo(${lim.toFixed(2)}). Result: ${d6 <= lim ? 'SUCESSO' : 'FALHA'}`;
            } else if (type === 'agi') {
                let d20 = Math.floor(Math.random() * 20) + 1;
                msg = `${name} [AGI]: D20(${d20}) vs AGI(${agi}). Result: ${d20 <= agi ? 'SUCESSO' : 'FALHA'}`;
            }
            showLog(); logMsg(msg);
        }

        function renderSidebar() {
            const listActs = document.getElementById('list-acts');
            listActs.innerHTML = appData.acts.map(a =>
                '<div class="list-item ' + (activeAct === a.id ? 'selected' : '') + '" data-act-id="' + escapeHtml(a.id) + '">' + escapeHtml(a.name) + '</div>'
            ).join('');
            if (!listActs.dataset.safeDelegation) {
                listActs.dataset.safeDelegation = '1';
                listActs.addEventListener('click', event => {
                    const item = event.target.closest('[data-act-id]');
                    if (item && listActs.contains(item)) selectAct(item.dataset.actId);
                });
            }
            const listChaps = document.getElementById('list-chapters');
            if (activeAct) {
                listChaps.innerHTML = appData.chapters.filter(c => c.actId === activeAct).map(c =>
                    '<div class="list-item ' + (activeChap === c.id ? 'selected' : '') + '" data-chapter-id="' + escapeHtml(c.id) + '">' + escapeHtml(c.name) + '</div>'
                ).join('');
            } else listChaps.innerHTML = '';
            if (!listChaps.dataset.safeDelegation) {
                listChaps.dataset.safeDelegation = '1';
                listChaps.addEventListener('click', event => {
                    const item = event.target.closest('[data-chapter-id]');
                    if (item && listChaps.contains(item)) selectChapter(item.dataset.chapterId);
                });
            }
        }
        function selectAct(id) { activeAct = id; activeChap = null; saveUiState(); renderSidebar(); closeMainWindow(); }

        function selectChapter(id) {
            activeChap = id; saveUiState(); renderSidebar();
            if (!appData.snapshots[activeChap]) {
                document.getElementById('import-modal').classList.remove('hidden');
                document.getElementById('import-select').innerHTML = Object.keys(appData.snapshots).map(chapId => {
                    const chap = appData.chapters.find(c => c.id === chapId);
                    return chap ? `<option value="${escapeHtml(chapId)}">${escapeHtml(chap.name)}</option>` : '';
                }).join('');
            } else {
                openMainWindow();
                // Abrir um capítulo também sincroniza suas fichas existentes com o servidor.
                saveData();
                refreshChapterAssignmentsAfterSync(id);
            }
        }

        function executeImport() {
            appData.snapshots[activeChap] = JSON.parse(JSON.stringify(appData.snapshots[document.getElementById('import-select').value]));
            saveData(); saveUiState(); document.getElementById('import-modal').classList.add('hidden'); openMainWindow();
        }

        function skipImport() {
            appData.snapshots[activeChap] = [];
            saveData(); saveUiState(); document.getElementById('import-modal').classList.add('hidden'); openMainWindow();
        }

        function updateCombatTargets() {
            const targetSelect = document.getElementById('combat-target');
            const charOptions = (appData.snapshots[activeChap] || []).map((c, i) => `<option value="char:${i}">${escapeHtml(c.nome)}</option>`).join('');
            const petOptions = (appData.extraPets || []).map((c, i) => `<option value="pet:${i}">${escapeHtml(c.nome)} (PET)</option>`).join('');
            const friendOptions = (appData.extraFriends || []).map((c, i) => `<option value="friend:${i}">${escapeHtml(c.nome)} (AMIGO)</option>`).join('');
            const enemyOptions = (appData.extraEnemies || []).map((c, i) => `<option value="enemy:${i}">${escapeHtml(c.nome)} (INIMIGO)</option>`).join('');
            targetSelect.innerHTML = `
                <optgroup label="PERSONAGENS">${charOptions || '<option disabled>Nenhum personagem</option>'}</optgroup>
                <optgroup label="PETS">${petOptions || '<option disabled>Nenhum pet</option>'}</optgroup>
                <optgroup label="AMIGOS">${friendOptions || '<option disabled>Nenhum amigo</option>'}</optgroup>
                <optgroup label="INIMIGOS">${enemyOptions || '<option disabled>Nenhum inimigo</option>'}</optgroup>
            `;
        }

        function openMainWindow() {
            document.getElementById('main-window').classList.remove('hidden');
            document.getElementById('win-title').innerText = `DATA_VIEWER: ${appData.chapters.find(c => c.id === activeChap).name.toUpperCase()}`;
            syncTabs();

            updateCombatTargets();

            renderTab();
        }

        function closeMainWindow() { document.getElementById('main-window').classList.add('hidden'); }

        function syncTabs() {
            document.querySelectorAll('#main-window .tabs .tab').forEach(tabEl => {
                const explicitTab = tabEl.getAttribute('data-tab');
                const onclick = tabEl.getAttribute('onclick') || '';
                const match = onclick.match(/'([^']+)'/);
                const tabName = explicitTab || (match ? match[1] : null);
                if (!tabName) {
                    tabEl.classList.remove('active');
                    return;
                }
                tabEl.classList.toggle('active', tabName === activeTab);
            });
            const hideCombatPanel = activeTab === 'skill-table' || activeTab === 'skill-path' || activeTab === 'atributos' || activeTab === 'salvar' ||
                (activeTab === 'extras' && activeExtraTab !== 'amigos' && activeExtraTab !== 'inimigos');
            document.getElementById('combat-panel').style.display = hideCombatPanel ? 'none' : 'flex';
        }

        function switchTab(tab) {
            if (tab === 'mesa') {
                const url = '/tabletop.html' + (remoteCampaignId ? '?campaign=' + encodeURIComponent(remoteCampaignId) : '');
                window.location.assign(url);
                return;
            }
            if (tab === 'dados') {
                const url = '/room.html' + (remoteCampaignId ? '?campaign=' + encodeURIComponent(remoteCampaignId) : '');
                window.open(url, '_blank', 'noopener,noreferrer');
                return;
            }
            activeTab = tab;
            saveUiState();
            syncTabs();
            renderTab();
        }

        // =========================================================
        // RENDERS DAS ABAS
        // =========================================================
        // Lógica de Tabela Real (10 slots)
        function updateSkillSlot(charIndex, cat, slotIndex, value) {
            let current = appData.snapshots[activeChap][charIndex].skills[cat] || '';
            let arr = current.split('\n');
            while(arr.length < 10) arr.push('');
            arr[slotIndex] = value;
            appData.snapshots[activeChap][charIndex].skills[cat] = arr.join('\n');
            saveData();
        }

        function renderSkillTableBlock(charIndex, category, title) {
            let arr = (appData.snapshots[activeChap][charIndex].skills[category] || '').split('\n');
            let html = `<table style="width:100%; border-collapse:collapse; border: 2px solid var(--win-border-dark); background:#fff; margin-bottom:15px;">
                <tr style="background:var(--win-border-dark); color:#fff; text-align:left;">
                    <th style="padding:6px; width:40px; text-align:center; border-right:1px solid #ccc;">#</th>
                    <th style="padding:6px;">${escapeHtml(title)}</th>
                </tr>`;
            for(let k = 0; k < 10; k++) {
                let val = arr[k] || '';
                html += `<tr style="border-top:1px solid #ccc;">
                    <td style="padding:6px; text-align:center; background:#eee; border-right:1px solid #ccc; font-weight:bold; color:#555;">${k+1}</td>
                    <td style="padding:0;"><input type="text" style="width:100%; border:none; padding:6px; font-family:var(--font-sys); outline:none; background:transparent;" value="${escapeHtml(val)}" oninput="updateSkillSlot(${charIndex}, '${category}', ${k}, this.value)"></td>
                </tr>`;
            }
            html += `</table>`;
            return html;
        }

        const boardAssignments = Object.create(null);
        let boardAssignmentLoadedKey = '';
        function boardAssignmentKey(chapterId, sourceKey) {
            return JSON.stringify([String(chapterId || ''), String(sourceKey || '')]);
        }
        async function loadBoardAssignments(force = false) {
            if (!remoteCampaignId || !activeChap) return;
            const chapterId = String(activeChap);
            const key = String(remoteCampaignId) + ':' + chapterId;
            if (!force && boardAssignmentLoadedKey === key) return;
            boardAssignmentLoadedKey = key;
            try {
                const response = await fetch('/api/campaigns/' + encodeURIComponent(remoteCampaignId) + '/characters', { credentials: 'same-origin' });
                const payload = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(payload.error || 'Falha ao carregar atribuições.');
                Object.keys(boardAssignments).forEach(k => delete boardAssignments[k]);
                (payload.characters || []).forEach(item => {
                    if (item.source_key && String(item.source_chapter_id || '') === chapterId) {
                        boardAssignments[boardAssignmentKey(chapterId, item.source_key)] = item.assigned_player_handle || '';
                    }
                });
            } catch (error) {
                boardAssignmentLoadedKey = '';
                console.warn('[ANITOPEBOARD] Não foi possível carregar atribuições:', error.message);
            }
        }

        function refreshChapterAssignmentsAfterSync(chapterId) {
            remoteSaveQueue.then(async () => {
                if (activeChap !== chapterId || remoteSaveFailed || remoteSyncFailed) return;
                await loadBoardAssignments(true);
                if (activeChap === chapterId) renderTab();
            });
        }

        async function assignBoardCharacter(index, removeAssignment = false) {
            const chapterId = activeChap;
            const character = appData.snapshots?.[chapterId]?.[index];
            if (!remoteCampaignId || !chapterId || !character) {
                alert('Abra um capítulo e selecione um personagem válido.');
                return;
            }
            const assignmentKey = boardAssignmentKey(chapterId, character.id);
            const currentHandle = boardAssignments[assignmentKey] || '';
            if (removeAssignment && !currentHandle) return;
            if (removeAssignment && !confirm('Retirar a atribuição de @' + currentHandle + '?')) return;
            const rawHandle = removeAssignment ? '' : prompt(currentHandle ? 'Atribuído a @' + currentHandle + '. Digite outro @ para transferir ou deixe vazio para retirar a atribuição:' : 'Digite o @nome do jogador desta campanha ou o seu próprio @nome para atribuir a ficha a você.', currentHandle);
            if (rawHandle === null) return;
            const playerHandle = rawHandle.trim().replace(/^@/, '');
            try {
                await remoteSaveQueue;
                if (remoteSaveFailed) throw new Error('Há alterações ainda não salvas. Aguarde o salvamento automático e tente novamente.');
                const syncResponse = await fetch('/api/campaigns/' + encodeURIComponent(remoteCampaignId) + '/sync-board-characters', {
                    method: 'POST', credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ chapterId })
                });
                const syncResult = await syncResponse.json().catch(() => ({}));
                if (!syncResponse.ok) throw new Error(syncResult.error || 'Não foi possível atualizar a lista de fichas.');
                const listResponse = await fetch('/api/campaigns/' + encodeURIComponent(remoteCampaignId) + '/characters', { credentials: 'same-origin' });
                const listResult = await listResponse.json().catch(() => ({}));
                if (!listResponse.ok) throw new Error(listResult.error || 'Não foi possível localizar a ficha no servidor.');
                const remoteCharacter = (listResult.characters || []).find(item =>
                    String(item.source_chapter_id || '') === String(chapterId) &&
                    String(item.source_key || '') === String(character.id || '')
                );
                if (!remoteCharacter) throw new Error('A ficha ainda não apareceu no servidor. Tente novamente em alguns segundos.');
                const assignResponse = await fetch('/api/characters/' + encodeURIComponent(remoteCharacter.id) + '/assign', {
                    method: 'POST', credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ playerHandle })
                });
                const assignResult = await assignResponse.json().catch(() => ({}));
                if (!assignResponse.ok) throw new Error(assignResult.error || 'Não foi possível atribuir a ficha.');
                boardAssignments[assignmentKey] = assignResult.character?.assigned_player_handle || (playerHandle ? playerHandle : '');
                await loadBoardAssignments(true);
                renderTab();
                alert(playerHandle ? 'Ficha de ' + (character.nome || 'personagem') + ' atribuída a @' + (assignResult.character?.assigned_player_handle || playerHandle) + '.' : 'Atribuição removida da ficha.');
            } catch (error) {
                alert(error.message || 'Falha ao atribuir a ficha.');
            }
        }

const BOARD_SYSTEM_ATTRIBUTES = {
 'GLOBAL':['ATAQUE','DEFESA','AGILIDADE','INTELIGÊNCIA'],
 'STATUS':['NEUROPSICOLOGIA','OXIGÊNIO','TEMPERATURA','STAMINA'],
 'LUTA':['FORÇA','PRECISÃO'],
 'RESISTÊNCIA':['IMUNIDADE','REFLEXO'],
 'ACROBACIA':['EQUILÍBRIO','PARKOUR'],
 'SOCIAL':['CARISMA','PERSUASÃO'],
 'SENTIDOS':['FURTIVIDADE','PERCEPÇÃO'],
 'TÉCNICA':['PILOTAGEM','MEDICINA','COZINHAR','QUÍMICA','ENGENHARIA','MECÂNICA','PSICOLOGIA','HACKING','INVESTIGAR'],
 'AUXILIARES':['CORAGEM','SORTE']
};
function updateBoardAttribute(charIndex,attribute,value){
 const character=appData.snapshots[activeChap]?.[charIndex];if(!character)return;
 if(!character.atributos||typeof character.atributos!=="object")character.atributos={};
 character.atributos[attribute]=value;saveData();
}

        function renderTab() {
            const container = document.getElementById('tab-content');
            if (activeTab === 'extras') return renderExtras(container);
            if (activeTab === 'salvar') return renderSaveTab(container);
            if (activeTab === 'dados') return renderDataTab(container);

            const chars = appData.snapshots[activeChap];
            const assignmentKey = String(remoteCampaignId || '') + ':' + String(activeChap || '');
            if (remoteCampaignId && activeChap && boardAssignmentLoadedKey !== assignmentKey) {
                loadBoardAssignments().then(() => {
                    if (chars === appData.snapshots[activeChap]) {
                        chars.forEach(c => { c.assignedHandle = boardAssignments[boardAssignmentKey(activeChap, c.id)] || ''; });
                        renderTab();
                    }
                });
            }
            chars.forEach(c => {
                c.assignedHandle = remoteCampaignId && activeChap
                    ? (boardAssignments[boardAssignmentKey(activeChap, c.id)] || '')
                    : (c.assignedHandle || '');
            });
            let html = `<button onclick="openAddCharModal()" style="margin-bottom:10px;">+ ADICIONAR EMPREGADO</button>`;

            chars.forEach((c, i) => {
                html += `<div class="char-card">
                            <div class="flex-row" style="justify-content:space-between;">
                                <div class="${escapeHtml(safeBoardClass(c.classFont))}" style="color:${escapeHtml(safeBoardColor(c.color))};">${escapeHtml(c.nome)}</div>
                                <div>
                                    <button class="btn btn-small" onclick="openEditChar(${i})" style="font-size:11px; padding:2px 5px;">Editar Perfil</button>
                                    <span style="font-size:14px; color:#000080; font-weight:bold; margin-right:5px;">${c.assignedHandle ? '@' + escapeHtml(c.assignedHandle) : 'Sem atribuição'}</span>
                                    <button class="btn btn-small" onclick="assignBoardCharacter(${i})" style="font-size:11px; padding:2px 5px;">${c.assignedHandle ? 'TROCAR @' : 'ATRIBUIR @'}</button>
                                    ${c.assignedHandle ? '<button class="btn btn-small" onclick="assignBoardCharacter(' + i + ', true)" style="font-size:11px; padding:2px 5px;">RETIRAR</button>' : ''}
                                    <button class="del-btn" onclick="delCharacter(${i})">X Deletar</button>
                                </div>
                            </div>
                            <hr style="margin:5px 0; border:1px solid var(--win-border-dark);">`;

                if (activeTab === 'atributos') {
                    c.atributos = c.atributos && typeof c.atributos === 'object' ? c.atributos : {};
                    html += '<div class="section-title">ATRIBUTOS DO PERSONAGEM</div><div class="status-grid" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;">';
                    Object.entries(BOARD_SYSTEM_ATTRIBUTES).forEach(([category, attributes]) => {
                        html += '<div class="status-block"><strong>' + escapeHtml(category) + '</strong>';
                        attributes.forEach(attribute => {
                            html += '<label style="display:block;margin-top:7px;font-size:13px;">' + escapeHtml(attribute) + '</label><input type="text" value="' + escapeHtml(c.atributos[attribute] ?? '') + '" placeholder="Número ou dado" oninput="updateBoardAttribute(' + i + ', ' + JSON.stringify(attribute) + ', this.value)">';
                        });
                        html += '</div>';
                    });
                    html += '</div>';
                }
                else if (activeTab === 'resumo') {
                    html += `
                        <div style="margin-top:8px; display:flex; gap:12px; flex-wrap:wrap;">
                            <div style="flex:1 1 220px; display:grid; gap:8px;">
                                <div class="status-block"><div class="flex-row"><strong>HP:</strong> ${inputBind(i, 'resumo', 'hp')} / ${inputBind(i, 'resumo', 'hpMax')}</div></div>
                                <div class="status-block"><div class="flex-row"><strong>STA:</strong> ${inputBind(i, 'resumo', 'sta')} / ${inputBind(i, 'resumo', 'staMax')}</div></div>
                            </div>
                            <div style="flex:1 1 320px; display:grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap:8px;">
                                <div class="status-block"><div class="flex-row">ATK: ${inputBind(i, 'resumo', 'atk')} <span class="extra-stat"><span class="extra-symbol">+</span>${inputBind(i, 'resumo', 'extraAtk')}</span> <button class="dice" onclick="rollStats(${i}, 'atk')">🎲</button></div></div>
                                <div class="status-block"><div class="flex-row">IQ:  ${inputBind(i, 'resumo', 'iq')} <button class="dice" onclick="rollStats(${i}, 'iq')">🎲</button></div></div>
                                <div class="status-block"><div class="flex-row">DEF: ${inputBind(i, 'resumo', 'def')} <span class="extra-stat"><span class="extra-symbol">+</span>${inputBind(i, 'resumo', 'extraDef')}</span> <button class="dice" onclick="rollStats(${i}, 'def')">🎲</button></div></div>
                                <div class="status-block"><div class="flex-row">AGI: ${inputBind(i, 'resumo', 'agi')} <button class="dice" onclick="rollStats(${i}, 'agi')">🎲</button></div></div>
                            </div>
                        </div>
                    `;
                }
                else if (activeTab === 'status') {
                    html += `
                        <div class="status-block" style="margin-bottom:10px;"><div class="cond-bar"><strong>COND:</strong> ${inputBind(i, 'status', 'cond', false)}</div></div>
                        <div class="status-grid">
                            <div class="status-block">NEU: ${inputBind(i, 'status', 'neu')} / ${inputBind(i, 'status', 'neuMax')}</div>
                            <div class="status-block">TEMP: ${inputBind(i, 'status', 'temp')}</div>
                            <div class="status-block">O2: ${inputBind(i, 'status', 'o2')} / ${inputBind(i, 'status', 'o2Max')}</div>
                        </div>
                    `;
                }
                else if (activeTab === 'inventario') {
                    html += `
                        <div class="inventory-grid">
                            <div class="inventory-block">CABEÇA: ${inputBind(i, 'inv', 'cabeca', false)}</div>
                            <div class="inventory-block">MÃO E.: ${inputBind(i, 'inv', 'maoe', false)}</div>
                            <div class="inventory-block">TORSO: ${inputBind(i, 'inv', 'torso', false)}</div>
                            <div class="inventory-block">MÃO D.: ${inputBind(i, 'inv', 'maod', false)}</div>
                            <div class="inventory-block">PERNAS: ${inputBind(i, 'inv', 'pernas', false)}</div>
                            <div class="inventory-block">PESO: ${inputBind(i, 'inv', 'peso')}</div>
                        </div>
                        <div class="inventory-block" style="margin-top:5px;">ITENS: ${inputBind(i, 'inv', 'itens', false, true)}</div>
                        <div class="inventory-grid" style="margin-top:5px;">
                            <div class="inventory-block">AMZ.: ${inputBind(i, 'inv', 'amizade', false)}</div>
                            <div class="inventory-block">DINHEIRO: ${inputBind(i, 'inv', 'dinheiro', false)}</div>
                        </div>
                    `;
                }
                else if (activeTab === 'skill-table') {
                    html += `
                        <div style="background:#222; color:#fff; padding:6px 10px; margin-bottom:15px; display:flex; justify-content:space-around; align-items:center; border:2px inset var(--win-border-dark);">
                            <div class="flex-row" style="font-size:20px;"><strong>S:</strong> ${inputBind(i, 'skills', 's', true, false, 'xp-num')}</div>
                            <div class="flex-row" style="font-size:20px;"><strong>O:</strong> ${inputBind(i, 'skills', 'o', true, false, 'xp-num')}</div>
                            <div class="flex-row" style="font-size:20px;"><strong>C:</strong> ${inputBind(i, 'skills', 'c', true, false, 'xp-num')}</div>
                            <div class="flex-row" style="font-size:20px;"><strong>P:</strong> ${inputBind(i, 'skills', 'p', true, false, 'xp-num')}</div>
                        </div>

                        <div style="display:flex; flex-direction:row; gap:15px; align-items:flex-start;">
                            
                            <div style="flex:1; display:flex; flex-direction:column;">
                                ${renderSkillTableBlock(i, 'nat', 'NATURAIS')}
                                <button class="btn" style="width:100%; font-size:16px; padding:8px; margin-top:-5px; background:var(--title-blue); color:#fff; border-color:var(--win-border-light);" onclick="openTeachModal(${i})">
                                    ENSINAR
                                </button>
                            </div>

                            <div style="flex:1;">
                                ${renderSkillTableBlock(i, 'apr', 'APRENDENDO')}
                            </div>

                            <div style="flex:1;">
                                ${renderSkillTableBlock(i, 'apd', 'APRENDIDAS')}
                            </div>
                            
                        </div>
                    `;
                }
                else if (activeTab === 'skill-path') {
                    html += `<div style="margin-bottom:5px; font-weight:bold;">S: ${escapeHtml(c.skills.s)} | O: ${escapeHtml(c.skills.o)} | C: ${escapeHtml(c.skills.c)} | P: ${escapeHtml(c.skills.p)}</div>`;
                    ['fisico', 'tecnica', 'social', 'mental'].forEach(cat => {
                        html += `<div class="section-title">${escapeHtml(cat.toUpperCase())}</div><div class="grid-4">`;
                        skillShop[cat].forEach(sk => {
                            let custoTexto = `S${sk.req.s} O${sk.req.o} C${sk.req.c} P${sk.req.p}`.replace(/[A-Z]0/g, '').trim();
                            if (sk.nome === 'NERD' && sk.req.p === 999) {
                                custoTexto = custoTexto.replace('P999', 'C0 P999');
                            }
                            let canBuy = c.skills.s >= sk.req.s && c.skills.o >= sk.req.o && c.skills.c >= sk.req.c && c.skills.p >= sk.req.p;
                            if (sk.nome === 'NERD') {
                                canBuy = canBuy && c.skills.c === 0;
                            }
                            if (sk.nome === "You Can't See Me!") {
                                canBuy = canBuy && c.skills.c === -8000;
                            }
                            const safeSkillName = JSON.stringify(sk.nome).replace(/"/g, '&quot;');
                            html += `<div class="skill-path-card">
                                <strong>${sk.nome}</strong><br>Req: ${custoTexto}<br>
                                <button ${canBuy ? '' : 'disabled'} onclick="buySkill(${i}, ${safeSkillName}, ${sk.req.s}, ${sk.req.o}, ${sk.req.c}, ${sk.req.p})">
                                    COMPRAR
                                </button>
                            </div>`;
                        });
                        html += `</div>`;
                    });
                }
                html += `</div>`;
            });
            container.innerHTML = html;

            // Auto-hide empty extra stats on render
            autoHideExtraStats();

            // Atualiza Target List se um char foi adicionado/removido
            updateCombatTargets();
        }

        function renderSaveTab(container) {
            const chapter = getActiveChapter();
            const act = chapter ? appData.acts.find(a => a.id === chapter.actId) : null;
            container.innerHTML = `
                <div class="char-card">
                    <div class="section-title">SALVAMENTO</div>
                    <p>As alterações são salvas automaticamente na campanha. Este botão força uma sincronização imediata do capítulo atual com o servidor.</p>
                    <div class="flex-row" style="margin-top:12px; flex-wrap:wrap;">
                        <button onclick="saveCampaignNow('chapter')">Salvar Capítulo Agora</button>
                        <button onclick="saveCampaignNow('campaign')">Salvar Campanha Inteira</button>
                    </div>
                    <p id="save-action-status" role="status" aria-live="polite">Pronto para salvar.</p>
                </div>
                <div class="char-card">
                    <div class="section-title">JSON DO CAPÍTULO</div>
                    <div class="status-grid">
                        <div class="status-block"><strong>Ato:</strong> ${act ? escapeHtml(act.name) : 'Nenhum'}</div>
                        <div class="status-block"><strong>Capítulo:</strong> ${chapter ? escapeHtml(chapter.name) : 'Nenhum'}</div>
                        <div class="status-block"><strong>Personagens:</strong> ${(appData.snapshots[activeChap] || []).length}</div>
                    </div>
                    <div class="flex-row" style="margin-top:12px; flex-wrap:wrap;">
                        <button onclick="exportChapter()">Exportar Capítulo Atual</button>
                        <button onclick="document.getElementById('chapter-import-replace').click()">Importar e Substituir Atual</button>
                        <button onclick="document.getElementById('chapter-import-new').click()">Importar como Novo Capítulo</button>
                    </div>
                    <input type="file" id="chapter-import-replace" accept="application/json,.json" class="hidden" onchange="importChapter(event, 'replace')">
                    <input type="file" id="chapter-import-new" accept="application/json,.json" class="hidden" onchange="importChapter(event, 'new')">
                    <p style="margin-top:10px; font-size:12px;">
                        O JSON do capítulo guarda os status, inventário, XP e skills do snapshot atual. Amigos, inimigos, lojas e sons continuam no backup da campanha inteira.
                    </p>
                </div>
            `;
        }

        function renderDataTab(container) {
            container.innerHTML = `
                <div class="char-card">
                    <div class="section-title">DADOS − ANITOPE RNG</div>
                    <p>Abra o RGN em outra aba para manter esta campanha aberta. Assim você pode continuar editando o ANITOPEBOARD e alternar para a sala de dados quando precisar.</p>
                    <div class="flex-row" style="margin-top:14px; flex-wrap:wrap;">
                        <a class="btn" href="/room.html?campaign=${encodeURIComponent(remoteCampaignId)}" target="_blank" rel="noopener noreferrer">ABRIR RGN EM NOVA ABA ↗</a>
                        <button onclick="saveCampaignNow('campaign')">Salvar Campanha Agora</button>
                    </div>
                    <p style="margin-top:12px;font-size:12px;">O RGN abre em uma interface separada, já vinculada a esta campanha. O Mestre pode criar uma sala ou compartilhar o código com os jogadores participantes.</p>
                </div>
            `;
        }

        function switchExtraTab(tab) {
            activeExtraTab = tab;
            saveUiState();
            renderTab();
        }

        function renderExtras(container) {
            const categories = [
                { key: 'musicas', label: 'MÚSICA' },
                { key: 'temas', label: 'TEMAS' },
                { key: 'ambiente', label: 'AMBIENTE' },
                { key: 'efeitos', label: 'EFEITOS' }
            ];

            let content = `
                <h2>EXTRAS</h2>
                <div class="subtabs">
                    <button class="subtab ${activeExtraTab === 'som' ? 'active' : ''}" onclick="switchExtraTab('som')">SOM</button>
                    <button class="subtab ${activeExtraTab === 'amigos' ? 'active' : ''}" onclick="switchExtraTab('amigos')">AMIGOS</button>
                    <button class="subtab ${activeExtraTab === 'pets' ? 'active' : ''}" onclick="switchExtraTab('pets')">PETS</button>
                    <button class="subtab ${activeExtraTab === 'inimigos' ? 'active' : ''}" onclick="switchExtraTab('inimigos')">INIMIGOS</button>
                    <button class="subtab ${activeExtraTab === 'lojas' ? 'active' : ''}" onclick="switchExtraTab('lojas')">LOJAS</button>
                    <button class="subtab ${activeExtraTab === 'visualizacao' ? 'active' : ''}" onclick="switchExtraTab('visualizacao')">VISUALIZAÇÃO</button>
                </div>
            `;

            if (activeExtraTab === 'som') {
                content += `<p style="margin-bottom:10px;">Cada categoria de áudio tem sua própria fila e controles.</p><div style="display:flex; flex-direction:column; gap:12px;">`;
                content += categories.map(cat => {
                    const list = audioCategories[cat.key] || [];
                    const current = list[currentAudioIndex[cat.key]];
                    return `
                        <div class="char-card audio-card">
                            <div style="font-weight:bold; margin-bottom:8px;">${cat.label}</div>
                            <p style="margin-bottom:8px;">Importe uma pasta de arquivos de áudio. As trilhas ficam salvas na campanha e aparecem no painel ÁUDIO da Room.</p>
                            <input type="file" id="audio-upload-${cat.key}" webkitdirectory directory multiple accept="audio/*" onchange="loadMusic(event, '${cat.key}')" style="margin: 10px 0; width:100%;">
                            <div id="audio-library-status-${cat.key}" class="tiny" role="status" aria-live="polite">${escapeHtml(audioCategoryStatus[cat.key] || '')}</div>
                            <div style="background:#000; color:#05ffa1; padding:10px; font-family:'VT323'; margin-bottom:10px;">
                                SELECIONADA: <span id="current-track-${cat.key}">${current ? escapeHtml(current.title || current.name) : 'Nenhuma música carregada'}</span>
                            </div>
                            <div style="display:flex; flex-wrap:wrap; gap:12px; margin-bottom:10px; align-items:center;">
                                <div>Itens na fila: <strong>${list.length}</strong></div>
                                <button class="btn btn-small" onclick="clearMusicQueue('${cat.key}')">Excluir Fila</button>
                                <label style="display:flex; align-items:center; gap:6px;">
                                    Volume:
                                    <input type="range" min="0" max="1" step="0.05" value="${audioVolumes[cat.key] ?? 1}" onchange="setAudioVolume('${cat.key}', this.value)">
                                </label>
                            </div>
                            <div class="flex-row" style="flex-wrap:wrap; gap:8px;">
                                <button onclick="prevMusic('${cat.key}')">|<< Ant</button>
                                <button onclick="playCurrentMusic('${cat.key}')">Tocar</button>
                                <button onclick="pauseCurrentMusic('${cat.key}')">Pausar</button>
                                <button onclick="toggleLoop('${cat.key}')" id="loop-btn-${cat.key}">LOOP: OFF</button>
                                <button onclick="nextMusic('${cat.key}')">Prox >>|</button>
                            </div>
                        </div>
                    `;
                }).join('');
                content += `</div>`;
            } else if (activeExtraTab === 'amigos') {
                content += `
                    <div class="flex-row" style="margin-bottom:10px; gap:8px; flex-wrap:wrap; align-items:center;">
                        <button onclick="addExtraFriend()">+ ADICIONAR AMIGO</button>
                        <button onclick="exportExtraEntity('friend')">EXPORTAR</button>
                        <button onclick="importExtraEntity('friend')">IMPORTAR</button>
                    </div>
                `;
                content += (appData.extraFriends || []).map((friend, i) => `
                    <div class="char-card">
                        <div class="flex-row" style="justify-content:space-between; align-items:center;">
                            <div class="${escapeHtml(safeBoardClass(friend.classFont))}" style="color:${escapeHtml(safeBoardColor(friend.color))}; font-size:24px; font-weight:bold;">${escapeHtml(friend.nome || 'Amigo')}</div>
                            <div>
                                <button class="btn btn-small" onclick="openEditChar(${i}, 'friend')" style="font-size:11px; padding:2px 5px;">Editar Perfil</button>
                                <button class="del-btn" onclick="deleteExtraFriend(${i})">X Deletar</button>
                            </div>
                        </div>
                        <hr style="margin:5px 0; border:1px solid var(--win-border-dark);">
                        
                        <!-- Stats -->
                        <div style="margin-top:8px; display:flex; gap:12px; flex-wrap:wrap;">
                            <div style="flex:1 1 220px; display:grid; gap:8px;">
                                <div class="status-block"><div class="flex-row"><strong>HP:</strong> ${extraInputBind('friend', i, 'resumo', 'hp')} / ${extraInputBind('friend', i, 'resumo', 'hpMax')}</div></div>
                                <div class="status-block"><div class="flex-row"><strong>STA:</strong> ${extraInputBind('friend', i, 'resumo', 'sta')} / ${extraInputBind('friend', i, 'resumo', 'staMax')}</div></div>
                            </div>
                            <div style="flex:1 1 320px; display:grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap:8px;">
                                <div class="status-block"><div class="flex-row">ATK: ${extraInputBind('friend', i, 'resumo', 'atk')} <button class="dice" onclick="rollExtraStats('friend', ${i}, 'atk')">🎲</button></div></div>
                                <div class="status-block"><div class="flex-row">IQ: ${extraInputBind('friend', i, 'resumo', 'iq')} <button class="dice" onclick="rollExtraStats('friend', ${i}, 'iq')">🎲</button></div></div>
                                <div class="status-block"><div class="flex-row">DEF: ${extraInputBind('friend', i, 'resumo', 'def')} <button class="dice" onclick="rollExtraStats('friend', ${i}, 'def')">🎲</button></div></div>
                                <div class="status-block"><div class="flex-row">AGI: ${extraInputBind('friend', i, 'resumo', 'agi')} <button class="dice" onclick="rollExtraStats('friend', ${i}, 'agi')">🎲</button></div></div>
                            </div>
                        </div>
                        
                        <!-- Inventory -->
                        <div style="margin-top:10px; font-weight:bold; font-size:16px;">INVENTÁRIO:</div>
                        <div class="inventory-grid" style="margin-top:5px;">
                            <div class="inventory-block">CABEÇA: ${extraInputBind('friend', i, 'inv', 'cabeca', false)}</div>
                            <div class="inventory-block">MÃO E.: ${extraInputBind('friend', i, 'inv', 'maoe', false)}</div>
                            <div class="inventory-block">TORSO: ${extraInputBind('friend', i, 'inv', 'torso', false)}</div>
                            <div class="inventory-block">MÃO D.: ${extraInputBind('friend', i, 'inv', 'maod', false)}</div>
                            <div class="inventory-block">PERNAS: ${extraInputBind('friend', i, 'inv', 'pernas', false)}</div>
                            <div class="inventory-block">PESO: ${extraInputBind('friend', i, 'inv', 'peso')}</div>
                        </div>
                        <div class="inventory-block" style="margin-top:5px;">ITENS: ${extraInputBind('friend', i, 'inv', 'itens', false, true)}</div>
                        <div class="inventory-grid" style="margin-top:5px;">
                            <div class="inventory-block">AMZ.: ${extraInputBind('friend', i, 'inv', 'amizade', false)}</div>
                            <div class="inventory-block">DINHEIRO: ${extraInputBind('friend', i, 'inv', 'dinheiro', false)}</div>
                        </div>
                    </div>
                `).join('');
            } else if (activeExtraTab === 'pets') {
                const ownerOptions = (appData.snapshots[activeChap] || []).map((c, i) => `<option value="${i}" ${String(activePetOwner) === String(i) ? 'selected' : ''}>${escapeHtml(c.nome)}</option>`).join('');
                const petsForOwner = (appData.extraPets || []).filter(pet => String(pet.dono || '') === String(activePetOwner));

                content += `
                    <div class="flex-row" style="margin-bottom:10px; gap:8px; align-items:center; flex-wrap:wrap;">
                        <strong>DONO:</strong>
                        <select onchange="setActivePetOwner(this.value); renderTab();">
                            <option value="">Nenhum</option>
                            ${ownerOptions}
                        </select>
                        <button onclick="addExtraPet()">+ ADICIONAR PET</button>
                    </div>
                `;

                if (!activePetOwner) {
                    content += `<p style="margin-bottom:10px;">Escolha um dono para ver seus pets e adicionar novos.</p>`;
                } else {
                    content += petsForOwner.map((pet, i) => {
                        const globalIndex = (appData.extraPets || []).findIndex(item => item === pet);
                        return `
                            <div class="char-card">
                                <div class="flex-row" style="justify-content:space-between; align-items:center;">
                                    <div class="${escapeHtml(safeBoardClass(getPetClassFont(pet)))}" style="color:${escapeHtml(safeBoardColor(pet.color))}; font-size:24px; font-weight:bold;">${escapeHtml(pet.nome || 'Pet')}</div>
                                    <div>
                                        <button class="btn btn-small" onclick="openEditChar(${globalIndex}, 'pet')" style="font-size:11px; padding:2px 5px;">Editar Perfil</button>
                                        <button class="del-btn" onclick="deleteExtraPet(${globalIndex})">X Deletar</button>
                                    </div>
                                </div>
                                <hr style="margin:5px 0; border:1px solid var(--win-border-dark);">
                                
                                <div style="margin-top:8px; display:grid; gap:8px; grid-template-columns: repeat(2, minmax(0, 1fr));">
                                    <div class="status-block">NOME: ${extraInputBind('pet', globalIndex, 'root', 'nome', false)}</div>
                                    <div class="status-block">HP: ${extraInputBind('pet', globalIndex, 'resumo', 'hp')} / ${extraInputBind('pet', globalIndex, 'resumo', 'hpMax')}</div>
                                    <div class="status-block">ATK: ${extraInputBind('pet', globalIndex, 'resumo', 'atk')}</div>
                                    <div class="status-block">DEF: ${extraInputBind('pet', globalIndex, 'resumo', 'def')}</div>
                                    <div class="status-block">IQ: ${extraInputBind('pet', globalIndex, 'resumo', 'iq')}</div>
                                    <div class="status-block">AGI: ${extraInputBind('pet', globalIndex, 'resumo', 'agi')}</div>
                                </div>
                                
                                <div style="margin-top:10px; font-weight:bold; font-size:16px;">INVENTÁRIO:</div>
                                <div class="inventory-grid" style="margin-top:5px; display:grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap:8px;">
                                    <div class="inventory-block">CABEÇA: ${extraInputBind('pet', globalIndex, 'inv', 'cabeca', false)}</div>
                                    <div class="inventory-block">MÃO E.: ${extraInputBind('pet', globalIndex, 'inv', 'maoe', false)}</div>
                                    <div class="inventory-block">TORSO: ${extraInputBind('pet', globalIndex, 'inv', 'torso', false)}</div>
                                    <div class="inventory-block">MÃO D.: ${extraInputBind('pet', globalIndex, 'inv', 'maod', false)}</div>
                                    <div class="inventory-block">PERNAS: ${extraInputBind('pet', globalIndex, 'inv', 'pernas', false)}</div>
                                </div>
                                <div class="inventory-block" style="margin-top:5px;">DONO: ${extraInputBind('pet', globalIndex, 'root', 'dono', false)}</div>
                            </div>
                        `;
                    }).join('');
                    if (petsForOwner.length === 0) content += `<p style="margin-top:10px;">Nenhum pet cadastrado para este dono.</p>`;
                }
            } else if (activeExtraTab === 'inimigos') {
                content += `
                    <div class="flex-row" style="margin-bottom:10px; gap:8px; flex-wrap:wrap; align-items:center;">
                        <button onclick="addExtraEnemy()">+ ADICIONAR INIMIGO</button>
                        <button onclick="exportExtraEntity('enemy')">EXPORTAR</button>
                        <button onclick="importExtraEntity('enemy')">IMPORTAR</button>
                    </div>
                `;
                content += (appData.extraEnemies || []).map((enemy, i) => `
                    <div class="enemy-card">
                        <div class="flex-row" style="justify-content:space-between; align-items:center;">
                            <div class="${escapeHtml(safeBoardClass(enemy.classFont))}" style="color:${escapeHtml(safeBoardColor(enemy.color, '#ff4d4d'))}; font-size:24px; font-weight:bold;">${escapeHtml(enemy.nome || 'Inimigo')}</div>
                            <div class="flex-row" style="gap:6px;">
                                <button class="btn btn-small" onclick="openEditChar(${i}, 'enemy')" style="font-size:11px; padding:2px 5px;">Editar Perfil</button>
                                <button class="btn btn-small" onclick="duplicateExtraEnemy(${i})" style="font-size:11px; padding:2px 5px;">Duplicar</button>
                                <button class="del-btn" onclick="deleteExtraEnemy(${i})">X Deletar</button>
                            </div>
                        </div>
                        <hr style="margin:5px 0; border:1px solid #4a0000;">
                        
                        <!-- Stats -->
                        <div style="margin-top:8px; display:flex; gap:12px; flex-wrap:wrap;">
                            <div style="flex:1 1 220px; display:grid; gap:8px;">
                                <div class="status-block"><div class="flex-row"><strong>HP:</strong> ${extraInputBind('enemy', i, 'resumo', 'hp')} / ${extraInputBind('enemy', i, 'resumo', 'hpMax')}</div></div>
                                <div class="status-block"><div class="flex-row"><strong>STA:</strong> ${extraInputBind('enemy', i, 'resumo', 'sta')} / ${extraInputBind('enemy', i, 'resumo', 'staMax')}</div></div>
                            </div>
                            <div style="flex:1 1 320px; display:grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap:8px;">
                                <div class="status-block"><div class="flex-row">ATK: ${extraInputBind('enemy', i, 'resumo', 'atk')} <button class="dice" onclick="rollExtraStats('enemy', ${i}, 'atk')">🎲</button></div></div>
                                <div class="status-block"><div class="flex-row">IQ: ${extraInputBind('enemy', i, 'resumo', 'iq')} <button class="dice" onclick="rollExtraStats('enemy', ${i}, 'iq')">🎲</button></div></div>
                                <div class="status-block"><div class="flex-row">DEF: ${extraInputBind('enemy', i, 'resumo', 'def')} <button class="dice" onclick="rollExtraStats('enemy', ${i}, 'def')">🎲</button></div></div>
                                <div class="status-block"><div class="flex-row">AGI: ${extraInputBind('enemy', i, 'resumo', 'agi')} <button class="dice" onclick="rollExtraStats('enemy', ${i}, 'agi')">🎲</button></div></div>
                            </div>
                        </div>
                        
                        <!-- Inventory -->
                        <div style="margin-top:10px; font-weight:bold; font-size:16px;">INVENTÁRIO:</div>
                        <div class="inventory-grid" style="margin-top:5px;">
                            <div class="inventory-block">CABEÇA: ${extraInputBind('enemy', i, 'inv', 'cabeca', false)}</div>
                            <div class="inventory-block">MÃO E.: ${extraInputBind('enemy', i, 'inv', 'maoe', false)}</div>
                            <div class="inventory-block">TORSO: ${extraInputBind('enemy', i, 'inv', 'torso', false)}</div>
                            <div class="inventory-block">MÃO D.: ${extraInputBind('enemy', i, 'inv', 'maod', false)}</div>
                            <div class="inventory-block">PERNAS: ${extraInputBind('enemy', i, 'inv', 'pernas', false)}</div>
                            <div class="inventory-block">PESO: ${extraInputBind('enemy', i, 'inv', 'peso')}</div>
                        </div>
                        <div class="inventory-block" style="margin-top:5px;">ITENS: ${extraInputBind('enemy', i, 'inv', 'itens', false, true)}</div>
                        
                        <!-- Extra fields for enemy -->
                        <div class="inventory-block" style="margin-top:5px;">OBS.: ${extraInputBind('enemy', i, 'root', 'obs', false, true)}</div>
                    </div>
                `).join('');
            } else if (activeExtraTab === 'lojas') {
                content += `<div class="flex-row" style="margin-bottom:10px;"><button onclick="addExtraShop()">+ ADICIONAR ITEM NA LOJA</button></div>`;
                content += (appData.shops || []).map((shop, i) => `
                    <div class="shop-item-card">
                        <div class="flex-row" style="justify-content:space-between; align-items:center; margin-bottom:8px;">
                            <strong>${escapeHtml(shop.nome || 'Item')}</strong>
                            <button class="del-btn" onclick="deleteExtraShop(${i})">X</button>
                        </div>
                        <div class="status-grid">
                            <div class="status-block">Nome do Item: <input value="${escapeHtml(shop.nome || '')}" oninput="updateExtraShop(${i}, 'nome', this.value)"></div>
                            <div class="status-block" style="color:green;">Compra: <input class="num" value="${escapeHtml(shop.compra || '')}" oninput="updateExtraShop(${i}, 'compra', this.value)"></div>
                            <div class="status-block" style="color:red;">Venda: <input class="num" value="${escapeHtml(shop.venda || '')}" oninput="updateExtraShop(${i}, 'venda', this.value)"></div>
                        </div>
                        <div style="margin-top:10px; display:flex; flex-wrap:wrap; gap:10px; align-items:center; justify-content:space-between;">
                            <label style="flex:1; min-width:180px;">
                                Personagem:
                                <select id="shop-char-${i}" style="width:100%;" onchange="updateShopMoneyDisplay(${i})">
                                    ${(appData.snapshots[activeChap] || []).map((c, idx) => `<option value="${idx}">${escapeHtml(c.nome)}</option>`).join('')}
                                </select>
                            </label>
                            <div id="shop-money-display-${i}" class="status-block" style="flex:1; min-width:120px; text-align:center; background:#fff; border:1px solid var(--win-border-dark); padding:6px; font-weight:bold; color:green;">
                                Dinheiro: $0,00
                            </div>
                            <button class="btn btn-small" onclick="transactShop(${i}, 'buy')">COMPRAR</button>
                            <button class="btn btn-small" onclick="transactShop(${i}, 'sell')">VENDER</button>
                        </div>
                    </div>
                `).join('');
            } else if (activeExtraTab === 'visualizacao') {
                content += `
                    <div class="extra-card">
                        <p style="margin-bottom:8px;">Selecione um arquivo para visualizar diretamente:</p>
                        <input type="file" accept=".txt,.doc,.docx,.png,.jpg,.jpeg,.pdf" onchange="loadExtraViewer(this.files[0])" style="width:100%; margin-bottom:10px;">
                        <div id="viewer-output" style="border:2px inset var(--win-border-dark); background:#fff; min-height:400px; padding:10px; overflow:auto;"></div>
                    </div>
                `;
            }

            container.innerHTML = content;
            
            // Initialize money display for all shops after rendering
            if (activeExtraTab === 'lojas') {
                (appData.shops || []).forEach((_, i) => {
                    updateShopMoneyDisplay(i);
                });
            }
        }

        function exportExtraEntity(type) {
            const list = type === 'friend' ? appData.extraFriends : appData.extraEnemies;
            const selectedIndex = prompt(`Digite o índice do ${type === 'friend' ? 'amigo' : 'inimigo'} para exportar (começando em 0):`);
            const index = Number(selectedIndex);
            if (!Number.isInteger(index) || index < 0 || !list || !list[index]) {
                alert('Índice inválido.');
                return;
            }
            const obj = JSON.stringify(list[index], null, 2);
            const blob = new Blob([obj], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${type === 'friend' ? 'amigo' : 'inimigo'}-${index}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        }

        function importExtraEntity(type) {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'application/json,.json';
            input.onchange = (event) => {
                const file = event.target.files && event.target.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        const parsed = JSON.parse(e.target.result);
                        const list = type === 'friend' ? appData.extraFriends : appData.extraEnemies;
                        const normalized = normalizeExtraList([parsed], type === 'friend' ? 'Amigo' : 'Inimigo')[0];
                        if (!normalized || !normalized.nome) throw new Error('Objeto inválido');
                        list.push(normalized);
                        saveData();
                        renderTab();
                        alert('Objeto importado com sucesso.');
                    } catch (err) {
                        alert('Não foi possível importar este objeto.');
                    }
                };
                reader.readAsText(file);
            };
            input.click();
        }

        function addExtraFriend() {
            document.getElementById('new-friend-name').value = '';
            document.getElementById('add-friend-modal').classList.remove('hidden');
        }

        function confirmAddFriend() {
            let nome = document.getElementById('new-friend-name').value;
            let cor = document.getElementById('new-friend-color').value;
            let font = document.getElementById('new-friend-font').value;

            if (nome.trim() !== "") {
                appData.extraFriends = appData.extraFriends || [];
                appData.extraFriends.push({
                    id: nome + '_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
                    nome: nome, classFont: font, color: cor,
                    resumo: { hp: 100, hpMax: 100, sta: 50, staMax: 50, atk: 10, def: 10, agi: 10, iq: 100, extraAtk: 0, extraDef: 0 },
                    status: { cond: '', neu: 100, neuMax: 100, o2: 100, o2Max: 100, temp: 0 },
                    inv: { cabeca: '', torso: '', pernas: '', maoe: '', maod: '', itens: '', peso: 0, amizade: '', dinheiro: 0 },
                    skills: { s: 0, o: 0, c: 0, p: 0, nat: '', apr: '', apd: '' }
                });
                saveData(); renderTab(); document.getElementById('add-friend-modal').classList.add('hidden');
                document.getElementById('new-friend-name').value = '';
            }
        }

        function deleteExtraFriend(index) {
            if (confirm("Deletar Amigo?")) {
                appData.extraFriends.splice(index, 1);
                saveData();
                renderTab();
            }
        }

        function addExtraEnemy() {
            document.getElementById('new-enemy-name').value = '';
            document.getElementById('add-enemy-modal').classList.remove('hidden');
        }

        function confirmAddEnemy() {
            let nome = document.getElementById('new-enemy-name').value;
            let cor = document.getElementById('new-enemy-color').value;
            let font = document.getElementById('new-enemy-font').value;

            if (nome.trim() !== "") {
                appData.extraEnemies = appData.extraEnemies || [];
                appData.extraEnemies.push({
                    id: nome + '_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
                    nome: nome, classFont: font, color: cor,
                    resumo: { hp: 100, hpMax: 100, sta: 50, staMax: 50, atk: 10, def: 10, agi: 10, iq: 100, extraAtk: 0, extraDef: 0 },
                    status: { cond: '', neu: 100, neuMax: 100, o2: 100, o2Max: 100, temp: 0 },
                    inv: { cabeca: '', torso: '', pernas: '', maoe: '', maod: '', itens: '', peso: 0, amizade: '', dinheiro: 0 },
                    skills: { s: 0, o: 0, c: 0, p: 0, nat: '', apr: '', apd: '' },
                    obs: '',
                    visible: false
                });
                saveData(); renderTab(); document.getElementById('add-enemy-modal').classList.add('hidden');
                document.getElementById('new-enemy-name').value = '';
            }
        }

        function duplicateExtraEnemy(index) {
            const clone = JSON.parse(JSON.stringify(appData.extraEnemies[index]));
            clone.nome = `${clone.nome} (Cópia)`;
            appData.extraEnemies.splice(index + 1, 0, clone);
            saveData();
            renderTab();
        }

        function deleteExtraEnemy(index) {
            if (confirm("Deletar Inimigo?")) {
                appData.extraEnemies.splice(index, 1);
                saveData();
                renderTab();
            }
        }

        function setActivePetOwner(value) {
            activePetOwner = value;
            saveUiState();
        }

        function addExtraPet() {
            const ownerSelect = document.getElementById('new-pet-owner');
            if (ownerSelect) {
                ownerSelect.innerHTML = `
                    <option value="">Nenhum</option>
                    ${(appData.snapshots[activeChap] || []).map((c, i) => `<option value="${i}" ${String(activePetOwner) === String(i) ? 'selected' : ''}>${escapeHtml(c.nome)}</option>`).join('')}
                `;
                if (activePetOwner) ownerSelect.value = activePetOwner;
            }
            document.getElementById('new-pet-name').value = '';
            document.getElementById('add-pet-modal').classList.remove('hidden');
        }

        function confirmAddPet() {
            let nome = document.getElementById('new-pet-name').value;
            let cor = document.getElementById('new-pet-color').value;
            let font = document.getElementById('new-pet-font').value;
            let dono = document.getElementById('new-pet-owner') ? document.getElementById('new-pet-owner').value : '';

            if (nome.trim() !== "") {
                appData.extraPets = appData.extraPets || [];
                appData.extraPets.push({
                    id: nome + '_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
                    nome: nome, classFont: font, color: cor,
                    resumo: { hp: 100, hpMax: 100, atk: 10, def: 10, agi: 10, iq: 100 },
                    inv: { cabeca: '', torso: '', pernas: '', maoe: '', maod: '' },
                    dono: dono || activePetOwner || ''
                });
                saveData(); renderTab(); document.getElementById('add-pet-modal').classList.add('hidden');
                document.getElementById('new-pet-name').value = '';
            }
        }

        function deleteExtraPet(index) {
            if (confirm("Deletar Pet?")) {
                appData.extraPets.splice(index, 1);
                saveData();
                renderTab();
            }
        }

        function openEditChar(index, type = 'char') {
            let c;
            if (type === 'char') {
                c = appData.snapshots[activeChap][index];
            } else if (type === 'friend') {
                c = appData.extraFriends[index];
            } else if (type === 'enemy') {
                c = appData.extraEnemies[index];
            } else if (type === 'pet') {
                c = appData.extraPets[index];
            }
            document.getElementById('edit-char-type').value = type;
            document.getElementById('edit-char-index').value = index;
            document.getElementById('edit-char-name').value = c.nome;
            document.getElementById('edit-char-color').value = c.color || '#000000';
            document.getElementById('edit-char-font').value = c.classFont || 'char-Custom';

            const titleSpan = document.querySelector('#edit-char-modal .title-bar span');
            if (titleSpan) {
                if (type === 'char') titleSpan.innerText = 'EDITAR EMPREGADO';
                else if (type === 'friend') titleSpan.innerText = 'EDITAR AMIGO';
                else if (type === 'enemy') titleSpan.innerText = 'EDITAR INIMIGO';
                else if (type === 'pet') titleSpan.innerText = 'EDITAR PET';
            }

            document.getElementById('edit-char-modal').classList.remove('hidden');
        }

        function addExtraShop() {
            appData.shops = appData.shops || [];
            appData.shops.push({ nome: '', compra: 0, venda: 0 });
            saveData();
            renderTab();
        }

        function updateExtraShop(index, field, value) {
            let val = value;
            if (!isNaN(val) && val !== '') val = Number(val);
            appData.shops[index][field] = val;
            saveData();
        }

        function deleteExtraShop(index) {
            if (confirm("Remover item da loja?")) {
                appData.shops.splice(index, 1);
                saveData();
                renderTab();
            }
        }

        function updateShopMoneyDisplay(shopIdx) {
            const select = document.getElementById(`shop-char-${shopIdx}`);
            const display = document.getElementById(`shop-money-display-${shopIdx}`);
            if (!select || !display) return;
            
            const rawVal = select.value;
            let charIdx = parseInt(rawVal, 10);
            if (isNaN(charIdx)) charIdx = select.selectedIndex >= 0 ? select.selectedIndex : 0;
            
            const chars = appData.snapshots[activeChap] || [];
            const char = chars[charIdx];
            
            if (char) {
                const money = Number(char.inv.dinheiro) || 0;
                display.textContent = `Dinheiro: $${formatMoneyDisplay(money)}`;
            }
        }

        function transactShop(shopIdx, action) {
            const select = document.getElementById(`shop-char-${shopIdx}`);
            if (!select) return;
            // Robustly parse selected character index; fallback to first available char
            const rawVal = select.value;
            let charIdx = parseInt(rawVal, 10);
            if (isNaN(charIdx)) charIdx = select.selectedIndex >= 0 ? select.selectedIndex : 0;
            const chars = appData.snapshots[activeChap] || [];
            const char = chars[charIdx];
            const item = appData.shops[shopIdx];

            if (!char || !item) return;

            if (action === 'buy') {
                const currentMoney = Number(char.inv.dinheiro) || 0;
                const price = Number(item.compra) || 0;
                if (currentMoney >= price) {
                    char.inv.dinheiro = currentMoney - price;
                    const currentItems = (char.inv.itens || "").trim();
                    char.inv.itens = currentItems ? `${currentItems}, ${item.nome}` : item.nome;
                    logMsg(`${char.nome} comprou [${item.nome}] por $${formatMoneyDisplay(price)}.`);
                    saveData();
                    updateShopMoneyDisplay(shopIdx);
                } else {
                    alert(`${char.nome} não tem dinheiro suficiente para comprar ${item.nome}!`);
                    return;
                }
            } else if (action === 'sell') {
                const inventory = (char.inv.itens || "").split(',').map(i => i.trim()).filter(i => i);
                const itemIndex = inventory.indexOf(item.nome);
                if (itemIndex > -1) {
                    inventory.splice(itemIndex, 1);
                    char.inv.itens = inventory.join(', ');
                    const sale = Number(item.venda) || 0;
                    char.inv.dinheiro = (Number(char.inv.dinheiro) || 0) + sale;
                    logMsg(`${char.nome} vendeu [${item.nome}] por $${formatMoneyDisplay(sale)}.`);
                    saveData();
                    updateShopMoneyDisplay(shopIdx);
                } else {
                    alert(`${char.nome} não possui [${item.nome}] no inventário para vender!`);
                    return;
                }
            }
        }

        function loadExtraViewer(file) {
            if (!file) return;
            const output = document.getElementById('viewer-output');
            if (!output) return;
            const url = URL.createObjectURL(file);
            const type = file.type || '';
            const name = file.name || 'arquivo';

            if (type.startsWith('image/')) {
                output.innerHTML = `<img src="${url}" style="max-width:100%; display:block; margin:auto;">`;
            } else if (type === 'application/pdf' || name.toLowerCase().endsWith('.pdf')) {
                output.innerHTML = `<iframe src="${url}" style="width:100%; height:500px; border:none;"></iframe>`;
            } else if (type.includes('word') || name.toLowerCase().endsWith('.docx') || name.toLowerCase().endsWith('.doc')) {
                output.innerHTML = `<div style="text-align:center;"><p>Arquivos DOCX não renderizam nativamente na aba.</p><br><a href="${url}" download="${escapeHtml(name)}" class="btn">Baixar Arquivo para o Computador</a></div>`;
            } else if (type.startsWith('text/') || name.toLowerCase().endsWith('.txt') || name.toLowerCase().endsWith('.json')) {
                const reader = new FileReader();
                reader.onload = function (e) {
                    output.innerHTML = `<textarea readonly style="width:100%; height:450px; background:#fff; color:#000; font-family:var(--font-sys); border:none; padding:10px;">${escapeHtml(e.target.result)}</textarea>`;
                };
                reader.readAsText(file);
            } else {
                output.innerHTML = `<iframe src="${url}" style="width:100%; height:500px; border:none; background:#fff;"></iframe>`;
            }
        }

        // =========================================================
        // FUNÇÕES DE AÇÃO E LÓGICA
        // =========================================================
        function rollStats(charIndex, type) {
            const c = appData.snapshots[activeChap][charIndex];
            const name = c.nome;
            let result = 0, msg = "";

            if (type === 'atk') {
                let d20 = Math.floor(Math.random() * 20) + 1;
                const extraAtk = Number(c.resumo.extraAtk) || 0;
                result = c.resumo.atk + extraAtk + d20;
                msg = `${name} [ATK]: D20(${d20}) + ATK(${c.resumo.atk}${extraAtk>0?'+'+extraAtk:''}) = DANOA: ${result}`;
                if (d20 === 20) msg += " (HAZARD CRÍTICO!)";
                else if (d20 > 18) msg += " (HAZARD!)";
            } else if (type === 'def') {
                // Defesa base para uso tático (se houver sorte aplica manual)
                const extraDef = Number(c.resumo.extraDef) || 0;
                result = c.resumo.def + extraDef;
                msg = `${name} [DEF]: ${result} (base ${c.resumo.def}${extraDef>0?'+'+extraDef:''}) Pronta para aparar.`;
            } else if (type === 'iq') {
                // Apply fractional IQ rule: X = (IQ - 100) / 30; success if d6 <= 3 + X
                const iqVal = Number(c.resumo.iq) || 0;
                const X = (iqVal - 100) / 30;
                const lim = 3 + X;
                let d6 = Math.floor(Math.random() * 6) + 1;
                msg = `${name} [IQ]: D6(${d6}) vs Alvo(${lim.toFixed(2)}). Result: ${d6 <= lim ? 'SUCESSO' : 'FALHA'}`;
            } else if (type === 'agi') {
                let d20 = Math.floor(Math.random() * 20) + 1;
                msg = `${name} [AGI]: D20(${d20}) vs AGI(${c.resumo.agi}). Result: ${d20 <= c.resumo.agi ? 'SUCESSO' : 'FALHA'}`;
            }
            showLog(); logMsg(msg);
        }

        function executeCombat() {
            const targetValue = document.getElementById('combat-target').value;
            const type = document.getElementById('combat-type').value;
            const val = parseFloat(document.getElementById('combat-val').value) || 0;
            let c;
            let isPlayableChar = false;

            if (targetValue.startsWith('char:')) {
                const idx = Number(targetValue.split(':')[1]);
                c = appData.snapshots[activeChap][idx];
                isPlayableChar = true;
            } else if (targetValue.startsWith('pet:')) {
                const idx = Number(targetValue.split(':')[1]);
                c = appData.extraPets[idx];
            } else if (targetValue.startsWith('friend:')) {
                const idx = Number(targetValue.split(':')[1]);
                c = appData.extraFriends[idx];
            } else if (targetValue.startsWith('enemy:')) {
                const idx = Number(targetValue.split(':')[1]);
                c = appData.extraEnemies[idx];
            }

            if (!c) return alert('Selecione um alvo válido.');
            if (val <= 0) return alert("Insira um valor válido.");

            let msg = "";
            let amount = 0;

            if (type === 'DANO_ATK') {
                const totalDef = (Number(c.resumo.def) || 0) + (Number(c.resumo.extraDef) || 0);
                amount = Math.round(Math.max(0, val - totalDef));
                c.resumo.hp -= amount;
                msg = `${c.nome} recebeu ${amount} DANO (Val:${val} - Def:${totalDef}). HP: ${c.resumo.hp}`;
                if (isPlayableChar && c.resumo.hp <= 0) playSoundEffect('monitorbeep');
            } else if (type === 'DANO_NEU') {
                amount = Math.round(val);
                c.status.neu = Math.max(0, c.status.neu - amount);
                msg = `${c.nome} sofreu DANO MENTAL. NEU: ${c.status.neu}`;
            } else if (type === 'HAZARD') {
                amount = Math.round(val);
                c.resumo.hp -= amount;
                msg = `${c.nome} sofreu HAZARD (Ignorou DEF). HP: ${c.resumo.hp}`;
                if (isPlayableChar && c.resumo.hp <= 0) playSoundEffect('monitorbeep');
            } else if (type === 'HAZARD_CRIT') {
                amount = Math.round(val * 1.5);
                c.resumo.hp -= amount;
                msg = `${c.nome} sofreu HAZARD CRÍTICO! Dano(${amount}). HP: ${c.resumo.hp}`;
                playSoundEffect('snd_rudebuster_swing');
                if (isPlayableChar && c.resumo.hp <= 0) playSoundEffect('monitorbeep');
            } else if (type === 'CURA_HP') {
                amount = Math.round(val);
                c.resumo.hp = Math.min(c.resumo.hpMax, c.resumo.hp + amount);
                msg = `${c.nome} CUROU ${amount} de HP. Atual: ${c.resumo.hp}`;
            } else if (type === 'CURA_STA') {
                amount = Math.round(val);
                c.resumo.sta = Math.min(c.resumo.staMax, c.resumo.sta + amount);
                msg = `${c.nome} RECUPEROU ${amount} de STA.`;
            } else if (type === 'CURA_NEU') {
                amount = Math.round(val);
                c.status.neu = Math.min(c.status.neuMax, c.status.neu + amount);
                msg = `${c.nome} RECUPEROU ${amount} de NEU.`;
            }

            logMsg(msg);
            saveData();
            document.getElementById('combat-val').value = '';

            // Só re-renderiza se não estiver na aba resumos etc onde quebra o foco (ou renderiza e perdemos foco? melhor apenas renderTab)
            // Para não perder foco no input caso alguem esteja digitando e tome dano via script, o botão tira o foco.
            renderTab();
        }

        // Skills (Comprar e vai para APR)
        function buySkill(charIndex, skillName, reqS, reqO, reqC, reqP) {
            let c = appData.snapshots[activeChap][charIndex];
            if (skillName === 'NERD' && c.skills.c !== 0) {
                return alert('NERD só pode ser comprada quando C estiver exatamente em 0.');
            }
            if (skillName === "You Can't See Me!" && c.skills.c !== -8000) {
                return alert('You Can\'t See Me só pode ser comprada quando C estiver exatamente em -8000.');
            }

            if (c.skills.s < reqS || c.skills.o < reqO || c.skills.c < reqC || c.skills.p < reqP) {
                return alert('XP insuficiente para comprar habilidade.');
            }

            // Busca os slots da tabela APR
            let arr = (c.skills.apr || '').split('\n');
            while(arr.length < 10) arr.push(''); // Garante os 10 slots virtuais
            
            let placed = false;
            for(let k = 0; k < 10; k++) {
                if(arr[k].trim() === '') {
                    arr[k] = skillName.toUpperCase();
                    placed = true;
                    break;
                }
            }

            if(!placed) {
                return alert('Sem slots disponíveis em APR (limite de 10 linhas). Remova uma habilidade manualmente antes de comprar.');
            }

            // Desconta os XPs
            c.skills.s -= reqS;
            c.skills.o -= reqO;
            if (skillName === "You Can't See Me!") {
                c.skills.c = 0;
            } else {
                c.skills.c -= reqC;
            }
            c.skills.p -= reqP;

            // Salva de volta a string convertida e unida
            c.skills.apr = arr.join('\n');
            saveData(); renderTab(); logMsg(`${c.nome} comprou ${skillName}.`);
        }

        // Ensinar Habilidade (Desconto 25%)
        let teachSourceIdx = null;
        let teachSkillData = null;

        function openTeachModal(sourceIdx) {
            const c = appData.snapshots[activeChap][sourceIdx];
            const natArray = c.skills.nat.split('\n').map(s => s.trim()).filter(s => s.length > 0);

            if (natArray.length === 0) return alert(`${c.nome} não tem habilidades NAT para ensinar.`);

            let chosen = prompt(`Qual habilidade de NAT ${c.nome} vai ensinar?\nLista: ${natArray.join(', ')}`);
            if (!chosen) return;

            // Procura custo original na loja
            let skObj = null;
            Object.values(skillShop).forEach(cat => {
                const found = cat.find(s => s.nome.toLowerCase() === chosen.toLowerCase());
                if (found) skObj = found;
            });

            if (!skObj) return alert("Habilidade não encontrada na loja padrão para calcular o custo. Ensine manualmente.");

            teachSourceIdx = sourceIdx;
            // 25% desconto = 75% custo
            teachSkillData = {
                nome: skObj.nome,
                req: { s: Math.round(skObj.req.s * 0.75), o: Math.round(skObj.req.o * 0.75), c: Math.round(skObj.req.c * 0.75), p: Math.round(skObj.req.p * 0.75) }
            };

            document.getElementById('teach-skill-name').innerText = teachSkillData.nome;
            document.getElementById('teach-skill-cost').innerText = `S:${teachSkillData.req.s} O:${teachSkillData.req.o} C:${teachSkillData.req.c} P:${teachSkillData.req.p}`.replace(/[A-Z]:0/g, '').trim();

            const targetSelect = document.getElementById('teach-target');
            targetSelect.innerHTML = appData.snapshots[activeChap]
                .map((char, i) => i !== sourceIdx ? `<option value="${i}">${escapeHtml(char.nome)}</option>` : '')
                .join('');

            document.getElementById('teach-skill-modal').classList.remove('hidden');
        }

        function executeTeachSkill() {
            const targetIdx = parseInt(document.getElementById('teach-target').value);
            const target = appData.snapshots[activeChap][targetIdx];
            const r = teachSkillData.req;

            if (target.skills.s >= r.s && target.skills.o >= r.o && target.skills.c >= r.c && target.skills.p >= r.p) {
                
                // Busca os slots da tabela APR do Alvo
                let arr = (target.skills.apr || '').split('\n');
                while(arr.length < 10) arr.push('');
                
                let placed = false;
                for(let k = 0; k < 10; k++) {
                    if(arr[k].trim() === '') {
                        arr[k] = teachSkillData.nome.toUpperCase();
                        placed = true;
                        break;
                    }
                }

                if(!placed) {
                    return alert(`${target.nome} não possui slots disponíveis em APR (limite de 10).`);
                }

                target.skills.s -= r.s; target.skills.o -= r.o; target.skills.c -= r.c; target.skills.p -= r.p;
                target.skills.apr = arr.join('\n');

                logMsg(`${appData.snapshots[activeChap][teachSourceIdx].nome} ensinou ${teachSkillData.nome} para ${target.nome}!`);
                saveData(); renderTab();
                document.getElementById('teach-skill-modal').classList.add('hidden');
            } else {
                alert(`${target.nome} não possui XPs suficientes!`);
            }
        }

        // =========================================================
        // CRUD BÁSICO E CUSTOM CHAR
        // =========================================================
        function confirmAddChar() {
            let nome = document.getElementById('new-char-name').value;
            let cor = document.getElementById('new-char-color').value;
            let font = document.getElementById('new-char-font').value;

            if (nome.trim() !== "") {
                appData.snapshots[activeChap].push({
                    id: nome, nome: nome, classFont: font, color: cor,
                    tabletopSpriteId: document.getElementById('new-char-sprite')?.value || null,
                    resumo: { hp: 100, hpMax: 100, sta: 50, staMax: 50, atk: 10, def: 10, agi: 10, iq: 100 },
                    status: { cond: '', neu: 100, neuMax: 100, o2: 100, o2Max: 100, temp: 0 },
                    inv: { cabeca: '', torso: '', pernas: '', maoe: '', maod: '', itens: '', peso: 0, amizade: '', dinheiro: 0 },
                    skills: { s: 0, o: 0, c: 0, p: 0, nat: '', apr: '', apd: '' }
                });
                saveData(); renderTab(); document.getElementById('add-char-modal').classList.add('hidden');
                document.getElementById('new-char-name').value = '';
            }
        }

        function delCharacter(index) {
            if (confirm("Erradicar Cobaia/NPC?")) {
                appData.snapshots[activeChap].splice(index, 1);
                saveData(); renderTab();
            }
        }

        function openEditChar(index, type = 'char') {
            let c;
            if (type === 'char') {
                c = appData.snapshots[activeChap][index];
            } else if (type === 'friend') {
                c = appData.extraFriends[index];
            } else if (type === 'enemy') {
                c = appData.extraEnemies[index];
            }
            document.getElementById('edit-char-type').value = type;
            document.getElementById('edit-char-index').value = index;
            document.getElementById('edit-char-name').value = c.nome;
            document.getElementById('edit-char-color').value = c.color || '#000000';
            document.getElementById('edit-char-font').value = c.classFont || 'char-Custom';

            const titleSpan = document.querySelector('#edit-char-modal .title-bar span');
            if (titleSpan) {
                if (type === 'char') titleSpan.innerText = 'EDITAR EMPREGADO';
                else if (type === 'friend') titleSpan.innerText = 'EDITAR AMIGO';
                else if (type === 'enemy') titleSpan.innerText = 'EDITAR INIMIGO';
            }

            document.getElementById('edit-char-modal').classList.remove('hidden');
        }

        function confirmEditChar() {
            const index = document.getElementById('edit-char-index').value;
            const type = document.getElementById('edit-char-type').value || 'char';
            let c;
            if (type === 'char') {
                c = appData.snapshots[activeChap][index];
            } else if (type === 'friend') {
                c = appData.extraFriends[index];
            } else if (type === 'enemy') {
                c = appData.extraEnemies[index];
            }
            c.nome = document.getElementById('edit-char-name').value;
            c.color = document.getElementById('edit-char-color').value;
            c.classFont = document.getElementById('edit-char-font').value;
            saveData(); renderTab(); document.getElementById('edit-char-modal').classList.add('hidden');
        }

        function addAct() { let n = prompt("Nome do Ato:"); if (n) { appData.acts.push({ id: 'a' + Date.now(), name: n }); saveData(); renderSidebar(); } }
        function editAct() {
            if (!activeAct) return alert("Selecione um ato para renomear.");
            let act = appData.acts.find(a => a.id === activeAct);
            let n = prompt("Novo nome do Ato:", act.name);
            if (n) { act.name = n; saveData(); renderSidebar(); }
        }
        function delAct() {
            if (activeAct && confirm("Deletar Ato?")) {
                const deletedChapterIds = appData.chapters
                    .filter(c => c.actId === activeAct)
                    .map(c => c.id);
                deletedChapterIds.forEach(chapId => delete appData.snapshots[chapId]);
                appData.acts = appData.acts.filter(a => a.id !== activeAct);
                appData.chapters = appData.chapters.filter(c => c.actId !== activeAct);
                activeAct = null;
                activeChap = null;
                saveData();
                saveUiState();
                renderSidebar();
                closeMainWindow();
            }
        }

        function addChapter() { if (!activeAct) return alert("Selecione ato"); let n = prompt("Capítulo:"); if (n) { appData.chapters.push({ id: 'c' + Date.now(), actId: activeAct, name: n }); saveData(); renderSidebar(); } }
        function editChapter() {
            if (!activeChap) return alert("Selecione um capítulo para renomear.");
            let chap = appData.chapters.find(c => c.id === activeChap);
            let n = prompt("Novo nome do Capítulo:", chap.name);
            if (n) { chap.name = n; saveData(); renderSidebar(); }
        }
        function delChapter() { if (activeChap && confirm("Deletar Cap?")) { appData.chapters = appData.chapters.filter(c => c.id !== activeChap); delete appData.snapshots[activeChap]; activeChap = null; saveData(); saveUiState(); renderSidebar(); closeMainWindow(); } }

        // =========================================================
        // MÚSICA (Audio API)
        // =========================================================
        async function audioApi(path, options = {}) {
            const response = await fetch(path, { credentials: 'same-origin', ...options });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || 'Não foi possível acessar a biblioteca de áudio.');
            return payload;
        }

        function setAudioCategoryStatus(category, message) {
            audioCategoryStatus[category] = message;
            const element = document.getElementById('audio-library-status-' + category);
            if (element) element.textContent = message;
        }

        async function loadCampaignAudioLibrary() {
            if (!remoteCampaignId || !remoteCampaignReady) return;
            const base = '/api/campaigns/' + encodeURIComponent(remoteCampaignId) + '/tabletop/audio';
            let library = await audioApi(base);
            let folders = Array.isArray(library.folders) ? library.folders : [];
            for (const [category, name] of Object.entries(audioCategoryNames)) {
                let folder = folders.find(item => String(item.name || '').trim().toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'));
                if (!folder) {
                    const created = await audioApi(base + '/folders', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name })
                    });
                    folder = created.folder;
                    if (folder) folders.push(folder);
                }
                audioCategoryFolders[category] = folder?.id || null;
                audioCategories[category] = (library.tracks || []).filter(track => track.folder_id === audioCategoryFolders[category]).sort((a, b) => Date.parse(a.created_at || 0) - Date.parse(b.created_at || 0));
                currentAudioIndex[category] = Math.min(currentAudioIndex[category], Math.max(0, audioCategories[category].length - 1));
            }
        }

        function readAudioBase64(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
                reader.onerror = () => reject(new Error('Não foi possível ler o arquivo ' + file.name + '.'));
                reader.readAsDataURL(file);
            });
        }

        function readAudioDuration(file) {
            return new Promise(resolve => {
                const url = URL.createObjectURL(file);
                const probe = new Audio();
                const finish = value => {
                    URL.revokeObjectURL(url);
                    probe.removeAttribute('src');
                    resolve(Number.isFinite(value) && value > 0 && value <= 86400 ? value : 0);
                };
                probe.preload = 'metadata';
                probe.onloadedmetadata = () => finish(probe.duration);
                probe.onerror = () => finish(0);
                probe.src = url;
            });
        }

        async function loadMusic(e, category) {
            const files = Array.from(e.target.files || []);
            if (!files.length) return;
            if (!remoteCampaignReady || !remoteCampaignId) {
                setAudioCategoryStatus(category, 'A campanha ainda não está pronta para receber trilhas.');
                renderTab();
                return;
            }
            try {
                if (!audioCategoryFolders[category]) await loadCampaignAudioLibrary();
                const folderId = audioCategoryFolders[category];
                if (!folderId) throw new Error('Não foi possível preparar a categoria de áudio.');
                let uploaded = 0;
                for (const file of files) {
                    const extension = (file.name.split('.').pop() || '').toLowerCase();
                    const mime = audioMimeByExtension[extension] || file.type;
                    if (!audioMimeTypes.has(mime)) continue;
                    if (file.size < 1 || file.size > 20 * 1024 * 1024) {
                        setAudioCategoryStatus(category, file.name + ': arquivo acima do limite de 20 MB ou vazio.');
                        continue;
                    }
                    setAudioCategoryStatus(category, 'Importando ' + file.name + '... (' + (uploaded + 1) + '/' + files.length + ')');
                    const [base64, duration] = await Promise.all([readAudioBase64(file), readAudioDuration(file)]);
                    await audioApi('/api/campaigns/' + encodeURIComponent(remoteCampaignId) + '/tabletop/audio', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            title: file.name.replace(/\s+/g, ' ').trim().slice(0, 100),
                            mime_type: mime,
                            base64,
                            duration_seconds: duration,
                            folder_id: folderId
                        })
                    });
                    uploaded++;
                }
                await loadCampaignAudioLibrary();
                setAudioCategoryStatus(category, uploaded ? uploaded + ' trilha(s) salva(s) na campanha.' : 'Nenhum arquivo de áudio válido foi importado.');
            } catch (error) {
                setAudioCategoryStatus(category, error.message || 'Falha ao importar as trilhas.');
                try { await loadCampaignAudioLibrary(); } catch {}
            }
            renderTab();
        }
        function setAudioVolume(category, value) {
            const volume = Math.max(0, Math.min(1, Number(value) || 0));
            audioVolumes[category] = volume;
            const player = audioPlayers[category];
            if (player) player.volume = volume;
        }

        function playCurrentMusic(category) {
            const currentList = audioCategories[category];
            if (currentList.length === 0) {
                const trackEl = document.getElementById(`current-track-${category}`);
                if (trackEl) trackEl.innerText = 'Nenhuma música carregada';
                return;
            }
            const track = currentList[currentAudioIndex[category]];
            if (!track?.id) return;
            const player = audioPlayers[category];
            player.volume = audioVolumes[category] ?? 1;
            player.pause();
            player.src = '/api/tabletop/audio/' + encodeURIComponent(track.id) + '/stream';
            const trackEl = document.getElementById(`current-track-${category}`);
            if (trackEl) trackEl.innerText = track.title || 'Trilha sem nome';
            const playPromise = player.play();
            if (playPromise?.catch) playPromise.catch(error => {
                setAudioCategoryStatus(category, 'O navegador bloqueou a reprodução. Clique em Tocar novamente.');
                console.warn('[ANITOPEBOARD] Reprodução de áudio bloqueada:', error);
            });
        }
        function pauseCurrentMusic(category) {
            const player = audioPlayers[category];
            if (player) {
                player.pause();
            }
        }
        async function clearMusicQueue(category) {
            const tracks = [...(audioCategories[category] || [])];
            const player = audioPlayers[category];
            player.pause();
            player.removeAttribute('src');
            player.load();
            audioCategories[category] = [];
            currentAudioIndex[category] = 0;
            setAudioCategoryStatus(category, 'Excluindo fila...');
            renderTab();
            try {
                for (const track of tracks) {
                    if (track.id) await audioApi('/api/tabletop/audio/' + encodeURIComponent(track.id), { method: 'DELETE' });
                }
                await loadCampaignAudioLibrary();
                setAudioCategoryStatus(category, 'Fila excluída da biblioteca da campanha.');
            } catch (error) {
                setAudioCategoryStatus(category, error.message || 'Não foi possível excluir toda a fila.');
                try { await loadCampaignAudioLibrary(); } catch {}
            }
            renderTab();
        }
        function nextMusic(category) {
            const currentList = audioCategories[category];
            if (currentList.length > 0) {
                currentAudioIndex[category] = (currentAudioIndex[category] + 1) % currentList.length;
                updateTrackDisplay(category);
            }
        }
        function prevMusic(category) {
            const currentList = audioCategories[category];
            if (currentList.length > 0) {
                currentAudioIndex[category] = (currentAudioIndex[category] - 1 + currentList.length) % currentList.length;
                updateTrackDisplay(category);
            }
        }
        function updateTrackDisplay(category) {
            const currentList = audioCategories[category];
            const trackEl = document.getElementById(`current-track-${category}`);
            if (trackEl) {
                if (currentList.length > 0) {
                    const track = currentList[currentAudioIndex[category]];
                    trackEl.innerText = track.title || 'Trilha sem nome';
                } else {
                    trackEl.innerText = 'Nenhuma música carregada';
                }
            }
        }
        
        function toggleLoop(category) {
            loopEnabled[category] = !loopEnabled[category];
            const btn = document.getElementById(`loop-btn-${category}`);
            if (btn) {
                btn.textContent = loopEnabled[category] ? 'LOOP: ON' : 'LOOP: OFF';
                if (loopEnabled[category]) {
                    btn.style.borderTop = '2px solid var(--vapor-cyan)';
                    btn.style.borderLeft = '2px solid var(--vapor-cyan)';
                    btn.style.borderRight = '2px solid var(--vapor-cyan)';
                    btn.style.borderBottom = '2px solid var(--vapor-cyan)';
                } else {
                    btn.style.borderTop = '';
                    btn.style.borderLeft = '';
                    btn.style.borderRight = '';
                    btn.style.borderBottom = '';
                }
            }
        }
        
        function playSoundEffect(soundName) {
            // Map sound names to their audio element IDs
            const soundMap = {
                'snd_rudebuster_swing': 'sfx-snd_rudebuster_swing',
                'monitorbeep': 'sfx-monitorbeep'
            };
            const elId = soundMap[soundName.toLowerCase()];
            if (!elId) return;
            try {
                const audio = document.getElementById(elId);
                if (audio) {
                    // Ensure audio is loaded before playing
                    audio.load();
                    audio.currentTime = 0;
                    audio.volume = 1.0;
                    const playPromise = audio.play();
                    // Handle autoplay rejection gracefully
                    if (playPromise !== undefined) {
                        playPromise.catch(function(err) {
                            console.warn(`Audio play failed for ${elId}:`, err);
                        });
                    }
                }
            } catch (e) {
                console.warn(`Não foi possível tocar ${elId}:`, e);
            }
        }

        // INIT
        const validTabs = ['resumo', 'status', 'inventario', 'skill-table', 'skill-path', 'extras', 'salvar', 'dados'];
        const validExtraTabs = ['som', 'amigos', 'pets', 'inimigos', 'lojas', 'visualizacao'];
        
        if (appData.acts.some(a => a.id === savedUiState.activeAct)) activeAct = savedUiState.activeAct;
        if (validTabs.includes(savedUiState.activeTab)) activeTab = savedUiState.activeTab;
        if (validExtraTabs.includes(savedUiState.activeExtraTab)) activeExtraTab = savedUiState.activeExtraTab;
        
        // FORÇAR SEMPRE FECHADO NO LOGIN / RECARREGAMENTO:
        activeChap = null; 
        
        async function initializeCampaignSession() {
            if (!remoteCampaignId) {
                // O dashboard integrado nunca deve abrir em modo local/anônimo.
                // A campanha é o escopo de segurança e persistência do Mestre.
                window.location.replace('/campaigns?reason=select-campaign');
                return;
            }
            // A interface completa do ANITOPEBOARD é exclusiva para desktop.
            if (window.matchMedia && window.matchMedia('(max-width: 760px)').matches) {
                window.location.replace('/campaigns?reason=desktop');
                return;
            }
            try {
                const response = await fetch('/api/campaigns/' + encodeURIComponent(remoteCampaignId), { credentials: 'same-origin' });
                const payload = await response.json().catch(() => ({}));
                if (!response.ok || !payload.campaign) throw new Error(payload.error || 'Faça login para abrir esta campanha.');
                if (!payload.campaign.is_owner) {
                    alert('O ANITOPEBOARD completo é exclusivo do Mestre. Entre na conta de Jogador para acessar as fichas atribuídas.');
                    window.location.href = '/campaigns';
                    return;
                }
                const remoteData = payload.campaign.data;
                if (remoteData && Array.isArray(remoteData.acts) && Array.isArray(remoteData.chapters) && remoteData.snapshots) {
                    appData = remoteData;
                    appData.extraFriends = normalizeExtraList(appData.extraFriends || [], 'Amigo');
                    appData.extraEnemies = normalizeExtraList(appData.extraEnemies || [], 'Inimigo');
                    appData.extraPets = normalizeExtraList(appData.extraPets || [], 'Pet');
                    appData.shops = Array.isArray(appData.shops) ? appData.shops : [];
                    localStorage.setItem(campaignLocalKey, JSON.stringify(appData));
                    remoteCampaignReady = true;
                } else {
                    const importLocal = confirm('Esta campanha ainda não tem dados no banco. Deseja copiar para ela os dados MGR_DATA deste navegador? Isso preserva o armazenamento local e cria uma cópia na campanha.');
                    if (!importLocal) {
                        alert('Campanha remota não alterada. Você voltou à central para escolher outra ação.');
                        window.location.href = '/campaigns';
                        return;
                    }
                    // Import only after explicit confirmation. Keep the legacy MGR_DATA
                    // untouched as a recoverable backup; this campaign gets its own local key.
                    appData = JSON.parse(localStorage.getItem('MGR_DATA')) || appData;
                    appData.extraFriends = normalizeExtraList(appData.extraFriends || [], 'Amigo');
                    appData.extraEnemies = normalizeExtraList(appData.extraEnemies || [], 'Inimigo');
                    appData.extraPets = normalizeExtraList(appData.extraPets || [], 'Pet');
                    appData.shops = Array.isArray(appData.shops) ? appData.shops : [];
                    remoteCampaignReady = true;
                }
                try {
                    await loadCampaignAudioLibrary();
                } catch (audioError) {
                    Object.keys(audioCategoryStatus).forEach(category => { audioCategoryStatus[category] = 'Biblioteca de áudio indisponível: ' + (audioError.message || 'tente novamente.'); });
                    console.warn('[ANITOPEBOARD] Não foi possível carregar a biblioteca de áudio:', audioError);
                }
                const status = document.createElement('button');
                status.id = 'remote-save-status';
                status.type = 'button';
                status.setAttribute('aria-label', 'Voltar às campanhas');
                status.title = 'Campanhas';
                status.textContent = '⌂';
                status.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:10001;width:28px;height:28px;padding:0;border:1px solid #05ffa1;background:#000;color:#05ffa1;font:18px var(--font-sys);cursor:pointer;opacity:.45;';
                status.addEventListener('click', () => { window.location.href = '/campaigns'; });
                status.addEventListener('mouseenter', () => { status.style.opacity = '1'; });
                status.addEventListener('mouseleave', () => { status.style.opacity = '.45'; });
                document.body.appendChild(status);
                if (appData.acts.some(a => a.id === savedUiState.activeAct)) activeAct = savedUiState.activeAct;
                renderSidebar();
                closeMainWindow();
                Object.keys(appData.snapshots || {}).forEach(chapterId => {
                    if (Array.isArray(appData.snapshots[chapterId])) remoteDirtyChapters.add(chapterId);
                });
                saveData();
            } catch (error) {
                console.error('[ANITOPEBOARD] Não foi possível abrir a campanha:', error);
                alert(error.message || 'Não foi possível abrir a campanha. Faça login e tente novamente.');
                window.location.href = '/campaigns';
            }
        }
        initializeCampaignSession();
