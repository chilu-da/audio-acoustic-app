import { AudioEngine } from '../audio/AudioEngine';
import { WaveformRenderer } from '../audio/WaveformRenderer';
import { EQ_FREQUENCIES } from '../types';
import type { AudioParams } from '../types';
import { PersistenceManager } from '../utils/PersistenceManager';

/**
 * UIコントローラー
 * 永続化対応、UX改善版
 */
export class UIController {
    private audioEngine: AudioEngine;
    private waveformRenderer: WaveformRenderer | null = null;
    private persistenceManager: PersistenceManager;

    private isProcessed: boolean = false;

    // 自動処理用
    private processTimeout: number | undefined;
    private isProcessing: boolean = false;

    // アニメーションループ
    private animationFrameId: number | undefined;

    // ズーム
    private zoomLevel: number = 1.0;

    constructor(audioEngine: AudioEngine) {
        this.audioEngine = audioEngine;
        this.persistenceManager = new PersistenceManager();

        this.initializeEventListeners();
        this.initializeWaveformCanvas();
        this.startAnimationLoop();

        // データ復元
        this.restoreState();
    }

    /**
     * 状態の復元（非同期）
     */
    private async restoreState(): Promise<void> {
        // 1. テーマ
        const theme = this.persistenceManager.loadTheme();
        if (theme) {
            document.body.setAttribute('data-theme', theme);
            const selector = document.getElementById('theme-select') as HTMLSelectElement;
            if (selector) selector.value = theme;
            this.waveformRenderer?.updateThemeColors();
        }

        // 2. パラメータ
        const params = this.persistenceManager.loadParams();
        if (params) {
            // AudioEngineに適用
            this.audioEngine.setParams(params);
            // UIに反映 (個別に設定)
            this.reflectParamsToUI(params);
        }

        // 3. 音声ファイル
        try {
            const file = await this.persistenceManager.loadAudioFile();
            if (file) {
                this.showStatus('前回のファイルを読み込み中...');
                await this.audioEngine.loadFile(file);
                this.showStatus(`復元完了: ${file.name}`);
                this.triggerAutoProcess();
            }
        } catch (e) {
            console.error('File restore failed', e);
        }
    }

    private reflectParamsToUI(params: AudioParams): void {
        // Spatial
        this.updateInputUI('azimuth', params.spatial.azimuth);
        this.updateInputUI('elevation', params.spatial.elevation);
        this.updateInputUI('distance', params.spatial.distance);

        // Compressor
        this.updateInputUI('comp-threshold', params.compressor.threshold);
        this.updateInputUI('comp-ratio', params.compressor.ratio);
        this.updateInputUI('comp-attack', params.compressor.attack);
        this.updateInputUI('comp-release', params.compressor.release);

        // EQ
        Object.entries(params.equalizer.bands).forEach(([freq, gain]) => {
            this.updateInputUI(`eq-${freq}`, gain);
        });

        // Delay
        this.updateInputUI('delay-left', params.delay.leftDelay);
        this.updateInputUI('delay-right', params.delay.rightDelay);

        // Reverb
        this.updateInputUI('reverb-wet', params.reverb.wetAmount);
        const linkCheck = document.getElementById('reverb-link-distance') as HTMLInputElement;
        if (linkCheck) linkCheck.checked = params.reverb.linkToDistance;
    }

    private updateInputUI(baseId: string, value: number): void {
        const slider = document.getElementById(`${baseId}-slider`) as HTMLInputElement;
        const input = document.getElementById(`${baseId}-input`) as HTMLInputElement;
        if (slider) slider.value = value.toString();
        if (input) input.value = value.toString();
    }

    /**
     * アニメーションループ開始
     */
    private startAnimationLoop(): void {
        const update = () => {
            if (this.waveformRenderer) {
                const currentTime = this.audioEngine.getCurrentTime();
                const duration = this.audioEngine.getDuration();

                if (this.isProcessed && !this.isProcessing) {
                    // ズーム中（zoomLevel > 1）のとき、再生位置に合わせて波形をスクロール
                    if (this.zoomLevel > 1 && duration > 0) {
                        const visibleDuration = duration / this.zoomLevel;
                        const currentOffset = this.waveformRenderer.getOffset();

                        // シークバーが画面の左側10%～右側90%の範囲に収まるようにする
                        const leftMargin = visibleDuration * 0.1;
                        const rightMargin = visibleDuration * 0.9;

                        if (currentTime < currentOffset + leftMargin) {
                            // 左に行きすぎた場合
                            let newOffset = currentTime - leftMargin;
                            if (newOffset < 0) newOffset = 0;
                            this.waveformRenderer.setOffset(newOffset);
                        } else if (currentTime > currentOffset + rightMargin) {
                            // 右に行きすぎた場合
                            let newOffset = currentTime - rightMargin;
                            if (newOffset > duration - visibleDuration) {
                                newOffset = duration - visibleDuration;
                            }
                            this.waveformRenderer.setOffset(newOffset);
                        }
                    }

                    this.waveformRenderer.drawBothWaveforms(
                        this.audioEngine.getOriginalBuffer(),
                        this.audioEngine.getProcessedBuffer()
                    );
                    this.waveformRenderer.drawSeekBar(currentTime, duration);
                }
            }
            this.animationFrameId = requestAnimationFrame(update);
        };
        this.animationFrameId = requestAnimationFrame(update);
    }

