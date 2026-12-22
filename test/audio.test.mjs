import assert from 'node:assert/strict';
import test from 'node:test';
import {PersistenceManager} from '../src/utils/PersistenceManager.ts';
import {Compressor} from '../src/audio/effects/Compressor.ts';
import {DEFAULT_PARAMS,EQ_FREQUENCIES} from '../src/types/index.ts';
test('all default EQ bands exist and are neutral',()=>{for(const f of EQ_FREQUENCIES)assert.equal(DEFAULT_PARAMS.equalizer.bands[f],0);});
test('parameters and theme round-trip, corrupt JSON handled',()=>{
 const data=new Map();
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
 try{const p=new PersistenceManager();assert.equal(p.loadParams(),null);p.saveParams(DEFAULT_PARAMS);assert.deepEqual(p.loadParams(),DEFAULT_PARAMS);p.saveTheme('dark');assert.equal(p.loadTheme(),'dark');data.set('audio_params','{');assert.equal(p.loadParams(),null);}finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;}
});
test('compressor applies parameters and bypass routing',()=>{
 const node=()=>({connections:[],connect(other){this.connections.push(other);},disconnect(){this.connections=[];}});
 const compressor={...node(),threshold:{},ratio:{},attack:{},release:{}};
 const c=new Compressor({createGain:node,createDynamicsCompressor:()=>compressor});
 assert.equal(c.enabled,false);assert.notEqual(c.input.connections[0],compressor);
 c.setParams({enabled:true,threshold:-20,ratio:3,attack:10,release:200});
 assert.equal(c.input.connections[0],compressor);assert.equal(compressor.threshold.value,-20);
 assert.equal(compressor.attack.value,.01);assert.equal(compressor.release.value,.2);
 c.setEnabled(false);assert.notEqual(c.input.connections[0],compressor);
});
