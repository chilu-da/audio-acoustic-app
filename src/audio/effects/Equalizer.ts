import type { EqualizerParams } from '../../types';
import { EQ_FREQUENCIES } from '../../types';

export class Equalizer {
    private context: AudioContext;
    private filters: Map<number, BiquadFilterNode> = new Map();
    private inputGain: GainNode;
    private outputGain: GainNode;
    private bypassNode: GainNode;
    private _enabled: boolean = false;

    constructor(context: AudioContext) {
        this.context = context;

        // 入出力ゲインノード
        this.inputGain = this.context.createGain();
        this.outputGain = this.context.createGain();
        this.bypassNode = this.context.createGain();

        // 10バンドEQフィルタの作成
        this.createFilters();

        // デフォルト接続
        this.updateRouting();
    }

    private createFilters(): void {
        EQ_FREQUENCIES.forEach((freq) => {
            const filter = this.context.createBiquadFilter();
            filter.type = 'peaking';
            filter.frequency.value = freq;
            filter.Q.value = 1.4; // 適度なQ値
            filter.gain.value = 0;
            this.filters.set(freq, filter);
        });
    }

    private connectFiltersInSeries(): void {
        let previousNode: AudioNode = this.inputGain;

        EQ_FREQUENCIES.forEach((freq) => {
            const filter = this.filters.get(freq)!;
            previousNode.connect(filter);
            previousNode = filter;
        });

        previousNode.connect(this.outputGain);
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
        this.bypassNode.disconnect();
        this.filters.forEach(filter => filter.disconnect());

        if (this._enabled) {
            // EQ経由
            this.connectFiltersInSeries();
        } else {
            // バイパス
            this.inputGain.connect(this.bypassNode);
            this.bypassNode.connect(this.outputGain);
        }
    }

    setParams(params: EqualizerParams): void {
        this._enabled = params.enabled;

        // 各帯域のゲイン設定
        Object.entries(params.bands).forEach(([freqStr, gain]) => {
            const freq = parseInt(freqStr);
            const filter = this.filters.get(freq);
            if (filter) {
                filter.gain.value = gain;
            }
        });

        this.updateRouting();
    }

    setBandGain(frequency: number, gain: number): void {
        const filter = this.filters.get(frequency);
        if (filter) {
            filter.gain.value = Math.max(-12, Math.min(12, gain));
        }
    }

    setEnabled(enabled: boolean): void {
        this._enabled = enabled;
        this.updateRouting();
    }
}
