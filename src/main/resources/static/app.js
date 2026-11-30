const $=id=>document.getElementById(id);
let token=localStorage.getItem('wz_token'),current=null,people=[],allTxns=[],allAttendance=[],activePage='overview',selectedLabour=null;
const api=async(path,opts={})=>{const r=await fetch('/api'+path,{...opts,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(opts.headers||{})}});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Request failed');return d};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
const toast=m=>{let t=$('toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),3200)};
const isAdmin=()=>['CONTRACTOR','SUPERVISOR'].includes(current?.role);
const isContractor=()=>current?.role==='CONTRACTOR';
const navItems=()=>current.role==='LABOUR'?[['overview','⌂','My overview'],['attendance','◷','My attendance'],['transactions','₹','My transactions'],['salary','▤','Salary statement'],['leaves','✉','Leave requests']]:current.role==='SUPERVISOR'?[['overview','⌂','Overview'],['people','♙','Labour & team'],['attendance','◷','Attendance'],['transactions','▤','Transactions'],['leaves','✉','Leave requests']]:[['overview','⌂','Overview'],['people','♙','Labour & team'],['attendance','◷','Attendance'],['payments','₹','Payments'],['transactions','▤','Transactions'],['leaves','✉','Leave requests']];
async function boot(){try{current=await api('/me');$('loginView').hidden=true;$('shell').hidden=false;$('sideName').textContent=current.name;$('sideRole').textContent=current.role;$('avatar').textContent=current.name[0].toUpperCase();$('topAvatar').textContent=current.name[0].toUpperCase();$('todayLabel').textContent=new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'});$('navigation').innerHTML=navItems().map(([id,ic,n])=>`<button class="nav-item ${activePage===id?'active':''}" data-page="${id}"><span class="nav-icon">${ic}</span><span class="nav-label">${n}</span></button>`).join('');$('navigation').querySelectorAll('button').forEach(b=>b.onclick=()=>go(b.dataset.page));await loadData();go(activePage);}catch(e){localStorage.removeItem('wz_token');token=null;$('loginView').hidden=false;$('shell').hidden=true;}}
async function loadData(){const jobs=[api('/summary'),api('/attendance'),api('/transactions'),api('/leaves')];const [summary,att,tx,leaves]=await Promise.all(jobs);window.summary=summary;allAttendance=att;allTxns=tx;window.leaves=leaves;if(isAdmin())people=await api('/labour');else people=[current];}
function go(page){activePage=page;$('navigation').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.page===page));const names={overview:'Overview',people:'Labour & team',attendance:'Attendance',payments:'Payments',transactions:'Transaction history',leaves:'Leave requests',salary:'Salary statement'};$('pageTitle').textContent=names[page]||'WorkZen';$('pageEyebrow').textContent=current.role+' WORKSPACE';renderPage();}
function statCards(items){return `<div class="stats">${items.map(([l,v,ic])=>`<div class="stat-card"><span class="stat-icon">${ic}</span><span>${l}</span><strong>${v}</strong></div>`).join('')}</div>`}
function personName(id){return people.find(p=>Number(p.id)===Number(id))?.name||'Labour #'+id}
function personOptions(){return people.filter(p=>p.role==='LABOUR').map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}
function table(rows,headers,empty='No records found.'){if(!rows.length)return `<p class="empty">${empty}</p>`;return `<div class="table-wrap"><table class="data-table"><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`}
function personCell(p){return `<div class="person-cell"><div class="avatar">${esc((p.name||'?')[0].toUpperCase())}</div><div><b>${esc(p.name)}</b><small>${esc(p.phone||p.email||'')}</small></div></div>`}
function renderPage(){const c=$('pageContent');if(activePage==='overview')c.innerHTML=renderOverview();if(activePage==='people')c.innerHTML=renderPeople();if(activePage==='attendance')c.innerHTML=renderAttendancePage();if(activePage==='payments')c.innerHTML=renderPayments();if(activePage==='transactions')c.innerHTML=renderTransactionsPage();if(activePage==='leaves')c.innerHTML=renderLeaves();if(activePage==='salary')c.innerHTML=renderSalary();if(!c.querySelector('#voiceLang'))c.insertAdjacentHTML('afterbegin',`<div class="card voice-card">${voicePanel()}</div>`);bindPage();}
function renderOverview(){if(current.role==='LABOUR'){const my=allTxns;const paid=my.filter(x=>x.txn_type==='PAYMENT').reduce((a,x)=>a+ +x.amount,0);return statCards([['Payments received',money(paid),'₹'],['Attendance records',allAttendance.length,'◷'],['Transactions',my.length,'▤']])+`<div class="content-grid"><div class="card"><div class="card-head"><h2>Recent attendance</h2><button class="link-btn" data-go="attendance">View all →</button></div>${table(allAttendance.slice(0,6).map(a=>`<tr><td>${String(a.work_date).slice(0,10)}</td><td><span class="badge">${esc(a.status)} · ${Number(a.attendance_units??(a.status==='PRESENT'?1:a.status==='HALF_DAY'?.5:0))}×</span></td><td>${esc(a.site||'-')}</td></tr>`),['Date','Status','Site'])}</div><div class="card"><div class="card-head"><h2>Recent transactions</h2><button class="link-btn" data-go="transactions">View all →</button></div>${txnTable(my.slice(0,6),false)}</div></div>`;}
const s=window.summary||{};return statCards([['Total labour',s.labour_count||0,'♙'],['Present today',s.present_today||0,'◷'],['Payments this month',money(s.paid_month),'₹'],['Team members',people.length,'＋']])+`<div class="content-grid"><div><div class="card"><div class="card-head"><div><h2>Quick actions</h2><p class="sub">Manage your workforce in fewer steps</p></div></div><div class="action-row"><button class="btn primary" data-go="attendance">Mark attendance</button>${isContractor()?'<button class="btn secondary" data-go="payments">Make payment</button><button class="btn outline" data-add-user>Add team member</button>':''}</div></div><div class="card"><div class="card-head"><h2>Labour overview</h2><button class="link-btn" data-go="people">View all →</button></div>${table(people.slice(0,6).map(p=>`<tr><td>${personCell(p)}</td><td>${money(p.daily_wage)}</td><td><button class="link-btn" data-history="${p.id}">Transactions</button></td></tr>`),['Labour','Daily wage','History'],'No labour added yet.')}</div></div><div><div class="card voice-card">${voicePanel()}</div><div class="card"><div class="card-head"><h2>Recent payments</h2><button class="link-btn" data-go="transactions">View all →</button></div>${txnTable(allTxns.filter(t=>t.txn_type==='PAYMENT').slice(0,6),true)}</div></div></div>`;}
function renderPeople(){return `<div class="card"><div class="card-head"><div><h2>Your workforce</h2><p class="sub">Each labour account is linked to your contractor account.</p></div>${isContractor()?'<button class="btn primary" data-add-user>+ Add user</button>':''}</div>${table(people.map(p=>`<tr><td>${personCell(p)}</td><td>${p.role}</td><td>${money(p.daily_wage)}</td><td><div class="action-row"><button class="link-btn" data-history="${p.id}">Transaction history</button><button class="link-btn" data-payfor="${p.id}">Make payment</button></div></td></tr>`),['Name','Role','Daily wage','Actions'],'No team members yet.')}</div>`;}
function renderAttendancePage(){const today=new Date().toISOString().slice(0,10);return `<div class="card"><div class="card-head"><div><h2>Attendance management</h2><p class="sub">Mark attendance for an individual labourer.</p></div><input type="date" id="attDate" value="${today}" style="max-width:170px"></div>${isAdmin()?`<div class="form-grid"><div><label>Select labour</label><select id="attLabour">${personOptions()}</select></div><div><label>Site / location</label><input id="attSite" placeholder="e.g. Dombivli site"></div><div><label>Attendance status</label><select id="attStatus"><option value="PRESENT">Present</option><option value="HALF_DAY">Half day</option><option value="ABSENT">Absent</option><option value="LEAVE">Leave</option></select></div><div><label>Attendance multiplier</label><select id="attUnits"><option value="1">Single (1×)</option><option value="2">Double (2×)</option><option value="3">Triple (3×)</option></select></div></div><div class="form-actions"><button class="btn primary" id="saveAttendance">Save attendance</button></div><div class="card voice-card" style="margin-top:18px">${voicePanel()}</div>`:''}<div class="card-head" style="margin-top:20px"><h2>Attendance records</h2><span class="hint">Showing latest records</span></div>${table(allAttendance.map(a=>`<tr><td>${esc(a.labour_name||current.name)}</td><td>${String(a.work_date).slice(0,10)}</td><td><span class="badge">${esc(a.status)} · ${Number(a.attendance_units??(a.status==='PRESENT'?1:a.status==='HALF_DAY'?.5:0))}×</span></td><td>${esc(a.site||'-')}</td></tr>`),['Labour','Date','Status','Site'])}</div>`;}
function renderPayments(){return `<div class="card voice-card">${voicePanel()}</div><div class="content-grid"><div class="card"><div class="card-head"><div><h2>Make a payment</h2><p class="sub">Select a labourer first. The transaction will be linked to that labourer's account.</p></div></div><form id="paymentForm"><label>Select labour</label><select id="payLabour" required>${personOptions()}</select><label>Payment amount (₹)</label><input id="payAmount" type="number" min="1" step=".01" required placeholder="Enter amount"><label>Payment method</label><select id="payMode"><option value="CASH">Cash</option><option value="UPI">UPI (record only)</option><option value="BANK">Bank transfer</option></select><label>Payment note</label><input id="payNote" placeholder="e.g. November salary / weekly payment"><div class="form-actions"><button class="btn primary">Record payment</button></div></form><p class="hint">This prototype records payment details. It does not transfer money through PhonePe or Google Pay.</p></div><div class="card"><div class="card-head"><h2>Selected labour history</h2></div><div id="selectedPaymentHistory"><p class="empty">Choose a labourer to view their individual transaction history.</p></div></div></div>`;}
function txnTable(rows,showPerson){return table(rows.map(t=>`<tr>${showPerson?`<td>${esc(personName(t.labour_id))}</td>`:''}<td>${esc(t.txn_type)}</td><td><b>${money(t.amount)}</b></td><td>${esc(t.mode)}</td><td>${new Date(t.txn_date).toLocaleDateString('en-IN')}</td><td>${esc(t.reference_no||'-')}</td></tr>`),[...(showPerson?['Labour']:[]),'Type','Amount','Mode','Date','Reference'],'No transactions recorded.');}
function renderTransactionsPage(){return `<div class="card voice-card">${voicePanel()}</div><div class="card"><div class="card-head"><div><h2>Transaction history</h2><p class="sub">Every transaction belongs to a specific labour account.</p></div><div class="toolbar"><select id="txnFilter"><option value="">All labour</option>${personOptions()}</select><select id="typeFilter"><option value="">All types</option><option>PAYMENT</option><option>KHARCHA</option><option>ADVANCE</option><option>PETROL_ADVANCE</option><option>OTHER_ADVANCE</option><option>TRAVEL</option></select></div></div><div id="txnResults">${txnTable(allTxns,isAdmin())}</div></div>`;}
function renderLeaves(){return `<div class="card"><div class="card-head"><div><h2>Leave requests</h2><p class="sub">Track and review labour leave applications.</p></div></div>${current.role==='LABOUR'?`<form id="leaveForm" class="form-grid"><div><label>From date</label><input type="date" id="leaveFrom" required></div><div><label>To date</label><input type="date" id="leaveTo" required></div><div><label>Reason</label><input id="leaveReason" placeholder="Reason for leave"></div><div class="form-actions"><button class="btn primary">Submit leave request</button></div></form>`:''}<div id="leaveRows">${renderLeaveRows()}</div></div>`;}
function renderLeaveRows(){return window.leaves?.length?window.leaves.map(l=>`<div class="leave-row"><b>${esc(l.labour_name||'Your request')}</b><p class="hint">${String(l.from_date).slice(0,10)} to ${String(l.to_date).slice(0,10)} · ${esc(l.reason||'')}</p><span class="badge ${l.status==='PENDING'?'pending':''}">${l.status}</span>${isContractor()&&l.status==='PENDING'?` <button class="btn outline" data-leave="${l.id}" data-status="APPROVED">Approve</button> <button class="btn outline" data-leave="${l.id}" data-status="REJECTED">Reject</button>`:''}</div>`).join(''):'<p class="empty">No leave requests yet.</p>';}
function renderSalary(){
 const month=salaryMonth||new Date().toISOString().slice(0,7);
 const payrollPerson=salaryPerson||current;
 const rows=allAttendance.filter(a=>String(a.work_date).slice(0,7)===month);
 const tx=allTxns.filter(t=>String(t.txn_date).slice(0,7)===month);
 const units=rows.reduce((n,a)=>n+Number(a.attendance_units??(a.status==='PRESENT'?1:a.status==='HALF_DAY'?.5:0)),0);
 const wages=units*Number(payrollPerson.daily_wage||0);
 const sum=type=>tx.filter(t=>t.txn_type===type).reduce((n,t)=>n+Number(t.amount||0),0);
 const bhada=sum('TRAVEL'),kharcha=sum('KHARCHA'),petrol=sum('PETROL_ADVANCE'),other=sum('OTHER_ADVANCE')+sum('ADVANCE'),paid=sum('PAYMENT');
 const net=wages+bhada-kharcha-petrol-other-paid;
 return `<div class="card" id="printableSlip"><div class="card-head"><div><h2>Monthly payment slip</h2><p class="sub">${esc(payrollPerson.name)} · ${month}</p></div><button class="btn outline no-print" onclick="window.print()">Print / Save PDF</button></div><div class="stats">${[['Attendance units',units],['Basic wages',money(wages)],['Bhada added',money(bhada)],['Net balance',money(net)]].map(x=>`<div class="stat-card"><span>${x[0]}</span><strong>${x[1]}</strong></div>`).join('')}</div><table class="data-table"><tbody><tr><td>Daily wage</td><td>${money(payrollPerson.daily_wage)}</td></tr><tr><td>Attendance units</td><td>${units}</td></tr><tr><td>Basic wages</td><td>${money(wages)}</td></tr><tr><td>Bhada / travel allowance (+)</td><td>${money(bhada)}</td></tr><tr><td>Kharcha advance (−)</td><td>${money(kharcha)}</td></tr><tr><td>Petrol advance (−)</td><td>${money(petrol)}</td></tr><tr><td>Other advances (−)</td><td>${money(other)}</td></tr><tr><td>Payments already made (−)</td><td>${money(paid)}</td></tr><tr><th>Remaining payable</th><th>${money(net)}</th></tr></tbody></table><p class="hint">This statement uses records dated in ${month}. Verify attendance, allowances and advances before final settlement.</p></div>`;
}
function voicePanel(){return `<div class="card-head"><div><h2>WorkZen Voice Assistant</h2><p class="sub">Hands-free conversations for attendance, advances, Bhada and payments.</p></div></div><div class="voice-row"><select id="voiceLang"><option value="en-IN">English</option><option value="hi-IN">हिन्दी</option><option value="mr-IN">मराठी</option></select><button class="mic-btn" id="speakBtn">🎙 Start hands-free mode</button><button class="btn secondary" id="stopSpeakBtn" type="button">Stop</button></div><div class="voice-status" id="voiceStatus">Start once, then speak commands and answer yes/no confirmations. Say “stop listening” to finish.</div><div class="voice-input"><input id="voiceText" placeholder="Or type: Mark Raj present"><button class="btn secondary" id="runVoiceText">Run command</button></div><p class="hint">Keep this page open and allow microphone access. Browser speech recognition may pause occasionally; WorkZen will try to reconnect automatically. Typed commands remain available.</p>`;}
function bindPage(){document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));document.querySelectorAll('[data-add-user]').forEach(b=>b.onclick=showAddUser);document.querySelectorAll('[data-history]').forEach(b=>b.onclick=()=>{selectedLabour=b.dataset.history;go('transactions');$('txnFilter').value=selectedLabour;filterTxns();});document.querySelectorAll('[data-payfor]').forEach(b=>b.onclick=()=>{go('payments');$('payLabour').value=b.dataset.payfor;showSelectedHistory(b.dataset.payfor);});if($('attLabour'))$('saveAttendance').onclick=saveAttendance;if($('payLabour')){$('payLabour').onchange=e=>showSelectedHistory(e.target.value);if($('payLabour').value)showSelectedHistory($('payLabour').value);$('paymentForm').onsubmit=savePayment;}if($('txnFilter')){$('txnFilter').value=selectedLabour||'';$('txnFilter').onchange=filterTxns;$('typeFilter').onchange=filterTxns;}if($('leaveForm'))$('leaveForm').onsubmit=submitLeave;document.querySelectorAll('[data-leave]').forEach(b=>b.onclick=()=>leaveDecision(b.dataset.leave,b.dataset.status));if($('speakBtn')){$('speakBtn').onclick=()=>{if(continuousVoiceEnabled)stopContinuousVoice();else startSpeech();};$('stopSpeakBtn').onclick=stopContinuousVoice;$('runVoiceText').onclick=()=>processVoice($('voiceText').value);updateVoiceControls();}}
function showAddUser(){modal(`<h2>Create team account</h2><p class="hint">The new account will be linked to your contractor account.</p><form id="createForm"><label>Full name</label><input name="name" required><label>Email</label><input name="email" type="email"><label>Mobile</label><input name="phone" required><label>Role</label><select name="role"><option value="LABOUR">Labour</option><option value="SUPERVISOR">Supervisor</option></select><label>Daily wage (₹)</label><input name="dailyWage" type="number" min="0" value="800"><label>Temporary password</label><input name="password" minlength="8" value="WorkZen@123" required><div class="form-actions"><button class="btn primary">Create account</button></div></form>`);$('createForm').onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));d.dailyWage=Number(d.dailyWage);try{await api('/users',{method:'POST',body:JSON.stringify(d)});closeModal();await refreshAndRender();toast('Account created successfully');}catch(x){toast(x.message)}};}
function showSelectedHistory(id){const rows=allTxns.filter(t=>Number(t.labour_id)===Number(id));$('selectedPaymentHistory').innerHTML=`<div class="detail-header"><div class="avatar">${esc(personName(id)[0])}</div><div><h2>${esc(personName(id))}</h2><p>Individual transaction history</p></div></div>${txnTable(rows,false)}`;}
function filterTxns(){let rows=allTxns;const id=$('txnFilter').value,type=$('typeFilter').value;if(id)rows=rows.filter(t=>Number(t.labour_id)===Number(id));if(type)rows=rows.filter(t=>t.txn_type===type);$('txnResults').innerHTML=txnTable(rows,isAdmin());}
async function saveAttendance(){try{await api('/attendance',{method:'POST',body:JSON.stringify({labourId:$('attLabour').value,date:$('attDate').value,status:$('attStatus').value,units:$('attStatus').value==='PRESENT'?$('attUnits').value:($('attStatus').value==='HALF_DAY'?0.5:0),site:$('attSite').value})});toast('Attendance saved');await refreshAndRender();}catch(e){toast(e.message)}}
async function savePayment(e){e.preventDefault();const id=$('payLabour').value;if(!id){toast('Select a labourer first');return;}try{await api('/transactions',{method:'POST',body:JSON.stringify({labourId:id,type:'PAYMENT',amount:$('payAmount').value,mode:$('payMode').value,note:$('payNote').value})});toast('Payment transaction linked to '+personName(id));$('paymentForm').reset();$('payLabour').value=id;await refreshAndRender();showSelectedHistory(id);}catch(e){toast(e.message)}}
async function submitLeave(e){e.preventDefault();try{await api('/leaves',{method:'POST',body:JSON.stringify({fromDate:$('leaveFrom').value,toDate:$('leaveTo').value,reason:$('leaveReason').value})});toast('Leave request submitted');await refreshAndRender();}catch(e){toast(e.message)}}
async function leaveDecision(id,status){try{await api('/leaves/'+id,{method:'PATCH',body:JSON.stringify({status})});toast('Leave '+status.toLowerCase());await refreshAndRender();}catch(e){toast(e.message)}}
let continuousVoiceEnabled=false,voiceRecognition=null,voiceRestartTimer=null,voiceSpeaking=false,voiceBusy=false;
function updateVoiceControls(){
 const start=$('speakBtn'),stop=$('stopSpeakBtn');
 if(start){start.textContent=continuousVoiceEnabled?'🎙 Listening mode is ON':'🎙 Start hands-free mode';start.classList.toggle('active',continuousVoiceEnabled);}
 if(stop)stop.disabled=!continuousVoiceEnabled;
}
function stopContinuousVoice(){
 continuousVoiceEnabled=false;voiceBusy=false;voiceSpeaking=false;
 if(voiceRestartTimer)clearTimeout(voiceRestartTimer);
 if(voiceRecognition){try{voiceRecognition.onend=null;voiceRecognition.stop();}catch(e){}voiceRecognition=null;}
 updateVoiceControls();if($('voiceStatus'))$('voiceStatus').textContent='Voice mode stopped. You can start it again anytime.';
 try{if('speechSynthesis'in window)speechSynthesis.cancel();}catch(e){}
}
function scheduleVoiceRestart(delay=650){
 if(!continuousVoiceEnabled||voiceBusy||voiceSpeaking)return;
 if(voiceRestartTimer)clearTimeout(voiceRestartTimer);
 voiceRestartTimer=setTimeout(()=>{voiceRestartTimer=null;if(continuousVoiceEnabled&&!voiceBusy&&!voiceSpeaking)listenOneTurn();},delay);
}
function listenOneTurn(){
 if(!continuousVoiceEnabled||voiceBusy||voiceSpeaking)return;
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){stopContinuousVoice();if($('voiceStatus'))$('voiceStatus').textContent='Speech recognition is not supported here. Use Chrome or Edge, or type a command.';return;}
 const rec=new SR();voiceRecognition=rec;rec.lang=$('voiceLang')?.value||'en-IN';rec.continuous=false;rec.interimResults=true;rec.maxAlternatives=3;
 let finalText='';
 if($('voiceStatus'))$('voiceStatus').textContent='Listening… Speak a command or answer yes/no.';
 rec.onresult=e=>{
  let interim='';
  for(let i=e.resultIndex;i<e.results.length;i++){const phrase=e.results[i][0].transcript;if(e.results[i].isFinal)finalText+=phrase+' ';else interim+=phrase;}
  if($('voiceText'))$('voiceText').value=(finalText+interim).trim();
  if($('voiceStatus')&&interim)$('voiceStatus').textContent='Hearing: '+(finalText+interim).trim();
 };
 rec.onerror=e=>{
  if(!continuousVoiceEnabled)return;
  if(e.error==='not-allowed'||e.error==='service-not-allowed'){stopContinuousVoice();if($('voiceStatus'))$('voiceStatus').textContent='Microphone permission was denied. Allow microphone access and start again.';}
  else if($('voiceStatus'))$('voiceStatus').textContent='Listening paused ('+e.error+'). Reconnecting…';
 };
 rec.onend=async()=>{
  if(voiceRecognition===rec)voiceRecognition=null;
  if(!continuousVoiceEnabled)return;
  const command=(finalText||$('voiceText')?.value||'').trim();
  if(command){
   voiceBusy=true;
   try{if($('voiceText'))$('voiceText').value='';await processVoice(command);}
   catch(err){sayVoice('Sorry, something went wrong. '+(err.message||''));}
   finally{voiceBusy=false;}
  }
  scheduleVoiceRestart(command?900:1200);
 };
 try{rec.start();}catch(e){if(voiceRecognition===rec)voiceRecognition=null;scheduleVoiceRestart(1500);}
}
function startSpeech(){
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){if($('voiceStatus'))$('voiceStatus').textContent='Speech recognition is not supported. Use current Chrome or Edge, or type a command.';toast('Speech recognition unavailable.');return;}
 continuousVoiceEnabled=true;updateVoiceControls();
 if($('voiceStatus'))$('voiceStatus').textContent='Hands-free mode started. Listening for your command…';
 listenOneTurn();
}
let voiceContext=null,salaryPerson=null,salaryMonth=null,lastVoiceScope=null;
function normalizeVoice(s){return String(s||'').toLocaleLowerCase().normalize('NFKC').replace(/[₹,]/g,' ').replace(/[।.!?]/g,' ').replace(/\s+/g,' ').trim();}
function parseVoiceAmount(s){const m=String(s).match(/(?:₹\s*)?(\d+(?:\.\d{1,2})?)/);return m?Number(m[1]):null;}
function sayVoice(message){const el=$('voiceStatus');if(el)el.textContent=message;try{if('speechSynthesis'in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(message);u.lang=$('voiceLang')?.value||'en-IN';voiceSpeaking=true;u.onend=()=>{voiceSpeaking=false;if(continuousVoiceEnabled&&!voiceBusy)scheduleVoiceRestart(450);};u.onerror=()=>{voiceSpeaking=false;if(continuousVoiceEnabled&&!voiceBusy)scheduleVoiceRestart(450);};speechSynthesis.speak(u);}}catch(e){voiceSpeaking=false;}}
function resolveVoiceLabour(norm){
 const candidates=people.filter(x=>x.role==='LABOUR');
 const exact=candidates.filter(x=>norm.includes(normalizeVoice(x.name)));
 if(exact.length===1)return {labour:exact[0]};
 if(exact.length>1)return {matches:exact};
 const tokens=norm.split(' ').filter(Boolean);
 const partial=candidates.filter(x=>normalizeVoice(x.name).split(' ').some(n=>tokens.includes(n)));
 if(partial.length===1)return {labour:partial[0],partial:true};
 if(partial.length>1)return {matches:partial};
 return {};
}
function monthFromVoice(norm){
 const names=['january','february','march','april','may','june','july','august','september','october','november','december'];
 const hindi=['जनवरी','फरवरी','मार्च','अप्रैल','मई','जून','जुलाई','अगस्त','सितंबर','अक्टूबर','नवंबर','दिसंबर'];
 const marathi=['जानेवारी','फेब्रुवारी','मार्च','एप्रिल','मे','जून','जुलै','ऑगस्ट','सप्टेंबर','ऑक्टोबर','नोव्हेंबर','डिसेंबर'];
 let idx=names.findIndex(n=>norm.includes(n));if(idx<0)idx=hindi.findIndex(n=>norm.includes(n));if(idx<0)idx=marathi.findIndex(n=>norm.includes(n));
 if(idx<0)return null;
 const y=(norm.match(/\b(20\d{2})\b/)||[])[1]||String(new Date().getFullYear());
 return y+'-'+String(idx+1).padStart(2,'0');
}
async function showVoiceReport(kind,labour,month,all=false){
 const id=labour?.id;
 if(kind==='attendance'){
   const q=all?'?all=true':`?month=${encodeURIComponent(month)}${id?'&labourId='+id:''}`;
   allAttendance=await api('/attendance'+q);
   if(id)allAttendance=allAttendance.filter(x=>Number(x.labour_id)===Number(id));
   go('attendance');
   sayVoice(`${all?'All-time':'Monthly'} attendance for ${labour?.name||'your team'} is displayed. ${allAttendance.length} records found.`);
 }else{
   const q=(all?'?all=true':`?month=${encodeURIComponent(month)}`)+(id?(all?'&':'&')+'labourId='+id:'');
   allTxns=await api('/transactions'+q);
   go('transactions');if($('txnFilter')&&id){$('txnFilter').value=String(id);filterTxns();}
   sayVoice(`${all?'All-time':'Monthly'} transaction history for ${labour?.name||'your team'} is displayed. ${allTxns.length} records found.`);
 }
}
async function processVoice(raw){
 const original=String(raw||'').trim();if(!original){sayVoice('Please say a command.');return;}
 const norm=normalizeVoice(original);
 if(/^(stop|stop listening|stop voice|बंद करो|थांब|थांबा|ऐकना बंद)$/.test(norm)){voiceContext=null;stopContinuousVoice();if($('voiceStatus'))$('voiceStatus').textContent='Voice mode stopped.';return;}
 // Resolve the pending conversational question first.
 if(voiceContext?.waiting==='month'){
   const all=/all time|all records|entire|सभी|पूरा|संपूर्ण/.test(norm);
   const month=monthFromVoice(norm);
   if(!all&&!month){sayVoice('Please say a month, for example November, or say all time.');return;}
   const c=voiceContext;voiceContext=null;await showVoiceReport(c.kind,c.labour,month,all);return;
 }
 if(voiceContext?.waiting==='confirm'){
   if(/^(yes|yeah|confirm|save|हां|हाँ|हो|करो|ठीक है)$/.test(norm)||['yes','confirm','save','हां','हाँ','हो'].some(x=>norm.includes(x))){
     const c=voiceContext;voiceContext=null;
     try{
       if(c.kind==='attendance'){
         await api('/attendance',{method:'POST',body:JSON.stringify({labourId:c.labour.id,status:c.status,units:c.units,date:c.date,site:c.site||'Main site'})});
       }else{
         await api('/transactions',{method:'POST',body:JSON.stringify({labourId:c.labour.id,type:c.type,amount:c.amount,mode:'CASH',note:'Voice assistant: '+c.original})});
       }
       await refreshAndRender();sayVoice('Saved successfully for '+c.labour.name+'.');
     }catch(e){sayVoice('I could not save it. '+e.message);}return;
   }
   if(/^(no|cancel|नहीं|नको|रद्द)$/.test(norm)||['cancel','no','नहीं','नको'].some(x=>norm.includes(x))){voiceContext=null;sayVoice('Cancelled. Nothing was saved.');return;}
 }
 const found=resolveVoiceLabour(norm);
 const labour=found.labour;
 if(found.matches?.length){sayVoice('I found more than one possible labourer: '+found.matches.map(x=>x.name).join(', ')+'. Please say the full name.');return;}
 const isHistory=/history|transaction|hisaab|hisab|हिसाब|लेखा|व्यवहार/.test(norm);
 const isAttendanceView=/show|view|display|dikhao|batao|दिखाओ|दाखव|बता/.test(norm)&&/attendance|हजेरी|उपस्थिति|हजेरी/.test(norm);
 const isSalary=/salary|payroll|payment slip|पगार|वेतन|हिशेब/.test(norm);
 if(isHistory||isAttendanceView||isSalary){
   if(!labour&&current.role!=='LABOUR'){sayVoice('Please say the labourer full name.');return;}
   const who=labour||current;
   if(isSalary){const m=monthFromVoice(norm)||new Date().toISOString().slice(0,7);const q='?month='+m+'&labourId='+who.id;allAttendance=await api('/attendance'+q);allTxns=await api('/transactions'+q);salaryPerson=who;salaryMonth=m;lastVoiceScope={labourId:who.id,month:m};go('salary');sayVoice('Salary statement for '+who.name+' is displayed for '+m+'.');return;}
   const kind=isAttendanceView?'attendance':'transactions';
   const m=monthFromVoice(norm);
   if(!m&&!/all time|all records|सभी|पूरा/.test(norm)){voiceContext={waiting:'month',kind,labour};sayVoice('For which month? Say a month, or say all time.');return;}
   await showVoiceReport(kind,labour,m,/all time|all records|सभी|पूरा/.test(norm));return;
 }
 if(!labour){sayVoice('I could not confidently identify the labourer. Please say the full name as shown in Labour and Team.');return;}
 const attendanceIntent=/present|absent|half day|halfday|single|double|triple|attendance|mark|हाजिर|हाज़िर|उपस्थित|गैरहाजिर|अनुपस्थित|हजेरी|दुप्पट|तिप्पट|अर्धा/.test(norm);
 if(attendanceIntent){
   if(!isAdmin()){sayVoice('Only a contractor or supervisor can mark attendance.');return;}
   const absent=/absent|not present|गैरहाजिर|अनुपस्थित/.test(norm);
   const half=/half day|halfday|अर्धा दिवस|अर्धा/.test(norm);
   const triple=/triple|three times|तिप्पट|तीन पट/.test(norm);
   const double=/double|two times|दुप्पट|डबल/.test(norm);
   const status=absent?'ABSENT':half?'HALF_DAY':'PRESENT';
   const units=absent?0:half?0.5:triple?3:double?2:1;
   const dateMatch=norm.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
   const date=dateMatch?dateMatch[1]:new Date().toISOString().slice(0,10);
   const label=absent?'Absent':half?'Half day':units===3?'Triple attendance':units===2?'Double attendance':'Single attendance';
   voiceContext={waiting:'confirm',kind:'attendance',labour,status,units,date,site:'Main site',original};
   sayVoice(`Please confirm. ${labour.name}, ${label}, date ${date}. Say yes to save or no to cancel.`);return;
 }
 let type=null;
 if(/petrol|fuel|पेट्रोल|इंधन/.test(norm))type='PETROL_ADVANCE';
 else if(/other advance|extra advance|अन्य अडवांस|इतर अडव्हान्स/.test(norm))type='OTHER_ADVANCE';
 else if(/bhada|travel|allowance|भाड़ा|भाडा|प्रवास भत्ता/.test(norm))type='TRAVEL';
 else if(/kharcha|expense|खर्चा|खर्च/.test(norm))type='KHARCHA';
 else if(/advance|अडवांस|अग्रिम/.test(norm))type='ADVANCE';
 else if(/payment|pay|paid|salary|वेतन|पेमेंट|भुगतान|पगार/.test(norm))type='PAYMENT';
 if(type){
   if(!isContractor()){sayVoice('Only the contractor can record financial transactions.');return;}
   const amount=parseVoiceAmount(original);
   if(!amount||amount<=0){sayVoice('Please say the amount. For example, Ramesh petrol advance 500 rupees.');return;}
   const labels={TRAVEL:'Bhada travel allowance',KHARCHA:'Kharcha advance',ADVANCE:'Advance',PETROL_ADVANCE:'Petrol advance',OTHER_ADVANCE:'Other advance',PAYMENT:'Payment'};
   voiceContext={waiting:'confirm',kind:'transaction',labour,type,amount,original};
   sayVoice(`Please confirm. ${labels[type]} of ${money(amount)} for ${labour.name}. Payment mode will be recorded as cash. Say yes to save or no to cancel.`);return;
 }
 sayVoice('I heard '+original+', but could not identify the task. Try: mark Ramesh double attendance, show Ramesh attendance, Ramesh petrol advance 500, or calculate Ramesh salary.');
}
async function refreshAndRender(){await loadData();renderPage();}
function modal(html){$('modalContent').innerHTML=html;$('modal').hidden=false;}
function closeModal(){$('modal').hidden=true;}
$('closeModal').onclick=closeModal;$('modal').onclick=e=>{if(e.target===$('modal'))closeModal();};
function showRegistration(show){$('loginForm').hidden=show;$('registerForm').hidden=!show;$('registerPrompt').hidden=show;$('loginError').textContent='';$('registerError').textContent='';}
$('showRegisterBtn').onclick=()=>showRegistration(true);
$('showLoginBtn').onclick=()=>showRegistration(false);
$('registerForm').onsubmit=async e=>{
 e.preventDefault();$('registerError').textContent='';
 const password=$('regPassword').value,confirmPassword=$('regConfirmPassword').value;
 if(password!==confirmPassword){$('registerError').textContent='Passwords do not match.';return;}
 const payload={name:$('regName').value.trim(),email:$('regEmail').value.trim(),phone:$('regPhone').value.trim(),password};
 try{
   const d=await api('/register',{method:'POST',body:JSON.stringify(payload)});
   token=d.token;localStorage.setItem('wz_token',token);activePage='overview';await boot();
 }catch(x){$('registerError').textContent=x.message;}
};
$('loginForm').onsubmit=async e=>{e.preventDefault();$('loginError').textContent='';try{const d=await api('/login',{method:'POST',body:JSON.stringify({login:$('login').value,password:$('password').value})});token=d.token;localStorage.setItem('wz_token',token);activePage='overview';await boot();}catch(x){$('loginError').textContent=x.message;}};
$('logout').onclick=()=>{token=null;current=null;localStorage.removeItem('wz_token');$('shell').hidden=true;$('loginView').hidden=false;};
$('forgotBtn').onclick=()=>modal(`<h2>Reset password</h2><p class="hint">Development demo OTP is displayed here and in the backend console.</p><form id="otpForm"><label>Email or mobile</label><input name="login" required><button class="btn primary full">Generate OTP</button></form><div id="otpResult"></div><form id="resetForm" hidden><label>OTP</label><input name="otp" required><label>New password</label><input name="newPassword" type="password" minlength="8" required><button class="btn primary full">Change password</button></form>`);
document.addEventListener('submit',async e=>{if(e.target.id==='otpForm'){e.preventDefault();const login=new FormData(e.target).get('login');try{const d=await api('/forgot-password',{method:'POST',body:JSON.stringify({login})});$('otpResult').textContent=d.demoOtp?'Demo OTP: '+d.demoOtp:d.message;$('resetForm').hidden=false;$('resetForm').dataset.login=login;}catch(x){toast(x.message)}}if(e.target.id==='resetForm'){e.preventDefault();const d=Object.fromEntries(new FormData(e.target));d.login=e.target.dataset.login;try{const r=await api('/reset-password',{method:'POST',body:JSON.stringify(d)});toast(r.message);closeModal();}catch(x){toast(x.message)}}});
if(token)boot();else{$('loginView').hidden=false;$('shell').hidden=true;}
