import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import { parseHTML } from 'linkedom';

async function load(file, globals, expose) {
  const source = (await readFile(new URL('../' + file, import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  const code = ts.transpileModule(source.replace(/^import .*;\n/gm, '').replace(/^export /gm, ''), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }
  }).outputText;
  return vm.runInNewContext(code + '\n;({' + expose + '})', globals);
}
async function fixture() {
  const {document,window}=parseHTML('<html><body><div class="ehvp-root"><div class="full-view-grid" tabindex="0"></div><div class="big-img-frame big-img-frame-collapse"></div></div></body></html>');
  const root=document.querySelector('.ehvp-root'),grid=root.querySelector('.full-view-grid'),big=root.querySelector('.big-img-frame');
  let active=null;
  Object.defineProperty(document,'activeElement',{get:()=>active,configurable:true});
  grid.focus=()=>{active=grid}; big.focus=()=>{active=big};
  const globals={document,window,HTMLElement:window.HTMLElement,location:{hostname:'example.test'},i18n:{contextMenuTooltip:{get:()=>''},keyboard:new Proxy({}, {get:()=>({get:()=>''})})},q:(s,d)=>d.querySelector(s),supportsMediaAction:()=>false,isXShortcutEnabled:()=>false,EBUS:{subscribe(){},emit(){}}};
  globals.MouseEvent=class extends window.Event {constructor(type,o={}){super(type,{bubbles:true,cancelable:true});Object.assign(this,{relatedTarget:o.relatedTarget,clientX:o.clientX??0,clientY:o.clientY??0})}};
  const helpers=await load('src/utils/reader-focus.ts',globals,'activeWithin,focusReaderSurface,focusReaderDialog,keepReaderFocusOnMouse');
  const {ContextMenu}=await load('src/ui/context-menu.ts',{...globals,...helpers},'ContextMenu');
  const desc=new Proxy({}, {get:()=>({icon:'•',cb(){}})});
  const menu=new ContextMenu({root,bigImageFrame:big,fullViewGrid:grid},{mouseOn:()=>undefined},{inBigImageMode:desc,inFullViewGrid:desc,inAnimation:desc},()=>undefined);
  return {document,window,root,grid,big,menu,helpers,active:()=>active};
}
test('right-click menu Escape closes only the menu and restores the active grid',async()=>{
  const h=await fixture();
  h.menu.open({clientX:40,clientY:40});
  assert.ok(h.menu.menu); assert.ok(h.active()===h.grid);
  let blocked=false,stopped=false;
  h.menu.keyDownListener({key:'Escape',preventDefault(){blocked=true},stopImmediatePropagation(){stopped=true}});
  assert.equal(h.menu.menu,undefined);assert.ok(h.active()===h.grid);assert.ok(blocked&&stopped);
  assert.ok(!h.root.classList.contains('ehvp-root-collapse'));
});
test('reader focus does not target hidden or inert readers or steal focus from modal',async()=>{
  const h=await fixture(); h.grid.setAttribute('inert','');
  h.helpers.focusReaderSurface(h.grid);assert.equal(h.active(),null);
  h.grid.removeAttribute('inert');
  const modal=h.document.createElement('div');modal.className='ehvp-full-panel';h.root.append(modal);
  h.helpers.focusReaderSurface(h.grid);assert.equal(h.active(),null);
  modal.remove();h.helpers.focusReaderSurface(h.grid);assert.ok(h.active()===h.grid);
});
test('keyboard activation does not steal native button focus, pointer click restores reader',async()=>{
  const h=await fixture();const button=h.document.createElement('button');h.root.append(button);let restored=0;
  h.helpers.keepReaderFocusOnMouse(button,()=>restored++);
  for(const detail of [0,1]){const e=new h.window.Event('click',{bubbles:true});Object.defineProperty(e,'detail',{value:detail});button.dispatchEvent(e);assert.equal(restored,detail)}
});
