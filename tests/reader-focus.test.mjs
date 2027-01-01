import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
const {window,document}=parseHTML('<html><body></body></html>');
Object.assign(globalThis,{window,document,Event:window.Event,HTMLElement:window.HTMLElement,GM:{},GM_getValue:()=>undefined,GM_setValue:()=>{},location:{hostname:'x.com'}});
window.screen={width:1920,height:1080,availHeight:1080};
window.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){}});
const {focusReaderSurface}=await import('../src/utils/reader-focus.ts');
const {VideoControl}=await import('../src/ui/video-control.ts');
const {AnimationControl}=await import('../src/ui/animation-control.ts');
const {NodeAction}=await import('../src/utils/node-action.ts');
const {default:ImageNode}=await import('../src/img-node.ts');

let active=null;
Object.defineProperty(document,'activeElement',{configurable:true,get:()=>active});
function fixture(){
 const root=document.createElement('div'),grid=document.createElement('div'),frame=document.createElement('div'),input=document.createElement('input');
 root.className='ehvp-root';grid.className='full-view-grid';frame.className='big-img-frame';
 root.append(grid,frame,input);document.body.append(root);
 let focusCalls=[];
 for(const el of [grid,frame])el.focus=opts=>{assert.equal(opts.preventScroll,true);active=el;focusCalls.push(el);};
 return {root,grid,frame,input,focusCalls,remove(){root.remove();active=null;}};
}
function mouse(target,type='mousedown'){
 const ev=new Event(type,{bubbles:true,cancelable:true}); Object.defineProperty(ev,'button',{value:0}); Object.defineProperty(ev,'detail',{value:type==='click'?1:0}); target.dispatchEvent(ev);return ev;
}

test('focus restoration does not scroll, or target detached or collapsed readers',()=>{
 const f=fixture();active=f.input;
 focusReaderSurface(f.frame);assert.equal(active,f.frame);
 focusReaderSurface(f.frame);assert.equal(f.focusCalls.length,1);
 f.frame.classList.add('big-img-frame-collapse');active=f.input;focusReaderSurface(f.frame);assert.equal(active,f.input);
 f.frame.classList.remove('big-img-frame-collapse');f.root.classList.add('ehvp-root-collapse');focusReaderSurface(f.frame);assert.equal(active,f.input);
 f.root.classList.remove('ehvp-root-collapse');f.frame.remove();focusReaderSurface(f.frame);assert.equal(active,f.input);f.remove();
});

test('video play, mute and progress return focus to the big-image reader',()=>{
 const f=fixture(),video=document.createElement('video');
 let paused=true,plays=0,pauses=0;
 Object.defineProperty(video,'paused',{get:()=>paused,configurable:true});video.play=()=>{paused=false;plays++;return Promise.resolve()};video.pause=()=>{paused=true;pauses++};
 video.currentTime=0;video.duration=100;f.frame.append(video);
 const control=new VideoControl(f.root,()=>focusReaderSurface(f.frame));control.attach(video);
 for(const button of [control.ui.playBTN,control.ui.volumeBTN]){
  active=button;assert.equal(mouse(button).defaultPrevented,true);
  mouse(button,'mouseup');assert.equal(active,f.frame);
  active=button;button.click();assert.ok(active===button, "keyboard click keeps native control");
  mouse(button,"click");assert.ok(active===f.frame, "mouse click restores reader");
 }
 active=control.ui.progress;mouse(control.ui.progress,'mouseup');assert.equal(active,f.frame);
 active=control.ui.volumeProgress;mouse(control.ui.volumeProgress,'mouseup');assert.equal(active,f.frame);
 assert.ok(plays>0);assert.ok(pauses>0);
 control.detach();f.remove();
});

test('animation button and mouse scrubbing restore reader focus but keyboard input stays usable',()=>{
 const f=fixture(),img=document.createElement('img');f.frame.append(img);
 const control=new AnimationControl(img,f.root,()=>focusReaderSurface(f.frame));
 control.count=6;control.action=()=>{};let sought=-1;control.seek=i=>{sought=i;};control.createBar();
 const button=control.button,progress=control.progress;
 active=button;assert.equal(mouse(button).defaultPrevented,true);mouse(button,"click");assert.ok(active===f.frame);
 active=button;button.click();assert.ok(active===button);
 active=progress;progress.value='3';progress.dispatchEvent(new Event('input',{bubbles:true}));assert.equal(sought,3);assert.equal(active,progress);
 progress.dispatchEvent(new Event('click',{bubbles:true}));assert.ok(active===progress, 'assistive click keeps slider');
 progress.dispatchEvent(new Event('pointerup',{bubbles:true}));assert.ok(active===f.frame);
 control.destroy();f.remove();
});

for(const id of ['x-toggle-like','x-toggle-bookmark']){
 test(id+' returns grid focus before it disables the clicked button and never steals it after settlement',async()=>{
  const f=fixture();let release,started=false;
  const action=new NodeAction(id,'test',()=>{started=true;assert.equal(active,f.grid);return new Promise(resolve=>release=resolve)},true);action.id=id;
  const node=new ImageNode('https://example.org/img','https://example.org/post','fixture');node.actions=[action];
  const root=node.create();f.grid.append(root);root.dispatchEvent(new Event('mouseenter'));
  const button=root.querySelector('button');active=button;assert.equal(mouse(button).defaultPrevented,true);
  button.click();assert.equal(started,true);assert.equal(active,f.grid);assert.equal(button.disabled,true);
  // The hover container disappears asynchronously; do not reclaim focus from an input.
  active=f.input;root.dispatchEvent(new Event('mouseleave'));release(true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(active,f.input);assert.equal(root.querySelector('.img-node-actions'),null);
  root.dispatchEvent(new Event('mouseenter'));active=root.querySelector('button');root.dispatchEvent(new Event('mouseleave'));
  assert.equal(active,f.grid);f.remove();
 });
}
