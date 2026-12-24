import type { SpatialParams } from '../types';

/**
 * 疑似360°立体音響処理クラス
 * ITD、ILD、上下方向フィルタ、距離制御、前後方向処理を実装
 */
export class SpatialProcessor {
    private context: AudioContext;

    // チャンネル分割/合成
    private splitter!: ChannelSplitterNode;
    private merger!: ChannelMergerNode;

    // ITD（左右到達時間差）
    private leftITDDelay!: DelayNode;
    private rightITDDelay!: DelayNode;

    // ILD（左右音量差）
    private leftGain!: GainNode;
    private rightGain!: GainNode;

    // Elevation（上下方向フィルタ）
    private leftElevationFilter!: BiquadFilterNode;
    private rightElevationFilter!: BiquadFilterNode;

    // Distance（距離制御）
    private distanceGain!: GainNode;
    private distanceLowpass!: BiquadFilterNode;

    // 前後方向処理（位相差）
    private leftAllpass!: BiquadFilterNode;
    private rightAllpass!: BiquadFilterNode;
    private rearHighcut!: BiquadFilterNode;

    // 入出力
    private inputGain!: GainNode;
    private outputGain!: GainNode;

    private _params: SpatialParams;

    constructor(context: AudioContext) {
        this.context = context;

        this._params = {
            azimuth: 0,
            elevation: 0,
            distance: 1.0
        };

        // ノード作成
        this.createNodes();

        // 接続
        this.connectNodes();
    }

    private createNodes(): void {
        // 入出力
        this.inputGain = this.context.createGain();
        this.outputGain = this.context.createGain();

        // チャンネル分割/合成
        this.splitter = this.context.createChannelSplitter(2);
        this.merger = this.context.createChannelMerger(2);

        // ITD用ディレイ（最大1ms）
        this.leftITDDelay = this.context.createDelay(0.001);
        this.rightITDDelay = this.context.createDelay(0.001);

        // ILD用ゲイン
        this.leftGain = this.context.createGain();
        this.rightGain = this.context.createGain();

        // Elevation用フィルタ（高域シェルビング）
        this.leftElevationFilter = this.context.createBiquadFilter();
        this.leftElevationFilter.type = 'highshelf';
        this.leftElevationFilter.frequency.value = 3000;

        this.rightElevationFilter = this.context.createBiquadFilter();
        this.rightElevationFilter.type = 'highshelf';
        this.rightElevationFilter.frequency.value = 3000;

        // Distance用
        this.distanceGain = this.context.createGain();
        this.distanceLowpass = this.context.createBiquadFilter();
        this.distanceLowpass.type = 'lowpass';
        this.distanceLowpass.frequency.value = 20000;

        // 前後方向用
        this.leftAllpass = this.context.createBiquadFilter();
        this.leftAllpass.type = 'allpass';
        this.leftAllpass.frequency.value = 1000;

        this.rightAllpass = this.context.createBiquadFilter();
        this.rightAllpass.type = 'allpass';
        this.rightAllpass.frequency.value = 1000;

        this.rearHighcut = this.context.createBiquadFilter();
        this.rearHighcut.type = 'lowpass';
        this.rearHighcut.frequency.value = 20000;
    }

    private connectNodes(): void {
        // モノラル入力をステレオに分岐
        // 入力 → Distance処理 → 前後処理 → ステレオ分岐 → ITD → ILD → Elevation → 出力

        this.inputGain.connect(this.distanceGain);
        this.distanceGain.connect(this.distanceLowpass);
        this.distanceLowpass.connect(this.rearHighcut);

        // ステレオに分岐（モノラル→ステレオ変換）
        this.rearHighcut.connect(this.splitter);

        // 左チャンネル処理
        this.splitter.connect(this.leftITDDelay, 0);
        this.leftITDDelay.connect(this.leftGain);
        this.leftGain.connect(this.leftAllpass);
        this.leftAllpass.connect(this.leftElevationFilter);
        this.leftElevationFilter.connect(this.merger, 0, 0);

        // 右チャンネル処理
        this.splitter.connect(this.rightITDDelay, 0); // モノラルなので0チャンネルから
        this.rightITDDelay.connect(this.rightGain);
        this.rightGain.connect(this.rightAllpass);
        this.rightAllpass.connect(this.rightElevationFilter);
        this.rightElevationFilter.connect(this.merger, 0, 1);

        // 出力
        this.merger.connect(this.outputGain);
    }

    get input(): AudioNode {
        return this.inputGain;
    }

    get output(): AudioNode {
        return this.outputGain;
    }

    get params(): SpatialParams {
        return { ...this._params };
    }

