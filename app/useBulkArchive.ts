'use client';
import {useEffect,useRef,useState} from 'react';
import type {State} from './model';
import {archiveSelection} from './archive-selection';

export function useBulkArchive(kind:'photo'|'material',workspaceId:string,revision:number,onUpdated:(state:State,revision:number)=>void){
 const [selecting,setSelecting]=useState(false),[selected,setSelected]=useState<string[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');const lock=useRef(false);
 useEffect(()=>{setSelecting(false);setSelected([]);setMessage('');setError('')},[workspaceId]);
 const toggle=(id:string)=>setSelected(ids=>ids.includes(id)?ids.filter(item=>item!==id):[...ids,id]);
 function cancel(){setSelecting(false);setSelected([]);setError('');setMessage('')}
 async function archive(){if(!selected.length||lock.current)return;const plural=kind==='photo'?'photo(s)':'material(s)';if(!window.confirm('Archive '+selected.length+' selected '+plural+'? '+(kind==='material'?'Balances and movement history will be kept; restore an item before recording stock movements.':'The photos will be kept and can be restored.')))return;lock.current=true;setBusy(true);setError('');setMessage('');let completed=0;const pending=[...selected];try{await archiveSelection(kind,selected,workspaceId,revision,(state,nextRevision)=>{onUpdated(state,nextRevision);pending.shift();completed++;setSelected([...pending])});setSelecting(false);setMessage(completed+' '+plural+' archived.')}catch(e){setError((completed?completed+' archived. ':'')+(e instanceof Error?e.message:'Unable to archive selection')+' Refresh if needed, then retry the remaining items.')}finally{lock.current=false;setBusy(false)}}
 return {selecting,selected,busy,message,error,toggle,cancel,archive,start:()=>{setSelecting(true);setMessage('');setError('')}};
}
export type BulkArchive=ReturnType<typeof useBulkArchive>;
