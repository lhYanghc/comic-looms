import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
const {window,document}=parseHTML('<html><body></body></html>');
const values=new Map();
Object.assign(globalThis,{window,document,Event:window.Event,HTMLElement:window.HTMLElement,GM:{},GM_getValue:k=>values.get(k),GM_setValue:(k,v)=>values.set(k,v),location:{hostname:'example.org',href:'https://example.org/gallery'}});
window.screen={width:1920,height:1080,availHeight:1080};
window.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){}});
const {normalizeVideoSeekSeconds}=await import('../src/utils/media-action.ts');
const {defaultConf,getConf,getSiteConfig}=await import('../src/config.ts');
const {ADAPTER}=await import('../src/platform/adapt.ts');
const {VideoControl}=await import('../src/ui/video-control.ts');
const {ConfigPanel}=await import('../src/ui/config-panel.ts');
const {initEvents}=await import('../src/ui/event.ts');

test('seek setting migrates existing config and clamps malformed values',()=>{
 assert.equal(defaultConf().videoSeekSeconds,5);
 const old=defaultConf();delete old.videoSeekSeconds;
 values.set('ehvh_cfg_',JSON.stringify(old));assert.equal(getConf().videoSeekSeconds,5);
 for(const [input,expected] of [[undefined,5],[NaN,5],[Infinity,5],['10',5],[0,1],[-4,1],[301,300],[12.2,12],[12.6,13]])assert.equal(normalizeVideoSeekSeconds(input),expected);
 values.set('ehvh_cfg_',JSON.stringify({...old,videoSeekSeconds:0}));assert.equal(getConf().videoSeekSeconds,1);
});

test('video seek uses configured jump length, clamps both endpoints and preserves frame stepping',()=>{
 const root=document.createElement('div'),vid=document.createElement('video');
 document.body.append(root);root.append(vid);
 Object.defineProperty(vid,'paused',{get:()=>true});
 vid.pause=()=>{};vid.play=()=>Promise.resolve();vid.currentTime=30;vid.duration=60;
 const control=new VideoControl(root,()=>{});control.attach(vid);
 try {
  ADAPTER.conf.videoSeekSeconds=12;
  control.action('video-seek-forward');assert.equal(vid.currentTime,42);
  control.action('video-seek-backward');assert.equal(vid.currentTime,30);
  vid.currentTime=55;control.action('video-seek-forward');assert.equal(vid.currentTime,60);
  vid.currentTime=5;control.action('video-seek-backward');assert.equal(vid.currentTime,0);
  control.action('video-frame-next');assert.equal(vid.currentTime,1/30);
  control.action('video-frame-prev');assert.equal(vid.currentTime,0);
 } finally {control.detach();root.remove();}
});

test('settings panel supports direct edit, buttons, persistence and per-site override',()=>{
 ADAPTER.globalConf=defaultConf();ADAPTER.conf={...ADAPTER.globalConf};ADAPTER.siteConf={};ADAPTER.matcher={name:'Fixture'};
 const root=document.createElement('div');root.innerHTML=ConfigPanel.html();document.body.append(root);
 const panel=new ConfigPanel(root);const events=initEvents({config:panel},{},{},[],{},{});
 panel.flushConfigItems(events);
 const input=root.querySelector('#videoSeekSecondsInput');
 assert.equal(input.getAttribute('type'),'number');
 assert.equal(input.value,'5');
 input.value='12';input.dispatchEvent(new Event('change'));assert.equal(ADAPTER.conf.videoSeekSeconds,12);assert.equal(getConf().videoSeekSeconds,12);
 root.querySelector('#videoSeekSecondsAddBTN').click();assert.equal(input.value,'13');
 input.value='999';input.dispatchEvent(new Event('change'));assert.equal(input.value,'300');
 input.value='';input.dispatchEvent(new Event('change'));assert.equal(input.value,'300');
 ADAPTER.conf.selectedSiteNameConfig='Fixture';panel.flushConfigItems(events);
 let siteInput=root.querySelector('#videoSeekSecondsInput');siteInput.value='8';siteInput.dispatchEvent(new Event('change'));
 assert.equal(getSiteConfig('Fixture').videoSeekSeconds,8);assert.equal(ADAPTER.conf.videoSeekSeconds,8);
 ADAPTER.conf.selectedSiteNameConfig=undefined;panel.flushConfigItems(events);
 const globalInput=root.querySelector('#videoSeekSecondsInput');assert.equal(globalInput.value,'300');
 globalInput.value='15';globalInput.dispatchEvent(new Event('change'));
 assert.equal(getConf().videoSeekSeconds,15);assert.equal(ADAPTER.conf.videoSeekSeconds,8);
 ADAPTER.conf=ADAPTER.globalConf;ADAPTER.conf.selectedSiteNameConfig='Fixture';panel.flushConfigItems(events);
 const resetInput=root.querySelector('#videoSeekSecondsInput');resetInput.value='20';resetInput.dispatchEvent(new Event('change'));
 assert.equal(ADAPTER.globalConf.videoSeekSeconds,15);assert.equal(ADAPTER.conf.videoSeekSeconds,20);
 root.remove();
});
