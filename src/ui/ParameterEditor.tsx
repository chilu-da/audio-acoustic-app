import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { CaretRight, Minus, Plus } from '@phosphor-icons/react';
import { EQ_FREQUENCIES } from '../types';
import { editParams, getSnapshot, subscribe } from './parameterStore';

type Band = (typeof EQ_FREQUENCIES)[number];
const sections = [
  ['equalizer', 'イコライザー'], ['spatial', '音の位置'], ['compressor', 'コンプレッサー'],
  ['delay', 'ディレイ'], ['reverb', 'リバーブ'],
] as const;
type Section = (typeof sections)[number][0];
type FieldProps = { id: string; label: string; value: number; unit?: string; min: number; max: number; step?: number; update(n: number): void };
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min,n));
const freq = (hz: number) => hz >= 1000 ? hz / 1000 + ' kHz' : hz + ' Hz';

function NumericField({ id, label, unit, value, min, max, step = 1, update }: FieldProps) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => { setDraft(String(value)); }, [value]);
  function commit(n: number) {
    if (!Number.isFinite(n)) { setDraft(String(value)); return; }
    const rounded = Number((min + Math.round((clamp(n,min,max) - min) / step) * step).toFixed(4));
    setDraft(String(rounded));
    if (rounded !== value) update(rounded);
  }
  return <div className="field-row">
    <label htmlFor={id}>{label}{unit && <span className="field-unit">{unit}</span>}</label>
    <div className="stepper">
      <button type="button" aria-label={label+'を減らす'} onClick={() => commit(value-step)} disabled={value<=min}><Minus/></button>
      <input type="number" id={id} min={min} max={max} step={step} inputMode={min<0 ? undefined : 'decimal'}
        value={draft} onChange={e=>setDraft(e.currentTarget.value)}
        onBlur={e=>commit(e.currentTarget.valueAsNumber)} onKeyDown={e=>{if(e.key==='Enter'){e.currentTarget.blur();}}}/>
      <button type="button" aria-label={label+'を増やす'} onClick={() => commit(value+step)} disabled={value>=max}><Plus/></button>
    </div>
  </div>;
}

