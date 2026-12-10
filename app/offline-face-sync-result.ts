export function offlineSyncDisposition(status:number,body:{queued?:boolean;code?:string;error?:string}|null){
 if(status>=200&&status<300&&body?.queued===true)return 'uploaded';
 if(status===422&&['ambiguous','mismatch','worker-other-site','site-no-workers','offline-attendance-conflict'].includes(body?.code||''))return 'rejected';
 if(status===403&&body?.code==='offline-site-unavailable')return 'rejected';
 return 'retry';
}

export function offlineRetryMessage(status:number){
 if(status===401||status===403)return 'Sign in again with the same account to continue syncing.';
 if(status===409)return 'Hewers is updating attendance. The phone will retry automatically.';
 if(status===429||status>=500)return 'Hewers is temporarily unavailable. The phone will retry automatically.';
 return 'The upload couldn’t finish. The scan is still on this phone and will be retried.';
}

