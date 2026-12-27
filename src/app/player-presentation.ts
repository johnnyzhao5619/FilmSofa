import type {ResourceOwner} from './resource-owner.ts';
import type {TvShell} from './tv-shell.ts';
import {button as makeButton,clockTime} from '../ui/dom.ts';
import {t} from '../ui/words.ts';
import {setAttr,setData,setHidden,setText} from '../ui/dom-write.ts';
export const ICONS={
  play:'M7 4v16l13-8Z',pause:'M7 4h3v16H7zM14 4h3v16h-3z',previous:'M6 5v14M19 5 9 12l10 7Z',next:'M18 5v14M5 5l10 7-10 7Z',
  list:'M4 6h.01M8 6h12M4 12h.01M8 12h12M4 18h.01M8 18h12',subtitles:'M3 5h18v14H3zM7 11h4M13 11h4M7 15h10',sound:'M11 5 6 9H2v6h4l5 4zM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12',
  restart:'M4 4v6h6M4.6 15a8 8 0 1 0 .9-7.6L4 10',settings:'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
} as const;
/** Icon + label; the label text stays the accessible name unless data-aria-fixed keeps a stable one. */
export function decorate(button:HTMLButtonElement,path:string,iconOnly=false):void{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS(svg.namespaceURI,'path'),label=document.createElement('span');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');use.setAttribute('d',path);svg.append(use);label.className='tv-btn-label';label.textContent=button.textContent;
  button.replaceChildren(svg,label);button.classList.add('tv-icon-button');if(iconOnly)button.classList.add('tv-icon-only');if(!button.dataset.ariaFixed)button.setAttribute('aria-label',label.textContent??'');
}
export function setLabel(button:HTMLButtonElement,text:string):void{
  const label=button.querySelector<HTMLElement>('.tv-btn-label');if(!label){if(button.textContent!==text)button.textContent=text;return;}
  if(label.textContent!==text)label.textContent=text;if(!button.dataset.ariaFixed&&button.getAttribute('aria-label')!==text)button.setAttribute('aria-label',text);
}
export function setIcon(button:HTMLButtonElement,path:string):void{const use=button.querySelector('svg path');if(use&&use.getAttribute('d')!==path)use.setAttribute('d',path);}
/** The settings panel: the secondary controls move in while it is open and return to the hidden row on close. */
export function openPlayerSettings(shell:TvShell,buttons:HTMLButtonElement[],key:(event:KeyboardEvent)=>boolean):void{
  if(!buttons.length)return;
  shell.openModal('player-settings',child=>{
    const node=document.createElement('section'),heading=document.createElement('h2'),list=document.createElement('div'),home=buttons[0]!.parentElement;
    node.className='vod-picker player-settings';heading.textContent=t('settings');list.className='player-settings-list';
    buttons.forEach((b,i)=>{b.dataset.up=buttons[i-1]?.dataset.focusId??b.dataset.focusId;b.dataset.down=buttons[i+1]?.dataset.focusId??b.dataset.focusId;b.dataset.left=b.dataset.right=b.dataset.focusId;});
    list.append(...buttons);shell.modalInput(child,{back:()=>false,key});child.add('settings-return',()=>{home?.append(...buttons);});
    node.append(heading,list);return node;
  },buttons.find(b=>!b.disabled)?.dataset.focusId);
}
interface Options {
  /** Everything but the main row opens in a panel. */
  openSettings(buttons:HTMLButtonElement[]):void;
  icons:Record<string,string>;
  iconOnly:readonly string[];
}
interface Intent {
  preview(deltaMs:number):void;
  confirm():void;
  target():number|undefined;
  stepMs():number;
}
/** The bar's look only: no player calls and no key listeners. */
export class PlayerPresentation {
  private readonly seek=document.createElement('div');
  private readonly progress=document.createElement('progress');
  private readonly marker=document.createElement('span');
  private readonly bubble=document.createElement('span');
  private readonly badge=document.createElement('span');
  private readonly primary=document.createElement('div');
  private readonly secondary=document.createElement('div');
  private readonly more:HTMLButtonElement;
  private seekable=false;
  constructor(private readonly owner:ResourceOwner,private readonly panel:HTMLElement,title:HTMLElement,private readonly timer:HTMLElement,status:HTMLElement,controls:HTMLElement,primaryIds:readonly string[],private readonly intent:Intent,options:Options){
    panel.classList.add('tv-player');title.classList.add('tv-player-title');status.classList.add('tv-player-status');
    this.badge.className='tv-player-badge';const heading=document.createElement('div');heading.className='tv-player-heading';title.replaceWith(heading);heading.append(title,this.badge);
    this.seek.className='tv-player-seek';this.seek.dataset.focusId='player-timeline';this.seek.tabIndex=0;this.seek.setAttribute('role','slider');this.seek.setAttribute('aria-label',t('seekBar'));
    this.progress.max=1;this.progress.value=0;this.progress.setAttribute('aria-hidden','true');this.marker.className='tv-player-marker';this.marker.hidden=true;this.bubble.className='tv-player-preview';this.bubble.hidden=true;this.seek.append(this.progress,this.marker,this.bubble);timer.classList.add('tv-player-time');
    // the time sits at the right end of the bar instead of on its own line.
    const track=document.createElement('div');track.className='tv-player-track';timer.before(track);track.append(this.seek,timer);
    this.primary.className='tv-player-primary';this.secondary.className='tv-player-secondary';this.secondary.hidden=true;
    const buttons=[...controls.querySelectorAll<HTMLButtonElement>(':scope>button')];
    for(const button of buttons)(primaryIds.includes(button.dataset.focusId??'')?this.primary:this.secondary).append(button);
    this.more=makeButton('player-more',t('settings'),()=>{if(!owner.signal.aborted)options.openSettings([...this.secondary.querySelectorAll<HTMLButtonElement>(':scope>button')].filter(b=>!b.hidden));});this.primary.append(this.more);controls.append(this.primary,this.secondary);
    for(const b of [...this.primary.querySelectorAll<HTMLButtonElement>(':scope>button')]){const path=options.icons[b.dataset.focusId??''];if(path)decorate(b,path,options.iconOnly.includes(b.dataset.focusId??''));}
    decorate(this.more,ICONS.settings);panel.classList.add('tv-player-bar');
    this.render();
  }
  key(event:KeyboardEvent):boolean{
    if(this.owner.signal.aborted||this.panel.ownerDocument.activeElement!==this.seek||!this.seekable)return false;
    if(['ArrowLeft','Left','ArrowRight','Right'].includes(event.key)||[37,39].includes(event.keyCode)){
      this.intent.preview((event.key==='ArrowLeft'||event.key==='Left'||event.keyCode===37?-1:1)*this.intent.stepMs());return true;
    }
    if(event.key==='Enter'||event.keyCode===13){if(!event.repeat){if(this.intent.target()===undefined)this.intent.preview(0);else this.intent.confirm();}return true;}
    return false;
  }
  update(timeMs:number,durationMs:number,seekable:boolean,badge:string):void{
    if(this.owner.signal.aborted)return;
    // Called every 200 ms: attributes and text are written only when they change.
    this.seekable=seekable&&durationMs>0;setAttr(this.seek,'aria-disabled',String(!this.seekable));setText(this.badge,badge);
    // A length not known yet does not hide the place: that is shown alone.
    const duration=Math.max(0,durationMs),actual=Math.max(0,Math.min(duration,timeMs)),place=duration?actual:Math.max(0,timeMs),target=this.intent.target();
    if(this.progress.max!==(duration||1))this.progress.max=duration||1;if(this.progress.value!==actual){this.progress.value=actual;this.seek.style.setProperty('--played',100*actual/(duration||1)+'%');}setHidden(this.marker,target===undefined||!duration);if(target!==undefined){const left=Math.min(100,100*target/(duration||1))+'%';if(this.marker.style.left!==left)this.marker.style.left=left;}
    setAttr(this.seek,'aria-valuemin','0');setAttr(this.seek,'aria-valuemax',String(Math.floor(duration/1000)));setAttr(this.seek,'aria-valuenow',String(Math.floor((target??actual)/1000)));setAttr(this.seek,'aria-valuetext',t(target===undefined?'seekAt':'seekPreview',clockTime((target??actual)/1000),clockTime(duration/1000)));
    const delta=target===undefined?0:target-actual;
    // The preview rides above its mark, so the line keeps its length.
    setHidden(this.bubble,target===undefined);setText(this.timer,duration||!place?`${clockTime(actual/1000)} / ${clockTime(duration/1000)}`:clockTime(place/1000));
    if(target!==undefined){setText(this.bubble,`${clockTime(target/1000)} (${delta<0?'-':'+'}${clockTime(Math.abs(delta)/1000)})`);this.bubble.style.setProperty('--at',this.marker.style.left);}
    this.render();
  }
  private render():void{
    const row=[...this.primary.querySelectorAll<HTMLButtonElement>('button[data-focus-id]')].filter(b=>!b.hidden&&!b.disabled),toggle=row.find(b=>b.dataset.focusId!.endsWith('-toggle'))??row[0];
    for(const side of ['left','right','up'])setData(this.seek,side,'player-timeline');setData(this.seek,'down',toggle?.dataset.focusId??'player-more');
    row.forEach((b,i)=>{setData(b,'left',(row[i-1]??b).dataset.focusId);setData(b,'right',(row[i+1]??b).dataset.focusId);setData(b,'up','player-timeline');setData(b,'down',b.dataset.focusId);});
  }
}
