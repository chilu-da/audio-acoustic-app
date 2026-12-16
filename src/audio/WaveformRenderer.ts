/**
 * 波形描画クラス
 * Canvasを使用して処理前後の波形を表示
 * ズーム、時間軸、シークバー対応機能強化版
 * スクロール対応
 */
export class WaveformRenderer {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;

    // 色定義（テーマによって更新）
    private theme = {
        monoColor: '#4a90d9',
        stereoLeftColor: '#d94a4a',
        stereoRightColor: '#d97a4a',
        gridColor: 'rgba(255, 255, 255, 0.2)',
        subGridColor: 'rgba(255, 255, 255, 0.1)',
        textColor: '#ffffff',
        seekbarColor: '#00ffcc'
    };

    private zoomLevel: number = 1.0;
    private timeOffset: number = 0; // 表示開始時間（秒）

    constructor(canvas: HTMLCanvasElement) {
        this.canvas = canvas;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Canvas 2D context not available');
        }
        this.ctx = ctx;
        this.updateThemeColors(); // 初期色設定
        this.clear();
    }

    /**
     * テーマ色を更新
     */
    updateThemeColors(): void {
        const style = getComputedStyle(document.body);
        const isLight = document.body.getAttribute('data-theme') === 'light';

        this.theme.textColor = style.getPropertyValue('--text-main').trim() || '#ffffff';

        if (isLight) {
            this.theme.monoColor = '#2193b0';
            this.theme.stereoLeftColor = '#e74c3c';
            this.theme.stereoRightColor = '#e67e22';
            this.theme.gridColor = 'rgba(0, 0, 0, 0.2)';
            this.theme.subGridColor = 'rgba(0, 0, 0, 0.05)';
            this.theme.seekbarColor = '#e74c3c';
        } else {
            this.theme.monoColor = '#4a90d9';
            this.theme.stereoLeftColor = '#d94a4a';
            this.theme.stereoRightColor = '#d97a4a';
            this.theme.gridColor = 'rgba(255, 255, 255, 0.2)';
            this.theme.subGridColor = 'rgba(30, 30, 30, 0.3)';
            this.theme.seekbarColor = '#00ffcc';
        }
    }

    clear(): void {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    setZoom(level: number): void {
        this.zoomLevel = Math.max(1.0, level);
    }

    /**
     * タイムオフセットを設定（スクロール）
     */
    setOffset(time: number): void {
        this.timeOffset = Math.max(0, time);
    }

    getOffset(): number {
        return this.timeOffset;
    }

    /**
     * 画面上のX座標から時間への変換
     */
    xToTime(x: number, duration: number): number {
        const visibleDuration = duration / this.zoomLevel;
        const pixelsPerSecond = this.canvas.width / visibleDuration;
        return this.timeOffset + x / pixelsPerSecond;
    }

    /**
     * 時間から画面上のX座標への変換
     */
    timeToX(time: number, duration: number): number {
        const visibleDuration = duration / this.zoomLevel;
        const pixelsPerSecond = this.canvas.width / visibleDuration;
        return (time - this.timeOffset) * pixelsPerSecond;
    }

    /**
     * ズーム中心を指定してズーム設定
     * シークバー（あるいはマウス位置）の画面上の位置を維持するようにオフセットを調整
     */
    setZoomCentered(newLevel: number, centerTime: number, duration: number): void {
        // X座標算出
        const x = this.timeToX(centerTime, duration);

        // ズーム更新
        this.zoomLevel = Math.max(1.0, newLevel);

        // 新しいVisibleDuration
        const newVisibleDuration = duration / this.zoomLevel;
        const newPixelsPerSecond = this.canvas.width / newVisibleDuration;

        // x = (centerTime - newOffset) * newPPS
        // x / newPPS = centerTime - newOffset
        // newOffset = centerTime - (x / newPPS)

        let newOffset = centerTime - (x / newPixelsPerSecond);

        // 範囲制限
        if (newOffset < 0) newOffset = 0;
        if (newOffset > duration - newVisibleDuration) newOffset = duration - newVisibleDuration;
        // もしdurationより短ければ0
        if (newVisibleDuration >= duration) newOffset = 0;

        this.timeOffset = newOffset;
    }

    private drawGrid(duration: number): void {
        if (duration <= 0) return;

        const width = this.canvas.width;
        const height = this.canvas.height;

        // 表示範囲
        const visibleDuration = duration / this.zoomLevel;
        const pixelsPerSecond = width / visibleDuration;

        // テキスト設定
        this.ctx.font = 'bold 12px sans-serif';
        this.ctx.textAlign = 'left';
        this.ctx.textBaseline = 'top';

        // ラベル間隔を決定（ズームに応じて変更）
        // ズームしていないとき（zoomLevel ≒ 1）は5秒ごと
        // ズームしたら1秒ごとにラベルを表示
        // ラベルがかぶらないように、1秒あたりのピクセル数で判定
        let labelInterval = 5; // 初期値：5秒ごと
        if (pixelsPerSecond >= 40) {
            // 1秒あたり40ピクセル以上あればラベルがかぶらない
            labelInterval = 1;
        } else if (pixelsPerSecond >= 20) {
            labelInterval = 2;
        } else if (pixelsPerSecond >= 10) {
            labelInterval = 5;
        } else {
            labelInterval = 10;
        }

        // ループ範囲: timeOffset ～ timeOffset + visibleDuration
        const startT = Math.floor(this.timeOffset * 10) / 10;
        const endT = this.timeOffset + visibleDuration;

        this.ctx.beginPath();

        // 細線 (0.1s)：ズームしているときだけ表示
        if (pixelsPerSecond >= 80) {
            this.ctx.strokeStyle = this.theme.subGridColor;
            this.ctx.lineWidth = 1;

            for (let t = startT; t <= endT; t += 0.1) {
                if (Math.abs(t % 1.0) < 0.05) continue; // 太線と被らないように

                const x = (t - this.timeOffset) * pixelsPerSecond;
                this.ctx.moveTo(x, 0);
                this.ctx.lineTo(x, height);
            }
            this.ctx.stroke();
        }

        // 太線 (1.0s)
        this.ctx.beginPath();
        this.ctx.strokeStyle = this.theme.gridColor;
        this.ctx.lineWidth = 2;

        const startTInt = Math.floor(this.timeOffset);
        for (let t = startTInt; t <= endT; t += 1.0) {
            const x = (t - this.timeOffset) * pixelsPerSecond;
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, height);
        }
        this.ctx.stroke();

        // ラベル描画（labelIntervalに応じて表示）
        this.ctx.fillStyle = this.theme.textColor;
        const labelStartT = Math.floor(this.timeOffset / labelInterval) * labelInterval;
        for (let t = labelStartT; t <= endT; t += labelInterval) {
            const x = (t - this.timeOffset) * pixelsPerSecond;
            // 左端で見切れる場合や右端の処理
            if (x < -10 || x > width) continue;

            this.ctx.fillText(t.toFixed(0) + 's', x + 4, 4);
        }

        // 中央水平線
        this.ctx.beginPath();
        this.ctx.strokeStyle = this.theme.gridColor;
        this.ctx.lineWidth = 1;
        this.ctx.moveTo(0, height / 2);
        this.ctx.lineTo(width, height / 2);
        this.ctx.stroke();
    }

    drawBothWaveforms(monoBuffer: AudioBuffer | null, stereoBuffer: AudioBuffer | null): void {
        const buffer = stereoBuffer || monoBuffer;
        if (!buffer) return;

        this.clear();
        const duration = buffer.duration;

        this.drawGrid(duration);

        if (monoBuffer) {
            this.drawWaveformChannel(monoBuffer.getChannelData(0), this.theme.monoColor, 0.3, 0, duration);
        }

        if (stereoBuffer) {
            if (stereoBuffer.numberOfChannels > 1) {
                this.drawWaveformChannel(stereoBuffer.getChannelData(0), this.theme.stereoLeftColor, 0.25, -0.25, duration);
                this.drawWaveformChannel(stereoBuffer.getChannelData(1), this.theme.stereoRightColor, 0.25, 0.25, duration);
            } else {
                this.drawWaveformChannel(stereoBuffer.getChannelData(0), this.theme.stereoLeftColor, 0.3, 0, duration);
            }
        }
    }

    private drawWaveformChannel(
        data: Float32Array,
        color: string,
        heightRatio: number,
        offsetRatio: number,
        duration: number
    ): void {
        const width = this.canvas.width;
        const height = this.canvas.height;
        const centerY = height / 2 + height * offsetRatio;
        const amplitude = height * heightRatio;

        const visibleDuration = duration / this.zoomLevel;
        const totalSamples = data.length;

        // 表示範囲のサンプルインデックス
        const startSample = Math.floor((this.timeOffset / duration) * totalSamples);
        const endSample = Math.min(totalSamples, Math.floor(((this.timeOffset + visibleDuration) / duration) * totalSamples));
        const visibleSampleCount = endSample - startSample;

        if (visibleSampleCount <= 0) return;

        // 1ピクセルあたりのサンプル数
        const step = Math.max(1, Math.ceil(visibleSampleCount / width));

        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 1.0;
        this.ctx.beginPath();

        for (let x = 0; x < width; x++) {
            const currentSampleIndex = startSample + Math.floor(x * (visibleSampleCount / width));

            if (currentSampleIndex >= totalSamples) break;

            let min = 1.0;
            let max = -1.0;

            // ダウンサンプリング
            for (let j = 0; j < step; j++) {
                const idx = currentSampleIndex + j;
                if (idx < totalSamples) {
                    const val = data[idx];
                    if (val < min) min = val;
                    if (val > max) max = val;
                }
            }

            if (min > max) { min = 0; max = 0; }

            const y1 = centerY - max * amplitude;
            const y2 = centerY - min * amplitude;

            this.ctx.moveTo(x, y1);
            this.ctx.lineTo(x, y2);
        }
        this.ctx.stroke();
    }

    drawSeekBar(currentTime: number, duration: number): void {
        if (duration <= 0) return;

        const width = this.canvas.width;
        const visibleDuration = duration / this.zoomLevel;

        // x = (currentTime - timeOffset) * pps
        // pps = width / visibleDuration

        // 画面内にあるか判定
        if (currentTime < this.timeOffset || currentTime > this.timeOffset + visibleDuration) return;

        const x = ((currentTime - this.timeOffset) / visibleDuration) * width;

        this.ctx.strokeStyle = this.theme.seekbarColor;
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(x, 0);
        this.ctx.lineTo(x, this.canvas.height);
        this.ctx.stroke();
    }

    resize(width: number, height: number): void {
        this.canvas.width = width;
        this.canvas.height = height;
    }
}
