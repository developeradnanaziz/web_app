const S={user:null,token:localStorage.getItem('tf_token'),projects:[],currentProject:null,tasks:[],members:[],dashboard:null};
const ic=(id,cls='icon')=>`<svg class="${cls}"><use href="#i-${id}"/></svg>`;
function setTheme(t){document.documentElement.setAttribute('data-theme',t);localStorage.setItem('tf_theme',t)}
function toggleTheme(){const c=document.documentElement.getAttribute('data-theme');setTheme(c==='dark'?'light':'dark')}
(function(){const t=localStorage.getItem('tf_theme')||'light';setTheme(t)})();

async function api(ep,o={}){
  const h={'Content-Type':'application/json'};
  if(S.token)h['Authorization']=`Bearer ${S.token}`;
  const r=await fetch(`/api${ep}`,{...o,headers:{...h,...o.headers}});
  const d=await r.json();if(!r.ok)throw new Error(d.error||'Error');return d;
}
function notify(msg,type='success'){
  const c=document.getElementById('notification-container'),el=document.createElement('div');
  el.className=`notification notification-${type}`;
  el.innerHTML=`<span class="notif-dot"></span>${esc(msg)}`;
  c.appendChild(el);setTimeout(()=>{el.style.opacity='0';setTimeout(()=>el.remove(),300)},3500);
}
function showModal(html){
  document.getElementById('modal-content').innerHTML=html;
  document.getElementById('modal-overlay').classList.remove('hidden');
}
function hideModal(){document.getElementById('modal-overlay').classList.add('hidden')}
function setAuth(t,u){S.token=t;S.user=u;localStorage.setItem('tf_token',t);localStorage.setItem('tf_user',JSON.stringify(u))}
function logout(){S.token=null;S.user=null;localStorage.removeItem('tf_token');localStorage.removeItem('tf_user');navigate('login')}
async function checkAuth(){
  if(!S.token)return false;
  try{const d=await api('/auth/me');S.user=d.user;localStorage.setItem('tf_user',JSON.stringify(d.user));return true}
  catch{logout();return false}
}
function navigate(p){window.location.hash='#/'+p}
function getRoute(){const h=window.location.hash.slice(2)||'';const p=h.split('/');return{path:p[0]||'login',id:p[1]}}
window.addEventListener('hashchange',handleRoute);
async function handleRoute(){
  const r=getRoute();
  if(r.path==='login'||r.path==='register'){renderAuth(r.path);return}
  if(!S.token){navigate('login');return}
  if(!S.user){if(!await checkAuth())return}
  switch(r.path){
    case'dashboard':await renderDashboard();break;
    case'projects':r.id?await renderProjectDetail(r.id):await renderProjects();break;
    default:navigate('dashboard');
  }
}
function $(id){return document.getElementById(id)}
function esc(s){if(!s)return'';const d=document.createElement('div');d.textContent=s;return d.innerHTML}
function fmtDate(d){if(!d)return'';return new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric'})}
function initials(n){return n.split(' ').map(x=>x[0]).join('').toUpperCase().slice(0,2)}
function avatarHTML(name,color,cls='avatar'){return`<div class="${cls}" style="background:${color||'#6366f1'}">${initials(name)}</div>`}
function skeletonCards(n){return Array(n).fill('<div class="skeleton skeleton-card"></div>').join('')}

function shell(content,nav=''){
  const u=S.user,theme=document.documentElement.getAttribute('data-theme')||'light';
  return`<div class="app-layout">
  <aside class="sidebar" id="sidebar">
    <div class="sidebar-header"><div class="logo-mark">T</div><h2>TaskFlow</h2></div>
    <nav class="sidebar-nav">
      <div class="nav-label">Menu</div>
      <div class="nav-item ${nav==='dashboard'?'active':''}" onclick="navigate('dashboard')">${ic('layout')}Dashboard</div>
      <div class="nav-item ${nav==='projects'?'active':''}" onclick="navigate('projects')">${ic('folder')}Projects</div>
    </nav>
    <div class="sidebar-footer">
      <div class="user-info">
        ${avatarHTML(u.name,u.avatar_color)}
        <div class="user-details"><div class="user-name">${esc(u.name)}</div><div class="user-email">${esc(u.email)}</div></div>
        <button class="btn-ghost" onclick="logout()" title="Log out">${ic('log-out','icon icon-sm')}</button>
      </div>
    </div>
  </aside>
  <main class="main-content">${content}</main></div>`
}
function topbar(title,subtitle,actions=''){
  const theme=document.documentElement.getAttribute('data-theme')||'light';
  return`<div class="topbar">
    <div class="topbar-left">
      <button class="topbar-btn mobile-menu-btn" onclick="$('sidebar').classList.toggle('open')">${ic('menu')}</button>
      <div><div class="topbar-title">${title}</div>${subtitle?`<div class="topbar-subtitle">${subtitle}</div>`:''}</div>
    </div>
    <div class="topbar-center"><div class="search-box">${ic('search','icon icon-sm')}<input placeholder="Search..." disabled></div></div>
    <div class="topbar-right">
      <button class="topbar-btn theme-toggle" onclick="toggleTheme()" title="Toggle theme">${ic(theme==='dark'?'sun':'moon','icon icon-sm')}</button>
      <button class="topbar-btn">${ic('bell','icon icon-sm')}</button>
      ${actions}
    </div>
  </div>`
}

/* ===== AUTH ===== */
function renderAuth(mode='login'){
  const isL=mode==='login';
  $('app').innerHTML=`<div class="auth-page"><div class="auth-card">
    <div class="auth-header"><div class="logo-mark">T</div><h1>Welcome to TaskFlow</h1><p>${isL?'Log in to your account':'Create a new account'}</p></div>
    <div class="auth-tabs">
      <button class="auth-tab ${isL?'active':''}" onclick="navigate('login')">Log In</button>
      <button class="auth-tab ${!isL?'active':''}" onclick="navigate('register')">Sign Up</button>
    </div>
    <form id="auth-form">
      ${!isL?'<div class="form-group"><label>Full Name</label><input class="form-control" id="auth-name" placeholder="John Doe" required></div>':''}
      <div class="form-group"><label>Email Address</label><input class="form-control" id="auth-email" type="email" placeholder="you@example.com" required></div>
      <div class="form-group"><label>Password</label><input class="form-control" id="auth-password" type="password" placeholder="Min 6 characters" minlength="6" required></div>
      <button type="submit" class="btn btn-primary btn-block" id="auth-btn">${isL?'Log In':'Create Account'}</button>
    </form></div></div>`;
  $('auth-form').onsubmit=async e=>{
    e.preventDefault();const btn=$('auth-btn');btn.disabled=true;btn.textContent='Please wait...';
    try{
      const b={email:$('auth-email').value,password:$('auth-password').value};
      if(!isL)b.name=$('auth-name').value;
      const d=await api(`/auth/${isL?'login':'register'}`,{method:'POST',body:JSON.stringify(b)});
      setAuth(d.token,d.user);notify(d.message);navigate('dashboard');
    }catch(err){notify(err.message,'error');btn.disabled=false;btn.textContent=isL?'Log In':'Create Account'}
  };
}

/* ===== DASHBOARD ===== */
async function renderDashboard(){
  $('app').innerHTML=shell(topbar('Dashboard','Overview of your work')+`<div class="page"><div class="stats-grid">${skeletonCards(4)}</div></div>`,'dashboard');
  try{
    const d=await api('/dashboard');S.dashboard=d;
    const total=d.totalTasks||1,pct=Math.round(d.doneCount/total*100);
    const todoH=d.totalTasks?Math.round(d.todoCount/total*100):0;
    const progH=d.totalTasks?Math.round(d.inProgressCount/total*100):0;
    const doneH=d.totalTasks?Math.round(d.doneCount/total*100):0;
    document.querySelector('.page').innerHTML=`
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-header"><div class="stat-icon-wrap blue">${ic('clipboard')}</div></div><div class="stat-value">${d.totalTasks}</div><div class="stat-label">Total Tasks</div></div>
        <div class="stat-card"><div class="stat-header"><div class="stat-icon-wrap green">${ic('check-square')}</div></div><div class="stat-value">${d.doneCount}</div><div class="stat-label">Completed</div></div>
        <div class="stat-card"><div class="stat-header"><div class="stat-icon-wrap yellow">${ic('activity')}</div></div><div class="stat-value">${d.inProgressCount}</div><div class="stat-label">In Progress</div></div>
        <div class="stat-card"><div class="stat-header"><div class="stat-icon-wrap red">${ic('bell')}</div></div><div class="stat-value">${d.overdueCount}</div><div class="stat-label">Overdue</div></div>
      </div>
      <div class="section"><div class="section-header"><span class="section-title">Completion</span><span style="font-size:.78rem;color:var(--text-m)">${pct}%</span></div>
        <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div></div>
      <div class="dashboard-grid">
        <div class="section"><div class="section-header"><span class="section-title">Task Distribution</span></div>
          <div class="card"><div class="mini-chart">
            <div class="mini-chart-bar" style="height:${Math.max(todoH,5)}%;background:var(--info)" title="To Do: ${d.todoCount}"></div>
            <div class="mini-chart-bar" style="height:${Math.max(progH,5)}%;background:var(--warning)" title="In Progress: ${d.inProgressCount}"></div>
            <div class="mini-chart-bar" style="height:${Math.max(doneH,5)}%;background:var(--success)" title="Done: ${d.doneCount}"></div>
          </div>
          <div style="display:flex;gap:1rem;font-size:.72rem;color:var(--text-m);margin-top:.25rem">
            <span><span class="status-dot status-todo" style="display:inline-block"></span> To Do ${d.todoCount}</span>
            <span><span class="status-dot status-inprogress" style="display:inline-block"></span> Progress ${d.inProgressCount}</span>
            <span><span class="status-dot status-done" style="display:inline-block"></span> Done ${d.doneCount}</span>
          </div></div></div>
        <div class="section"><div class="section-header"><span class="section-title">Team</span></div>
          <div class="card">${d.tasksPerUser.length?d.tasksPerUser.map(u=>`<div class="user-stat-row">
            ${avatarHTML(u.name,u.avatar_color,'avatar avatar-sm')}
            <div class="user-stat-info"><div class="user-stat-name">${esc(u.name)}</div><div class="user-stat-meta">${u.task_count} tasks · ${u.done_count} done</div></div>
          </div>`).join(''):'<div class="empty-state"><p>No team data yet</p></div>'}</div></div>
      </div>
      <div class="section"><div class="section-header"><span class="section-title">Recent Tasks</span></div>
        <div class="card">${d.recentTasks.length?d.recentTasks.map(t=>`<div class="activity-item">
          <div class="activity-dot" style="background:${t.status==='Done'?'var(--success)':t.status==='In Progress'?'var(--warning)':'var(--info)'}"></div>
          <div class="activity-info"><div class="activity-title">${esc(t.title)}</div><div class="activity-sub">${esc(t.project_name)} · ${t.priority}</div></div>
          <span class="priority-badge priority-${t.priority.toLowerCase()}">${t.priority}</span>
        </div>`).join(''):'<div class="empty-state"><p>No tasks yet</p></div>'}</div></div>`;
  }catch(err){notify(err.message,'error')}
}

/* ===== PROJECTS ===== */
async function renderProjects(){
  $('app').innerHTML=shell(topbar('Projects','Your team projects',`<button class="btn btn-primary btn-sm" onclick="showCreateProject()">${ic('plus','icon icon-sm')}New Project</button>`)+
    `<div class="page"><div class="projects-grid">${skeletonCards(3)}</div></div>`,'projects');
  try{
    const d=await api('/projects');S.projects=d.projects;
    const el=document.querySelector('.projects-grid');
    if(!d.projects.length){el.innerHTML=`<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">📁</div><h3>No projects yet</h3><p>Create your first project to get started</p><button class="btn btn-primary" onclick="showCreateProject()">${ic('plus','icon icon-sm')}New Project</button></div>`;return}
    el.innerHTML=d.projects.map(p=>`<div class="project-card" onclick="navigate('projects/${p.id}')">
      <div class="project-card-header">
        <div class="project-card-icon" style="background:${p.color||'var(--accent)'}20;color:${p.color||'var(--accent)'}">${ic('folder')}</div>
        <span class="badge ${p.user_role==='Admin'?'badge-admin':'badge-member'}">${p.user_role}</span>
      </div>
      <div class="project-card-title">${esc(p.name)}</div>
      <div class="project-card-desc">${esc(p.description||'No description')}</div>
      <div class="project-card-footer"><div class="project-card-meta">
        <span>${ic('check-square','icon icon-sm')}${p.done_count}/${p.task_count}</span>
        <span>${ic('users','icon icon-sm')}${p.member_count}</span>
      </div>
      <div class="progress-bar" style="width:60px"><div class="progress-fill" style="width:${p.task_count?Math.round(p.done_count/p.task_count*100):0}%"></div></div>
      </div></div>`).join('');
  }catch(err){notify(err.message,'error')}
}
function showCreateProject(){
  showModal(`<div class="modal-header"><span class="modal-title">New Project</span><button class="modal-close" onclick="hideModal()">✕</button></div>
    <form id="cp-form"><div class="modal-body">
      <div class="form-group"><label>Project Name</label><input class="form-control" id="cp-name" placeholder="e.g. Website Redesign" required></div>
      <div class="form-group"><label>Description</label><textarea class="form-control" id="cp-desc" placeholder="What's this project about?"></textarea></div>
    </div><div class="modal-footer"><button type="button" class="btn btn-secondary" onclick="hideModal()">Cancel</button><button type="submit" class="btn btn-primary">Create Project</button></div></form>`);
  $('cp-form').onsubmit=async e=>{e.preventDefault();try{await api('/projects',{method:'POST',body:JSON.stringify({name:$('cp-name').value,description:$('cp-desc').value})});hideModal();notify('Project created!');await renderProjects()}catch(err){notify(err.message,'error')}};
}

/* ===== PROJECT DETAIL ===== */
async function renderProjectDetail(id){
  $('app').innerHTML=shell(topbar('Loading...','')+'<div class="page">'+skeletonCards(3)+'</div>','projects');
  try{
    const[pD,tD,mD]=await Promise.all([api(`/projects/${id}`),api(`/tasks/project/${id}`),api(`/projects/${id}/members`)]);
    S.currentProject=pD.project;S.tasks=tD.tasks;S.members=mD.members;
    const p=pD.project,isA=p.user_role==='Admin';
    const todo=S.tasks.filter(t=>t.status==='To Do'),prog=S.tasks.filter(t=>t.status==='In Progress'),done=S.tasks.filter(t=>t.status==='Done');
    const acts=isA?`<button class="btn btn-primary btn-sm" onclick="showCreateTask(${id})">${ic('plus','icon icon-sm')}Add Task</button>
      <button class="btn btn-secondary btn-sm" onclick="showManageMembers(${id})">${ic('users','icon icon-sm')}Members</button>
      <button class="btn btn-ghost btn-sm" onclick="confirmDeleteProject(${id})" style="color:var(--danger)">${ic('trash','icon icon-sm')}</button>`:'';
    const backBtn=`<button class="btn btn-ghost btn-sm" onclick="navigate('projects')">${ic('arrow-left','icon icon-sm')}Back</button>`;
    document.querySelector('.topbar').outerHTML=topbar(
      `<span style="display:inline-flex;align-items:center;gap:.5rem">${backBtn}${esc(p.name)}<span class="badge ${isA?'badge-admin':'badge-member'}">${p.user_role}</span></span>`,
      esc(p.description||''),acts);
    document.querySelector('.page').innerHTML=`<div class="kanban-board">
      ${kCol('To Do','status-todo',todo,isA,id)}
      ${kCol('In Progress','status-inprogress',prog,isA,id)}
      ${kCol('Done','status-done',done,isA,id)}
    </div>`;
  }catch(err){notify(err.message,'error');navigate('projects')}
}
function kCol(title,cls,tasks,isA,pid){
  return`<div class="kanban-column"><div class="kanban-header"><div class="kanban-title"><span class="status-dot ${cls}"></span>${title}</div><span class="kanban-count">${tasks.length}</span></div>
  <div class="kanban-tasks">${tasks.length?tasks.map(t=>tCard(t,isA,pid)).join(''):`<div class="empty-state" style="padding:.75rem"><p style="font-size:.78rem;margin:0">No tasks</p></div>`}</div></div>`;
}
function tCard(t,isA,pid){
  const ov=t.due_date&&new Date(t.due_date)<new Date()&&t.status!=='Done';
  return`<div class="task-card" onclick="showTaskDetail(${t.id},${isA},${pid})">
    <div class="task-card-top"><span class="task-card-title">${esc(t.title)}</span><span class="priority-dot ${t.priority.toLowerCase()}" title="${t.priority}"></span></div>
    <div class="task-card-bottom">
      ${t.due_date?`<span class="task-due ${ov?'overdue':''}">${ic('calendar','icon icon-sm')}${fmtDate(t.due_date)}</span>`:'<span></span>'}
      ${t.assigned_to_name?`<span class="task-assignee">${avatarHTML(t.assigned_to_name,t.assigned_to_color,'avatar avatar-xs')}${esc(t.assigned_to_name)}</span>`:''}
    </div></div>`;
}

/* ===== TASK MODALS ===== */
function showCreateTask(pid){
  const m=S.members;
  showModal(`<div class="modal-header"><span class="modal-title">New Task</span><button class="modal-close" onclick="hideModal()">✕</button></div>
    <form id="ct-form"><div class="modal-body">
      <div class="form-group"><label>Title</label><input class="form-control" id="ct-title" required placeholder="Task title"></div>
      <div class="form-group"><label>Description</label><textarea class="form-control" id="ct-desc" placeholder="Add details..."></textarea></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem">
        <div class="form-group"><label>Due Date</label><input class="form-control" id="ct-due" type="date"></div>
        <div class="form-group"><label>Priority</label><select class="form-control" id="ct-pri"><option value="Low">Low</option><option value="Medium" selected>Medium</option><option value="High">High</option></select></div>
      </div>
      <div class="form-group"><label>Assign To</label><select class="form-control" id="ct-assign"><option value="">Unassigned</option>${m.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></div>
    </div><div class="modal-footer"><button type="button" class="btn btn-secondary" onclick="hideModal()">Cancel</button><button type="submit" class="btn btn-primary">Create</button></div></form>`);
  $('ct-form').onsubmit=async e=>{e.preventDefault();try{
    await api('/tasks',{method:'POST',body:JSON.stringify({title:$('ct-title').value,description:$('ct-desc').value,due_date:$('ct-due').value||null,priority:$('ct-pri').value,project_id:pid,assigned_to:$('ct-assign').value?+$('ct-assign').value:null})});
    hideModal();notify('Task created!');await renderProjectDetail(pid)}catch(err){notify(err.message,'error')}};
}
function showTaskDetail(tid,isA,pid){
  const t=S.tasks.find(x=>x.id===tid);if(!t)return;
  const m=S.members,sts=['To Do','In Progress','Done'],canE=isA||t.assigned_to===S.user.id;
  showModal(`<div class="modal-header"><span class="modal-title">${isA?'Edit Task':'Task Details'}</span><button class="modal-close" onclick="hideModal()">✕</button></div>
    <form id="et-form"><div class="modal-body">
      <div class="form-group"><label>Title</label><input class="form-control" id="et-title" value="${esc(t.title)}" ${isA?'':'disabled'}></div>
      <div class="form-group"><label>Description</label><textarea class="form-control" id="et-desc" ${isA?'':'disabled'}>${esc(t.description||'')}</textarea></div>
      <div class="form-group"><label>Status</label><select class="form-control" id="et-status" ${canE?'':'disabled'}>${sts.map(s=>`<option value="${s}" ${t.status===s?'selected':''}>${s}</option>`).join('')}</select></div>
      ${isA?`<div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem">
        <div class="form-group"><label>Due Date</label><input class="form-control" id="et-due" type="date" value="${t.due_date?t.due_date.split('T')[0]:''}"></div>
        <div class="form-group"><label>Priority</label><select class="form-control" id="et-pri"><option value="Low" ${t.priority==='Low'?'selected':''}>Low</option><option value="Medium" ${t.priority==='Medium'?'selected':''}>Medium</option><option value="High" ${t.priority==='High'?'selected':''}>High</option></select></div></div>
        <div class="form-group"><label>Assign To</label><select class="form-control" id="et-assign"><option value="">Unassigned</option>${m.map(x=>`<option value="${x.id}" ${t.assigned_to===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div>`:''}
    </div><div class="modal-footer">
      ${isA?`<button type="button" class="btn btn-danger btn-sm" onclick="deleteTask(${t.id},${pid})">Delete</button>`:''}
      <button type="button" class="btn btn-secondary" onclick="hideModal()">Cancel</button>
      ${canE?'<button type="submit" class="btn btn-primary">Save Changes</button>':''}
    </div></form>`);
  $('et-form').onsubmit=async e=>{e.preventDefault();try{
    const b={status:$('et-status').value};
    if(isA){b.title=$('et-title').value;b.description=$('et-desc').value;b.due_date=$('et-due').value||null;b.priority=$('et-pri').value;b.assigned_to=$('et-assign').value?+$('et-assign').value:null}
    await api(`/tasks/${t.id}`,{method:'PUT',body:JSON.stringify(b)});hideModal();notify('Task updated!');await renderProjectDetail(pid)}catch(err){notify(err.message,'error')}};
}
async function deleteTask(tid,pid){if(!confirm('Delete this task?'))return;try{await api(`/tasks/${tid}`,{method:'DELETE'});hideModal();notify('Task deleted!');await renderProjectDetail(pid)}catch(err){notify(err.message,'error')}}

/* ===== MEMBERS ===== */
function showManageMembers(pid){
  const m=S.members;
  showModal(`<div class="modal-header"><span class="modal-title">Members</span><button class="modal-close" onclick="hideModal()">✕</button></div>
    <div class="modal-body">
      <div class="form-group"><label>Add Member by Email</label><div style="display:flex;gap:.4rem"><input class="form-control" id="mem-email" placeholder="user@example.com"><button class="btn btn-primary btn-sm" onclick="addMember(${pid})">Add</button></div></div>
      <div class="members-list">${m.map(x=>`<div class="member-item">
        <div class="member-info">${avatarHTML(x.name,x.avatar_color,'avatar avatar-sm')}<div><div class="member-name">${esc(x.name)} <span class="badge ${x.role==='Admin'?'badge-admin':'badge-member'}">${x.role}</span></div><div class="member-email">${esc(x.email)}</div></div></div>
        ${x.role!=='Admin'?`<button class="btn btn-danger btn-sm" onclick="removeMember(${pid},${x.id})">Remove</button>`:''}
      </div>`).join('')}</div></div>`);
}
async function addMember(pid){const e=$('mem-email').value;if(!e)return;try{await api(`/projects/${pid}/members`,{method:'POST',body:JSON.stringify({email:e})});notify('Member added!');hideModal();const d=await api(`/projects/${pid}/members`);S.members=d.members;showManageMembers(pid)}catch(err){notify(err.message,'error')}}
async function removeMember(pid,uid){if(!confirm('Remove this member?'))return;try{await api(`/projects/${pid}/members/${uid}`,{method:'DELETE'});notify('Member removed!');hideModal();const d=await api(`/projects/${pid}/members`);S.members=d.members;showManageMembers(pid)}catch(err){notify(err.message,'error')}}
function confirmDeleteProject(pid){if(!confirm('Delete this project permanently?'))return;api(`/projects/${pid}`,{method:'DELETE'}).then(()=>{notify('Project deleted!');navigate('projects')}).catch(err=>notify(err.message,'error'))}

/* ===== INIT ===== */
document.getElementById('modal-overlay').addEventListener('click',e=>{if(e.target.id==='modal-overlay')hideModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideModal()});
(async function init(){
  if(S.token){try{const u=localStorage.getItem('tf_user');if(u)S.user=JSON.parse(u)}catch{}
    const ok=await checkAuth();if(ok){const r=getRoute();if(r.path==='login'||r.path==='register'||!r.path)navigate('dashboard');else handleRoute()}
  }else{const r=getRoute();if(r.path!=='register')navigate('login');else handleRoute()}
  const ls=$('loading-screen');if(ls)ls.style.display='none';
})();
