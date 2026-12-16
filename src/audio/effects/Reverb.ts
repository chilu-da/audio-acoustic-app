import type { ReverbParams } from '../../types';

export class Reverb {
    private context: AudioContext;
    private convolverNode: ConvolverNode;
    private dryGain: GainNode;
    private wetGain: GainNode;
    private inputGain: GainNode;
    private outputGain: GainNode;
    private _enabled: boolean = false;
    private _wetAmount: number = 0.3;

    constructor(context: AudioContext) {
        this.context = context;

        // コンボルバーノードの作成
        this.convolverNode = this.context.createConvolver();

        // ドライ/ウェットゲイン
        this.dryGain = this.context.createGain();
        this.wetGain = this.context.createGain();

        // 入出力ゲインノード
        this.inputGain = this.context.createGain();
        this.outputGain = this.context.createGain();

        // インパルスレスポンスの生成
        this.generateImpulseResponse();

        // 接続設定
        this.setupRouting();
    }

    private generateImpulseResponse(): void {
        // 簡易的なインパルスレスポンスを生成
        const sampleRate = this.context.sampleRate;
        const length = sampleRate * 2; // 2秒のリバーブ
        const impulse = this.context.createBuffer(2, length, sampleRate);

        for (let channel = 0; channel < 2; channel++) {
            const channelData = impulse.getChannelData(channel);
            for (let i = 0; i < length; i++) {
                // 指数減衰するノイズ
                const decay = Math.exp(-3 * i / length);
                channelData[i] = (Math.random() * 2 - 1) * decay;
            }
        }

        this.convolverNode.buffer = impulse;
    }

    private setupRouting(): void {
        // 常にドライとウェットの両方を接続
        this.inputGain.connect(this.dryGain);
        this.inputGain.connect(this.convolverNode);
        this.convolverNode.connect(this.wetGain);
        this.dryGain.connect(this.outputGain);
        this.wetGain.connect(this.outputGain);

        // 初期状態
        this.updateGains();
    }

    private updateGains(): void {
        if (this._enabled) {
            this.dryGain.gain.value = 1 - this._wetAmount * 0.5;
            this.wetGain.gain.value = this._wetAmount;
        } else {
            this.dryGain.gain.value = 1;
            this.wetGain.gain.value = 0;
        }
    }

    get input(): AudioNode {
        return this.inputGain;
    }

    get output(): AudioNode {
        return this.outputGain;
    }

    get enabled(): boolean {
        return this._enabled;
    }

    setParams(params: ReverbParams): void {
        this._enabled = params.enabled;
        this._wetAmount = params.wetAmount;
        this.updateGains();
    }

    setWetAmount(amount: number): void {
        this._wetAmount = Math.max(0, Math.min(1, amount));
        this.updateGains();
    }

    setEnabled(enabled: boolean): void {
        this._enabled = enabled;
        this.updateGains();
    }

    // Distance連動用
    setWetAmountFromDistance(distance: number): void {
        // distance: 0.5〜2.0 → wetAmount: 0.1〜0.6
        const normalizedDistance = (distance - 0.5) / 1.5;
        this._wetAmount = 0.1 + normalizedDistance * 0.5;
        this.updateGains();
    }
}
