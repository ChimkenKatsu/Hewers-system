// Payroll is intentionally unavailable until Phase 2. Existing records are untouched.
const locked=()=>Response.json({error:'Payroll will be available in Phase 2.'},{status:403,headers:{'Cache-Control':'no-store'}});
export async function GET(_request:Request){return locked();}
export async function POST(_request:Request){return locked();}
