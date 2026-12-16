import type { CompressorParams } from '../../types';

export class Compressor {
    private context: AudioContext;
    private compressorNode: DynamicsCompressorNode;
    private inputGain: GainNode;
    private outputGain: GainNode;
    private bypassNode: GainNode;
    private _enabled: boolean = false;

    constructor(context: AudioContext) {
        this.context = context;

        // コンプレッサーノードの作成
        this.compressorNode = this.context.createDynamicsCompressor();

        // 入出力ゲインノード
        this.inputGain = this.context.createGain();
        this.outputGain = this.context.createGain();
        this.bypassNode = this.context.createGain();

        // デフォルト接続（バイパス）
        this.updateRouting();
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

    private updateRouting(): void {
        // 既存の接続を解除
        this.inputGain.disconnect();
        this.compressorNode.disconnect();
        this.bypassNode.disconnect();

        if (this._enabled) {
            // コンプレッサー経由
            this.inputGain.connect(this.compressorNode);
            this.compressorNode.connect(this.outputGain);
        } else {
            // バイパス
            this.inputGain.connect(this.bypassNode);
            this.bypassNode.connect(this.outputGain);
        }
    }

    setParams(params: CompressorParams): void {
        this._enabled = params.enabled;

        // パラメータ設定
        this.compressorNode.threshold.value = params.threshold;
        this.compressorNode.ratio.value = params.ratio;
        this.compressorNode.attack.value = params.attack / 1000; // ms → seconds
        this.compressorNode.release.value = params.release / 1000; // ms → seconds

        this.updateRouting();
    }

    setEnabled(enabled: boolean): void {
        this._enabled = enabled;
        this.updateRouting();
    }
}
