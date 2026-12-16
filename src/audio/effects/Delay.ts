import type { DelayParams } from '../../types';

export class StereoDelay {
    private context: AudioContext;
    private leftDelayNode: DelayNode;
    private rightDelayNode: DelayNode;
    private splitter: ChannelSplitterNode;
    private merger: ChannelMergerNode;
    private inputGain: GainNode;
    private outputGain: GainNode;
    private bypassNode: GainNode;
    private _enabled: boolean = false;

    constructor(context: AudioContext) {
        this.context = context;

        // ディレイノードの作成
        this.leftDelayNode = this.context.createDelay(0.1); // 最大100ms
        this.rightDelayNode = this.context.createDelay(0.1);

        // チャンネル分割/合成
        this.splitter = this.context.createChannelSplitter(2);
        this.merger = this.context.createChannelMerger(2);

        // 入出力ゲインノード
        this.inputGain = this.context.createGain();
        this.outputGain = this.context.createGain();
        this.bypassNode = this.context.createGain();

        // デフォルト接続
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
        this.splitter.disconnect();
        this.leftDelayNode.disconnect();
        this.rightDelayNode.disconnect();
        this.merger.disconnect();
        this.bypassNode.disconnect();

        if (this._enabled) {
            // ステレオディレイ経由
            this.inputGain.connect(this.splitter);
            this.splitter.connect(this.leftDelayNode, 0);
            this.splitter.connect(this.rightDelayNode, 1);
            this.leftDelayNode.connect(this.merger, 0, 0);
            this.rightDelayNode.connect(this.merger, 0, 1);
            this.merger.connect(this.outputGain);
        } else {
            // バイパス
            this.inputGain.connect(this.bypassNode);
            this.bypassNode.connect(this.outputGain);
        }
    }

    setParams(params: DelayParams): void {
        this._enabled = params.enabled;

        // ディレイ時間設定 (ms → seconds)
        this.leftDelayNode.delayTime.value = params.leftDelay / 1000;
        this.rightDelayNode.delayTime.value = params.rightDelay / 1000;

        this.updateRouting();
    }

    setLeftDelay(delayMs: number): void {
        this.leftDelayNode.delayTime.value = Math.max(0.001, Math.min(0.03, delayMs / 1000));
    }

    setRightDelay(delayMs: number): void {
        this.rightDelayNode.delayTime.value = Math.max(0.001, Math.min(0.03, delayMs / 1000));
    }

    setEnabled(enabled: boolean): void {
        this._enabled = enabled;
        this.updateRouting();
    }
}