    setParams(params: SpatialParams): void {
        this._params = { ...params };
        this.updateITD();
        this.updateILD();
        this.updateElevation();
        this.updateDistance();
        this.updateRearProcessing();
    }

    setAzimuth(azimuth: number): void {
        this._params.azimuth = Math.max(-80, Math.min(80, azimuth));
        this.updateITD();
        this.updateILD();
        this.updateRearProcessing();
    }

    setElevation(elevation: number): void {
        this._params.elevation = Math.max(-45, Math.min(90, elevation));
        this.updateElevation();
    }

    setDistance(distance: number): void {
        this._params.distance = Math.max(0.5, Math.min(2.0, distance));
        this.updateDistance();
    }

    /**
     * ITD（左右到達時間差）の更新
     * 最大遅延: 約0.7ms（音速340m/s、頭幅約17cm）
     */
    private updateITD(): void {
        const azimuthRad = (this._params.azimuth * Math.PI) / 180;

        // 最大ITD = 0.7ms
        const maxITD = 0.0007;
        const itd = maxITD * Math.sin(azimuthRad);

        if (itd > 0) {
            // 右側に音源 → 左チャンネルに遅延
            this.leftITDDelay.delayTime.value = itd;
            this.rightITDDelay.delayTime.value = 0;
        } else {
            // 左側に音源 → 右チャンネルに遅延
            this.leftITDDelay.delayTime.value = 0;
            this.rightITDDelay.delayTime.value = -itd;
        }
    }

    /**
     * ILD（左右音量差）の更新
     * 反対側チャンネルは最大-12dB減衰
     */
    private updateILD(): void {
        const azimuthRad = (this._params.azimuth * Math.PI) / 180;

        // 最大減衰: -12dB ≈ 0.25
        const maxAttenuation = 0.25;
        const attenuation = 1 - (1 - maxAttenuation) * Math.pow(Math.abs(Math.sin(azimuthRad)), 1.5);

        if (this._params.azimuth > 0) {
            // 右側に音源 → 左チャンネル減衰
            this.leftGain.gain.value = attenuation;
            this.rightGain.gain.value = 1;
        } else if (this._params.azimuth < 0) {
            // 左側に音源 → 右チャンネル減衰
            this.leftGain.gain.value = 1;
            this.rightGain.gain.value = attenuation;
        } else {
            // 正面
            this.leftGain.gain.value = 1;
            this.rightGain.gain.value = 1;
        }
    }

    /**
     * Elevation（上下方向）フィルタの更新
     * 上方向: 高域ブースト、下方向: 高域カット
     */
    private updateElevation(): void {
        // -45° → -6dB, 0° → 0dB, +90° → +6dB
        const elevationNormalized = this._params.elevation / 90;
        const gainDb = elevationNormalized * 6;

        this.leftElevationFilter.gain.value = gainDb;
        this.rightElevationFilter.gain.value = gainDb;
    }

    /**
     * Distance（距離）制御の更新
     * - 全体ゲイン減衰
     * - 高域ローパス
     */
    private updateDistance(): void {
        // 距離によるゲイン減衰（逆二乗則を緩やかに）
        // distance 0.5 → gain 1.4, distance 1.0 → gain 1.0, distance 2.0 → gain 0.5
        const gain = 1 / this._params.distance;
        this.distanceGain.gain.value = gain;

        // 距離によるローパスフィルタ（遠いほど高域カット）
        // distance 0.5 → 20kHz, distance 2.0 → 8kHz
        const freq = 20000 - (this._params.distance - 0.5) * 8000;
        this.distanceLowpass.frequency.value = Math.max(4000, freq);
    }

    /**
     * 前後方向の疑似表現
     * 後方定位時: 高域カット + 位相差
     */
    private updateRearProcessing(): void {
        // Azimuthの絶対値が大きいほど後方感を出す（簡易実装）
        const azimuthAbs = Math.abs(this._params.azimuth);
        const rearAmount = azimuthAbs / 80; // 0〜1

        // 後方時は高域をカット（端に行くほど後方感）
        const highcutFreq = 20000 - rearAmount * 5000;
        this.rearHighcut.frequency.value = highcutFreq;

        // 後方時は左右に微小な位相差を付ける
        if (azimuthAbs > 40) {
            const phaseFreq = 800 + rearAmount * 400;
            this.leftAllpass.frequency.value = phaseFreq;
            this.rightAllpass.frequency.value = phaseFreq + 100; // 微小な差
        } else {
            this.leftAllpass.frequency.value = 1000;
            this.rightAllpass.frequency.value = 1000;
        }
    }

    /**
     * 現在のDistance値を取得（リバーブ連動用）
     */
    getDistance(): number {
        return this._params.distance;
    }
}
