import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { FolderOpen, DownloadSimple, Play, Pause, Stop, CircleHalf, Waveform } from '@phosphor-icons/react';
import { Button } from '../components/ui/button';
import { DEFAULT_PARAMS as defaults, EQ_FREQUENCIES } from '../types';

type ControlProps = { id: string; name: string; unit?: string; min: number; max: number; initial: number; step?: number; band?: boolean };
function Control({ id, name, unit = '', min, max, initial, step = 1, band = false }: ControlProps) {
  const input = { min, max, step, defaultValue: initial };
  const accessibleName = band ? name + ' Hz ゲイン (dB)' : name + (unit ? ' (' + unit + ')' : '');
  return <div className={band ? 'band' : 'parameter'}>
    <label className="parameter-label" htmlFor={id + '-input'}>{name}{band && <span> Hz</span>}</label>
    <input type="range" id={id + '-slider'} aria-label={accessibleName + ' スライダー'} {...input}/>
    <span className="number-field"><input type="number" id={id + '-input'} aria-label={accessibleName} {...input}/>{unit && <span aria-hidden="true">{unit}</span>}</span>
  </div>;
}
function Workbench() {
  return <>
    <header className="top-line"><div className="frame top-inner">
      <h1><img className="mark-light" src="./mark-light.svg" width="38" height="38" alt=""/><img className="mark-dark" src="./mark-dark.svg" width="38" height="38" alt=""/>Audio Acoustic App</h1>
      <label className="theme"><CircleHalf size={18} aria-hidden/><select id="theme-select" aria-label="テーマ" defaultValue="dark"><option value="dark">ダーク</option><option value="light">ライト</option></select></label>
    </div></header>
    <main className="frame desk">
      <section className="wave-section" aria-labelledby="wave-title">
        <div className="section-head"><h2 id="wave-title">波形</h2><div className="actions flex flex-wrap gap-2">
          <Button id="btn-load"><FolderOpen/>音声を開く</Button>
          <Button id="btn-export" className="control-btn" variant="outline" disabled><DownloadSimple/>WAVを書き出す</Button>
          <input type="file" id="file-input" accept=".wav,.mp3,.flac,audio/*" hidden/>
        </div></div>
        <div className="wave-pane">
          <div id="waveform-container"><canvas id="waveform-canvas" role="img" aria-label="原音と処理後の左右チャンネルの波形"/>
            <div id="empty-wave"><Waveform size={32} aria-hidden/><span>音声ファイルを開くか、ここにドロップ</span></div>
          </div>
          <div className="transport"><div className="flex items-center gap-1">
            {([['play','再生',Play],['pause','一時停止',Pause],['stop','停止',Stop]] as const).map(([id,name,Icon])=>
              <Button key={id} id={'btn-'+id} className="control-btn" variant="ghost" size="icon" aria-label={name} title={name} disabled><Icon weight="fill" /></Button>)}
          </div><span id="status-message" role="status" aria-live="polite"/></div>
        </div>
      </section>
      <section className="eq-section" aria-labelledby="eq-title">
        <div className="section-head"><h2 id="eq-title">イコライザー</h2><span className="units">ゲイン (dB)</span></div>
        <div className="equalizer">{EQ_FREQUENCIES.map(f=><Control key={f} id={'eq-'+f} name={f >= 1000 ? f/1000+'k' : String(f)} min={-12} max={12} initial={defaults.equalizer.bands[f]} band/>)}</div>
      </section>
      <div className="effects">
        <section><h2>音の位置</h2>
          <Control id="azimuth" name="水平角" unit="°" min={-80} max={80} initial={defaults.spatial.azimuth}/>
          <Control id="elevation" name="垂直角" unit="°" min={-45} max={90} initial={defaults.spatial.elevation}/>
          <Control id="distance" name="距離" min={0.5} max={2} step={0.01} initial={defaults.spatial.distance}/>
        </section>
        <section><h2>コンプレッサー</h2>
          <Control id="comp-threshold" name="スレッショルド" unit="dB" min={-60} max={0} initial={defaults.compressor.threshold}/>
          <Control id="comp-ratio" name="レシオ" unit=":1" min={1} max={20} step={0.1} initial={defaults.compressor.ratio}/>
          <Control id="comp-attack" name="アタック" unit="ms" min={0} max={100} initial={defaults.compressor.attack}/>
          <Control id="comp-release" name="リリース" unit="ms" min={10} max={1000} initial={defaults.compressor.release}/>
        </section>
        <div className="space-effects"><section><h2>ディレイ</h2>
          <Control id="delay-left" name="左" unit="ms" min={1} max={30} step={0.1} initial={defaults.delay.leftDelay}/>
          <Control id="delay-right" name="右" unit="ms" min={1} max={30} step={0.1} initial={defaults.delay.rightDelay}/>
        </section><section><h2>リバーブ</h2>
          <Control id="reverb-wet" name="ウェット量" min={0} max={1} step={0.01} initial={defaults.reverb.wetAmount}/>
          <label className="check"><input type="checkbox" id="reverb-link-distance" defaultChecked={defaults.reverb.linkToDistance}/>距離と連動</label>
        </section></div>
      </div>
    </main>
    <div id="drag-overlay" aria-hidden="true">音声ファイルをドロップ</div>
  </>;
}
export function mountWorkbench() {
  const root = createRoot(document.getElementById('app')!);
  flushSync(() => root.render(<Workbench/>));
}
