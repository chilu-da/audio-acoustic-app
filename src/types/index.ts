// 空間パラメータ
export interface SpatialParams {
  azimuth: number;    // 水平角 -80° ～ +80°
  elevation: number;  // 垂直角 -45° ～ +90°
  distance: number;   // 距離 0.5 ～ 2.0
}

// コンプレッサーパラメータ
export interface CompressorParams {
  enabled: boolean;
  threshold: number;  // dB
  ratio: number;
  attack: number;     // ms
  release: number;    // ms
}

// ディレイパラメータ
export interface DelayParams {
  enabled: boolean;
  leftDelay: number;   // 1〜30ms
  rightDelay: number;  // 1〜30ms
}

// リバーブパラメータ
export interface ReverbParams {
  enabled: boolean;
  wetAmount: number;  // 0〜1
  linkToDistance: boolean;
}

// 10バンドEQパラメータ
export interface EqualizerParams {
  enabled: boolean;
  bands: {
    [frequency: number]: number;  // ゲイン in dB (-12 ~ +12)
  };
}

// EQ周波数帯域
export const EQ_FREQUENCIES = [50, 100, 300, 500, 1000, 2000, 5000, 10000, 12000, 15000] as const;

// 全パラメータ
export interface AudioParams {
  spatial: SpatialParams;
  compressor: CompressorParams;
  equalizer: EqualizerParams;
  delay: DelayParams;
  reverb: ReverbParams;
}

// デフォルトパラメータ
export const DEFAULT_PARAMS: AudioParams = {
  spatial: {
    azimuth: 0,
    elevation: 0,
    distance: 1.0
  },
  compressor: {
    enabled: true,
    threshold: -24,
    ratio: 4,
    attack: 10,
    release: 200
  },
  equalizer: {
    enabled: true,
    bands: {
      50: 0,
      100: 0,
      300: 0,
      500: 0,
      1000: 0,
      2000: 0,
      5000: 0,
      10000: 0,
      12000: 0,
      15000: 0
    }
  },
  delay: {
    enabled: true,
    leftDelay: 1,
    rightDelay: 1
  },
  reverb: {
    enabled: true,
    wetAmount: 0,
    linkToDistance: true
  }
};