    /**
     * イベントリスナーの初期化
     */
    private initializeEventListeners(): void {
        this.setupToolbarInteraction();
        this.setupFileOperations();
        this.setupDragAndDrop();
        this.setupThemeSelector();

        this.setupPlayerControls();

        this.setupSpatialControls();
        this.setupCompressorControls();
        this.setupEqualizerControls();
        this.setupDelayControls();
        this.setupReverbControls();
    }

    /**
     * テーマ選択
     */
    /**
     * テーマ選択
     */
    private setupThemeSelector(): void {
        const selector = document.getElementById('theme-select') as HTMLSelectElement;
        if (selector) {
            selector.addEventListener('change', () => {
                this.setTheme(selector.value);
            });
        }
    }

    /**
     * 外部または内部指定でテーマを変更
     */
    public setTheme(theme: string): void {
        document.body.setAttribute('data-theme', theme);
        this.persistenceManager.saveTheme(theme);
        this.waveformRenderer?.updateThemeColors();

        // セレクトボックスがあれば同期
        const selector = document.getElementById('theme-select') as HTMLSelectElement;
        if (selector && selector.value !== theme) {
            selector.value = theme;
        }
    }

    /**
     * ツールバー（ドロップダウン）の挙動設定
     */
    private setupToolbarInteraction(): void {
        const menu = document.getElementById('menu-file');
        const dropdown = menu?.querySelector('.dropdown-menu');
        let hideTimeout: number | undefined;

        if (menu && dropdown) {
            menu.addEventListener('mouseenter', () => {
                if (hideTimeout) clearTimeout(hideTimeout);
                dropdown.classList.add('show');
            });

            menu.addEventListener('mouseleave', () => {
                hideTimeout = window.setTimeout(() => {
                    dropdown.classList.remove('show');
                }, 350);
            });

            dropdown.addEventListener('mouseenter', () => {
                if (hideTimeout) clearTimeout(hideTimeout);
            });
        }
    }

    /**
     * 波形キャンバスの初期化 (ズームロジック修正)
     */
    private initializeWaveformCanvas(): void {
        const canvas = document.getElementById('waveform-canvas') as HTMLCanvasElement;
        if (canvas) {
            const container = canvas.parentElement;
            if (container) {
                canvas.width = container.clientWidth;
                canvas.height = container.clientHeight;
            }
            this.waveformRenderer = new WaveformRenderer(canvas);

            window.addEventListener('resize', () => {
                if (container && this.waveformRenderer) {
                    this.waveformRenderer.resize(container.clientWidth, container.clientHeight);
                }
            });

            // ズーム操作 (Ctrl + Scroll)
            canvas.addEventListener('wheel', (e) => {
                if (e.ctrlKey) {
                    e.preventDefault();
                    const delta = -e.deltaY * 0.001;
                    const newZoom = Math.max(1.0, Math.min(20.0, this.zoomLevel + delta * this.zoomLevel));

                    if (this.waveformRenderer && Math.abs(newZoom - this.zoomLevel) > 0.01) {
                        this.zoomLevel = newZoom;

                        // ズーム中心の決定：再生位置を優先
                        const currentTime = this.audioEngine.getCurrentTime();
                        const duration = this.audioEngine.getDuration();

                        // シークバー位置を変えない（再生位置を中心にズーム）
                        this.waveformRenderer.setZoomCentered(this.zoomLevel, currentTime, duration);
                    }
                }
            }, { passive: false });
        }
    }

    /**
     * 自動処理トリガー
     */
    private triggerAutoProcess(): void {
        if (this.processTimeout) {
            clearTimeout(this.processTimeout);
        }

        // パラメータ保存
        this.persistenceManager.saveParams(this.audioEngine.getParams());

        this.processTimeout = window.setTimeout(async () => {
            if (this.isProcessing) return;
            if (!this.audioEngine.getOriginalBuffer()) return;

            await this.runProcess();
        }, 300);
    }

