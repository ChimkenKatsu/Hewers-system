'use client';
import {Clock3, LockKeyhole, FileSpreadsheet} from 'lucide-react';
import './payroll-preview.css';
export default function PayrollPanel({workspaceId: _workspaceId}:{workspaceId:string}){
 return <section className="payroll-preview" aria-labelledby="payroll-preview-heading">
  <div className="payroll-notice"><span className="payroll-notice-icon"><LockKeyhole size={21}/></span><div><span className="payroll-phase">COMING IN PHASE 2</span><h2 id="payroll-preview-heading">Payroll is coming soon</h2><p>Payroll is locked while we prepare this feature. This preview shows where payroll tools will appear.</p></div></div>
  <div className="payroll-preview-heading"><div><span className="payroll-overline">PAYROLL OVERVIEW</span><h2>Payroll dashboard</h2><p>A preview of your future payroll workspace.</p></div><span className="payroll-badge"><LockKeyhole size={13}/> Preview only</span></div>
  <div className="payroll-skeleton" aria-label="Payroll dashboard preview, unavailable until Phase 2">
   <div className="payroll-preview-cards" aria-hidden="true">{['Payroll period','Workers','Total hours','Gross pay'].map((label,i)=><div className="payroll-preview-card" key={label}><span>{label}</span><div className="payroll-placeholder" style={{width:i===0?'75%':'55%'}}/><div className="payroll-placeholder small"/></div>)}</div>
   <div className="payroll-preview-table" aria-hidden="true"><div className="payroll-table-head"><div><FileSpreadsheet size={18}/><strong>Payroll details</strong></div><Clock3 size={17}/></div><div className="payroll-table-labels"><span>WORKER</span><span>HOURS</span><span>RATE</span><span>GROSS PAY</span></div>{[1,2,3].map(i=><div className="payroll-table-row" key={i}><span className="payroll-worker-placeholder"><i/><b className="payroll-placeholder"/></span><b className="payroll-placeholder"/><b className="payroll-placeholder"/><b className="payroll-placeholder"/></div>)}</div>
  </div>
 </section>;
}
