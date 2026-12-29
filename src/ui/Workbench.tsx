import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { FolderOpen, DownloadSimple, Play, Pause, Stop, Waveform } from '@phosphor-icons/react';
import { Button } from '../components/ui/button';
import { ParameterEditor } from './ParameterEditor';

function Workbench() {
  return <>
    <header className="top-line"><div className="frame top-inner">
      <h1>Audio Acoustic App</h1>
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
      <ParameterEditor/>
    </main>
    <div id="drag-overlay" aria-hidden="true">音声ファイルをドロップ</div>
  </>;
}
export function mountWorkbench() {
  const root = createRoot(document.getElementById('app')!);
  flushSync(() => root.render(<Workbench/>));
}