    /**
     * 処理実行とUI更新
     */
    private async runProcess(): Promise<void> {
        this.isProcessing = true;
        this.setControlsLocked(true);
        this.showStatus('処理中...');
        this.startProgressAnimation();

        if (this.audioEngine.getIsPlaying()) {
            this.audioEngine.stop();
        }

        try {
            await this.audioEngine.processAudio();

            this.isProcessed = true;
            this.finishProgressAnimation();
            this.showStatus('処理完了');

        } catch (error) {
            this.showStatus(`エラー: ${error}`);
            this.finishProgressAnimation();
        } finally {
            this.isProcessing = false;
            this.setControlsLocked(false);
        }
    }

    private setControlsLocked(locked: boolean): void {
        const btns = document.querySelectorAll('.control-btn');
        btns.forEach(btn => {
            if (locked) btn.classList.add('disabled');
            else btn.classList.remove('disabled');
        });
    }

    private startProgressAnimation(): void {
        const bar = document.getElementById('processing-progress');
        if (bar) {
            bar.style.width = '0%';
            bar.style.transition = 'width 2s ease-in-out';
            requestAnimationFrame(() => {
                bar.style.width = '80%';
            });
        }
    }

    private finishProgressAnimation(): void {
        const bar = document.getElementById('processing-progress');
        if (bar) {
            bar.style.width = '100%';
            bar.style.transition = 'width 0.2s ease-out';
            setTimeout(() => {
                bar.style.width = '0%';
                bar.style.transition = 'none';
            }, 500);
        }
    }

    /**
     * ファイル操作のセットアップ
     */
    private setupFileOperations(): void {
        const loadBtn = document.getElementById('btn-load');
        const fileInput = document.getElementById('file-input') as HTMLInputElement;

        loadBtn?.addEventListener('click', () => fileInput?.click());

        fileInput?.addEventListener('change', (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (file) {
                this.handleFileSelect(file);
            }
        });

        const exportBtn = document.getElementById('btn-export');
        exportBtn?.addEventListener('click', async () => {
            try {
                if (!this.isProcessed) return;
                this.showStatus('書き出し中...');
                const blob = await this.audioEngine.exportWav();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'processed_audio.wav';
                a.click();
                URL.revokeObjectURL(url);
                this.showStatus('書き出し完了');
            } catch (error) {
                this.showStatus(`エラー: ${error}`);
            }
        });
    }

    /**
     * 全画面ドラッグ&ドロップのセットアップ
     */
    private setupDragAndDrop(): void {
        const overlay = document.getElementById('drag-overlay');
        let dragCounter = 0;

        window.addEventListener('dragenter', (e) => {
            e.preventDefault();
            dragCounter++;
            if (overlay) overlay.classList.add('active');
        });

        window.addEventListener('dragleave', (e) => {
            e.preventDefault();
            dragCounter--;
            if (dragCounter <= 0) {
                if (overlay) overlay.classList.remove('active');
                dragCounter = 0;
            }
        });

        window.addEventListener('dragover', (e) => {
            e.preventDefault();
        });

        window.addEventListener('drop', (e) => {
            e.preventDefault();
            if (overlay) overlay.classList.remove('active');
            dragCounter = 0;

            const file = e.dataTransfer?.files[0];
            if (file) {
                // 音声ファイルかどうかの簡易チェック
                if (file.type.startsWith('audio/') || file.name.match(/\.(wav|mp3|flac|aac|ogg|m4a)$/i)) {
                    this.handleFileSelect(file);
                } else {
                    this.showStatus('エラー: 音声ファイルではありません');
                }
            }
        });
    }

    /**
     * ファイル選択時の共通処理
     */
    /**
     * ファイル選択時の共通処理 (Public化)
     */
    public async handleFileSelect(file: File): Promise<void> {
        try {
            this.showStatus('読み込み中...');
            await this.audioEngine.loadFile(file);

            // 保存
            this.persistenceManager.saveAudioFile(file);

            this.showStatus(`読み込み完了: ${file.name}`);
            this.triggerAutoProcess();

        } catch (error) {
            this.showStatus(`エラー: ${error}`);
        }
    }

    /**
     * プレイヤーコントロール
     */
    private setupPlayerControls(): void {
        const playBtn = document.getElementById('btn-play');
        const pauseBtn = document.getElementById('btn-pause');
        const stopBtn = document.getElementById('btn-stop');

        playBtn?.addEventListener('click', () => {
            if (this.isProcessing) return;
            if (!this.isProcessed) return;
            // 再生中は無視 (連打防止)
            if (this.audioEngine.getIsPlaying()) return;

            this.audioEngine.play();
            this.updateControlState('play');
        });

        pauseBtn?.addEventListener('click', () => {
            if (this.isProcessing) return;
            this.audioEngine.pause();
            this.updateControlState('pause');
        });

        stopBtn?.addEventListener('click', () => {
            if (this.isProcessing) return;
            this.audioEngine.stop();
            this.updateControlState('stop');
        });
    }

