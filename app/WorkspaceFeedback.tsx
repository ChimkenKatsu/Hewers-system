'use client';
import {useEffect,useState,useRef,type TouchEvent} from 'react';
import {Moon,Sun} from 'lucide-react';
import {useOfflineFaceSummary} from './offline-face-queue';

export function Appearance(){
 const [dark,setDark]=useState(false);
 const timer=useRef<number|undefined>(undefined);
 useEffect(()=>()=>{window.clearTimeout(timer.current);document.documentElement.classList.remove('theme-changing')},[]);
 useEffect(()=>{try{setDark(localStorage.getItem('hewers-dark')==='1')}catch{}},[]);
 useEffect(()=>{
  document.documentElement.classList.toggle('hewers-dark',dark);
  return ()=>document.documentElement.classList.remove('hewers-dark');
 },[dark]);
 return <button className="icon-btn appearance" aria-label="Dark mode" aria-pressed={dark} title={dark?'Use light mode':'Use dark mode'} onClick={()=>{
  document.documentElement.classList.add('theme-changing');
  window.clearTimeout(timer.current);
  timer.current=window.setTimeout(()=>document.documentElement.classList.remove('theme-changing'),260);
  setDark(!dark);
  try{localStorage.setItem('hewers-dark',dark?'0':'1')}catch{}
 }}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button>
}

export function SyncStatus({owner,user,uploading,paused}:{owner:string;user:string;uploading:boolean;paused:boolean}){
 const {queued,review,retryReason}=useOfflineFaceSummary(owner,user);
 const [online,setOnline]=useState(()=>navigator.onLine);
 useEffect(()=>{
  const update=()=>setOnline(navigator.onLine);
  window.addEventListener('online',update);
  window.addEventListener('offline',update);
  return ()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)};
 },[]);
 const label=!online?'Offline':uploading?'Syncing':queued?queued+' queued':review.length?review.length+' to review':paused?'Reconnecting':'Online';
 return <span className="connection-pill" role="status" data-state={label==='Online'?'ok':label==='Syncing'?'busy':'wait'} title={retryReason||review[0]?.error||label}>{label}</span>
}

export function Counter({value}:{value:number}){
 const [shown,setShown]=useState(value);
 const last=useRef(0);
 useEffect(()=>{
  const start=last.current;
  if(start===value||matchMedia('(prefers-reduced-motion: reduce)').matches){
   last.current=value;setShown(value);return;
  }
  const began=performance.now();
  let id=0;
  const tick=(time:number)=>{
   const t=Math.min(1,Math.max(0,(time-began)/380));
   last.current=Math.round(value+(start-value)*(1-t)**3);
   setShown(last.current);
   if(t<1)id=requestAnimationFrame(tick);
  };
  tick(began);
  return ()=>cancelAnimationFrame(id);
 },[value]);
 return <strong className="stat-value"><span aria-hidden="true">{String(shown).padStart(2,'0')}</span><span className="counter-final">{value}</span></strong>
}

// Horizontal gestures stay on the shortcut bar so camera and forms never lose work.
export function useShortcutSwipe(enabled:boolean){
 const origin=useRef<{x:number;y:number}|null>(null);
 return {
  onTouchStart(e:TouchEvent<HTMLElement>){
   const t=e.touches[0];
   origin.current=enabled&&e.touches.length===1?{x:t.clientX,y:t.clientY}:null;
  },
  onTouchCancel(){origin.current=null},
  onTouchEnd(e:TouchEvent<HTMLElement>){
   const start=origin.current;
   origin.current=null;
   if(!enabled||!start||e.touches.length)return;
   const dx=e.changedTouches[0].clientX-start.x;
   if(Math.abs(dx)<55||Math.abs(dx)<2*Math.abs(e.changedTouches[0].clientY-start.y))return;
   const buttons=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([aria-expanded])'));
   const index=buttons.findIndex(button=>button.getAttribute('aria-current')==='page');
   if(index>=0)buttons[index+(dx<0?1:-1)]?.click();
  }
 };
}
