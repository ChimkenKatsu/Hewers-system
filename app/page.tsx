'use client';
import OfflineAttendance,{useOfflineRoster} from './OfflineAttendance';
import {useEffect,useRef,useState} from 'react';
import {readApiJson} from './api-client';
import {Home,ClipboardCheck,Users,Package,Camera,FileText,Settings,Bell,Building2,Plus,ArrowUpRight,ArrowDownLeft,ArrowRight,Search,Check,ShieldCheck,AlertTriangle,X,Menu,MapPin,RefreshCw,ScanFace,HardHat,Layers,CheckCircle2,ImagePlus} from 'lucide-react';
import {State,emptyState,day} from './model';
import {photoLimitMb} from './hosting';
import {downloadText} from './download-text';
import {googleRows} from './google-export';
import FacePanel from './FacePanel';
import FaceCheckIn from './FaceCheckIn';
import LocationPrompt from './LocationPrompt';
import {useOfflineFaceSync} from './offline-face-queue';
import OfflineWorkspace from './OfflineWorkspace';
import {clearOfflineWorkspace,readOfflineWorkspace,saveOfflineWorkspace,type OfflineWorkspace as SavedWorkspace} from './offline-workspace';
import DailySummary from './DailySummary';
import ResponsiveTable from './ResponsiveTable';
import ReviewPanel from './ReviewPanel';
import ScanDiagnostics from './ScanDiagnostics';
import AccountsPanel from './AccountsPanel';
import StockAlerts from './StockAlerts';
import {stockAlerts} from './stock-alerts';
import RequestsDashboard from './RequestsDashboard';
import {Appearance,Counter,SyncStatus,useShortcutSwipe} from './WorkspaceFeedback';
import WorkspaceLoading from './WorkspaceLoading';
import WorkersDirectory from './WorkersDirectory';
import LogoutButton from './LogoutButton';
import SiteShiftSettings from './SiteShiftSettings';
import {useAndroidPush} from './use-android-push';
import RequestNotifications from './RequestNotifications';
import NotificationHistory from './NotificationHistory';
import {useWorkerNotifications} from './use-worker-notifications';
import {loadDraft,saveDraft,removeDraft,type PhotoUploadDraft} from './form-drafts';
import GooglePanel from './GooglePanel';
import UsernameSettings from './UsernameSettings';
import {clockLabel} from './clock-label';
import AttendanceTools from './AttendanceTools';
import AttendancePhoto from './AttendancePhoto';
import {attendancePhotoLink} from './attendance-photo';
import ReportsPanel from './ReportsPanel';
import PayrollPanel from './PayrollPanel';
import AttendanceExceptions from './AttendanceExceptions';
import MobileHome from './MobileHome';
import ProfileEditor from './ProfileEditor';
import ProfileAvatar from './ProfileAvatar';
import {useAccountProfileName} from './useAccountProfileName';
import './profile-dashboard.css';
import './welcome-profile-layout.css';
import './desktop-scanner-layout.css';
import './account-settings-grid.css';
import './sidebar-spacing.css';
import './site-photo-notes.css';
import ArchiveManager from './ArchiveManager';
import StockMovementFields from './StockMovementFields';
import {stockChangeLabel,stockDelta} from './stock-movement-display';
import './photo-archive-controls.css';
import BulkArchiveToolbar from './BulkArchiveToolbar';
import {useBulkArchive} from './useBulkArchive';
import {MobileAttendanceCards,MobileMaterialCards} from './MobileRecords';
import OvertimeApprovals from './OvertimeApprovals';
import {readWorkspaceRoute,readWorkspaceFilters,workspaceRouteHash,defaultWorkspaceTab} from './workspace-navigation';
import {attendanceShift,attendanceHours,recordSchedule} from './shift-policy';
import {Access,can,authorize,roleLabels} from './permissions';
const navigation=[['Overview',Home],['Attendance',ClipboardCheck],['Exceptions',AlertTriangle],['Materials',Package],['Site evidence',Camera],['Reports',FileText],['Payroll',FileText],['Staff & permissions',ShieldCheck],['Notifications',Bell],['Settings',Settings]] as const;
const pageLabels:Record<string,string>={Overview:'Home',Attendance:'Workers & attendance',Exceptions:'Attendance exceptions',Materials:'Materials inventory','Site evidence':'Site photos',Reports:'Download reports',Payroll:'Payroll','Staff & permissions':'Staff access',Notifications:'Notifications',Settings:'Sites & settings'};
const fmt=(value:string)=>new Date(value).toLocaleTimeString('en-PH',{timeZone:'Asia/Manila',hour:'2-digit',minute:'2-digit'});
const datefmt=(value:string)=>new Date(value).toLocaleDateString('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',year:'numeric'});
export default function App(){
 const [rawData,setData]=useState<State>(emptyState()),[page,setPage]=useState('Overview'),[site,setSite]=useState('all'),[query,setQuery]=useState(''),[modal,setModal]=useState(''),[form,setForm]=useState<any>({}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState(''),[revision,setRevision]=useState(0),[actor,setActor]=useState('Administrator'),[mobile,setMobile]=useState(false),[date,setDate]=useState(''),[tab,setTab]=useState('Stock overview'),[file,setFile]=useState<File|null>(null),[lightbox,setLightbox]=useState<any>(null);
 const photoUpload=useRef<PhotoUploadDraft|undefined>(undefined),photoSaving=useRef(false);
 const movementSubmissionId=useRef(''),movementSaving=useRef(false);
 const [mobileDashboard,setMobileDashboard]=useState(false);
 const [attendanceDetailsRequest,setAttendanceDetailsRequest]=useState(0);
 const [enrollRequest,setEnrollRequest]=useState(0);
 useEffect(()=>{if(!attendanceDetailsRequest||page!=='Attendance'||tab!=='Hands-free Time In')return;const frame=requestAnimationFrame(()=>{const heading=document.getElementById('hands-free-check-in-heading');heading?.focus({preventScroll:true});if(window.matchMedia('(max-width:700px)').matches)window.scrollTo(0,0);else heading?.scrollIntoView({block:'start',behavior:'instant'})});return()=>cancelAnimationFrame(frame)},[attendanceDetailsRequest,page,tab]);
 const [liveStatus,setLiveStatus]=useState('');
 const latestRevision=useRef(revision);
 useEffect(()=>{latestRevision.current=revision},[revision]);
 const [focusRequestId,setFocusRequestId]=useState('');
 const [serverAccess,setServerAccess]=useState<Access>({owner:'',userId:'',email:'',role:'administrator',siteIds:[]}),[workspaceId,setWorkspaceId]=useState(''),[workspaces,setWorkspaces]=useState<any[]>([]);
 const access=serverAccess;
 const data=rawData;
 const [offlineReady,setOfflineReady]=useState(false);
 const [offlineWorkspace,setOfflineWorkspace]=useState<SavedWorkspace|null>(null);
 const [refreshing,setRefreshing]=useState(false);
 const [loading,setLoading]=useState(true),[connected,setConnected]=useState(false);
 const displayName=useAccountProfileName(connected?workspaceId:'',access.userId,actor);
 useEffect(()=>{
  if(!connected||!('serviceWorker' in navigator))return;
  const update=()=>setOfflineReady(!!navigator.serviceWorker.controller&&!!readOfflineWorkspace());
  update();
  navigator.serviceWorker.addEventListener('controllerchange',update);
  return()=>navigator.serviceWorker.removeEventListener('controllerchange',update);
 },[connected,workspaceId]);
 useAndroidPush(connected,access.userId);
 useOfflineRoster(data,access,connected);
 const swipe=useShortcutSwipe(!modal&&!lightbox&&!mobile&&(page!=='Attendance'||['Attendance log','Worker directory'].includes(tab)));
 const uploading=useOfflineFaceSync(connected?workspaceId:offlineWorkspace?.owner||'',connected?access.userId:offlineWorkspace?.userId||'',connected||!!offlineWorkspace);
 const allowed=(action:string)=>can(access,action);
 const notificationFeed=useWorkerNotifications(data,access,workspaceId,connected);
 const [draftStatus,setDraftStatus]=useState('');
 const draftScope=workspaceId+':'+access.userId;
 const draftKey=(kind:string)=>draftScope+':'+kind;
 useEffect(()=>{if(!['worker','photo'].includes(modal)||!workspaceId||busy)return;let active=true;const timer=setTimeout(()=>{void saveDraft({id:draftScope+':'+modal,form,file:file||undefined,photoUpload:modal==='photo'?photoUpload.current:undefined,updated:Date.now()}).then(()=>{if(active)setDraftStatus('Draft saved on this device. Submit when you’re online.')}).catch(()=>{if(active)setDraftStatus('Draft could not be saved on this device. Keep this form open.')})},400);return()=>{active=false;clearTimeout(timer)}},[modal,form,file,draftScope,workspaceId,busy]);
 const pendingWorkers=(data.workerRequests||[]).filter(r=>r.status==='pending').length;
 const lowStockCount=access.role==='administrator'?stockAlerts(data).length:0;
 const pendingReviews=[...(data.attendanceCorrections||[]),...(data.stockReconciliations||[])].filter(r=>r.status==='pending').length;
 const notificationCount=notificationFeed.unread+lowStockCount+pendingReviews;
 const reviewed=(state:State,rev:number)=>{setData(state);setRevision(rev)};
 const photoArchive=useBulkArchive('photo',workspaceId,revision,reviewed);
 const materialArchive=useBulkArchive('material',workspaceId,revision,reviewed);
 const reviewPanel=(kind:'attendance'|'stock',showForm=true)=><ReviewPanel key={kind} kind={kind} data={data} workspaceId={workspaceId} revision={revision} admin={access.role==='administrator'} actorId={access.userId} onUpdated={reviewed} showForm={showForm}/>;
 useEffect(()=>{void load(undefined,new URLSearchParams(window.location.search).get('offline')==='attendance')},[]);
 const accessKey=JSON.stringify(serverAccess);
 useEffect(()=>{if(!connected||!workspaceId)return;let active=true,inFlight=false,failures=0;let timer:ReturnType<typeof setTimeout>;const controller=new AbortController();
 let pending=false;
 const schedule=()=>{
  clearTimeout(timer);
  if(active&&!document.hidden&&navigator.onLine)
   timer=setTimeout(refresh,pending?100:Math.min(120000,30000*2**failures));
 };
 const refresh=async()=>{
  clearTimeout(timer);
  if(!active||document.hidden||!navigator.onLine)return;
  if(inFlight){pending=true;return}
  inFlight=true;
  pending=false;
  try{
   const since=latestRevision.current;
   const r=await fetch('/api/workspace?since='+since,{headers:{'x-workspace-id':workspaceId},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]),cache:'no-store'});
   const b=await readApiJson<{unchanged?:boolean;state?:State;revision:number;access:Access;error?:string}>(r);
   if(!active)return;
   if(!r.ok){
    if(r.status===401||r.status===403){clearOfflineWorkspace();setOfflineWorkspace(null);setConnected(false);setError(b.error||'Sign in again to access your workspace')}
    throw Error(b.error||'Live updates unavailable');
   }
   if(!b.access||!Number.isFinite(b.revision)||b.access.owner!==workspaceId)throw Error('Invalid live update');
   if(b.unchanged&&b.revision===since){
    if(JSON.stringify(b.access)!==accessKey){
     clearOfflineWorkspace();setOfflineWorkspace(null);setConnected(false);await load(workspaceId);
    }
   }else if(b.state){
    if(b.revision>=latestRevision.current){
     latestRevision.current=b.revision;
     saveOfflineWorkspace(b.access,b.state);setData(b.state);setRevision(b.revision);setServerAccess(b.access);
    }
   }else throw Error('Missing workspace');
   failures=0;setLiveStatus('');
  }catch{
   if(active){failures=Math.min(failures+1,2);setLiveStatus(navigator.onLine?'Reconnecting live updates…':'Offline · updates paused')}
  }finally{inFlight=false;schedule()}
 };
 const offline=()=>{clearTimeout(timer);setLiveStatus('Offline · drafts stay on this device')};
 const resume=()=>{if(document.hidden)clearTimeout(timer);else if(!inFlight)void refresh()};
 const posted=()=>{void refresh()};
 schedule();
 window.addEventListener('hewers-attendance-posted',posted);
 window.addEventListener('offline',offline);
 window.addEventListener('focus',resume);
 window.addEventListener('online',resume);
 document.addEventListener('visibilitychange',resume);
 return()=>{active=false;controller.abort();clearTimeout(timer);
  window.removeEventListener('hewers-attendance-posted',posted);
  window.removeEventListener('offline',offline);window.removeEventListener('focus',resume);
  window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume)};
 },[connected,workspaceId,accessKey]);
 useEffect(()=>{const restore=()=>{const route=readWorkspaceRoute(window.location.hash,window.location.search);const filters=readWorkspaceFilters(window.location.hash);setSite(filters.site);setDate(filters.date||day(new Date().toISOString()));setPage(route.page);setTab(route.tab);setMobile(false);setQuery('');setError('');window.scrollTo(0,0)};restore();window.addEventListener('popstate',restore);window.addEventListener('hashchange',restore);return()=>{window.removeEventListener('popstate',restore);window.removeEventListener('hashchange',restore)}},[]);
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),4000);return()=>clearTimeout(timer)},[toast]);
 useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!busy){void closeModal();setLightbox(null)}};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[modal,form,file,draftScope,busy]);
 useEffect(()=>{if(!modal&&!lightbox)return;const previous=document.activeElement as HTMLElement;const dialog=document.querySelector('.modal, .lightbox') as HTMLElement;const controls=()=>Array.from(dialog?.querySelectorAll<HTMLElement>('button:not([disabled]),input,select,a[href]')||[]);controls()[0]?.focus();const trap=(e:KeyboardEvent)=>{if(e.key!=='Tab')return;const items=controls(),first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}};document.addEventListener('keydown',trap);return()=>{document.removeEventListener('keydown',trap);previous?.focus()}},[modal,lightbox]);
 async function load(target=workspaceId,preferOffline=false){
  setBusy(true);setError('');
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),6500);
  const openSaved=()=>{
   if(connected)return false;
   const snapshot=readOfflineWorkspace();
   if(!snapshot)return false;
   setOfflineWorkspace(snapshot);
   return true;
  };
  try{
   if((preferOffline||!navigator.onLine)&&openSaved())return;
   const headers:HeadersInit=target?{'x-workspace-id':target}:{};
   let response:Response;
   try{response=await fetch('/api/workspace',{headers,signal:controller.signal,cache:'no-store'});}
   catch(error){if(openSaved())return;throw error;}
   if(response.status===401||response.status===403){
    clearOfflineWorkspace();
    setOfflineWorkspace(null);
    setConnected(false);
   }
   if(response.status>=500&&openSaved())return;
   const b=await readApiJson<{state:State;revision:number;actor:string;access:Access;workspaces:any[];error?:string}>(response);
   if(!response.ok)throw Error(b.error||'Could not open the workspace.');
   if(!b.state||!b.access||!Number.isFinite(b.revision))throw Error('Invalid workspace response.');
   saveOfflineWorkspace(b.access,b.state);
   setOfflineWorkspace(null);
   setData(b.state);setRevision(b.revision);setActor(b.actor);setServerAccess(b.access);
   setWorkspaceId(b.access.owner);setWorkspaces(b.workspaces);setConnected(true);
   setSite(current=>b.state.sites.some(site=>site.id===current)?current:'all');
  }catch(error){
   const message=error instanceof Error?error.message:'Could not open the workspace.';
   setError(message);
   if(message.startsWith('PASSWORD_REQUIRED'))window.location.href='/login';
  }finally{clearTimeout(timeout);setBusy(false);setLoading(false);}
 }

 const relevant=(x:any)=>site==='all'||x.siteId===site;
 const search=(text:string)=>text.toLowerCase().includes(query.toLowerCase());
 const checkInSiteId=site==='all'?(data.sites.length===1?data.sites[0].id:''):site;
 const workers=data.workers.filter(w=>relevant(w)&&!w.archivedAt),materials=data.materials.filter(m=>relevant(m)&&!m.archivedAt),photos=data.photos.filter(p=>relevant(p)&&!p.archivedAt);
 const earlierCheckouts=data.attendance.filter(x=>relevant(x)&&x.timeOut&&day(x.timeOut)===date&&day(x.timeIn)!==date);
 const today=data.attendance.filter(x=>relevant(x)&&day(x.timeIn)===date);
 const low=materials.filter(x=>x.balance<=x.minimum);
 const siteName=(id:string)=>data.sites.find(x=>x.id===id)?.name||'Unknown site';
 const workerName=(id:string)=>data.workers.find(x=>x.id===id)?.name||'Unknown worker';
 const materialName=(id:string)=>data.materials.find(x=>x.id===id)?.name||'Unknown material';
 async function closeModal(){if(['worker','photo'].includes(modal))try{await saveDraft({id:draftKey(modal),form,file:file||undefined,photoUpload:modal==='photo'?photoUpload.current:undefined,updated:Date.now()})}catch{setDraftStatus('Draft could not be saved. Keep the form open.');return;}setModal('')}
 const openModal=async(name:string,defaults:any={})=>{if(name!=='site'&&!data.sites.length){if(!allowed('site')){setError('Ask your administrator to create a site and assign you access first.');return;}name='site';defaults={};setToast('First, add your construction site. Then you can add workers, materials, and photos.')}else if(name==='attendance'&&!workers.length){if(!allowed('worker')){setError('Ask your site supervisor to register a worker first.');return;}name='worker';defaults={};setToast('First, register a worker for the selected site.')}else if(name==='movement'&&!materials.length){if(!allowed('material')){setError('Ask an administrator to add the material at your assigned site before recording stock changes.');return;}name='material';defaults={};setToast('First, add the material you want to track.')}let initial={siteId:site==='all'?data.sites[0]?.id:site,minimum:0,balance:0,quantity:1,type:name==='movement'?'':'Delivery',category:'Site condition',...defaults},draftFile:File|null=null,draftUpload:PhotoUploadDraft|undefined;setDraftStatus('');if(['worker','photo'].includes(name)){try{const draft=await loadDraft(draftKey(name));if(draft){initial={...initial,...draft.form};draftFile=draft.file||null;draftUpload=draft.photoUpload;setDraftStatus('Restored your saved draft from this device.');}}catch{setDraftStatus('Draft storage is unavailable. Keep this form open until submitted.')}}if(name==='photo')photoUpload.current=draftUpload;if(name==='movement')movementSubmissionId.current=crypto.randomUUID();setForm(initial);setError('');setFile(draftFile);setModal(name)};
 async function save(e:React.FormEvent){e.preventDefault();if(modal==='photo'&&photoSaving.current)return;if(modal==='photo')photoSaving.current=true;if(modal==='movement'&&movementSaving.current)return;if(modal==='movement')movementSaving.current=true;setBusy(true);setError('');try{
  if(['worker','photo'].includes(modal))try{await saveDraft({id:draftKey(modal),form,file:file||undefined,photoUpload:modal==='photo'?photoUpload.current:undefined,updated:Date.now()})}catch{if(!navigator.onLine)throw Error('You’re offline and draft storage is unavailable. Keep this form open until connected.')}
  if(['worker','photo'].includes(modal)&&!navigator.onLine)throw Error('You’re offline. Your draft stays on this device. Submit again when connected.');
  if(modal==='movement'&&!form.type)throw Error('Choose Add stock or Use / remove stock.');const payload={...form};const action=modal==='attendance'&&form.type==='past'?'attendance-backfill':modal;authorize(access,rawData,action,payload);
  if(modal==='photo'){
   if(!file)throw Error('Choose a photo to upload');
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>photoLimitMb*1024*1024)throw Error('Choose a JPG, PNG or WebP under '+photoLimitMb+' MB');
   const stamp=JSON.stringify([file.name,file.size,file.lastModified,payload.siteId]);
   if(photoUpload.current?.stamp!==stamp)photoUpload.current={id:crypto.randomUUID(),stamp};
   const staged=photoUpload.current!;
   if(staged.uploadedAt&&Date.now()-staged.uploadedAt>86400000){delete staged.url;delete staged.uploadedAt;}
   try{await saveDraft({id:draftKey('photo'),form,file,photoUpload:staged,updated:Date.now()})}catch{/* The current form still retains its upload ID. */}
   if(!staged.url){const fd=new FormData();fd.append('file',file);fd.append('siteId',payload.siteId);fd.append('uploadId',staged.id);const response=await fetch('/api/photos',{method:'POST',headers:{'x-workspace-id':workspaceId},body:fd});const b:any=await response.json();if(!response.ok)throw Error(b.error);staged.url=b.url;staged.uploadedAt=Date.now();setDraftStatus('Photo uploaded. Retries will reuse this file.');try{await saveDraft({id:draftKey('photo'),form,file,photoUpload:staged,updated:Date.now()})}catch{/* Reuse the uploaded file from this open form. */}}
   payload.url=staged.url;
  }
  const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json','x-workspace-id':workspaceId},body:JSON.stringify({action,payload,revision,...(action==='movement'?{submissionId:movementSubmissionId.current}:{})})});const b:any=await r.json();if(!r.ok)throw Error(b.error);setData(b.state);setRevision(b.revision);
  if(['worker','photo'].includes(modal))try{await removeDraft(draftKey(modal))}catch{setToast('Record saved, but the local draft could not be cleared. Discard it before entering another record.')}
  setModal('');setToast(({site:'Site added. Next, add workers or materials.',worker:'Worker registered. You can now enroll their face.',material:'Material added. You can now record deliveries and usage.'}[modal]||'Record saved successfully'));
 }catch(e:any){if(String(e.message).includes('PHOTO_UPLOAD_EXPIRED')&&photoUpload.current){delete photoUpload.current.url;delete photoUpload.current.uploadedAt;}setError(e.message)}finally{photoSaving.current=false;movementSaving.current=false;setBusy(false)}}
 function download(kind:string, attendance=today){
 const reports=googleRows({...data,attendance,materials,movements:data.movements.filter(relevant)},{includeNotes:true});
  const baseRows=reports[kind as keyof typeof reports];
 const links=new Map(attendance.map(record=>[record.id,record]));
 const rows=kind==='Attendance'?baseRows.map((row,index)=>[...row,...(['in','out'] as const).map(event=>index===0?(event==='in'?'Time-in photo link':'Time-out photo link'):attendancePhotoLink(links.get(String(row[0]))!,workspaceId,window.location.origin,event))]):baseRows;
 const safe=(v:unknown)=>{let s=String(v??'');if(typeof v!=='number'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 downloadText('\uFEFF'+rows.map(r=>r.map(safe).join(',')).join('\r\n'),'Hewers-'+kind+'-'+date+'.csv','text/csv;charset=utf-8');setToast('Export ready. Choose where to save it.');
 }
 const reviewNotification=(id:string)=>{const record=data.attendance.find(a=>a.id===id);if(record){go('Attendance',{site:record.siteId,date:day(record.timeIn)});setQuery(data.workers.find(w=>w.id===record.workerId)?.name||'');}else{setFocusRequestId(id);go('Notifications')}};
 const faceAttendance=()=>{setAttendanceDetailsRequest(value=>value+1);window.history.pushState({hewersPage:'Attendance',hewersTab:'Hands-free Time In'},'',workspaceRouteHash('Attendance','Hands-free Time In',{site,date}));window.scrollTo(0,0);setPage('Attendance');setTab('Hands-free Time In');setQuery('');setError('');setMobile(false)};
 const go=(name:string,filters={site,date})=>{const nextTab=defaultWorkspaceTab(name);window.history.pushState({hewersPage:name,hewersTab:nextTab},'',workspaceRouteHash(name,nextTab,filters));window.scrollTo(0,0);setSite(filters.site);setDate(filters.date);setPage(name);setTab(nextTab);setQuery('');setError('');setMobile(false)};
 const attendanceTools=access.role==='supervisor'?['Offline attendance']:['administrator','auditor'].includes(access.role)
  ?['Offline attendance','Correction requests','Scan diagnostics',...(access.role==='administrator'?['Overtime approvals']:[])]:[];
 const chooseTab=(nextTab:string, enroll=false)=>{setEnrollRequest(value=>enroll?value+1:0);window.history.pushState({hewersPage:page,hewersTab:nextTab},'',workspaceRouteHash(page,nextTab,{site,date}));setTab(nextTab);if(window.matchMedia('(max-width: 700px)').matches)window.scrollTo(0,0)};
 const changeFilters=(nextSite:string,nextDate:string)=>{window.history.replaceState(window.history.state,'',workspaceRouteHash(page,tab,{site:nextSite,date:nextDate}));setSite(nextSite);setDate(nextDate)};
 const Empty=({text,action,label}:{text:string;action?:()=>void;label?:string})=><div className="empty"><Layers size={30}/><h3>{text}</h3><p>Your records will appear here as your team adds updates.</p>{action&&<button className="btn" onClick={action}><Plus size={16}/>{label}</button>}</div>;
 const attendanceTable=({compact=false}:{compact?:boolean})=><div className="attendance-records">
 {earlierCheckouts.filter(x=>search(workerName(x.workerId))).map(x=><section className="panel" key={x.id} style={{padding:16,marginBottom:12}}>
  <strong>{workerName(x.workerId)} · Time Out {fmt(x.timeOut!)}</strong>
  <AttendancePhoto record={x} workspaceId={workspaceId} event="out"/>
  <p>Time In was on {day(x.timeIn)} at {fmt(x.timeIn)}. This shift is listed under its start date.</p>
  {Date.parse(x.timeOut!)-Date.parse(x.timeIn)>=86400000&&<p className="badge amber">Shift lasted at least 24 hours. Review attendance before payroll.</p>}
  <button className="btn secondary" onClick={()=>setDate(day(x.timeIn))}>View {day(x.timeIn)}</button>
 </section>)}
 <MobileAttendanceCards data={data} records={today} query={query} workspaceId={workspaceId}/><div className="table-scroll attendance-desktop-table"><ResponsiveTable labels={['Worker','Site','Time in (AM)','Time out (AM)','Time in (PM)','Time out (PM)','Status','Method']}><thead><tr><th>EMPLOYEE</th><th>SITE</th><th>Time in (AM)</th><th>Time out (AM)</th><th>Time in (PM)</th><th>Time out (PM)</th><th>STATUS</th>{!compact&&<th>METHOD</th>}</tr></thead><tbody>{today.filter(x=>search(workerName(x.workerId))).slice().sort((a,b)=>b.timeIn.localeCompare(a.timeIn)).map(x=><tr key={x.id}><td><div className="person"><ProfileAvatar kind="worker" id={x.workerId} name={workerName(x.workerId)} workspaceId={workspaceId} className="avatar"/><div><strong>{workerName(x.workerId)}</strong><small>{data.workers.find(w=>w.id===x.workerId)?.trade}</small></div></div></td><td>{siteName(x.siteId)}</td><td className="mono">{fmt(x.timeIn)}<AttendancePhoto record={x} workspaceId={workspaceId}/></td><td className="mono">{x.timeOut&&x.timeOutMethod?.endsWith('Morning only')?<>{fmt(x.timeOut)}<AttendancePhoto record={x} workspaceId={workspaceId} event="out"/></>:x.lunchOut?fmt(x.lunchOut):'—'}</td><td className="mono">{x.lunchIn?fmt(x.lunchIn):'—'}</td><td className="mono">{x.timeOutMethod?.endsWith('Morning only')?'—':<>{x.timeOut?fmt(x.timeOut):'—'}<AttendancePhoto record={x} workspaceId={workspaceId} event="out"/></>}</td><td><span className={'badge '+(x.timeOut?'gray':x.lunchOut&&!x.lunchIn?'amber':'green')}><i/>{x.timeOut?'Checked out':day(x.timeIn)<day(new Date().toISOString())?'Missing time out':x.lunchOut&&!x.lunchIn?'At lunch':'On site'}</span><small>{x.shiftKind==='overtime'?'Approved overtime':attendanceShift(x).label}</small><small>Shift {clockLabel(recordSchedule(x).start)}–{clockLabel(recordSchedule(x).end)}</small>{!compact&&<small>{x.timeOut?'Worked '+((attendanceHours(x).workedMinutes||0)/60).toFixed(2)+' h · Undertime '+attendanceHours(x).undertimeMinutes+' min':'Hours / undertime pending checkout'}</small>}</td>{!compact&&<td><span className="badge gray">{x.method}{x.correctionId?' · Admin-corrected':''}{x.timeOutMethod&&x.timeOutMethod!==x.method?' / out: '+x.timeOutMethod:''}</span></td>}</tr>)}</tbody></ResponsiveTable>{!today.length&&<Empty text={earlierCheckouts.length?"No shifts started on this date":"No attendance records for this date"}/>}</div></div>;

 if(loading)return <WorkspaceLoading/>;
 if(!connected&&offlineWorkspace)return <OfflineWorkspace snapshot={offlineWorkspace} busy={busy} onReconnect={()=>void load(offlineWorkspace.owner)}/>;
 if(!connected)return <div className="workspace-gate"><img src="/hewers-logo.png" alt="Hewers Manpower Services" width={1536} height={1024} style={{height:"auto"}}/><section className="panel"><h1>Connect to your workspace</h1><p>{error||'Sign in to view and save your team’s records.'}</p>{<><a className="btn" href="/login">Sign in with username</a><button className="btn secondary" disabled={busy} onClick={()=>load()}>Try again</button></>}</section></div>;
 return <div className={'app-shell'+(mobileDashboard?' mobile-dashboard-expanded':'')} data-page={page} data-mobile-scanner={page==='Attendance'&&tab==='Hands-free Time In'?(checkInSiteId?'ready':'site'):undefined}>
 {allowed('face-check')&&<LocationPrompt/>}
 {mobile&&<button className="navigation-scrim" aria-label="Close navigation" onClick={()=>setMobile(false)}/>}<aside className={'sidebar '+(mobile?'show':'')}><a className="brand" href="#" onClick={e=>{e.preventDefault();go('Overview')}}><span className="brand-logo"><img src="/hewers-logo.png" alt="Hewers Manpower Services" width={1536} height={1024} style={{height:"auto"}}/></span></a><button className="icon-btn drawer-close" aria-label="Close menu" onClick={()=>setMobile(false)}><X size={22}/></button><p className="nav-label">WORKSPACE</p><nav aria-label="Main navigation">{navigation.filter(([label])=>!['Staff & permissions','Payroll'].includes(label)||access.role==='administrator').filter(([label])=>label!=='Attendance'||access.role!=='custodian').filter(([label])=>label!=='Exceptions'||['administrator','auditor'].includes(access.role)).filter(([label])=>label!=='Notifications'||['administrator','auditor'].includes(access.role)).filter(([label])=>access.role!=='auditor'||!['Reports','Settings'].includes(label)).map(([label,Icon])=><button key={label} aria-current={page===label?'page':undefined} className={page===label?'active':''} onClick={()=>go(label)}><Icon size={19}/>{pageLabels[label]}{label==='Notifications'&&notificationCount>0&&<span className="nav-count">{notificationCount}</span>}{label==='Materials'&&low.length>0&&<span className="nav-count">{low.length}</span>}</button>)}</nav><div className="sidebar-bottom"><div className="private-note"><ShieldCheck size={19}/><div>Private workspace<small>Access managed by your administrator</small></div></div><div className="profile"><ProfileAvatar kind="account" id={access.userId} name={displayName} workspaceId={workspaceId} className="avatar dark"/><div>{displayName}<small>{roleLabels[access.role]}</small></div></div></div></aside>
 <main><header className="topbar"><div className="breadcrumb"><button className="icon-btn mobile-only" aria-label="Toggle navigation" onClick={()=>setMobile(!mobile)}><Menu size={21}/></button><button className="mobile-brand" onClick={()=>go('Overview')} aria-label="Go to Home"><img src="/hewers-mark.svg" alt=""/><span>HEWERS<small>MANPOWER SERVICES</small></span></button><span>Hewers</span><span className="slash">/</span><strong>{pageLabels[page]}</strong></div><div className="top-actions"><SyncStatus key={workspaceId+access.userId} owner={workspaceId} user={access.userId} uploading={uploading} paused={!!liveStatus}/><Appearance/>{['administrator','auditor'].includes(access.role)&&<button className="notification-bell" aria-label={'Notifications, '+pendingWorkers+' pending worker requests, '+lowStockCount+' stock alerts, '+pendingReviews+' pending reviews, '+notificationFeed.events.filter(n=>n.kind==='missing-timeout').length+' missing time-outs'} onClick={()=>go('Notifications')}><Bell size={19}/><span>{notificationCount}</span></button>}<a className="text-btn" href="/login">Switch account</a><LogoutButton/><span className="timezone">Philippine Time · UTC+8</span><span className="top-divider"/><span className="badge green">{roleLabels[access.role]}</span><ProfileAvatar kind="account" id={access.userId} name={displayName} workspaceId={workspaceId} className="avatar small dark"/></div></header>
 <section className="mobile-masthead" aria-label="Site workspace"><img src="/hewers-logo-white.svg" alt="Hewers Manpower Services"/><div className="mobile-masthead-meta"><span>{date?new Date(date+'T12:00:00+08:00').toLocaleDateString('en-PH',{timeZone:'Asia/Manila',weekday:'long',month:'short',day:'numeric',year:'numeric'}):'Philippine Time'}</span><span>{page==='Attendance'&&tab==='Hands-free Time In'&&checkInSiteId?siteName(checkInSiteId):site==='all'?'All construction sites':siteName(site)}</span></div></section><div className="content">{refreshing&&<div className="refresh-progress skeleton" role="status" aria-label="Refreshing workspace"/>}{page==='Overview'&&<MobileHome workspaceId={workspaceId} userId={access.userId} data={data} actor={displayName} role={roleLabels[access.role]} site={site} date={date} canScan={allowed('face-check')} canMove={allowed('movement')} onSite={next=>changeFilters(next,date)} onScan={faceAttendance} onMove={()=>openModal('movement')} onAttendance={()=>go('Attendance')}/>} {page==='Overview'&&<button className="mobile-dashboard-toggle" aria-expanded={mobileDashboard} onClick={()=>setMobileDashboard(!mobileDashboard)}>{mobileDashboard?'Hide site dashboard':'Site dashboard & more actions'}<ArrowRight size={16}/></button>}{page==='Overview'&&<section className="workforce-hero"><div className="hero-copy"><p className="hero-kicker">HEWERS · YOUR DAILY WORKSPACE</p><h2>Smarter workforce.<br/><span>Stronger tomorrow.</span></h2><p>People, materials, and progress. Everything your site needs to start the day.</p><div className="hero-actions">{allowed('face-check')&&<button className="btn hero-primary" onClick={faceAttendance}><ScanFace size={20}/>Scan attendance<ArrowRight size={17}/></button>}<button className="hero-link" onClick={()=>go('Materials')}>View inventory <ArrowUpRight size={17}/></button></div></div><div className="hero-summary"><ProfileAvatar kind="account" id={access.userId} name={displayName} workspaceId={workspaceId} className="hero-profile-avatar"/><p>WELCOME BACK</p><strong>{displayName}</strong><span>{roleLabels[access.role]} · {data.sites.length} {data.sites.length===1?'site':'sites'}</span><div><span className="dot"/>{liveStatus?'Updates paused':'Workspace connected'}</div></div></section>}<div className="workspace-status" hidden={!liveStatus&&!offlineReady&&workspaces.length<2}>{liveStatus&&<span role="status">{liveStatus}</span>}{offlineReady&&<span className="offline-ready">Offline attendance ready</span>}{workspaces.length>1&&<label>Workspace <select aria-label="Select workspace" value={workspaceId} disabled={busy} onChange={e=>{go('Overview',{site:'all',date});void load(e.target.value)}}>{workspaces.map(w=><option key={w.id} value={w.id}>{w.label}</option>)}</select></label>}</div><div className="page-heading"><div><p className="eyebrow">HEWERS MANPOWER SERVICES</p><h1>{page==='Attendance'?<ClipboardCheck className="mobile-page-icon"/>:page==='Materials'?<Package className="mobile-page-icon"/>:page==='Reports'?<FileText className="mobile-page-icon"/>:null}<span className="desktop-page-title">{page==='Overview'?'Site overview':pageLabels[page]}</span><span className="mobile-page-title">{page==='Attendance'?'Attendance':page==='Materials'?'Inventory':page==='Reports'?'Report':pageLabels[page]}</span></h1>{page!=='Notifications'&&<p className="subtitle">{page==='Overview'?'A clear view of your people, materials, and daily site activity.':page==='Attendance'?'Register your team and keep a reliable record of time on site.':page==='Materials'?'Track what comes in, what goes out, and what’s on hand.':page==='Site evidence'?'Keep site photos and supporting documentation in one place.':page==='Exceptions'?'Review missing time-outs, long sessions, and pending corrections.':page==='Reports'?'Export your site records for review, reconciliation, and handover.':page==='Staff & permissions'?'Manage team sign-ins, password resets, and assigned sites.':'Manage your sites and review the status of your integrations.'}</p>}</div><div className="heading-actions">{page==='Overview'&&allowed('site')&&<button className="btn secondary" onClick={()=>openModal('site')}><Plus size={16}/>Add site</button>}{page==='Overview'&&allowed('attendance')&&<button className="btn" onClick={faceAttendance}><ScanFace size={18}/>Scan attendance</button>}{page==='Attendance'&&(allowed('worker')||allowed('face-check'))&&<><button className="btn secondary" onClick={()=>openModal('worker')}><Plus size={16}/><span className="desktop-action-label">Add worker</span><span className="mobile-action-label">Add worker</span></button>{allowed('attendance')&&<button className="btn secondary" onClick={()=>openModal('attendance',{type:'in'})}><ClipboardCheck size={18}/><span className="desktop-action-label">Manual attendance</span><span className="mobile-action-label">Manual entry</span></button>}{allowed('face-enroll')&&<button type="button" className="btn secondary mobile-enroll-shortcut" onClick={()=>chooseTab('Face recognition',true)}><ScanFace size={18}/>Enroll face</button>}<button className="btn" onClick={faceAttendance}><ScanFace size={18}/>Check In / Out</button></>}{page==='Materials'&&allowed('movement')&&<>{allowed('material')&&<button className="btn secondary" onClick={()=>openModal('material')}><Plus size={16}/><span className="desktop-action-label">Add material</span><span className="mobile-action-label">Register New Material</span></button>}<button className="btn" onClick={()=>openModal('movement')}><Plus size={16}/><span className="desktop-action-label">Record delivery / usage</span><span className="mobile-action-label">Update Material Inventory</span></button></>}{page==='Site evidence'&&allowed('photo')&&<button className="btn" onClick={()=>openModal('photo')}><Plus size={16}/>Upload photo</button>}{page==='Settings'&&allowed('site')&&<button className="btn" onClick={()=>openModal('site')}><Plus size={16}/>Add site</button>}</div></div>
 {error&&!modal&&<div role="alert" className="error">{error}{error.includes('Sign in')&&<a href="/login" target="_top"> Sign in</a>}</div>}
 {page!=='Payroll'&&!data.sites.length&&<section className="no-site-guide"><Building2 size={28}/><div><h2>{allowed('site')?'Let’s add your first construction site':'No assigned sites yet'}</h2><p>{allowed('site')?'A site groups your workers, materials, and photos by project. You only need its name and location.':'Ask your administrator to create a site and give you access.'}</p></div>{allowed('site')&&<button className="btn" onClick={()=>openModal('site')}>Add your first site<Plus size={16}/></button>}</section>}
 {page!=='Payroll'&&<div className="filterbar"><span className="mobile-filter-caption">{page==='Attendance'&&tab==='Hands-free Time In'?'Choose a site':['Attendance','Reports'].includes(page)?'Site & Date':'Site'}</span><div className="filter-group"><label className="select-wrap"><Building2 size={16}/><select aria-label="Filter by site" value={site} onChange={e=>changeFilters(e.target.value,date)}><option value="all">All construction sites</option>{data.sites.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>{['Overview','Attendance','Reports'].includes(page)&&!(page==='Attendance'&&tab==='Hands-free Time In')&&<input aria-label="Attendance date" className="date-filter" type="date" value={date} onChange={e=>changeFilters(site,e.target.value)}/>}</div><span className="sync-label">{connected&&<button aria-label={refreshing?'Refreshing workspace':'Refresh workspace'} aria-busy={refreshing} disabled={busy||refreshing} className="icon-btn workspace-refresh" onClick={async()=>{
  setRefreshing(true);
  try{await load()}finally{setRefreshing(false)}
 }}><RefreshCw size={16}/></button>}</span></div>}
 {page==='Overview'&&<>

 <section className="daily-actions" aria-label="Quick actions"><h2>Quick actions</h2><div>{allowed('worker')&&<button data-action="worker" onClick={()=>openModal('worker')}><Users size={22}/><span>Add worker<small>Register or submit for approval</small></span><ArrowRight size={18}/></button>}{allowed('face-check')&&<button data-action="scan" onClick={faceAttendance}><ScanFace size={22}/><span>Face Attendance<small>Look at the camera to record Time In</small></span><ArrowRight size={18}/></button>}{allowed('movement')&&<button onClick={()=>openModal('movement')}><Package size={22}/><span>Update material stock<small>Record a delivery, issue, or return</small></span><ArrowRight size={18}/></button>}{allowed('photo')&&<button onClick={()=>openModal('photo')}><Camera size={22}/><span>Upload site photo<small>Add a receipt or photo of your site</small></span><ArrowRight size={18}/></button>}{access.role!=='auditor'&&<button onClick={()=>go('Reports')}><FileText size={22}/><span>Download a report<small>Get attendance and inventory records</small></span><ArrowRight size={18}/></button>}</div></section>
 <section className="stats"><Stat title="On site now" value={new Set(data.attendance.filter(x=>relevant(x)&&day(x.timeIn)===day(new Date().toISOString())&&!x.timeOut&&(!x.lunchOut||x.lunchIn)).map(x=>x.workerId)).size} label={'of '+workers.length+' registered workers'} icon={<Users size={21}/>} trend="Current check-ins"/><Stat title="Active sites" value={site==='all'?data.sites.length:1} label="Construction sites in this view" icon={<Building2 size={21}/>} trend="Across your workspace"/><Stat title="Materials running low" value={low.length} label="At or below minimum stock" icon={<Package size={21}/>} trend={low.length?'Needs your attention':'Stock levels in range'} warning={low.length>0}/><Stat title="Site evidence" value={photos.length} label="Photos and supporting records" icon={<Camera size={21}/>} trend="Documented on site"/></section>
 {['administrator','auditor'].includes(access.role)&&<DailySummary data={data} date={date} siteId={site} onOpen={go}/>}
 <div className="overview-grid"><section className="panel attendance-panel"><div className="panel-head"><div><h2>{date===day(new Date().toISOString())?"Today’s Attendance":'Attendance · '+date} <span className="count">{today.length}</span></h2><p>Time In and Time Out · Philippine Time</p></div><button className="text-btn" onClick={()=>go('Attendance')}>View attendance<ArrowUpRight size={16}/></button></div>{attendanceTable({})}<div className="panel-foot"><span><span className="dot"/>{new Set(data.attendance.filter(x=>relevant(x)&&day(x.timeIn)===day(new Date().toISOString())&&!x.timeOut&&(!x.lunchOut||x.lunchIn)).map(x=>x.workerId)).size} currently on site</span><span>All times in PHT</span></div></section>
 <section className="panel stock-panel"><div className="panel-head"><div><h2>Stock watch</h2><p>Materials that need a closer look</p></div><span className="alert-icon"><AlertTriangle size={18}/></span></div>{low.length?low.slice(0,4).map(m=><div className="stock-item" key={m.id}><div className="stock-top"><strong>{m.name}</strong><span className="badge amber">Low stock</span></div><small>{siteName(m.siteId)}</small><div className="stock-number"><strong>{m.balance}<small> {m.unit}</small></strong><span>Min. {m.minimum}</span></div><div className="stock-track"><div style={{width:Math.min(m.balance/Math.max(m.minimum,1)*100,100)+'%'}}/></div></div>):<Empty text="Stock levels look good"/>}<button className="stock-link" onClick={()=>go('Materials')}>Review materials<ArrowRight size={16}/></button></section>
 <section className="panel"><div className="panel-head"><div><h2>Recent activity</h2><p>Your latest recorded updates</p></div><span className="badge gray">Audit trail</span></div><div className="activity-list">{data.audit.slice(0,5).map((a,i)=><div className="activity" key={a.id}><span className={'activity-icon '+(i%2?'blue':'green')}><Check size={16}/></span><div><strong>{a.action}</strong><small>{a.actor} · {datefmt(a.created)}</small></div><time>{fmt(a.created)}</time></div>)}{!data.audit.length&&<Empty text="No activity yet"/>}</div></section>
 <section className="quick-panel"><div className="quick-icon"><HardHat size={25}/></div><h2>Site evidence</h2><button disabled={!allowed('photo')} className="btn secondary" onClick={()=>openModal('photo')}><Camera size={16}/>Add site evidence<ArrowUpRight size={16}/></button></section></div></>}
 {page==='Attendance'&&<><div className="section-toolbar"><div className="tabs attendance-switch"><button className={tab==='Attendance log'?'selected':''} onClick={()=>chooseTab('Attendance log')}><em className="desktop-action-label">Attendance log</em><em className="mobile-action-label">Log</em></button><button className={tab==='Worker directory'?'selected':''} onClick={()=>chooseTab('Worker directory')}>Workers <span>{data.workers.filter(relevant).length}</span></button>{allowed('face-check')&&<button className={tab==='Face recognition'?'face-tab selected':'face-tab'} onClick={()=>chooseTab('Face recognition')}>Enroll or verify a face</button>}{(attendanceTools.length>0||allowed('face-check'))&&<AttendanceTools tools={allowed('face-check')?[...attendanceTools,'Face recognition']:attendanceTools} tab={tab} pending={(data.offlineAttendance||[]).filter(r=>r.status==='pending').length} choose={chooseTab}/>}</div>{['Attendance log','Worker directory'].includes(tab)&&<div className="searchbox"><Search size={16}/><input aria-label="Search employees" placeholder="Search employees…" value={query} onChange={e=>setQuery(e.target.value)}/></div>}</div><section className={['Face recognition','Hands-free Time In'].includes(tab)?'face-section':'panel'}>{tab==='Hands-free Time In'?(allowed('face-check')?<FaceCheckIn key={workspaceId+':'+checkInSiteId} workspaceId={workspaceId} userId={access.userId} siteId={checkInSiteId} siteName={checkInSiteId?siteName(checkInSiteId):''} onBack={()=>chooseTab('Attendance log')} onEnroll={allowed('face-enroll')?()=>chooseTab('Face recognition',true):undefined} onRegister={allowed('worker')?()=>{chooseTab('Attendance log');void openModal('worker',{siteId:checkInSiteId})}:undefined}/>:<p role="alert">Your role has view-only attendance access.</p>):tab==='Offline attendance'?<OfflineAttendance data={data} access={access} workspaceId={workspaceId} revision={revision} onUpdated={reviewed}/>:tab==='Overtime approvals'&&access.role==='administrator'?<OvertimeApprovals data={data} workspaceId={workspaceId} revision={revision} onUpdated={reviewed}/>:tab==='Correction requests'?reviewPanel('attendance'):tab==='Scan diagnostics'?<ScanDiagnostics data={data} workspaceId={workspaceId}/>:tab==='Face recognition'?<FacePanel key={enrollRequest} startEnrollment={enrollRequest>0} data={{...data,workers}} demo={false} access={access} workspaceId={workspaceId} onRecorded={async result=>{if(result){setData(result.state);setRevision(result.revision)}else await load()}} onOpenWorkspace={()=>load()} onAddWorker={()=>openModal('worker')}/>:tab==='Worker directory'?<WorkersDirectory data={{...data,workers:data.workers.filter(relevant)}} access={access} query={query} workspaceId={workspaceId} revision={revision} onUpdated={reviewed}/>:attendanceTable({})}</section></>}
 {page==='Materials'&&<>{allowed('material-archive')&&tab!=='Movement history'&&tab!=='Physical counts'&&<BulkArchiveToolbar archive={materialArchive} kind="material"/>}{allowed('material-archive')&&<ArchiveManager kind="material" data={data} site={site} workspaceId={workspaceId} revision={revision} onUpdated={reviewed}/>}<section className="stats three"><Stat title="Material types" value={materials.length} label="Tracked across selected sites" icon={<Package size={21}/>} trend="Inventory overview"/><Stat title="Low-stock items" value={low.length} label="Replenishment may be needed" icon={<AlertTriangle size={21}/>} trend="Based on your minimum levels" warning={!!low.length}/><Stat title="Recorded movements" value={data.movements.filter(relevant).length} label="Deliveries, issues, returns, and losses" icon={<ArrowDownLeft size={21}/>} trend="Every movement leaves a record"/></section><div className="section-toolbar"><div className="tabs">{['Stock overview','Movement history',...(['administrator','auditor'].includes(access.role)?['Physical counts']:[])].map(t=><button key={t} className={(tab===t||(!['Stock overview','Movement history','Physical counts'].includes(tab)&&t==='Stock overview'))?'selected':''} onClick={()=>chooseTab(t)}>{t}</button>)}</div><div className="searchbox"><Search size={16}/><input aria-label="Search materials" placeholder="Search materials…" value={query} onChange={e=>setQuery(e.target.value)}/></div></div>{tab!=='Physical counts'&&<MobileMaterialCards data={data} site={site} query={query} movementsOnly={tab==='Movement history'} onMove={id=>{void openModal('movement',{materialId:id})}} canMove={allowed('movement')} archive={allowed('material-archive')?materialArchive:undefined}/>} {tab==='Physical counts'?reviewPanel('stock'):<section className="panel table-scroll materials-desktop-table"><ResponsiveTable labels={tab==='Movement history'?['Material','Type','Quantity','Reference / reason','Date']:['Material','Site','On hand','Minimum','Status','Actions']}><thead><tr>{(tab==='Movement history'?['MATERIAL','TYPE','QUANTITY','REFERENCE / REASON','DATE']:['MATERIAL','SITE','ON HAND','MINIMUM','STATUS','']).map((h,i)=><th key={i}>{h}</th>)}</tr></thead><tbody>{tab==='Movement history'?data.movements.filter(relevant).filter(m=>search(materialName(m.materialId))).slice().reverse().map(m=><tr key={m.id}><td><strong>{materialName(m.materialId)}</strong><small>{siteName(m.siteId)}</small></td><td><span className={'badge '+(['Issue','Damage','Loss'].includes(m.type)?'amber':'green')}>{stockChangeLabel(m.type)}</span></td><td>{(m.adjustmentDelta??stockDelta(m.type,m.quantity))>0?'+':''}{m.adjustmentDelta??stockDelta(m.type,m.quantity)} {data.materials.find(x=>x.id===m.materialId)?.unit}</td><td>{m.note}</td><td>{datefmt(m.created)}<small>{fmt(m.created)}</small></td></tr>):materials.filter(m=>search(m.name)).map(m=><tr key={m.id}><td><div className="person">{materialArchive.selecting&&<input className="bulk-select-checkbox" type="checkbox" disabled={materialArchive.busy} aria-label={'Select '+m.name} checked={materialArchive.selected.includes(m.id)} onChange={()=>materialArchive.toggle(m.id)}/>}<span className="material-icon"><Package size={18}/></span><strong>{m.name}</strong></div></td><td>{siteName(m.siteId)}</td><td><strong>{m.balance}</strong> {m.unit}</td><td>{m.minimum} {m.unit}</td><td><span className={'badge '+(m.balance<=m.minimum?'amber':'green')}><i/>{m.balance<=m.minimum?'Low stock':'In stock'}</span></td><td><button disabled={!allowed('movement')} className="text-btn" onClick={()=>openModal('movement',{materialId:m.id})}>Record<Plus size={14}/></button></td></tr>)}</tbody></ResponsiveTable>{!materials.length&&<Empty text="No materials available" action={allowed('material')?()=>openModal('material'):undefined} label="Add material"/>}</section>}<p className="fineprint">Balances reflect recorded movements. An issue records release from stock, not verified consumption. Return unused materials to stock.</p></>}
 {page==='Site evidence'&&<>{allowed('photo-archive')&&<div className="photo-archive-controls"><BulkArchiveToolbar archive={photoArchive} kind="photo"/><ArchiveManager kind="photo" data={data} site={site} workspaceId={workspaceId} revision={revision} onUpdated={reviewed}/></div>} {photos.length?<div className="photo-grid">{photos.map(p=><button key={p.id} className="photo-card" disabled={photoArchive.busy} aria-pressed={photoArchive.selecting?photoArchive.selected.includes(p.id):undefined} onClick={()=>photoArchive.selecting?photoArchive.toggle(p.id):setLightbox(p)}>{photoArchive.selecting&&<span className={'bulk-card-check '+(photoArchive.selected.includes(p.id)?'selected':'')} aria-hidden="true"><Check size={15}/></span>}<img src={p.url} alt={p.caption}/><div><span className="badge gray">{p.category}</span><h3>{p.caption}</h3>{p.note&&<p className="photo-note">{p.note}</p>}<p><MapPin size={13}/>{siteName(p.siteId)}</p><small>{datefmt(p.created)} · {fmt(p.created)}</small></div></button>)}</div>:<section className="panel"><div className="evidence-empty"><div className="photo-illustration"><div/><Camera size={38}/><span><Plus size={17}/></span></div><h2>No site photos yet</h2><button disabled={!allowed('photo')} className="btn" onClick={()=>openModal('photo')}><ImagePlus size={17}/>Upload your first photo</button></div></section>}</>}
 {page==='Exceptions'&&['administrator','auditor'].includes(access.role)&&<AttendanceExceptions data={data} access={access} workspaceId={workspaceId} revision={revision} siteId={site} onUpdated={reviewed}/>}
 {page==='Payroll'&&(access.role==='administrator'?<PayrollPanel key={workspaceId} workspaceId={workspaceId}/>:<p role="alert">Only administrators can view payroll.</p>)}
 {page==='Reports'&&<ReportsPanel key={site+':'+date} data={{...data,attendance:data.attendance.filter(relevant),materials,movements:data.movements.filter(relevant)}} workspaceId={workspaceId} date={date} siteLabel={site==='all'?'All sites':siteName(site)} onDownload={download}/>}
 {page==='Settings'&&<><div className="account-settings-grid"><section className="panel profile-settings"><h2>My profile</h2><ProfileEditor kind="account" id={access.userId} initialName={actor} workspaceId={workspaceId}/></section>{access.role==='administrator'&&<UsernameSettings current={actor} onUpdated={setActor}/>}</div> {access.role==='administrator'&&<SiteShiftSettings data={data} workspaceId={workspaceId} revision={revision} onUpdated={reviewed}/>} {access.role==='administrator'&&<GooglePanel workspaceId={workspaceId}/>}<div className="settings-grid"><section className="panel"><div className="panel-head"><div><h2>Construction sites</h2><p>Organize workers and records by location</p></div>{allowed('site')&&<button className="btn secondary" onClick={()=>openModal('site')}><Plus size={16}/>Add site</button>}</div>{data.sites.map(s=><div className="site-row" key={s.id}><span className="material-icon"><Building2 size={20}/></span><div><strong>{s.name}</strong><small>{s.location}</small></div><span className="badge green">Active</span></div>)}{!data.sites.length&&<Empty text="No construction sites available" action={allowed('site')?()=>openModal('site'):undefined} label="Add site"/>}</section><section className="panel"><div className="panel-head"><div><h2>System status</h2><p>Connections and app status</p></div></div>{[['Database & photo storage','Available','green'],['Face matching','Two captures · no movement required','amber'],['Staff roles & site permissions','Server-enforced','green'],['Android application','Test APK available','blue']].map(([name,status,color])=><div className="integration-row" key={name}><strong>{name}</strong><span className={'badge '+color}>{status}</span></div>)}</section></div><div className="notice neutral"><ShieldCheck size={22}/><div><strong>Workspace access is checked on every request</strong><p>Staff roles and assigned sites restrict records and actions on the server. Private Site access must also be granted separately. Face-assisted attendance compares two stationary captures with an enrollment. It has no liveness check and should be supervised.</p></div></div></>}
 {page==='Staff & permissions'&&access.role==='administrator'&&<AccountsPanel data={data} workspaceId={workspaceId}/>}

{page==='Notifications'&&['administrator','auditor'].includes(access.role)&&<div className="notifications-layout"><RequestsDashboard key={focusRequestId||access.role} data={data} workspaceId={workspaceId} revision={revision} admin={access.role==='administrator'} actor={access.email} actorId={access.userId} focusRequestId={focusRequestId} onUpdated={(state,rev)=>{setData(state);setRevision(rev);setToast('Request review saved')}}/><NotificationHistory feed={notificationFeed} onReview={reviewNotification}/></div>}
 {page==='Notifications'&&access.role==='administrator'&&<StockAlerts data={data} onOpen={()=>go('Materials')}/>}
 </div></main><nav {...swipe} className="mobile-tabbar" aria-label="Quick navigation">{([['Overview',Home,'Home'],['Attendance',ClipboardCheck,'Attendance'],['Materials',Package,'Inventory'],['Reports',FileText,'Reports']] as const).filter(([label])=>label!=='Attendance'||access.role!=='custodian').filter(([label])=>label!=='Reports'||access.role!=='auditor').map(([label,Icon,title])=><button key={label} aria-current={page===label?'page':undefined} className={page===label?'active':''} onClick={()=>go(label)}><Icon size={23}/><span>{title}</span></button>)}<button aria-expanded={mobile} aria-current={page==='Settings'?'page':undefined} className={page==='Settings'?'active':''} onClick={()=>setMobile(!mobile)}><Menu size={23}/><span>More</span></button></nav>
 {modal&&<div className="modal-backdrop" data-attendance-popup={modal==='attendance'||modal==='worker'?true:undefined} onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)void closeModal()}}><section className="modal" data-record-form={modal} role="dialog" aria-modal="true" aria-label={{site:'Add construction site',worker:'Register worker',attendance:'Record attendance',material:'Add material',movement:'Record stock movement',photo:'Upload site evidence'}[modal]}><div className="modal-head"><div><p className="eyebrow">YOUR WORKSPACE</p><h2>{{site:'Add construction site',worker:'Register worker',attendance:'Record attendance',material:'Add material',movement:'Record stock movement',photo:'Upload site evidence'}[modal]}</h2></div><button className="icon-btn" aria-label="Close dialog" onClick={()=>void closeModal()}><X size={21}/></button></div><form id="workspace-record-form" onSubmit={save}>{['worker','photo'].includes(modal)&&<div className="draft-banner"><p role="status">{draftStatus||'Drafts save automatically on this device, including the selected photo.'}</p><button type="button" className="text-btn" disabled={busy} onClick={async()=>{try{setModal('');await removeDraft(draftKey(modal));setFile(null);setToast('Local draft discarded.')}catch{setError('Could not discard the draft. Try again.')}}}>Discard draft</button></div>}<p className="form-intro">{({site:"Enter the project name and where it is located. Example: Iligan Residential Project, Iligan City.",worker:"Enter the worker’s full name and job, such as carpenter or electrician.",material:"Enter the material, its unit (such as bags or pieces), and how much you currently have.",attendance:"Attendance times use Philippine Time.",movement:"Choose the material and the change in stock. Enter only the quantity added or removed.",photo:`Choose a clear photo and describe what it shows. Maximum file size: ${photoLimitMb} MB.`} as Record<string,string>)[modal]} All fields are required unless marked optional.</p>
 {['worker','material','photo'].includes(modal)&&<label>Construction site<select required value={form.siteId||''} onChange={e=>setForm({...form,siteId:e.target.value,transactionId:''})}><option value="">Select a site</option>{data.sites.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
 {!data.sites.length&&modal!=='site'&&<div className="notice neutral"><p>Create a construction site in Settings before adding records.</p></div>}
 {modal==='site'&&<><Field form={form} setForm={setForm} label="Site name" name="name"/><Field form={form} setForm={setForm} label="Location" name="location"/></>}
 {modal==='worker'&&<><Field form={form} setForm={setForm} label="Full name" name="name"/><Field form={form} setForm={setForm} label="Trade / role" name="trade"/><p className="fineprint">{access.role==='auditor'?'An administrator must approve this request before the worker appears in the directory. After approval, enroll their face with consent.':'After registration, enroll the worker from the Face recognition tab with their permission.'}</p></>}
 {modal==='attendance'&&<><label>Employee<select required value={form.workerId||''} onChange={e=>setForm({...form,workerId:e.target.value})}><option value="">Select a worker</option>{workers.map(w=><option key={w.id} value={w.id}>{w.name} · {siteName(w.siteId)}</option>)}</select></label><label>Action<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option value="in">Time in</option><option value="out">Time out</option>{allowed('attendance-backfill')&&<option value="past">Add completed shifts</option>}</select></label>{form.type==='past'&&allowed('attendance-backfill')&&<>
  <div className="form-grid"><Field form={form} setForm={setForm} label="First work date" name="firstDate" type="date"/><Field form={form} setForm={setForm} label="Last work date (optional)" name="lastDate" type="date" required={false}/></div>
  <p className="fineprint">The same shift is saved for every date in this range, including weekends.</p>
  <div className="form-grid"><Field form={form} setForm={setForm} label="Time in" name="start" type="time"/><Field form={form} setForm={setForm} label="Time out" name="end" type="time"/></div>
  <div className="form-grid"><Field form={form} setForm={setForm} label="Lunch out (optional)" name="breakStart" type="time" required={false}/><Field form={form} setForm={setForm} label="Lunch return (optional)" name="breakEnd" type="time" required={false}/></div>
  <label>Lunch pay<select value={form.paidLunch?'paid':'unpaid'} onChange={e=>setForm({...form,paidLunch:e.target.value==='paid'})}><option value="unpaid">Unpaid lunch</option><option value="paid">Paid lunch</option></select></label>
  <Field form={form} setForm={setForm} label="Reason for adding these shifts" name="note"/>
 </>}{form.type==='in'&&<Field form={form} setForm={setForm} label="Reason for manual entry" name="note"/>}{form.type!=='past'&&<p className="fineprint">The current server time will be recorded.</p>}</>}
 {modal==='material'&&<><Field form={form} setForm={setForm} label="Material name" name="name"/><Field form={form} setForm={setForm} label="Unit (bags, pcs, m³, etc.)" name="unit"/><div className="form-grid"><Field form={form} setForm={setForm} label="Current quantity" name="balance" type="number"/><Field form={form} setForm={setForm} label="Low-stock alert quantity" name="minimum" type="number"/></div></>}
 {modal==='movement'&&<StockMovementFields materials={materials} form={form} setForm={setForm} busy={busy}/>} 
 {modal==='photo'&&<><label>Photo<input type="file" accept="image/jpeg,image/png,image/webp" required={!file} onChange={e=>{const chosen=e.target.files?.[0];if(chosen&&(!['image/jpeg','image/png','image/webp'].includes(chosen.type)||chosen.size>photoLimitMb*1024*1024)){setError('Choose a JPG, PNG or WebP under '+photoLimitMb+' MB');e.target.value='';return;}photoUpload.current=undefined;setFile(chosen||null)}}/>{file&&<small>Selected photo: {file.name} · {(file.size/1024/1024).toFixed(1)} MB</small>}</label><Field form={form} setForm={setForm} label="Caption" name="caption"/><label>Note (optional)<textarea value={form.note||''} maxLength={1000} rows={3} placeholder="Add details about this photo" onChange={e=>setForm({...form,note:e.target.value})}/><small>Up to 1,000 characters</small></label><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{['Site condition','Delivery','Before','After','Incident','Receipt'].map(t=><option key={t}>{t}</option>)}</select></label><label>Link to inventory transaction (optional)<select value={form.transactionId||''} onChange={e=>setForm({...form,transactionId:e.target.value})}><option value="">No linked transaction</option>{data.movements.filter(m=>m.siteId===form.siteId).map(m=><option key={m.id} value={m.id}>{m.type} · {materialName(m.materialId)} · {m.quantity}</option>)}</select></label></>}
 {error&&<div className="error" role="alert">{error}</div>}</form><div className="modal-actions"><button type="button" className="btn secondary" onClick={()=>setModal('')}>Cancel</button><button form="workspace-record-form" disabled={busy} className="btn" type="submit">{busy?'Saving…':({site:'Save site',worker:'Save worker',attendance:'Save attendance',material:'Save material',movement:'Save stock update',photo:'Upload photo'} as Record<string,string>)[modal]}<Check size={16}/></button></div></section></div>}
 {lightbox&&<div className="modal-backdrop" onClick={()=>setLightbox(null)}><section className="lightbox" onClick={e=>e.stopPropagation()}><button className="icon-btn" aria-label="Close photo" onClick={()=>setLightbox(null)}><X/></button><img src={lightbox.url} alt={lightbox.caption}/><h2>{lightbox.caption}</h2>{lightbox.note&&<p className="photo-note"><strong>Note</strong>{lightbox.note}</p>}<p>{siteName(lightbox.siteId)} · {datefmt(lightbox.created)} · {lightbox.actor}</p></section></div>}
 {connected&&<RequestNotifications data={data} feed={notificationFeed} onReview={reviewNotification}/>}
 {toast&&<div className="toast" role="status"><CheckCircle2 size={18}/>{toast}</div>}
 </div>;
}
function Stat({title,value,label,icon,trend,warning=false}:any){return <div className={'stat '+(warning?'warning':'')}><div className="stat-top"><span>{title}</span><span className="stat-icon">{icon}</span></div><Counter value={value}/><p>{label}</p><div className="stat-bottom"><span className="dot"/>{trend}</div></div>}

function Field({label,name,type='text',required=true,form,setForm}:any){return <label>{label}<input type={type} required={required} min={type==='number'?0:undefined} step={type==='number'?'0.001':undefined} value={form[name]??''} onChange={e=>setForm((f:any)=>({...f,[name]:e.target.value}))}/></label>}













