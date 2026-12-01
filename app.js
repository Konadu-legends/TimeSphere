(()=>{
const $=s=>document.querySelector(s), today=()=>new Date().toISOString().slice(0,10);
const storeKey='timesphere-items-v1';
let list=new EventLinkedList(), view='dashboard', month=new Date(), miniMonth=new Date(), remindersTimer=null;
let items=JSON.parse(localStorage.getItem(storeKey)||'[]');
list.rebuildSorted(items);
const save=()=>{items=list.toArray();localStorage.setItem(storeKey,JSON.stringify(items));};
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
 list.rebuildSorted(list.toArray());save();closeModal();render();toast('Saved to your TimeSphere.');
}
function deleteCurrent(){const id=$('#item-id').value;if(id&&confirm('Delete this entry?')){list.remove(id);save();closeModal();render();toast('Entry deleted.');}}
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
function render(){
 $('#page-name').textContent=({dashboard:'Overview',calendar:'Calendar',reminders:'Reminders',memories:'Memory vault',meetings:'Meetings',timetable:'Timetable'}[view]);
 if(view==='dashboard'){ $('#content').innerHTML=`<div class="welcome-row"><div><div class="eyebrow" id="date-greeting">YOUR DAY, WELL SPENT</div><h1>${new Date().getHours()<12?'Good morning':new Date().getHours()<18?'Good afternoon':'Good evening'}. <span>Let's make it count.</span></h1><p class="muted">A little structure creates room for a lot of life.</p></div><button class="secondary-btn" id="jump-today">Today ↗</button></div><div class="stats-grid" id="stats"></div><div class="dashboard-grid"><section class="panel agenda-panel"><div class="panel-head"><div><div class="eyebrow">YOUR TIMELINE</div><h2>Coming up</h2></div><button class="text-btn" data-goto="calendar">Full calendar ↗</button></div><div id="agenda-list" class="agenda-list"></div></section><section class="panel mini-calendar"><div class="panel-head"><div><div class="eyebrow">AT A GLANCE</div><h2 id="mini-month"></h2></div><div class="arrows"><button id="mini-prev">‹</button><button id="mini-next">›</button></div></div><div id="mini-grid" class="mini-grid"></div><div class="legend"><span><i></i> Events</span></div></section></div><section class="panel quick-panel"><div class="panel-head"><div><div class="eyebrow">MAKE IT HAPPEN</div><h2>Quick create</h2></div></div><div class="quick-actions"><button class="quick-card" data-create="event"><span class="quick-icon purple">＋</span><b>Plan an event</b><small>Make room for what matters</small></button><button class="quick-card" data-create="reminder"><span class="quick-icon orange">◷</span><b>Set a reminder</b><small>Keep important things close</small></button><button class="quick-card" data-create="memory"><span class="quick-icon green">✧</span><b>Save a memory</b><small>Keep a moment forever</small></button><button class="quick-card" data-create="meeting"><span class="quick-icon blue">◉</span><b>Schedule a meeting</b><small>Bring people together</small></button></div></section>`;renderDashboard();
 $('#mini-prev').onclick=()=>{miniMonth.setMonth(miniMonth.getMonth()-1);renderMini()};$('#mini-next').onclick=()=>{miniMonth.setMonth(miniMonth.getMonth()+1);renderMini()};$('#jump-today').onclick=()=>{miniMonth=new Date();renderMini()};}
 else if(view==='calendar')renderCalendar();
 else if(view==='reminders')renderList('reminder','Reminders','DON’T LET IMPORTANT THINGS SLIP');
 else if(view==='memories')renderList('memory','Memory vault','KEEP THE MOMENTS THAT MAKE YOU');
 else if(view==='meetings')renderList('meeting','Meetings','MAKE EVERY CONVERSATION COUNT');
 else if(view==='timetable')renderTimetable();
 $('#reminder-count').textContent=items.filter(x=>x.type==='reminder'&&x.date>=today()).length;
}
function navigate(v){view=v;document.querySelectorAll('.nav-item[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===v));render();$('#sidebar').classList.remove('open');}
document.addEventListener('click',e=>{
 const nav=e.target.closest('[data-view]');if(nav)navigate(nav.dataset.view);
 const create=e.target.closest('[data-create]');if(create)openModal(create.dataset.create);
 const edit=e.target.closest('[data-edit]');if(edit){let item=list.findById(edit.dataset.edit);if(item)openModal(item.event.type,item.event);}
 const goto=e.target.closest('[data-goto]');if(goto)navigate(goto.dataset.goto);
 const date=e.target.closest('[data-date]');if(date){$('#item-date').value=date.dataset.date;openModal('event');$('#item-date').value=date.dataset.date;}
});
$('#new-event').onclick=()=>openModal('event');$('#close-modal').onclick=closeModal;$('#cancel-modal').onclick=closeModal;$('#event-form').onsubmit=saveForm;$('#delete-item').onclick=deleteCurrent;$('#modal-backdrop').onclick=e=>{if(e.target.id==='modal-backdrop')closeModal();};
$('#theme-toggle').onclick=()=>{let t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;localStorage.setItem('timesphere-theme',t);$('#theme-icon').textContent=t==='dark'?'☀':'☾';};
$('#menu-btn').onclick=()=>$('#sidebar').classList.toggle('open');
$('#notify-btn').onclick=async()=>{if(!('Notification'in window)){toast('Notifications are not supported in this browser.');return;}let p=await Notification.requestPermission();toast(p==='granted'?'Notifications enabled. Keep TimeSphere open for reminders.':'Notification permission was not granted.');};
document.querySelectorAll('[data-create]').forEach(b=>b.addEventListener('click',()=>openModal(b.dataset.create)));
const savedTheme=localStorage.getItem('timesphere-theme')||'light';document.documentElement.dataset.theme=savedTheme;$('#theme-icon').textContent=savedTheme==='dark'?'☀':'☾';
$('#today-chip').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
function checkReminders(){if(!('Notification'in window)||Notification.permission!=='granted')return;let now=new Date();items.filter(x=>x.notify&&x.date===today()&&x.time).forEach(x=>{let at=new Date(x.date+'T'+x.time);let key='ts-notified-'+x.id+'-'+x.date;if(Math.abs(now-at)<30000&&!sessionStorage.getItem(key)){new Notification('TimeSphere reminder',{body:x.title});sessionStorage.setItem(key,'1');}});}
remindersTimer=setInterval(checkReminders,15000);if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
render();
})();