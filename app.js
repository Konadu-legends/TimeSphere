(()=>{ 
const $=s=>document.querySelector(s), today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const storeKey='timesphere-items-v1';
let list=new EventLinkedList(), view='dashboard', month=new Date(), miniMonth=new Date(), remindersTimer=null, traversalTimer=null, activeNodeId=null, notificationRegistration=null, reminderCheckRunning=false;
let items=JSON.parse(localStorage.getItem(storeKey)||'[]');
list.rebuildSorted(items);
const save=()=>{items=list.toArray();localStorage.setItem(storeKey,JSON.stringify(items));if(window.TimeSphereCloud)window.TimeSphereCloud.save(items);};
const labHistoryKey='timesphere-lab-history-v1';
let labHistory=JSON.parse(localStorage.getItem(labHistoryKey)||'[]');
function logLab(message){labHistory.unshift({message,at:new Date().toLocaleString()});labHistory=labHistory.slice(0,20);localStorage.setItem(labHistoryKey,JSON.stringify(labHistory));}
const fmtDate=d=>new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
const typeIcon=t=>({event:'▦',reminder:'◷',memory:'✧',meeting:'◉',task:'✓'}[t]||'▦');
const escape=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2600);}
function openModal(type='event',item=null){
 $('#event-form').reset();$('#item-id').value=item?.id||'';$('#item-title').value=item?.title||'';
 $('#item-type').value=item?.type||type;$('#item-category').value=item?.category||'Personal';
 $('#item-date').value=item?.date||today();$('#item-time').value=item?.time||'09:00';$('#item-end').value=item?.end||'';
 $('#item-repeat').value=item?.repeat||'none';$('#item-location').value=item?.location||'';
 $('#item-people').value=item?.people||'';$('#item-notes').value=item?.notes||'';
 $('#item-notify').checked=item?.notify!==false;$('#modal-title').textContent=item?'Edit entry':`Create ${type}`;
 $('#delete-item').hidden=!item;$('#modal-backdrop').classList.add('open');$('#item-title').focus();
}
function closeModal(){$('#modal-backdrop').classList.remove('open');}
function saveForm(e){
 e.preventDefault();const id=$('#item-id').value||('TS-'+Date.now().toString(36).toUpperCase());
 const data={id,title:$('#item-title').value.trim(),type:$('#item-type').value,category:$('#item-category').value,date:$('#item-date').value,time:$('#item-time').value,end:$('#item-end').value,repeat:$('#item-repeat').value,location:$('#item-location').value.trim(),people:$('#item-people').value.trim(),notes:$('#item-notes').value.trim(),notify:$('#item-notify').checked,createdAt:new Date().toISOString()};
 if(!data.title||!data.date)return;
 if(list.findById(id))list.update(id,data);else list.append(data);
 list.rebuildSorted(list.toArray());save();logLab(`Saved/updated: ${data.title}`);closeModal();render();toast('Saved to your TimeSphere.');
}
function deleteCurrent(){const id=$('#item-id').value;if(id&&confirm('Delete this entry?')){list.remove(id);save();logLab(`Deleted entry: ${id}`);closeModal();render();toast('Entry deleted.');}}
function card(item){return `<article class="record"><div class="record-mark">${typeIcon(item.type)}</div><div class="record-main"><b>${escape(item.title)}</b><p>${fmtDate(item.date)} · ${escape(item.time||'All day')} · ${escape(item.category)}${item.location?' · '+escape(item.location):''}</p>${item.notes?`<p>${escape(item.notes)}</p>`:''}</div><span class="tag">${escape(item.type)}</span><div class="record-actions"><button data-edit="${item.id}">Edit</button></div></article>`;}
function stat(label,num,foot,icon){return `<div class="stat-card"><div class="stat-top">${label}<span class="stat-icon">${icon}</span></div><div class="stat-number">${num}</div><div class="stat-foot">${foot}</div></div>`;}
function renderDashboard(){
 const all=list.toArray(), future=all.filter(x=>x.date>=today()), todays=all.filter(x=>x.date===today()), mem=all.filter(x=>x.type==='memory');
 $('#stats').innerHTML=stat("Today's plans",todays.length,'On your schedule','▦')+stat('Upcoming entries',future.length,'Ahead on your timeline','◷')+stat('Memories saved',mem.length,'Moments worth keeping','✧')+stat('Meetings',future.filter(x=>x.type==='meeting').length,'Coming up','◉');
 $('#agenda-list').innerHTML=future.slice(0,5).map(x=>`<div class="agenda-item"><div class="agenda-time">${escape(x.time||'Anytime')}</div><div class="agenda-line"></div><div><div class="agenda-title">${escape(x.title)}</div><div class="agenda-meta">${fmtDate(x.date)} · ${escape(x.category)}</div></div><span class="tag">${escape(x.type)}</span></div>`).join('')||'<div class="empty">Nothing planned yet. Add something that matters to you.</div>';
 renderMini();
}
function renderMini(){
 const y=miniMonth.getFullYear(),m=miniMonth.getMonth(),first=new Date(y,m,1),start=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate();
 $('#mini-month').textContent=first.toLocaleDateString(undefined,{month:'long',year:'numeric'});
 let html=['M','T','W','T','F','S','S'].map(x=>`<span>${x}</span>`).join('');
 for(let i=0;i<42;i++){let d=i-start+1;if(d<1||d>days){html+='<span></span>';continue;}let date=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`,has=items.some(x=>x.date===date),cl=(date===today()?'today ':'')+(has?'has-event':'');html+=`<button class="mini-day ${cl}" data-date="${date}">${d}</button>`;}
 $('#mini-grid').innerHTML=html;
}
function heading(title,sub,action=true){return `<div class="view-heading"><div><div class="eyebrow">${sub}</div><h1>${title}</h1></div>${action?'<button class="primary-btn" id="view-add">＋ Add new</button>':''}</div>`;}
function renderCalendar(){
 let y=month.getFullYear(),m=month.getMonth(),first=new Date(y,m,1),start=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate();
 let html=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<div class="cal-head">${d}</div>`).join('');
 for(let i=0;i<42;i++){let d=i-start+1;if(d<1||d>days){html+='<div class="calendar-cell muted-cell"></div>';continue;}let date=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`,dayItems=items.filter(x=>x.date===date);html+=`<div class="calendar-cell ${date===today()?'today-cell':''}"><span class="daynum">${d}</span>${dayItems.slice(0,3).map(x=>`<button class="cal-event" data-edit="${x.id}">${escape(x.time||'')} ${escape(x.title)}</button>`).join('')}${dayItems.length>3?`<small>+${dayItems.length-3} more</small>`:''}</div>`;}
 $('#content').innerHTML=`${heading('Your calendar','MAKE SPACE FOR WHAT MATTERS',false)}<div class="panel"><div class="panel-head"><div class="calendar-toolbar"><button class="secondary-btn" id="month-prev">‹</button><h2>${first.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h2><button class="secondary-btn" id="month-next">›</button></div><button class="secondary-btn" id="month-today">Today</button></div><div class="calendar-grid">${html}</div></div>`;
 $('#month-prev').onclick=()=>{month.setMonth(month.getMonth()-1);renderCalendar()};$('#month-next').onclick=()=>{month.setMonth(month.getMonth()+1);renderCalendar()};$('#month-today').onclick=()=>{month=new Date();renderCalendar()};
}
function renderList(type,title,sub){let arr=items.filter(x=>type==='all'||x.type===type);$('#content').innerHTML=heading(title,sub)+`<div class="view-list">${arr.length?arr.map(card).join(''):'<div class="panel empty">Nothing here yet. Create your first entry to get started.</div>'}</div>`;$('#view-add').onclick=()=>openModal(type==='all'?'event':type);}
function renderTimetable(){
 let days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];let arr=items.filter(x=>x.repeat==='weekly'||x.type==='task');
 $('#content').innerHTML=heading('Your timetable','BUILD A RHYTHM THAT WORKS')+`<div class="panel"><p class="muted">Weekly routines and recurring plans appear here. Set Repeat to Weekly when creating an entry.</p>${arr.length?arr.map(card).join(''):'<div class="empty">No recurring routines yet. Add a plan and set it to repeat weekly.</div>'}</div>`;
 $('#view-add').onclick=()=>openModal('task');
}

function renderProfile(){
 const user=window.TimeSphereProfile?.get;
 if(!user){$('#content').innerHTML='<div class="empty">Profile tools are unavailable. Refresh and try again.</div>';return;}
 user().then(account=>{
  const p=account.user_metadata||{};
  const safe=v=>escape(v||'');
  $('#content').innerHTML=`<div class="view-heading"><div><div class="eyebrow">YOUR PERSONAL SPACE</div><h1>My Profile</h1><p class="muted">Manage the information connected to your TimeSphere account.</p></div><span class="tag">PRIVATE PROFILE</span></div>
  <section class="panel profile-panel"><div class="profile-intro"><div class="profile-large-avatar">${safe((p.full_name||account.email||'T').charAt(0).toUpperCase())}</div><div><h2>${safe(p.full_name||'Your profile')}</h2><p class="muted">${safe(account.email)}</p></div></div>
  <form id="profile-form" class="profile-form"><div class="profile-section-title">Basic information</div><div class="profile-fields">
  <label>Full name<input name="full_name" required maxlength="80" value="${safe(p.full_name)}"></label>
  <label>Age<input name="age" type="number" min="13" max="120" value="${safe(p.age?String(p.age):'')}" placeholder="Your age"></label>
  <label>Country<input name="country" maxlength="80" value="${safe(p.country)}" placeholder="Your country"></label>
  <label>Phone number<input name="phone" type="tel" maxlength="30" value="${safe(p.phone)}" placeholder="Optional"></label>
  <label>Occupation / role<select name="occupation"><option value="">Choose one</option>${['Student','Working professional','Business owner','Freelancer','Other'].map(x=>`<option ${p.occupation===x?'selected':''}>${x}</option>`).join('')}</select></label>
  <label>Time zone<input name="timezone" maxlength="80" value="${safe(p.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone)}" placeholder="Your time zone"></label>
  <label class="profile-wide">Interests<input name="interests" maxlength="180" value="${safe(p.interests)}" placeholder="e.g. learning, fitness, reading"></label>
  <label class="profile-wide">About me<textarea name="bio" rows="4" maxlength="500" placeholder="A little about yourself...">${safe(p.bio)}</textarea></label>
  </div><div class="profile-section-title">Account information</div><div class="profile-account-info"><div><small>Email address</small><b>${safe(account.email)}</b></div><div><small>Account created</small><b>${account.created_at?new Date(account.created_at).toLocaleDateString(): '—'}</b></div></div>
  <div class="profile-actions"><p id="profile-status" class="muted" role="status">Only you can access your personal profile.</p><button class="primary-btn" type="submit">Save profile</button></div></form>
  <div class="profile-security"><div class="profile-section-title">Password & security</div><p class="muted">Choose a new password for your TimeSphere account.</p>
   <form id="change-password-form" class="change-password-form">
    <label>New password<div class="password-field"><input name="new_password" type="password" minlength="6" autocomplete="new-password" required placeholder="At least 6 characters"><button type="button" class="password-toggle" data-profile-password-toggle>Show</button></div></label>
    <label>Confirm new password<div class="password-field"><input name="confirm_password" type="password" minlength="6" autocomplete="new-password" required placeholder="Enter it again"><button type="button" class="password-toggle" data-profile-password-toggle>Show</button></div></label>
    <div class="profile-actions"><p id="password-status" class="muted" role="status">Use a password you don't use elsewhere.</p><button class="primary-btn" type="submit">Update password</button></div>
   </form>
  </div></section>`;
  document.querySelectorAll('[data-profile-password-toggle]').forEach(button=>button.addEventListener('click',()=>{
   const input=button.parentElement.querySelector('input'),show=input.type==='password';
   input.type=show?'text':'password';button.textContent=show?'Hide':'Show';
   button.setAttribute('aria-label',show?'Hide password':'Show password');
  }));
  $('#change-password-form').addEventListener('submit',async e=>{
   e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]'),status=$('#password-status');
   const next=form.elements.new_password.value,confirm=form.elements.confirm_password.value;
   if(next.length<6){status.textContent='Your password must contain at least 6 characters.';return;}
   if(next!==confirm){status.textContent='The passwords do not match. Please check both fields.';return;}
   btn.disabled=true;btn.textContent='Updating…';status.textContent='Updating your password securely…';
   try{await window.TimeSphereProfile.changePassword(next);form.reset();form.querySelectorAll('input').forEach(input=>input.type='password');form.querySelectorAll('[data-profile-password-toggle]').forEach(button=>button.textContent='Show');status.textContent='Your password has been updated successfully.';toast('Your password has been updated.');}
   catch(err){status.textContent=err.message||'Could not update your password. Please try again.';}
   finally{btn.disabled=false;btn.textContent='Update password';}
  });
  $('#profile-form').addEventListener('submit',async e=>{
   e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button[type="submit"]'),status=$('#profile-status');
   const fd=new FormData(form),ageRaw=String(fd.get('age')||'').trim();
   if(ageRaw && (!Number.isInteger(Number(ageRaw))||Number(ageRaw)<13||Number(ageRaw)>120)){status.textContent='Please enter a valid age between 13 and 120.';return;}
   const data={full_name:String(fd.get('full_name')).trim(),age:ageRaw?Number(ageRaw):null,country:String(fd.get('country')).trim(),phone:String(fd.get('phone')).trim(),occupation:String(fd.get('occupation')),timezone:String(fd.get('timezone')).trim(),interests:String(fd.get('interests')).trim(),bio:String(fd.get('bio')).trim()};
   btn.disabled=true;btn.textContent='Saving…';status.textContent='Saving your profile…';
   try{await window.TimeSphereProfile.save(data);status.textContent='Profile saved successfully.';toast('Your profile has been updated.');}
   catch(err){status.textContent=err.message||'Could not save your profile.';}
   finally{btn.disabled=false;btn.textContent='Save profile';}
  });
 }).catch(err=>{$('#content').innerHTML='<div class="empty">Could not load your profile: '+escape(err.message)+'</div>';});
}

function render(){
 $('#page-name').textContent=({dashboard:'Overview',calendar:'Calendar',reminders:'Reminders',memories:'Memory vault',meetings:'Meetings',timetable:'Timetable',lab:'TimeSphere Lab',profile:'My Profile'}[view]);
 if(view==='dashboard'){ $('#content').innerHTML=`<div class="welcome-row"><div><div class="eyebrow" id="date-greeting">YOUR DAY, WELL SPENT</div><h1>${new Date().getHours()<12?'Good morning':new Date().getHours()<18?'Good afternoon':'Good evening'}. <span>Let's make it count.</span></h1><p class="muted">A little structure creates room for a lot of life.</p></div><button class="secondary-btn" id="jump-today">Today ↗</button></div><div class="stats-grid" id="stats"></div><div class="dashboard-grid"><section class="panel agenda-panel"><div class="panel-head"><div><div class="eyebrow">YOUR TIMELINE</div><h2>Coming up</h2></div><button class="text-btn" data-goto="calendar">Full calendar ↗</button></div><div id="agenda-list" class="agenda-list"></div></section><section class="panel mini-calendar"><div class="panel-head"><div><div class="eyebrow">AT A GLANCE</div><h2 id="mini-month"></h2></div><div class="arrows"><button id="mini-prev">‹</button><button id="mini-next">›</button></div></div><div id="mini-grid" class="mini-grid"></div><div class="legend"><span><i></i> Events</span></div></section></div><section class="panel quick-panel"><div class="panel-head"><div><div class="eyebrow">MAKE IT HAPPEN</div><h2>Quick create</h2></div></div><div class="quick-actions"><button class="quick-card" data-create="event"><span class="quick-icon purple">＋</span><b>Plan an event</b><small>Make room for what matters</small></button><button class="quick-card" data-create="reminder"><span class="quick-icon orange">◷</span><b>Set a reminder</b><small>Keep important things close</small></button><button class="quick-card" data-create="memory"><span class="quick-icon green">✧</span><b>Save a memory</b><small>Keep a moment forever</small></button><button class="quick-card" data-create="meeting"><span class="quick-icon blue">◉</span><b>Schedule a meeting</b><small>Bring people together</small></button></div></section>`;renderDashboard();
 $('#mini-prev').onclick=()=>{miniMonth.setMonth(miniMonth.getMonth()-1);renderMini()};$('#mini-next').onclick=()=>{miniMonth.setMonth(miniMonth.getMonth()+1);renderMini()};$('#jump-today').onclick=()=>{miniMonth=new Date();renderMini()};}
 else if(view==='calendar')renderCalendar();
 else if(view==='reminders')renderList('reminder','Reminders','DON’T LET IMPORTANT THINGS SLIP');
 else if(view==='memories')renderList('memory','Memory vault','KEEP THE MOMENTS THAT MAKE YOU');
 else if(view==='meetings')renderList('meeting','Meetings','MAKE EVERY CONVERSATION COUNT');
 else if(view==='timetable')renderTimetable();
 else if(view==='lab')renderLab();
 else if(view==='profile')renderProfile();
 $('#reminder-count').textContent=items.filter(x=>x.type==='reminder'&&x.date>=today()).length;
}
function renderLab(){
 if(traversalTimer){clearInterval(traversalTimer);traversalTimer=null;}
 let nodes=[],cur=list.head;while(cur){nodes.push(cur);cur=cur.next;}
 const nodeMarkup=nodes.map((node,i)=>`<article class="lab-node ${node.event.id===activeNodeId?'is-active':''}" data-node="${escape(node.event.id)}"><div class="lab-node-top"><span class="node-index">NODE ${String(i+1).padStart(2,'0')}</span><span class="tag">${escape(node.event.type||'event')}</span></div><b>${escape(node.event.title)}</b><small>${escape(node.event.date)} · ${escape(node.event.time||'All day')}</small><div class="pointer-row"><span><b>PREV</b><code>${node.prev?escape(node.prev.event.id):'NULL'}</code></span><span><b>NEXT</b><code>${node.next?escape(node.next.event.id):'NULL'}</code></span></div><div class="node-actions"><button data-lab-update="${escape(node.event.id)}">Update</button><button data-lab-delete="${escape(node.event.id)}">Delete</button></div></article>${i<nodes.length-1?'<div class="node-link">⇄</div>':''}`).join('');
 $('#content').innerHTML=`<div class="view-heading"><div><div class="eyebrow">DATA STRUCTURE WORKBENCH</div><h1>TimeSphere Lab</h1><p class="muted">Inspect the actual doubly linked list powering your events.</p></div><span class="tag">LIVE DATA</span></div>
 <div class="lab-stats"><div class="stat-card"><div class="stat-top">Total nodes</div><div class="stat-number">${list.size}</div></div><div class="stat-card"><div class="stat-top">HEAD</div><div class="stat-number lab-pointer">${list.head?'1':'NULL'}</div><div class="stat-foot">${list.head?escape(list.head.event.title):'List is empty'}</div></div><div class="stat-card"><div class="stat-top">TAIL</div><div class="stat-number lab-pointer">${list.tail?String(list.size):'NULL'}</div><div class="stat-foot">${list.tail?escape(list.tail.event.title):'List is empty'}</div></div></div>
 <section class="panel lab-tools"><div class="panel-head"><div><div class="eyebrow">OPERATIONS</div><h2>Insert a new node</h2></div></div><form id="lab-insert" class="lab-insert"><input id="lab-title" required maxlength="90" placeholder="Node / event title"><input id="lab-date" type="date" required value="${today()}"><button class="primary-btn" type="submit">＋ Insert node</button></form><div class="lab-search"><input id="lab-search" placeholder="Search nodes by title or ID..."><span id="lab-search-result">${list.size} node(s) in the list</span></div><div class="traversal-actions"><button class="secondary-btn" id="traverse-forward">▶ Traverse forward</button><button class="secondary-btn" id="traverse-backward">◀ Traverse backward</button><button class="secondary-btn" id="reset-traversal">Reset highlight</button></div></section>
 <section class="panel"><div class="panel-head"><div><div class="eyebrow">POINTER MAP</div><h2>HEAD → TAIL</h2></div><span class="tag">PREV / NEXT</span></div><div class="list-boundary"><span>HEAD</span><span>TAIL</span></div><div id="lab-nodes" class="lab-nodes">${nodeMarkup||'<div class="empty">Your linked list is empty. Insert a node above or create an event in TimeSphere.</div>'}</div></section>
 <section class="panel"><div class="panel-head"><div><div class="eyebrow">RECENT ACTIVITY</div><h2>Operation history</h2></div></div><div class="lab-history">${labHistory.length?labHistory.map(x=>`<div class="history-row"><span>${escape(x.message)}</span><small>${escape(x.at)}</small></div>`).join(''):'<div class="empty">Your operations will appear here.</div>'}</div></section>`;
 $('#lab-insert').onsubmit=e=>{e.preventDefault();const title=$('#lab-title').value.trim(),date=$('#lab-date').value;if(!title||!date)return;const event={id:'TS-'+Date.now().toString(36).toUpperCase(),title,type:'event',category:'Personal',date,time:'09:00',end:'',repeat:'none',location:'',people:'',notes:'',notify:false,createdAt:new Date().toISOString()};list.append(event);list.rebuildSorted(list.toArray());save();logLab(`Inserted node: ${title}`);activeNodeId=event.id;renderLab();toast('Node inserted into the live list.');};
 $('#lab-search').oninput=()=>{const q=$('#lab-search').value.toLowerCase().trim();let matches=nodes.filter(n=>n.event.title.toLowerCase().includes(q)||n.event.id.toLowerCase().includes(q));document.querySelectorAll('.lab-node').forEach(el=>el.classList.toggle('is-match',!!q&&matches.some(n=>n.event.id===el.dataset.node)));$('#lab-search-result').textContent=q?`${matches.length} matching node(s)`:`${list.size} node(s) in the list`;};
 $('#lab-search').onchange=()=>{const q=$('#lab-search').value.trim();if(q){const count=nodes.filter(n=>n.event.title.toLowerCase().includes(q.toLowerCase())||n.event.id.toLowerCase().includes(q.toLowerCase())).length;logLab(`Searched for: ${q} (${count} match(es))`);}};
 $('#traverse-forward').onclick=()=>startTraversal('forward');$('#traverse-backward').onclick=()=>startTraversal('backward');$('#reset-traversal').onclick=()=>{if(traversalTimer)clearInterval(traversalTimer);traversalTimer=null;activeNodeId=null;renderLab();};
}
function startTraversal(direction){if(traversalTimer)clearInterval(traversalTimer);const order=list.toArray(direction);if(!order.length){toast('The linked list is empty.');return;}let i=0;const step=()=>{activeNodeId=order[i].id;document.querySelectorAll('.lab-node').forEach(el=>el.classList.toggle('is-active',el.dataset.node===activeNodeId));i++;if(i>=order.length){clearInterval(traversalTimer);traversalTimer=null;logLab(`Completed ${direction} traversal (${order.length} node(s))`);const history=$('.lab-history');if(history)history.innerHTML=labHistory.map(x=>`<div class="history-row"><span>${escape(x.message)}</span><small>${escape(x.at)}</small></div>`).join('');}};step();traversalTimer=setInterval(step,650);}
function navigate(v){view=v;document.querySelectorAll('.nav-item[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===v));render();$('#sidebar').classList.remove('open');}
document.addEventListener('click',e=>{
 const nav=e.target.closest('[data-view]');if(nav)navigate(nav.dataset.view);
 const create=e.target.closest('[data-create]');if(create)openModal(create.dataset.create);
 const edit=e.target.closest('[data-edit]');if(edit){let item=list.findById(edit.dataset.edit);if(item)openModal(item.event.type,item.event);}
 const goto=e.target.closest('[data-goto]');if(goto)navigate(goto.dataset.goto);
 const labDelete=e.target.closest('[data-lab-delete]');if(labDelete){const id=labDelete.dataset.labDelete,node=list.findById(id);if(node&&confirm(`Delete '${node.event.title}' from the linked list?`)){list.remove(id);save();logLab(`Deleted node: ${node.event.title}`);activeNodeId=null;renderLab();toast('Node deleted.');}}
 const labUpdate=e.target.closest('[data-lab-update]');if(labUpdate){const id=labUpdate.dataset.labUpdate,node=list.findById(id);if(node){const title=prompt('Enter the updated title:',node.event.title);if(title&&title.trim()){list.update(id,{title:title.trim()});save();logLab(`Updated node: ${title.trim()}`);renderLab();toast('Node updated.');}}}
 const date=e.target.closest('[data-date]');if(date){$('#item-date').value=date.dataset.date;openModal('event');$('#item-date').value=date.dataset.date;}
});
$('#new-event').onclick=()=>openModal('event');$('#close-modal').onclick=closeModal;$('#cancel-modal').onclick=closeModal;$('#event-form').onsubmit=saveForm;$('#delete-item').onclick=deleteCurrent;$('#modal-backdrop').onclick=e=>{if(e.target.id==='modal-backdrop')closeModal();};
function setAppearance(theme){document.documentElement.dataset.theme=theme;localStorage.setItem('timesphere-theme',theme);const icon=theme==='dark'?'☀':'☾',label=theme==='dark'?'Switch to light':'Switch to dark';if($('#theme-icon'))$('#theme-icon').textContent=icon;if($('#theme-toggle'))$('#theme-toggle').lastChild.textContent=' '+label;if($('#auth-theme-icon'))$('#auth-theme-icon').textContent=icon;if($('#auth-theme-label'))$('#auth-theme-label').textContent=theme==='dark'?'Light appearance':'Dark appearance';}
$('#theme-toggle').onclick=()=>setAppearance(document.documentElement.dataset.theme==='dark'?'light':'dark');
$('#auth-theme-toggle').onclick=()=>setAppearance(document.documentElement.dataset.theme==='dark'?'light':'dark');
$('#menu-btn').onclick=()=>$('#sidebar').classList.toggle('open');
$('#notify-btn').onclick=async()=>{if(!('Notification'in window)){toast('Notifications are not supported in this browser.');return;}if(!('serviceWorker'in navigator)){toast('This browser cannot run TimeSphere notifications.');return;}try{const p=await Notification.requestPermission();if(p!=='granted'){toast(p==='denied'?'Notifications are blocked in your browser settings.':'Notification permission was not granted.');return;}notificationRegistration=await navigator.serviceWorker.ready;await notificationRegistration.showNotification('TimeSphere notifications enabled',{body:'You will receive reminders while TimeSphere can check your schedule.'});toast('Notifications enabled.');checkReminders();}catch(error){console.error('TimeSphere notification setup failed:',error);toast('Could not enable notifications. Check browser permissions and try again.');}};
document.querySelectorAll('[data-create]').forEach(b=>b.addEventListener('click',()=>openModal(b.dataset.create)));
const savedTheme=localStorage.getItem('timesphere-theme')||'dark';setAppearance(savedTheme);
$('#today-chip').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
async function checkReminders(){if(reminderCheckRunning||!('Notification'in window)||Notification.permission!=='granted')return;reminderCheckRunning=true;try{if(!notificationRegistration&&'serviceWorker'in navigator)notificationRegistration=await navigator.serviceWorker.ready;if(!notificationRegistration)return;const now=new Date();for(const item of items){if(!item.notify||!item.date||!item.time)continue;const at=new Date(`${item.date}T${item.time}`);const age=now.getTime()-at.getTime();const key=`ts-notified-${item.id}-${item.date}`;if(age>=0&&age<=5*60*1000&&!localStorage.getItem(key)){await notificationRegistration.showNotification('TimeSphere reminder',{body:item.title,tag:key,data:{url:'./'}});localStorage.setItem(key,'1');}}}catch(error){console.error('TimeSphere reminder check failed:',error);}finally{reminderCheckRunning=false;}}
remindersTimer=setInterval(checkReminders,15000);if('serviceWorker'in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').then(reg=>{notificationRegistration=reg;checkReminders();}).catch(error=>console.error('TimeSphere service worker registration failed:',error)));document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkReminders();});window.addEventListener('focus',checkReminders);}
render();
})();