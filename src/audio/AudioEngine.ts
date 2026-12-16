import type { AudioParams } from '../types';
import { DEFAULT_PARAMS } from '../types';
import { Compressor } from './effects/Compressor';
import { Equalizer } from './effects/Equalizer';
import { StereoDelay } from './effects/Delay';
import { Reverb } from './effects/Reverb';
import { SpatialProcessor } from './SpatialProcessor';

/**
 * オーディオエンジン
 * 全ての音声処理を統括するメインクラス
 */
export class AudioEngine {
    private context: AudioContext | null = null;
    private sourceNode: AudioBufferSourceNode | null = null;

    // オーディオバッファ
    private originalBuffer: AudioBuffer | null = null;
    private processedBuffer: AudioBuffer | null = null;

    // 処理チェーン
    private compressor: Compressor | null = null;
    private equalizer: Equalizer | null = null;
    private spatialProcessor: SpatialProcessor | null = null;
    private stereoDelay: StereoDelay | null = null;
    private reverb: Reverb | null = null;

    // パラメータ
    private params: AudioParams = { ...DEFAULT_PARAMS };

    // 再生状態
    private isPlaying: boolean = false;
    private startTime: number = 0;
    private pauseTime: number = 0;

    constructor() { }

    /**
     * AudioContextの初期化
     */
    async initialize(): Promise<void> {
        if (this.context) return;

        this.context = new AudioContext();

        // エフェクトチェーンの初期化
        this.compressor = new Compressor(this.context);
        this.equalizer = new Equalizer(this.context);
        this.spatialProcessor = new SpatialProcessor(this.context);
        this.stereoDelay = new StereoDelay(this.context);
        this.reverb = new Reverb(this.context);

        // チェーン接続
        this.connectProcessingChain();

        // デフォルトパラメータを適用
        this.updateAllParams();
    }

    /**
     * 処理チェーンの接続
     * モノラル入力 → コンプレッサー → EQ → 立体音響 → ディレイ → リバーブ → ステレオ出力
     */
    private connectProcessingChain(): void {
        if (!this.compressor || !this.equalizer || !this.spatialProcessor ||
            !this.stereoDelay || !this.reverb || !this.context) return;

        this.compressor.output.connect(this.equalizer.input);
        this.equalizer.output.connect(this.spatialProcessor.input);
        this.spatialProcessor.output.connect(this.stereoDelay.input);
        this.stereoDelay.output.connect(this.reverb.input);
        this.reverb.output.connect(this.context.destination);
    }

    /**
     * 音声ファイルの読み込み
     */
    async loadFile(file: File): Promise<AudioBuffer> {
        if (!this.context) {
            await this.initialize();
        }

        const arrayBuffer = await file.arrayBuffer();
        this.originalBuffer = await this.context!.decodeAudioData(arrayBuffer);

        // モノラル化（マルチチャンネルの場合）
        if (this.originalBuffer.numberOfChannels > 1) {
            this.originalBuffer = this.convertToMono(this.originalBuffer);
        }

        return this.originalBuffer;
    }

    /**
     * ステレオ → モノラル変換
     */
    private convertToMono(buffer: AudioBuffer): AudioBuffer {
        const monoBuffer = this.context!.createBuffer(
            1,
            buffer.length,
            buffer.sampleRate
        );

        const monoData = monoBuffer.getChannelData(0);
        const numChannels = buffer.numberOfChannels;

        for (let i = 0; i < buffer.length; i++) {
            let sum = 0;
            for (let ch = 0; ch < numChannels; ch++) {
                sum += buffer.getChannelData(ch)[i];
            }
            monoData[i] = sum / numChannels;
        }

        return monoBuffer;
    }

    /**
     * オフラインで処理を実行し、処理済みバッファを生成
     */
    async processAudio(): Promise<AudioBuffer> {
        if (!this.originalBuffer) {
            throw new Error('音声ファイルが読み込まれていません');
        }

        const sampleRate = this.originalBuffer.sampleRate;
        const length = this.originalBuffer.length;

        // OfflineAudioContextで処理
        const offlineCtx = new OfflineAudioContext(2, length, sampleRate);

        // 処理チェーンを構築
        const source = offlineCtx.createBufferSource();
        source.buffer = this.originalBuffer;

        // オフライン用エフェクトチェーン
        const compressor = new Compressor(offlineCtx as unknown as AudioContext);
        const equalizer = new Equalizer(offlineCtx as unknown as AudioContext);
        const spatialProcessor = new SpatialProcessor(offlineCtx as unknown as AudioContext);
        const stereoDelay = new StereoDelay(offlineCtx as unknown as AudioContext);
        const reverb = new Reverb(offlineCtx as unknown as AudioContext);

        // パラメータ適用
        compressor.setParams(this.params.compressor);
        equalizer.setParams(this.params.equalizer);
        spatialProcessor.setParams(this.params.spatial);
        stereoDelay.setParams(this.params.delay);
        reverb.setParams(this.params.reverb);

        // リバーブのDistance連動
        if (this.params.reverb.linkToDistance) {
            reverb.setWetAmountFromDistance(this.params.spatial.distance);
        }

        // チェーン接続
        source.connect(compressor.input);
        compressor.output.connect(equalizer.input);
        equalizer.output.connect(spatialProcessor.input);
        spatialProcessor.output.connect(stereoDelay.input);
        stereoDelay.output.connect(reverb.input);
        reverb.output.connect(offlineCtx.destination);

        // レンダリング開始
        source.start(0);
        this.processedBuffer = await offlineCtx.startRendering();

        return this.processedBuffer;
    }

