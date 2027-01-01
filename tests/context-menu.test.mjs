import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
const {window,document}=parseHTML('<html><body></body></html>');
Object.assign(globalThis,{window,document,Event:window.Event,HTMLElement:window.HTMLElement,GM:{},GM_getValue:()=>undefined,GM_setValue:()=>{},location:{hostname:'x.com',href:'https://x.com/test'}});
globalThis.MouseEvent=class extends Event {
 constructor(type,options={}) {super(type,options);this.relatedTarget=options.relatedTarget;this.clientX=options.clientX??0;this.clientY=options.clientY??0;}
};
window.screen={width:1920,height:1080,availHeight:1080};
window.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){}});
const {ContextMenu}=await import('../src/ui/context-menu.ts');
const {initEvents}=await import('../src/ui/event.ts');

test('personal context menu omits eight media buttons but preserves all media actions and other menu items',()=>{
 const root=document.createElement('div'),frame=document.createElement('div');root.append(frame);document.body.append(root);
 const HTML={root,bigImageFrame:frame};
 const mediaCalls=[];
 const view={mediaAction:id=>mediaCalls.push(id)};
 const grid={mouseOn:()=>undefined};
 const {appEvents}=initEvents(HTML,view,grid,[],{},{});
 const removed=['video-play-pause','video-seek-backward','video-seek-forward','video-frame-prev','video-frame-next','video-mute','video-volume-up','video-volume-down'];
 const menu=new ContextMenu(HTML,grid,appEvents);
 try {
  const ids=menu.items.map(item=>item.id);
  for(const id of removed){assert.ok(!ids.includes(id),id);assert.equal(typeof appEvents.inAnimation[id].cb,'function');appEvents.inAnimation[id].cb();}
  assert.deepEqual(mediaCalls,removed);
  const expectedBig=['exit-big-image-mode','round-read-mode','toggle-reverse-pages','scale-image-increase','scale-image-decrease','rotate-image','step-image-prev','step-image-next','x-toggle-like','toggle-auto-play','go-prev-chapter','go-next-chapter','start-download','exit-full-view-grid'];
  const visible=()=>menu.items.filter(item=>item.visible==='alway'||(menu.isBigMode()?item.visible==='onBig':item.visible==='onGrid')).map(item=>item.id);
  assert.deepEqual(visible(),expectedBig);
  menu.open(new MouseEvent('contextmenu',{clientX:50,clientY:50}));assert.equal(menu.menu.querySelectorAll('.ehvp-context-menu-item').length,expectedBig.length);
  frame.classList.add('big-img-frame-collapse');
  const expectedGrid=['open-big-image-mode','open-in-new-tab','toggle-auto-play','pause-auto-load-temporarily','resize-flow-vision','columns-decrease','columns-increase','retry-fetch-next-page','cherry-pick-select','cherry-pick-select-range','cherry-pick-exclude','cherry-pick-exclude-range','reload-image','go-prev-chapter','go-next-chapter','start-download','exit-full-view-grid'];
  assert.deepEqual(visible(),expectedGrid);
  menu.open(new MouseEvent('contextmenu',{clientX:50,clientY:50}));assert.equal(menu.menu.querySelectorAll('.ehvp-context-menu-item').length,expectedGrid.length);
 }finally{menu.close();root.remove();}
});