    private updateControlState(state: 'play' | 'pause' | 'stop'): void {
        const play = document.getElementById('btn-play');
        const pause = document.getElementById('btn-pause');
        const stop = document.getElementById('btn-stop');

        play?.classList.remove('active');
        pause?.classList.remove('active');
        stop?.classList.remove('active');

        if (state === 'play') play?.classList.add('active');
        if (state === 'pause') pause?.classList.add('active');
    }

    /**
     * スライダーと数値入力の連動
     */
    private setupDualInputControl(
        baseId: string,
        onChange: (value: number) => void
    ): void {
        const slider = document.getElementById(`${baseId}-slider`) as HTMLInputElement;
        const input = document.getElementById(`${baseId}-input`) as HTMLInputElement;

        if (!slider || !input) return;

        const update = (val: number) => {
            slider.value = val.toString();
            input.value = val.toString();
            onChange(val); // Save happens in triggerAutoProcess
        };

        slider.addEventListener('input', () => {
            update(parseFloat(slider.value));
        });

        input.addEventListener('change', () => {
            let val = parseFloat(input.value);
            const min = parseFloat(input.min);
            const max = parseFloat(input.max);
            if (val < min) val = min;
            if (val > max) val = max;
            update(val);
        });
    }

    // --- 各パラメータ ---

    private setupSpatialControls(): void {
        this.setupDualInputControl('azimuth', (value) => {
            this.audioEngine.setParams({ spatial: { ...this.audioEngine.getParams().spatial, azimuth: value } });
            this.triggerAutoProcess();
        });

        this.setupDualInputControl('elevation', (value) => {
            this.audioEngine.setParams({ spatial: { ...this.audioEngine.getParams().spatial, elevation: value } });
            this.triggerAutoProcess();
        });

        this.setupDualInputControl('distance', (value) => {
            this.audioEngine.setParams({ spatial: { ...this.audioEngine.getParams().spatial, distance: value } });
            this.triggerAutoProcess();
        });
    }

    private setupCompressorControls(): void {
        this.setupDualInputControl('comp-threshold', (value) => {
            this.audioEngine.setParams({ compressor: { ...this.audioEngine.getParams().compressor, threshold: value } });
            this.triggerAutoProcess();
        });

        this.setupDualInputControl('comp-ratio', (value) => {
            this.audioEngine.setParams({ compressor: { ...this.audioEngine.getParams().compressor, ratio: value } });
            this.triggerAutoProcess();
        });

        this.setupDualInputControl('comp-attack', (value) => {
            this.audioEngine.setParams({ compressor: { ...this.audioEngine.getParams().compressor, attack: value } });
            this.triggerAutoProcess();
        });

        this.setupDualInputControl('comp-release', (value) => {
            this.audioEngine.setParams({ compressor: { ...this.audioEngine.getParams().compressor, release: value } });
            this.triggerAutoProcess();
        });
    }

    private setupEqualizerControls(): void {
        EQ_FREQUENCIES.forEach((freq) => {
            this.setupDualInputControl(`eq-${freq}`, (value) => {
                const bands = { ...this.audioEngine.getParams().equalizer.bands };
                bands[freq] = value;
                this.audioEngine.setParams({ equalizer: { ...this.audioEngine.getParams().equalizer, bands } });
                this.triggerAutoProcess();
            });
        });
    }

    private setupDelayControls(): void {
        this.setupDualInputControl('delay-left', (value) => {
            this.audioEngine.setParams({ delay: { ...this.audioEngine.getParams().delay, leftDelay: value } });
            this.triggerAutoProcess();
        });

        this.setupDualInputControl('delay-right', (value) => {
            this.audioEngine.setParams({ delay: { ...this.audioEngine.getParams().delay, rightDelay: value } });
            this.triggerAutoProcess();
        });
    }

    private setupReverbControls(): void {
        const linkCheckbox = document.getElementById('reverb-link-distance') as HTMLInputElement;
        linkCheckbox?.addEventListener('change', () => {
            this.audioEngine.setParams({ reverb: { ...this.audioEngine.getParams().reverb, linkToDistance: linkCheckbox.checked } });
            this.triggerAutoProcess();
        });

        this.setupDualInputControl('reverb-wet', (value) => {
            this.audioEngine.setParams({ reverb: { ...this.audioEngine.getParams().reverb, wetAmount: value } });
            this.triggerAutoProcess();
        });
    }

    private showStatus(message: string): void {
        const statusEl = document.getElementById('status-message');
        if (statusEl) {
            statusEl.textContent = message;
        }
    }
}