    /**
     * 処理済み音声の再生
     */
    play(): void {
        if (!this.context || !this.processedBuffer) return;

        // 再生中なら停止
        if (this.isPlaying) {
            this.stop();
        }

        // AudioContextがsuspendedなら再開
        if (this.context.state === 'suspended') {
            this.context.resume();
        }

        this.sourceNode = this.context.createBufferSource();
        this.sourceNode.buffer = this.processedBuffer;
        this.sourceNode.connect(this.context.destination);

        this.sourceNode.onended = () => {
            this.isPlaying = false;
        };

        const offset = this.pauseTime;
        this.startTime = this.context.currentTime - offset;
        this.sourceNode.start(0, offset);
        this.isPlaying = true;
    }

    /**
     * 現在の再生時間を取得（秒）
     */
    getCurrentTime(): number {
        if (!this.context) return 0;

        if (this.isPlaying) {
            return this.context.currentTime - this.startTime;
        } else {
            return this.pauseTime;
        }
    }

    /**
     * 音声の総時間を取得（秒）
     */
    getDuration(): number {
        return this.processedBuffer ? this.processedBuffer.duration : (this.originalBuffer ? this.originalBuffer.duration : 0);
    }

    /**
     * 再生停止（完全停止）
     */
    stop(): void {
        this.stopSource();
        this.pauseTime = 0;
    }

    /**
     * 一時停止
     */
    pause(): void {
        if (this.context && this.isPlaying) {
            this.pauseTime = this.context.currentTime - this.startTime;
            this.stopSource();
        }
    }

    /**
     * ソースノードの停止処理（内部用）
     */
    private stopSource(): void {
        if (this.sourceNode) {
            try {
                this.sourceNode.stop();
            } catch (e) {
                // 既に停止している場合は無視
            }
            this.sourceNode.disconnect();
            this.sourceNode = null;
        }
        this.isPlaying = false;
    }

    /**
     * WAVファイルとして書き出し
     */
    async exportWav(): Promise<Blob> {
        if (!this.processedBuffer) {
            throw new Error('処理済み音声がありません');
        }

        return this.audioBufferToWav(this.processedBuffer);
    }

    /**
     * AudioBufferをWAV形式に変換
     */
    private audioBufferToWav(buffer: AudioBuffer): Blob {
        const numChannels = buffer.numberOfChannels;
        const sampleRate = buffer.sampleRate;
        const format = 1; // PCM
        const bitDepth = 16;

        const bytesPerSample = bitDepth / 8;
        const blockAlign = numChannels * bytesPerSample;

        const dataLength = buffer.length * blockAlign;
        const headerLength = 44;
        const totalLength = headerLength + dataLength;

        const arrayBuffer = new ArrayBuffer(totalLength);
        const view = new DataView(arrayBuffer);

        // WAVヘッダー
        this.writeString(view, 0, 'RIFF');
        view.setUint32(4, totalLength - 8, true);
        this.writeString(view, 8, 'WAVE');
        this.writeString(view, 12, 'fmt ');
        view.setUint32(16, 16, true); // fmtチャンクサイズ
        view.setUint16(20, format, true);
        view.setUint16(22, numChannels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * blockAlign, true);
        view.setUint16(32, blockAlign, true);
        view.setUint16(34, bitDepth, true);
        this.writeString(view, 36, 'data');
        view.setUint32(40, dataLength, true);

        // オーディオデータ
        const channels: Float32Array[] = [];
        for (let ch = 0; ch < numChannels; ch++) {
            channels.push(buffer.getChannelData(ch));
        }

        let offset = 44;
        for (let i = 0; i < buffer.length; i++) {
            for (let ch = 0; ch < numChannels; ch++) {
                const sample = Math.max(-1, Math.min(1, channels[ch][i]));
                const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
                view.setInt16(offset, intSample, true);
                offset += 2;
            }
        }

        return new Blob([arrayBuffer], { type: 'audio/wav' });
    }

    private writeString(view: DataView, offset: number, str: string): void {
        for (let i = 0; i < str.length; i++) {
            view.setUint8(offset + i, str.charCodeAt(i));
        }
    }

    /**
     * 全パラメータを更新
     */
    updateAllParams(): void {
        if (this.compressor) this.compressor.setParams(this.params.compressor);
        if (this.equalizer) this.equalizer.setParams(this.params.equalizer);
        if (this.spatialProcessor) this.spatialProcessor.setParams(this.params.spatial);
        if (this.stereoDelay) this.stereoDelay.setParams(this.params.delay);
        if (this.reverb) {
            this.reverb.setParams(this.params.reverb);
            if (this.params.reverb.linkToDistance) {
                this.reverb.setWetAmountFromDistance(this.params.spatial.distance);
            }
        }
    }

    // パラメータ設定メソッド
    setParams(params: Partial<AudioParams>): void {
        if (params.spatial) this.params.spatial = { ...this.params.spatial, ...params.spatial };
        if (params.compressor) this.params.compressor = { ...this.params.compressor, ...params.compressor };
        if (params.equalizer) this.params.equalizer = { ...this.params.equalizer, ...params.equalizer };
        if (params.delay) this.params.delay = { ...this.params.delay, ...params.delay };
        if (params.reverb) this.params.reverb = { ...this.params.reverb, ...params.reverb };

        this.updateAllParams();
    }

    getParams(): AudioParams {
        return { ...this.params };
    }

    // バッファ取得
    getOriginalBuffer(): AudioBuffer | null {
        return this.originalBuffer;
    }

    getProcessedBuffer(): AudioBuffer | null {
        return this.processedBuffer;
    }

    getIsPlaying(): boolean {
        return this.isPlaying;
    }
}