function Equalizer() {
  const { equalizer } = useSyncExternalStore(subscribe,getSnapshot);
  const [band,setBand] = useState<Band>(1000);
  const track = useRef<{pointer: number; startY: number; startGain: number; band: Band}|null>(null);
  const x = (i: number) => 4 + i*92/9;
  const y = (db: number) => 50 - db*3.5;
  const change = (f: Band,n: number) => {
    const eq=getSnapshot().equalizer;
    if(eq.bands[f] !== n) editParams({equalizer:{...eq,bands:{...eq.bands,[f]:n}}});
  };
  function pointDown(e: PointerEvent<HTMLDivElement>) {
    if(e.button!==0 || !e.isPrimary) return;
    const rect=e.currentTarget.getBoundingClientRect();
    const f=EQ_FREQUENCIES[clamp(Math.round(((e.clientX-rect.left)/rect.width*100-4)*9/92),0,9)];
    setBand(f);track.current={pointer:e.pointerId,startY:e.clientY,startGain:equalizer.bands[f],band:f};
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function pointMove(e: PointerEvent<HTMLDivElement>) {
    const t=track.current;
    if(!t || t.pointer!==e.pointerId) return;
    const delta=(t.startY-e.clientY)/e.currentTarget.getBoundingClientRect().height*100/3.5;
    change(t.band,clamp(Math.round(t.startGain+delta),-12,12));
  }
  const points=EQ_FREQUENCIES.map((f,i)=>x(i)+','+y(equalizer.bands[f])).join(' ');
  return <>
    <div className="eq-graph">
      <div className="scale" aria-hidden="true"><span>+12</span><span>0</span><span>−12</span></div>
      <div className="plot" onPointerDown={pointDown} onPointerMove={pointMove} onPointerUp={()=>{track.current=null;}} onLostPointerCapture={()=>{track.current=null;}} onPointerCancel={()=>{track.current=null;}}
        role="img" aria-label={EQ_FREQUENCIES.map(f=>freq(f)+' '+equalizer.bands[f]+' dB').join('、')}>
        <svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 100 100"><polyline points={points} fill="none" stroke="var(--quiet)" strokeWidth="1.6" vectorEffect="non-scaling-stroke"/></svg>
        {EQ_FREQUENCIES.map((f,i)=><i key={f} aria-hidden="true" className={f===band?'point current':'point'} style={{left:x(i)+'%',top:y(equalizer.bands[f])+'%'}}/>)}
      </div>
      <div className="freq-scale" aria-hidden="true">{[0,4,9].map(i=><span key={i} style={{left:x(i)+'%'}}>{freq(EQ_FREQUENCIES[i])}</span>)}</div>
    </div>
    <div className="eq-edit">
      <label className="band-choice">周波数帯域<select value={band} onChange={e=>setBand(Number(e.target.value) as Band)}>{EQ_FREQUENCIES.map(f=><option key={f} value={f}>{freq(f)}</option>)}</select></label>
      <NumericField key={band} id="eq-gain" label="ゲイン" unit="dB" min={-12} max={12} value={equalizer.bands[band]} update={v=>change(band,v)}/>
    </div>
  </>;
}

export function ParameterEditor() {
  const params=useSyncExternalStore(subscribe,getSnapshot);
  const [active,setActive]=useState<Section>('equalizer');
  const buttons=useRef<(HTMLButtonElement|null)[]>([]);
  function navigate(e:KeyboardEvent<HTMLButtonElement>,i:number) {
    const n=sections.length;
    const j=({'ArrowDown':(i+1)%n,'ArrowUp':(i+n-1)%n,'Home':0,'End':n-1} as Record<string,number>)[e.key];
    if(j===undefined) return; e.preventDefault(); setActive(sections[j][0]);buttons.current[j]?.focus();
  }
  return <section className="editor" aria-label="音響調整">
    <div className="mobile-section"><label htmlFor="effect-choice">調整項目</label><select id="effect-choice" value={active} onChange={e=>setActive(e.target.value as Section)}>{sections.map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></div>
    <div className="section-choices" role="tablist" aria-label="調整項目" aria-orientation="vertical">{sections.map(([id,name],i)=><button type="button" id={'tab-'+id} key={id} role="tab" ref={el=>{buttons.current[i]=el;}} aria-selected={id===active} aria-controls="effect-panel" tabIndex={id===active?0:-1} onKeyDown={e=>navigate(e,i)} onClick={()=>setActive(id)}>{name}<CaretRight aria-hidden="true"/></button>)}</div>
    <div className="editor-panel" role="tabpanel" id="effect-panel" aria-labelledby="effect-title">
      <h2 id="effect-title">{sections.find(([id])=>id===active)![1]}</h2>
      {active==='equalizer' && <Equalizer/>}
      {active==='spatial' && <>
        <NumericField id="azimuth-input" label="水平角" unit="°" value={params.spatial.azimuth} min={-80} max={80} update={azimuth=>editParams({spatial:{...params.spatial,azimuth}})}/>
        <NumericField id="elevation-input" label="垂直角" unit="°" value={params.spatial.elevation} min={-45} max={90} update={elevation=>editParams({spatial:{...params.spatial,elevation}})}/>
        <NumericField id="distance-input" label="距離" value={params.spatial.distance} min={0.5} max={2} step={0.01} update={distance=>editParams({spatial:{...params.spatial,distance}})}/>
      </>}
      {active==='compressor' && <>
        <NumericField id="comp-threshold-input" label="スレッショルド" unit="dB" value={params.compressor.threshold} min={-60} max={0} update={threshold=>editParams({compressor:{...params.compressor,threshold}})}/>
        <NumericField id="comp-ratio-input" label="レシオ" unit=":1" value={params.compressor.ratio} min={1} max={20} step={0.1} update={ratio=>editParams({compressor:{...params.compressor,ratio}})}/>
        <NumericField id="comp-attack-input" label="アタック" unit="ms" value={params.compressor.attack} min={0} max={100} update={attack=>editParams({compressor:{...params.compressor,attack}})}/>
        <NumericField id="comp-release-input" label="リリース" unit="ms" value={params.compressor.release} min={10} max={1000} update={release=>editParams({compressor:{...params.compressor,release}})}/>
      </>}
      {active==='delay' && <>
        <NumericField id="delay-left-input" label="左" unit="ms" value={params.delay.leftDelay} min={1} max={30} step={0.1} update={leftDelay=>editParams({delay:{...params.delay,leftDelay}})}/>
        <NumericField id="delay-right-input" label="右" unit="ms" value={params.delay.rightDelay} min={1} max={30} step={0.1} update={rightDelay=>editParams({delay:{...params.delay,rightDelay}})}/>
      </>}
      {active==='reverb' && <>
        <NumericField id="reverb-wet-input" label="ウェット量" value={params.reverb.wetAmount} min={0} max={1} step={0.01} update={wetAmount=>editParams({reverb:{...params.reverb,wetAmount}})}/>
        <label className="check"><input type="checkbox" id="reverb-link-distance" checked={params.reverb.linkToDistance} onChange={e=>editParams({reverb:{...params.reverb,linkToDistance:e.target.checked}})}/>距離と連動</label>
      </>}
    </div>
  </section>;
}
