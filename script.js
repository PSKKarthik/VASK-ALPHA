function showMessage(type, text){
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = text;
  document.body.appendChild(el);
  requestAnimationFrame(()=>{ el.classList.add('show'); });
  setTimeout(()=>{
    el.classList.remove('show');
    setTimeout(()=> el.remove(), 300);
  }, 2200);
}

function setError(inputId, message){
  const error = document.querySelector(`.error[data-for="${inputId}"]`);
  if(error) error.textContent = message || '';
}

function validateEmailGmail(value){
  return /^[a-zA-Z0-9._%+-]+@gmail\.com$/.test(value);
}

function validatePhone10(value){
  return /^\d{10}$/.test(value);
}

// Login handling (demo only)
const loginForm = document.getElementById('loginForm');
loginForm?.addEventListener('submit', (e)=>{
  e.preventDefault();
  const username = document.getElementById('login-username');
  const password = document.getElementById('login-password');
  setError('login-username', '');
  setError('login-password', '');

  let ok = true;
  if(!username.value.trim()) { setError('login-username', 'Username is required'); ok = false; }
  if(!password.value) { setError('login-password', 'Password is required'); ok = false; }

  if(!ok) return;
  try { localStorage.setItem('qgx_user', (username?.value || '').trim()); } catch {}
  showMessage('ok', 'Logged in (demo)');
  setTimeout(()=>{ window.location.href = 'dashboard.html'; }, 800);
});

// Registration handling (demo only)
const registerForm = document.getElementById('registerForm');
registerForm?.addEventListener('submit', (e)=>{
  e.preventDefault();
  const u = document.getElementById('reg-username');
  const p = document.getElementById('reg-password');
  const m = document.getElementById('reg-email');
  const ph = document.getElementById('reg-phone');
  setError('reg-username',''); setError('reg-password',''); setError('reg-email',''); setError('reg-phone','');
  let ok=true;
  if(!u.value.trim()){ setError('reg-username','Username required'); ok=false; }
  if(!p.value || p.value.length<6){ setError('reg-password','Min 6 chars'); ok=false; }
  if(!m.value || !validateEmailGmail(m.value)){ setError('reg-email','Valid Gmail required'); ok=false; }
  if(!ph.value || !validatePhone10(ph.value)){ setError('reg-phone','10-digit phone required'); ok=false; }
  if(!ok) return;
  showMessage('ok','Registered (demo)');
});

// Enter Code redirect logic
const enterCodeForm = document.getElementById('enterCodeForm');
enterCodeForm?.addEventListener('submit', (e)=>{
  e.preventDefault();
  const code = document.getElementById('code-input');
  setError('code-input','');
  if(!code.value || code.value.trim().length<4){ setError('code-input','Code must be at least 4 characters'); return; }
  const rawInput = code.value.trim();
  // Verify test exists before redirect - check both ID and name
  try{
    const db = JSON.parse(localStorage.getItem('qgx_tests')||'{}');
    let testId = rawInput;
    
    // First check if it's a direct ID match
    if(!db[testId] && !db[testId.toUpperCase()]){
      // Try to resolve as a test name
      const nameMap = JSON.parse(localStorage.getItem('qgx_test_names')||'{}');
      const resolvedId = nameMap[rawInput.toLowerCase()];
      if(resolvedId && db[resolvedId]){
        testId = resolvedId;
      } else {
        setError('code-input','Test not found'); 
        return;
      }
    }
    window.location.href = `test.html?id=${encodeURIComponent(testId)}`;
  }catch{ setError('code-input','Could not read tests'); return; }
});

// Auto-load test by URL param on Enter Code page
// Auto redirect from enter-code if ?id provided
(function(){
  const form = document.getElementById('enterCodeForm');
  if(!form) return;
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  if(id){
    const input = document.getElementById('code-input');
    if(input){ input.value = id; form.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true})); }
  }
})();

// Smooth anchor scrolling for internal links
for (const a of document.querySelectorAll('a[href^="#"]')){
  a.addEventListener('click', (e)=>{
    const id = a.getAttribute('href').slice(1);
    const target = document.getElementById(id);
    if(target){
      e.preventDefault();
      target.scrollIntoView({behavior:'smooth', block:'start'});
    }
  });
}

// Lightweight toast styles injected here to keep setup simple
const style = document.createElement('style');
style.textContent = `
.toast{position:fixed; left:50%; bottom:28px; transform:translateX(-50%) translateY(10px); opacity:0;
  background:#141420; border:1px solid #2a2a36; color:#fff; padding:12px 16px; border-radius:10px; box-shadow:0 10px 30px rgba(0,0,0,.3);
  transition:all .25s ease; z-index:9999}
.toast.ok{border-color:#2cffa2}
.toast.show{transform:translateX(-50%) translateY(0); opacity:1}
`;
document.head.appendChild(style);

// Create page: chatbot logic (demo)
(function(){
  const form = document.getElementById('chatForm');
  if(!form) return;
  const typeSel = document.getElementById('input-type');
  const textArea = document.getElementById('chat-text');
  const fileInput = document.getElementById('file-input');
  const attachBtn = document.getElementById('attach-btn');
  const attachments = document.getElementById('attachments');
  const messages = document.getElementById('chat-messages');
  const err = document.getElementById('chat-error');
  const API_BASE = 'http://localhost:5000';

  function setPlaceholderByType(t){
    const map = {
      prompt: 'Type your prompt...',
      text: 'Enter text...',
      word: 'Enter a word...',
      image: 'Optionally describe the image...',
      url: 'Paste a URL (https://...)',
      pdf: 'Optionally describe the PDF...'
    };
    textArea.placeholder = map[t] || 'Type here...';
  }

  function setAcceptByType(t){
    if(t === 'image') fileInput.accept = 'image/*';
    else if(t === 'pdf') fileInput.accept = 'application/pdf';
    else fileInput.accept = '';
  }

  function renderAttachments(){
    attachments.innerHTML = '';
    const files = Array.from(fileInput.files || []);
    files.forEach((f, idx)=>{
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.innerHTML = `${f.name} <span class="x" data-idx="${idx}" aria-label="remove">✕</span>`;
      attachments.appendChild(chip);
    });
  }

  attachments.addEventListener('click', (e)=>{
    const target = e.target;
    if(target.classList?.contains('x')){
      const i = Number(target.getAttribute('data-idx'));
      const dt = new DataTransfer();
      const files = Array.from(fileInput.files || []);
      files.forEach((f, idx)=>{ if(idx !== i) dt.items.add(f); });
      fileInput.files = dt.files;
      renderAttachments();
    }
  });

  typeSel.addEventListener('change', ()=>{
    setPlaceholderByType(typeSel.value);
    setAcceptByType(typeSel.value);
    // Clear attachments when type changes to incompatible type
    if(typeSel.value === 'image' || typeSel.value === 'pdf'){
      // keep; user can attach matching files
    } else {
      if(fileInput.files && fileInput.files.length){
        const dt = new DataTransfer();
        fileInput.files = dt.files;
        renderAttachments();
      }
    }
  });

  attachBtn.addEventListener('click', ()=> fileInput.click());
  fileInput.addEventListener('change', renderAttachments);
  setPlaceholderByType(typeSel.value);
  setAcceptByType(typeSel.value);


  function appendMessage(who, content){
    const div = document.createElement('div');
    div.className = `msg ${who}`;
    div.innerHTML = content;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
  }

  // Local fallback helpers (simple keyword MCQs if backend fails)
  const STOP_RT = new Set(['the','and','for','that','with','this','from','have','were','their','there','about','your','into','when','what','which','will','would','could','should','than','then','them','they','been','also','such','over','under','after','before','because','while','where','who','whom','whose','are','was','is','be','to','of','in','on','at','by','as','it','or','an','a']);
  function kwExtract(text, k=12){
    const counts = Object.create(null);
    (text||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).forEach(w=>{ if(!w || w.length<4 || STOP_RT.has(w)) return; counts[w] = (counts[w]||0)+1; });
    return Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,k).map(([w])=>w);
  }
  function buildFallbackMCQs(text){
    const kws = kwExtract(text, 10);
    const fallback = ['Topic','Subject','Theme','Concept'];
    if(!kws.length) kws.push('material');
    const pool = [...kws];
    const items = [];
    function distractors(correct){
      const others = pool.filter(w=>w!==correct);
      const out=[]; while(out.length<3){
        if(others.length){ const w = others.splice(Math.floor(Math.random()*others.length),1)[0]; if(!out.includes(w)) out.push(w); }
        else out.push(fallback[out.length % fallback.length]);
      } return out;
    }
    function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
    const need = 6;
    for(let i=0;i<need;i++){
      const kw = pool[i % pool.length];
      const diff = i<2? 'easy': i<4? 'medium': 'hard';
      const opts = shuffle([kw, ...distractors(kw)]);
      items.push({ id:`chat-${Date.now()}-${i}-${Math.random().toString(36).slice(2,7)}`, text:`Which option relates most directly to ${kw}?`, options:opts, answer:opts.indexOf(kw), difficulty:diff });
    }
    return items;
  }
  function renderBotQuestions(qs, sourceLabel){
    const wrapper = document.createElement('div');
    wrapper.className='msg bot';
    const blocks = qs.map(q=>{
      const opts = q.options.map((o,i)=>`<li>${String.fromCharCode(65+i)}. ${String(o).replace(/</g,'&lt;')}</li>`).join('');
      return `<div class="chat-q"><div class="chat-q-head"><span class="badge ${q.difficulty}">${q.difficulty}</span></div><div class="chat-q-text">${q.text.replace(/</g,'&lt;')}</div><ul class="chat-q-opts">${opts}</ul></div>`;
    }).join('');
    wrapper.innerHTML = `<div class="muted" style="font-size:12px">Source: ${sourceLabel}</div>${blocks}`;
    messages.appendChild(wrapper); messages.scrollTop = messages.scrollHeight;
  }
  async function backendChatGenerate(t, text, files){
    try{
      const mode='total';
      const counts={ total:6 }; // fixed batch size for realtime chat
      let resp;
      if((t==='image'||t==='pdf') && files.length){
        const fd = new FormData();
        fd.append('input_type', t);
        fd.append('content', text);
        fd.append('mode', mode);
        fd.append('counts', JSON.stringify(counts));
        files.forEach(f=> fd.append('files', f, f.name));
        resp = await fetch(`${API_BASE}/api/generate`, { method:'POST', body:fd });
      } else {
        const payload={ input_type:t, content:text, mode, counts };
        resp = await fetch(`${API_BASE}/api/generate`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)});
      }
      if(!resp.ok){ let msg='Backend error'; try{ const j=await resp.json(); msg=j.error||msg; }catch{} return { error:msg }; }
      const data = await resp.json();
      if(data && data.ok && Array.isArray(data.questions)) return { questions:data.questions };
      return { error:'Invalid backend response' };
    }catch(e){ return { error:'Backend unreachable' }; }
  }
  form.addEventListener('submit', (e)=>{
    e.preventDefault();
    err.textContent='';
    const t= typeSel.value;
    const text=(textArea.value||'').trim();
    const files= Array.from(fileInput.files||[]);
    if(t==='url'||t==='video'){
      const ok=/^https?:\/\//i.test(text); if(!ok){ err.textContent='Enter a valid URL starting with http(s)://'; return; }
    }
    if((t==='image'||t==='pdf') && files.length===0 && !text){ err.textContent='Attach a file or add a description.'; return; }
    if((t==='prompt'||t==='text'||t==='word') && !text){ err.textContent='Please enter some text.'; return; }
    let content='';
    if(text) content+=`<div>${text.replace(/</g,'&lt;')}</div>`;
    if(files.length){ content+='<div class="muted" style="margin-top:6px">Attachments: '+files.map(f=>f.name).join(', ')+'</div>'; }
    appendMessage('user', content || '<em class="muted">(no text)</em>');
    // Placeholder bot message (will update once generation done)
    const placeholder=document.createElement('div');
    placeholder.className='msg bot';
    placeholder.innerHTML='<div class="muted">Generating questions…</div>';
    messages.appendChild(placeholder); messages.scrollTop=messages.scrollHeight;
    (async()=>{
      const res = await backendChatGenerate(t,text,files);
      placeholder.remove();
      if(res.questions){
        renderBotQuestions(res.questions, t.toUpperCase());
      } else {
        // Fallback local
        const fb = buildFallbackMCQs(text || t);
        err.textContent = `Fallback local generation: ${res.error || 'backend issue'}`;
        renderBotQuestions(fb, `${t.toUpperCase()} (local)`);
      }
    })();
  });
})();

// Create page: input -> preview -> finalize (demo)
(function(){
  const form = document.getElementById('createForm');
  if(!form) return;
  const typeSel = document.getElementById('input-type');
  const textArea = document.getElementById('input-text');
  const fileInput = document.getElementById('file-input');
  const attachBtn = document.getElementById('attach-btn');
  const attachments = document.getElementById('attachments');
  const err = document.getElementById('create-error');
  const genBtn = document.getElementById('generate-btn');
  const finalizeBtn = document.getElementById('finalize-btn');
  const finalizeMsg = document.getElementById('finalize-msg');
  const copyBtn = document.getElementById('copy-code');
  const gotoEnter = document.getElementById('goto-enter');
  const selectedCountEl = document.getElementById('selected-count');
  const clearSelBtn = document.getElementById('clear-selection');
  const previewList = document.getElementById('preview-list');
  const modeEls = document.querySelectorAll('input[name="gen-mode"]');
  const countTotal = document.getElementById('count-total');
  const countEasy = document.getElementById('count-easy');
  const countMedium = document.getElementById('count-medium');
  const countHard = document.getElementById('count-hard');

  function setPlaceholderByType(t){
    const map = {
      prompt: 'Type your prompt...',
      text: 'Enter text...',
      word: 'Enter a word... (e.g., Photosynthesis)',
      image: 'Optionally describe the image...',
      url: 'Paste a URL (https://...)',
      pdf: 'Optionally describe the PDF...',
      video: 'Paste a video link (e.g., https://youtu.be/...)'
    };
    textArea.placeholder = map[t] || 'Type here...';
  }
  function setAcceptByType(t){
    if(t === 'image') fileInput.accept = 'image/*';
    else if(t === 'pdf') fileInput.accept = 'application/pdf';
    else fileInput.accept = '';
  }

  function renderAttachments(){
    attachments.innerHTML = '';
    const files = Array.from(fileInput.files || []);
    files.forEach((f, idx)=>{
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.innerHTML = `${f.name} <span class="x" data-idx="${idx}" aria-label="remove">✕</span>`;
      attachments.appendChild(chip);
    });
  }
  attachments.addEventListener('click', (e)=>{
    const target = e.target;
    if(target.classList?.contains('x')){
      const i = Number(target.getAttribute('data-idx'));
      const dt = new DataTransfer();
      const files = Array.from(fileInput.files || []);
      files.forEach((f, idx)=>{ if(idx !== i) dt.items.add(f); });
      fileInput.files = dt.files;
      renderAttachments();
    }
  });
  typeSel.addEventListener('change', ()=>{
    setPlaceholderByType(typeSel.value);
    setAcceptByType(typeSel.value);
    if(typeSel.value === 'image' || typeSel.value === 'pdf'){
      // keep attachments if matching
    } else if(fileInput.files && fileInput.files.length){
      const dt = new DataTransfer();
      fileInput.files = dt.files;
      renderAttachments();
    }
  });
  attachBtn.addEventListener('click', ()=> fileInput.click());
  fileInput.addEventListener('change', renderAttachments);
  setPlaceholderByType(typeSel.value);
  setAcceptByType(typeSel.value);

  function currentMode(){
    const m = Array.from(modeEls).find(r => r.checked);
    return m ? m.value : 'total';
  }
  function validateInput(){
    err.textContent = '';
    const t = typeSel.value;
    const text = (textArea.value || '').trim();
    const files = Array.from(fileInput.files || []);
    if(t === 'url' || t === 'video'){
      const ok = /^https?:\/\//i.test(text);
      if(!ok){ err.textContent = 'Enter a valid URL starting with http(s)://'; return false; }
    }
    if((t === 'image' || t === 'pdf') && files.length === 0 && !text){
      err.textContent = 'Attach a file or write a short description.'; return false;
    }
    if((t === 'prompt' || t === 'text' || t === 'word') && !text){
      err.textContent = 'Please enter some text.'; return false;
    }
    if(currentMode() === 'total'){
      const n = parseInt(countTotal.value||'0',10)||0;
      if(n < 1){ err.textContent = 'Enter total number of questions (min 1).'; return false; }
    } else {
      const e = parseInt(countEasy.value||'0',10)||0;
      const m = parseInt(countMedium.value||'0',10)||0;
      const h = parseInt(countHard.value||'0',10)||0;
      if(e+m+h === 0){ err.textContent = 'Set at least one difficulty count.'; return false; }
    }
    return true;
  }
  function summarizeSource(){
    const t = typeSel.value;
    const text = (textArea.value || '').trim();
    const files = Array.from(fileInput.files || []);
    if(t==='image'||t==='pdf'){
      return files.length? `${t.toUpperCase()}(${files.map(f=>f.name).join(', ')})` : `${t.toUpperCase()}(desc)`;
    }
    if(t==='url' || t==='video') return `${t.toUpperCase()}: ${text}`;
    if(t==='word') return `WORD: ${text}`;
    if(t==='text') return `TEXT: ${text.slice(0,60)}${text.length>60?'…':''}`;
    return `PROMPT: ${text.slice(0,60)}${text.length>60?'…':''}`;
  }
  function buildDistribution(){
    if(currentMode()==='total'){
      const n = Math.max(1, parseInt(countTotal.value||'1',10)||1);
      const base = Math.floor(n/3); const rem = n%3;
      return { easy: base + (rem>0?1:0), medium: base + (rem>1?1:0), hard: base };
    } else {
      return {
        easy: Math.max(0, parseInt(countEasy.value||'0',10)||0),
        medium: Math.max(0, parseInt(countMedium.value||'0',10)||0),
        hard: Math.max(0, parseInt(countHard.value||'0',10)||0)
      };
    }
  }
  // --- Simple client-side question generation (no backend) ---
  const STOP = new Set(['the','and','for','that','with','this','from','have','were','their','there','about','your','into','when','what','which','will','would','could','should','than','then','them','they','been','also','such','over','under','after','before','because','while','where','who','whom','whose','are','was','is','be','to','of','in','on','at','by','as','it','or','an','a']);
  function sentences(text){
    return (text||'')
      .replace(/\s+/g,' ')
      .split(/(?<=[.!?])\s+/)
      .map(s=>s.trim())
      .filter(Boolean);
  }
  function keywords(text, k=12){
    const counts = Object.create(null);
    (text||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).forEach(w=>{
      if(!w || w.length<4 || STOP.has(w)) return;
      counts[w] = (counts[w]||0)+1;
    });
    return Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,k).map(([w])=>w);
  }
  function cap(s){ return s ? s[0].toUpperCase()+s.slice(1) : s; }
  function makeQEasy(kw){
    const t = Math.floor(Math.random()*4);
    if(t===0) return `Define ${cap(kw)}.`;
    if(t===1) return `Give an example of ${kw}.`;
    if(t===2) return `List two key facts about ${kw}.`;
    return `What does ${kw} mean in this context?`;
  }
  function makeQMedium(kw){
    const t = Math.floor(Math.random()*4);
    if(t===0) return `Explain how ${kw} works.`;
    if(t===1) return `Compare and contrast ${kw} with a related concept.`;
    if(t===2) return `Describe the main steps involved in ${kw}.`;
    return `Why is ${kw} important here?`;
  }
  function makeQHard(kw){
    const t = Math.floor(Math.random()*4);
    if(t===0) return `Critically evaluate the limitations of ${kw}.`;
    if(t===1) return `How would you apply ${kw} to a new scenario?`;
    if(t===2) return `Propose an improvement to ${kw} and justify it.`;
    return `Design an experiment/study to investigate ${kw}.`;
  }
  function shuffle(arr){ for(let i=arr.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [arr[i],arr[j]]=[arr[j],arr[i]]; } return arr; }
  function generateFromText(baseText, dist){
    const total = dist.easy + dist.medium + dist.hard;
    const kws = keywords(baseText, Math.max(20, total+5));
    const fallback = ['Concept A','Concept B','Concept C','Concept D','Concept E','Concept F'];
    const otherKw = (main)=>{
      const pool = kws.filter(w=>w!==main);
      const out=[]; while(out.length<3){
        if(pool.length){ const w = pool.splice(Math.floor(Math.random()*pool.length),1)[0]; if(!out.includes(w)) out.push(w); }
        else { out.push(fallback[out.length % fallback.length]); }
      }
      return out;
    };
    const mcq = (kw, diff)=>{
      const distractors = otherKw(kw);
      const options = shuffle([kw, ...distractors]);
      const answer = options.indexOf(kw);
      return {
        id:`${Date.now()}-${diff}-${Math.random().toString(36).slice(2,8)}`,
        text:'Which of the following terms appears in the provided content?',
        options,
        answer,
        difficulty: diff
      };
    };
    const items=[]; let i=0;
    for(let n=0;n<dist.easy;n++,i++){ const kw = kws[i%Math.max(kws.length,1)] || 'topic'; items.push(mcq(kw,'easy')); }
    for(let n=0;n<dist.medium;n++,i++){ const kw = kws[i%Math.max(kws.length,1)] || 'topic'; items.push(mcq(kw,'medium')); }
    for(let n=0;n<dist.hard;n++,i++){ const kw = kws[i%Math.max(kws.length,1)] || 'topic'; items.push(mcq(kw,'hard')); }
    return items;
  }
  function generateQuestions(){
    const dist = buildDistribution();
    // Base text comes from input when possible; otherwise fall back to source summary
    const baseText = (textArea.value || '').trim() || summarizeSource();
    return generateFromText(baseText, dist);
  }

  // --- Backend integration (optional) ---
  const API_BASE = 'http://localhost:5000';
  async function tryBackendGenerate(){
    try{
      const mode = currentMode();
      const counts = mode === 'total'
        ? { total: Math.max(1, parseInt(countTotal.value||'1',10)||1) }
        : {
            easy: Math.max(0, parseInt(countEasy.value||'0',10)||0),
            medium: Math.max(0, parseInt(countMedium.value||'0',10)||0),
            hard: Math.max(0, parseInt(countHard.value||'0',10)||0)
          };
      const t = typeSel.value;
      const text = (textArea.value || '').trim();
      const files = Array.from(fileInput.files || []);

      let resp;
      if((t === 'image' || t === 'pdf') && files.length){
        const fd = new FormData();
        fd.append('input_type', t);
        fd.append('content', text);
        fd.append('mode', mode);
        fd.append('counts', JSON.stringify(counts));
        files.forEach(f=> fd.append('files', f, f.name));
        resp = await fetch(`${API_BASE}/api/generate`, { method:'POST', body: fd });
      } else {
        const payload = { input_type: t, content: text, mode, counts };
        resp = await fetch(`${API_BASE}/api/generate`, {
          method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify(payload)
        });
      }
      if(!resp.ok){
        let msg='Backend error';
        try{ const j = await resp.json(); msg = j.error || msg; }catch{}
        return { error: msg };
      }
      const data = await resp.json();
      if(data && data.ok && Array.isArray(data.questions)){
        return { questions: data.questions, backend:true };
      }
      return { error: 'Invalid backend response' };
    }catch(e){ return { error: 'Backend unreachable' }; }
  }
  let generated = [];
  let selected = new Set();
  function updateSelectedCount(){ selectedCountEl.textContent = String(selected.size); }
  function renderPreview(items){
    previewList.innerHTML = '';
    items.forEach(q=>{
      const div = document.createElement('div');
      div.className = 'q-item';
      div.setAttribute('data-id', q.id);
      const opts = Array.isArray(q.options) ? q.options.map((o,idx)=>`<li>${String.fromCharCode(65+idx)}. ${String(o).replace(/</g,'&lt;')}</li>`).join('') : '';
      div.innerHTML = `
        <div class="q-head">
          <span class="badge ${q.difficulty}">${q.difficulty[0].toUpperCase()+q.difficulty.slice(1)}</span>
        </div>
        <div class="q-text">${q.text.replace(/</g,'&lt;')}</div>
        ${opts ? `<ul class="opts">${opts}</ul>` : ''}
      `;
      div.addEventListener('click', ()=>{
        if(selected.has(q.id)){ selected.delete(q.id); div.classList.remove('selected'); }
        else { selected.add(q.id); div.classList.add('selected'); }
        updateSelectedCount();
      });
      previewList.appendChild(div);
    });
    updateSelectedCount();
    // Show open preview button when questions are generated
    const openPreviewBtn = document.getElementById('open-preview-btn');
    if(openPreviewBtn && items.length > 0) {
      openPreviewBtn.hidden = false;
      openPreviewBtn.textContent = `Open Question Preview (${items.length} questions)`;
    }
  }
  
  // Modal controls
  const previewModal = document.getElementById('preview-modal');
  const openPreviewBtn = document.getElementById('open-preview-btn');
  const closePreviewBtn = document.getElementById('close-preview-btn');
  const closePreviewDoneBtn = document.getElementById('close-preview-done-btn');
  
  openPreviewBtn?.addEventListener('click', ()=>{
    previewModal?.classList.add('active');
  });
  
  closePreviewBtn?.addEventListener('click', ()=>{
    previewModal?.classList.remove('active');
  });
  
  closePreviewDoneBtn?.addEventListener('click', ()=>{
    previewModal?.classList.remove('active');
  });
  
  // Close modal on background click
  previewModal?.addEventListener('click', (e)=>{
    if(e.target === previewModal) previewModal.classList.remove('active');
  });

  genBtn.addEventListener('click', ()=>{
    if(!validateInput()) return;
    err.textContent='';
    showMessage('ok', 'Processing content…');
    (async()=>{
      const result = await tryBackendGenerate();
      if(result.questions){
        generated = result.questions;
      } else {
        // Fallback local generation
        generated = generateQuestions();
        err.textContent = `Using local generator: ${result.error || 'backend unavailable'}`;
      }
      selected = new Set();
      renderPreview(generated);
    })();
  });
  clearSelBtn.addEventListener('click', ()=>{
    selected = new Set();
    document.querySelectorAll('.q-item.selected').forEach(el=> el.classList.remove('selected'));
    updateSelectedCount();
  });
  function makeId(){
    const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s='QGX-';
    for(let i=0;i<6;i++) s += chars[Math.floor(Math.random()*chars.length)];
    return s;
  }
  
  // Save Draft button - saves all generated questions without finalization
  const saveDraftBtn = document.getElementById('save-draft-btn');
  saveDraftBtn?.addEventListener('click', ()=>{
    err.textContent = '';
    if(generated.length === 0){ err.textContent = 'No questions to save. Generate preview first.'; return; }
    
    // Check test name uniqueness
    const testNameInput = document.getElementById('test-name');
    const testName = testNameInput?.value.trim() || '';
    if(testName){
      try{
        const nameMap = JSON.parse(localStorage.getItem('qgx_test_names')||'{}');
        if(nameMap[testName.toLowerCase()]){
          err.textContent = 'Test name already exists. Please choose a unique name.';
          return;
        }
      }catch(e){ err.textContent = 'Failed to validate test name.'; return; }
    }
    
    // Save all generated questions (not just selected)
    const testId = makeId();
    const record = {
      id: testId,
      name: testName || null,
      createdAt: new Date().toISOString(),
      source: { type: typeSel.value, summary: summarizeSource() },
      format: 'mcq',
      questions: generated,
      isDraft: true
    };
    try{
      const key = 'qgx_tests';
      const raw = localStorage.getItem(key);
      const data = raw? JSON.parse(raw): {};
      data[testId] = record;
      localStorage.setItem(key, JSON.stringify(data));
      
      // Store name mapping if name provided
      if(testName){
        const nameMap = JSON.parse(localStorage.getItem('qgx_test_names')||'{}');
        nameMap[testName.toLowerCase()] = testId;
        localStorage.setItem('qgx_test_names', JSON.stringify(nameMap));
      }
      
      showMessage('ok', testName ? `Draft saved: ${testName} (${testId})` : `Draft saved: ${testId}`);
      err.textContent = '';
      err.style.color = '#4ade80';
      err.textContent = testName ? `✓ Draft saved to Created History: ${testName}` : `✓ Draft saved to Created History (ID: ${testId})`;
      setTimeout(() => { err.textContent = ''; err.style.color = ''; }, 3000);
    }catch(e){
      err.textContent = 'Failed to save draft locally.';
    }
  });
  
  finalizeBtn.addEventListener('click', ()=>{
    err.textContent = '';
    finalizeMsg.textContent = '';
    if(selected.size === 0){ err.textContent = 'Select at least one question from preview.'; return; }
    
    // Check test name uniqueness
    const testNameInput = document.getElementById('test-name');
    const testName = testNameInput?.value.trim() || '';
    if(testName){
      try{
        const nameMap = JSON.parse(localStorage.getItem('qgx_test_names')||'{}');
        if(nameMap[testName.toLowerCase()]){
          err.textContent = 'Test name already exists. Please choose a unique name.';
          return;
        }
      }catch(e){ err.textContent = 'Failed to validate test name.'; return; }
    }
    
    const chosen = generated.filter(q=> selected.has(q.id));
    const testId = makeId();
    const record = {
      id: testId,
      name: testName || null,
      createdAt: new Date().toISOString(),
      source: { type: typeSel.value, summary: summarizeSource() },
      format: 'mcq',
      questions: chosen
    };
    try{
      const key = 'qgx_tests';
      const raw = localStorage.getItem(key);
      const data = raw? JSON.parse(raw): {};
      data[testId] = record;
      localStorage.setItem(key, JSON.stringify(data));
      
      // Store name mapping if name provided
      if(testName){
        const nameMap = JSON.parse(localStorage.getItem('qgx_test_names')||'{}');
        nameMap[testName.toLowerCase()] = testId;
        localStorage.setItem('qgx_test_names', JSON.stringify(nameMap));
      }
      
      showMessage('ok', testName ? `Test saved: ${testName} (${testId})` : `Test saved: ${testId}`);
      finalizeMsg.textContent = testName ? `Saved. Test: ${testName} (ID: ${testId})` : `Saved. Test ID: ${testId}`;
      if(gotoEnter){
        gotoEnter.href = `enter-code.html?id=${encodeURIComponent(testId)}`;
        gotoEnter.hidden = false;
      }
      if(copyBtn){
        copyBtn.hidden = false;
        copyBtn.dataset.code = testId;
      }
    }catch(e){
      err.textContent = 'Failed to save test locally.';
    }
  });

  copyBtn?.addEventListener('click', async ()=>{
    const code = copyBtn.dataset.code || finalizeMsg.textContent || '';
    const match = /([A-Z0-9-]{4,})$/.exec(code);
    const toCopy = match ? match[1] : code;
    try{
      if(navigator.clipboard){ await navigator.clipboard.writeText(toCopy); }
      else{
        const ta = document.createElement('textarea');
        ta.value = toCopy; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      }
      showMessage('ok', 'Code copied');
    }catch{ /* noop */ }
  });
})();

// Populate dashboard sidebar if present
(function(){
  const userIdEl = document.getElementById('user-id');
  const avatarEl = document.getElementById('avatar');
  if(userIdEl || avatarEl){
    let uname = 'guest';
    try { uname = (localStorage.getItem('qgx_user') || 'guest').trim(); } catch {}
    if(userIdEl){ userIdEl.textContent = `@${uname || 'guest'}`; }
    if(avatarEl){
      const letter = (uname && uname[0]) ? uname[0].toUpperCase() : 'U';
      avatarEl.textContent = letter;
    }
  }
})();

// Created History page logic
(function(){
  const historyList = document.getElementById('history-list');
  if(!historyList) return; // only on created-history.html
  
  const searchInput = document.getElementById('history-search');
  
  let tests = {};
  try {
    tests = JSON.parse(localStorage.getItem('qgx_tests')||'{}');
  } catch(e) {
    historyList.innerHTML = '<p class="muted">Failed to load tests</p>';
    return;
  }
  
  const testArray = Object.entries(tests).map(([id, data]) => ({id, ...data}));
  
  if(testArray.length === 0){
    historyList.innerHTML = '<p class="muted">No tests created yet</p>';
    if(searchInput) searchInput.disabled = true;
    return;
  }
  
  // Sort by creation date (newest first)
  testArray.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  
  function renderTests(filteredTests = testArray) {
    if(filteredTests.length === 0){
      historyList.innerHTML = '<p class="muted">No tests match your search</p>';
      return;
    }
    
    historyList.innerHTML = '';
    filteredTests.forEach(test => {
    const card = document.createElement('div');
    card.className = 'preview-item';
    card.style.border = '1px solid #444';
    card.style.padding = '16px';
    card.style.borderRadius = '8px';
    card.style.background = '#1a1a1a';
    
    const testName = test.name || 'Untitled Test';
    const testId = test.id;
    const questionCount = (test.questions || []).length;
    const createdDate = test.createdAt ? new Date(test.createdAt) : null;
    const dateStr = createdDate ? createdDate.toLocaleDateString() : 'Unknown';
    const timeStr = createdDate ? createdDate.toLocaleTimeString() : 'Unknown';
    const isDraft = test.isDraft === true;
    
    card.innerHTML = `
      <div style="margin-bottom:8px; display:flex; align-items:center; gap:8px">
        <strong style="font-size:1.1em; color:#fff">${testName}</strong>
        ${isDraft ? '<span class="badge" style="background:#f59e0b; color:#000; font-size:0.75em; padding:2px 6px; border-radius:4px">DRAFT</span>' : ''}
      </div>
      <div class="muted" style="margin-bottom:4px">
        <strong>ID:</strong> ${testId}
      </div>
      <div class="muted" style="margin-bottom:4px">
        <strong>Questions:</strong> ${questionCount}
      </div>
      <div class="muted" style="margin-bottom:4px">
        <strong>Created:</strong> ${dateStr} at ${timeStr}
      </div>
      <div style="margin-top:12px; display:flex; gap:8px">
        <button class="btn primary view-questions-btn" data-id="${testId}" style="flex:1">View Questions</button>
        <a href="test.html?id=${encodeURIComponent(testId)}" class="btn" style="flex:1">Take Test</a>
        <button class="btn view-details-btn" data-id="${testId}" style="flex:1">Details</button>
      </div>
      <div class="test-details" style="display:none; margin-top:12px; padding-top:12px; border-top:1px solid #333"></div>
    `;
    
    historyList.appendChild(card);
    });
  }
  
  // Initial render
  renderTests();
  
  // Search functionality
  if(searchInput){
    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.trim().toLowerCase();
      
      if(!query){
        renderTests();
        return;
      }
      
      const filtered = testArray.filter(test => {
        const testName = (test.name || 'untitled test').toLowerCase();
        const testId = test.id.toLowerCase();
        const createdDate = test.createdAt ? new Date(test.createdAt).toLocaleDateString().toLowerCase() : '';
        const createdTime = test.createdAt ? new Date(test.createdAt).toLocaleTimeString().toLowerCase() : '';
        
        return testName.includes(query) || 
               testId.includes(query) || 
               createdDate.includes(query) || 
               createdTime.includes(query);
      });
      
      renderTests(filtered);
    });
  }
  
  // Question preview modal controls
  const questionPreviewModal = document.getElementById('question-preview-modal');
  const questionPreviewList = document.getElementById('question-preview-list');
  const modalTestTitle = document.getElementById('modal-test-title');
  const previewStats = document.getElementById('preview-stats');
  const closeQuestionPreviewBtn = document.getElementById('close-question-preview-btn');
  const closeQuestionDoneBtn = document.getElementById('close-question-done-btn');
  
  function showQuestionPreview(testId) {
    const test = tests[testId];
    if(!test) return;
    
    const questions = test.questions || [];
    modalTestTitle.textContent = `${test.name || 'Untitled Test'} - Questions Preview`;
    
    // Calculate stats
    let diffBreakdown = {easy:0, medium:0, hard:0};
    questions.forEach(q => {
      const diff = q.difficulty || 'easy';
      diffBreakdown[diff] = (diffBreakdown[diff] || 0) + 1;
    });
    
    previewStats.innerHTML = `
      Total: ${questions.length} questions | 
      Easy: ${diffBreakdown.easy} | 
      Medium: ${diffBreakdown.medium} | 
      Hard: ${diffBreakdown.hard}
    `;
    
    // Render questions
    questionPreviewList.innerHTML = '';
    questions.forEach((q, idx) => {
      const div = document.createElement('div');
      div.className = 'q-item';
      const opts = Array.isArray(q.options) ? q.options.map((o,i)=>`<li>${String.fromCharCode(65+i)}. ${String(o).replace(/</g,'&lt;')}</li>`).join('') : '';
      div.innerHTML = `
        <div class="q-head">
          <span class="badge ${q.difficulty}">${q.difficulty[0].toUpperCase()+q.difficulty.slice(1)}</span>
          <span class="muted" style="font-size:0.9em">Question ${idx+1}</span>
        </div>
        <div class="q-text">${q.text.replace(/</g,'&lt;')}</div>
        ${opts ? `<ul class="opts">${opts}</ul>` : ''}
        <div class="muted" style="margin-top:8px; font-size:0.85em">
          <strong>Correct Answer:</strong> ${String.fromCharCode(65 + (q.answer || 0))}
        </div>
      `;
      questionPreviewList.appendChild(div);
    });
    
    questionPreviewModal.classList.add('active');
  }
  
  closeQuestionPreviewBtn?.addEventListener('click', ()=>{
    questionPreviewModal?.classList.remove('active');
  });
  
  closeQuestionDoneBtn?.addEventListener('click', ()=>{
    questionPreviewModal?.classList.remove('active');
  });
  
  questionPreviewModal?.addEventListener('click', (e)=>{
    if(e.target === questionPreviewModal) questionPreviewModal.classList.remove('active');
  });
  
  // Handle button clicks
  historyList.addEventListener('click', (e) => {
    // View questions button
    if(e.target.classList.contains('view-questions-btn')){
      const testId = e.target.dataset.id;
      showQuestionPreview(testId);
    }
    
    // View details button
    if(e.target.classList.contains('view-details-btn')){
      const btn = e.target;
      const testId = btn.dataset.id;
      const card = btn.closest('.preview-item');
      const detailsDiv = card.querySelector('.test-details');
      
      if(detailsDiv.style.display === 'none'){
        // Show details
        const test = tests[testId];
        const questions = test.questions || [];
        
        let diffBreakdown = {easy:0, medium:0, hard:0};
        questions.forEach(q => {
          const diff = q.difficulty || 'easy';
          diffBreakdown[diff] = (diffBreakdown[diff] || 0) + 1;
        });
        
        detailsDiv.innerHTML = `
          <div class="muted" style="margin-bottom:4px">
            <strong>Source Type:</strong> ${test.source?.type || 'Unknown'}
          </div>
          <div class="muted" style="margin-bottom:4px">
            <strong>Difficulty:</strong> Easy: ${diffBreakdown.easy}, Medium: ${diffBreakdown.medium}, Hard: ${diffBreakdown.hard}
          </div>
          <div class="muted">
            <strong>Source Summary:</strong> ${test.source?.summary || 'N/A'}
          </div>
        `;
        detailsDiv.style.display = 'block';
        btn.textContent = 'Hide';
      } else {
        // Hide details
        detailsDiv.style.display = 'none';
        btn.textContent = 'Details';
      }
    }
  });
})();

// Attempted Tests page logic
(function(){
  const attemptedList = document.getElementById('attempted-list');
  if(!attemptedList) return; // only on attempted-tests.html
  
  const searchInput = document.getElementById('attempted-search');
  
  let tests = {};
  let attempts = {};
  
  try {
    tests = JSON.parse(localStorage.getItem('qgx_tests')||'{}');
    attempts = JSON.parse(localStorage.getItem('qgx_attempts')||'{}');
  } catch(e) {
    attemptedList.innerHTML = '<p class="muted">Failed to load attempts</p>';
    return;
  }
  
  // Build array of all attempts with test info
  const attemptArray = [];
  Object.entries(attempts).forEach(([testId, attemptData]) => {
    const test = tests[testId] || tests[testId.toUpperCase()];
    const attemptList = Array.isArray(attemptData) ? attemptData : [attemptData];
    
    attemptList.forEach((attempt, idx) => {
      attemptArray.push({
        testId,
        testName: test?.name || 'Unknown Test',
        attempt,
        attemptNumber: idx + 1,
        totalAttempts: attemptList.length,
        test
      });
    });
  });
  
  if(attemptArray.length === 0){
    attemptedList.innerHTML = '<p class="muted">No test attempts yet</p>';
    if(searchInput) searchInput.disabled = true;
    return;
  }
  
  // Sort by submission date (newest first)
  attemptArray.sort((a, b) => new Date(b.attempt.submittedAt || 0) - new Date(a.attempt.submittedAt || 0));
  
  function renderAttempts(filteredAttempts = attemptArray) {
    if(filteredAttempts.length === 0){
      attemptedList.innerHTML = '<p class="muted">No attempts match your search</p>';
      return;
    }
    
    attemptedList.innerHTML = '';
    filteredAttempts.forEach(item => {
      const { testId, testName, attempt, attemptNumber, totalAttempts, test } = item;
      
      const card = document.createElement('div');
      card.className = 'preview-item';
      card.style.border = '1px solid #444';
      card.style.padding = '16px';
      card.style.borderRadius = '8px';
      card.style.background = '#1a1a1a';
      
      const submittedDate = attempt.submittedAt ? new Date(attempt.submittedAt) : null;
      const dateStr = submittedDate ? submittedDate.toLocaleDateString() : 'Unknown';
      const timeStr = submittedDate ? submittedDate.toLocaleTimeString() : 'Unknown';
      
      const percent = attempt.percent || 0;
      const scoreColor = percent >= 80 ? '#4ade80' : percent >= 60 ? '#fbbf24' : '#f87171';
      
      const duration = attempt.durationSeconds || 0;
      const durationMin = Math.floor(duration / 60);
      const durationSec = duration % 60;
      const durationStr = `${durationMin}m ${durationSec}s`;
      
      card.innerHTML = `
        <div style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center">
          <strong style="font-size:1.1em; color:#fff">${testName}</strong>
          <span style="font-size:1.3em; font-weight:bold; color:${scoreColor}">${percent}%</span>
        </div>
        <div class="muted" style="margin-bottom:4px">
          <strong>Test ID:</strong> ${testId}
        </div>
        <div class="muted" style="margin-bottom:4px">
          <strong>Score:</strong> ${attempt.correct}/${attempt.total} correct
        </div>
        <div class="muted" style="margin-bottom:4px">
          <strong>Attempt:</strong> ${attemptNumber} of ${totalAttempts}
        </div>
        <div class="muted" style="margin-bottom:4px">
          <strong>Duration:</strong> ${durationStr}
        </div>
        <div class="muted" style="margin-bottom:4px">
          <strong>Avg Time/Q:</strong> ${attempt.avgQuestionTimeSeconds || 0}s
        </div>
        <div class="muted" style="margin-bottom:4px">
          <strong>Submitted:</strong> ${dateStr} at ${timeStr}
        </div>
        <div style="margin-top:12px; display:flex; gap:8px">
          <a href="analytics.html?id=${encodeURIComponent(testId)}" class="btn success" style="flex:1">View Analytics</a>
          <a href="test.html?id=${encodeURIComponent(testId)}" class="btn" style="flex:1">Retake Test</a>
        </div>
      `;
      
      attemptedList.appendChild(card);
    });
  }
  
  // Initial render
  renderAttempts();
  
  // Search functionality
  if(searchInput){
    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.trim().toLowerCase();
      
      if(!query){
        renderAttempts();
        return;
      }
      
      const filtered = attemptArray.filter(item => {
        const testName = item.testName.toLowerCase();
        const testId = item.testId.toLowerCase();
        const score = String(item.attempt.percent || 0);
        const submittedDate = item.attempt.submittedAt ? new Date(item.attempt.submittedAt).toLocaleDateString().toLowerCase() : '';
        
        return testName.includes(query) || 
               testId.includes(query) || 
               score.includes(query) || 
               submittedDate.includes(query);
      });
      
      renderAttempts(filtered);
    });
  }
})();

// Test environment logic
(function(){
  if(!document.querySelector('#question-container')) return; // only on test.html
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  const testIdEl = document.getElementById('test-id');
  const navWrap = document.getElementById('nav-questions');
  const qContainer = document.getElementById('question-container');
  const prevBtn = document.getElementById('prev-btn');
  const nextBtn = document.getElementById('next-btn');
  const submitBtn = document.getElementById('submit-test');
  const submitResult = document.getElementById('submit-result');
  const progressLine = document.getElementById('progress-line');
  if(!id){ qContainer.innerHTML = '<p class="muted">No test id supplied.</p>'; return; }
  let record=null; try{ const db = JSON.parse(localStorage.getItem('qgx_tests')||'{}'); record = db[id] || db[id.toUpperCase()]; }catch{}
  if(!record){ qContainer.innerHTML = '<p class="muted">Test not found.</p>'; return; }
  if(testIdEl) testIdEl.textContent = record.name ? `${record.name} (ID: ${id})` : `ID: ${id}`;
  const questions = record.questions||[];
  let current = 0;
  const answers = new Array(questions.length).fill(null);
  const startedAt = Date.now();
  let questionEnterTs = Date.now();
  const questionTimes = new Array(questions.length).fill(0); // ms per question

  function renderNav(){
    navWrap.innerHTML='';
    questions.forEach((q,i)=>{
      const b=document.createElement('button');
      b.type='button'; b.className='qnav ' + (answers[i]===null?'unanswered':'answered') + (i===current?' active':'');
      b.textContent=String(i+1);
      b.onclick=()=>{ goTo(i); };
      navWrap.appendChild(b);
    });
    if(progressLine){
      const answeredCount = answers.filter(a=>a!==null).length;
      progressLine.textContent = `Answered ${answeredCount}/${questions.length}`;
    }
  }
  function renderQuestion(){
    const q = questions[current];
    if(!q){ qContainer.innerHTML='<p>Invalid question index.</p>'; return; }
    const opts = q.options.map((o,idx)=>{
      const sel = answers[current]===idx ? ' selected' : '';
      return `<li data-idx="${idx}" class="${sel}"><span class="opt-label">${String.fromCharCode(65+idx)}.</span> <span>${String(o).replace(/</g,'&lt;')}</span></li>`;
    }).join('');
    qContainer.innerHTML = `
      <div class="question-header">
        <span class="badge ${q.difficulty}">${q.difficulty[0].toUpperCase()+q.difficulty.slice(1)}</span>
        <span class="muted" style="font-size:13px">Question ${current+1} of ${questions.length}</span>
      </div>
      <div class="question-text">${String(q.text).replace(/</g,'&lt;')}</div>
      <ul class="options" id="opts-list">${opts}</ul>
    `;
    const list = document.getElementById('opts-list');
    list.querySelectorAll('li').forEach(li=>{
      li.onclick = ()=>{
        const idx = parseInt(li.getAttribute('data-idx'),10);
        answers[current]=idx;
        renderNav();
        renderQuestion();
      };
    });
    prevBtn.disabled = current===0;
    nextBtn.disabled = current===questions.length-1;
  }
  function renderAll(){ renderNav(); renderQuestion(); }
  function goTo(idx){
    if(idx===current) return;
    // accumulate time for current
    const now = Date.now();
    questionTimes[current] += (now - questionEnterTs);
    current = idx;
    questionEnterTs = Date.now();
    renderAll();
  }
  prevBtn.onclick = ()=>{ if(current>0){ goTo(current-1); } };
  nextBtn.onclick = ()=>{ if(current<questions.length-1){ goTo(current+1); } };
  submitBtn.onclick = ()=>{
    // finalize timing for current
    const now = Date.now();
    questionTimes[current] += (now - questionEnterTs);
    const answeredCount = answers.filter(a=>a!==null).length;
    // Real scoring: count where chosen index matches question.answer
    let correct = 0;
    for(let i=0;i<questions.length;i++){
      if(answers[i] !== null && answers[i] === questions[i].answer){ correct++; }
    }
    const score = correct;
    const perQSeconds = questionTimes.map(ms=> Math.round(ms/100)/10); // 0.1s precision
    const avgTime = perQSeconds.length? perQSeconds.reduce((a,b)=>a+b,0)/perQSeconds.length : 0;
    try{
      const attemptsRaw = localStorage.getItem('qgx_attempts');
      const attempts = attemptsRaw? JSON.parse(attemptsRaw): {};
      const attemptRecord = {
        id,
        answers,
        answered: answeredCount,
        correct,
        total: questions.length,
        score,
        percent: questions.length? Math.round((correct/questions.length)*100):0,
        startedAt: new Date(startedAt).toISOString(),
        durationSeconds: Math.round((Date.now() - startedAt)/1000),
        submittedAt: new Date().toISOString(),
        questionTimes: perQSeconds,
        avgQuestionTimeSeconds: Math.round(avgTime*10)/10
      };
      // If existing entry is single object convert to array; if array append; else create new array
      if(attempts[id]){
        if(Array.isArray(attempts[id])){
          attempts[id].push(attemptRecord);
        } else {
          attempts[id] = [ attempts[id], attemptRecord ];
        }
      } else {
        attempts[id] = [ attemptRecord ];
      }
      localStorage.setItem('qgx_attempts', JSON.stringify(attempts));
    }catch{}
    submitResult.hidden=false;
    submitResult.innerHTML = `<h3>Submission Recorded</h3>
      <p>Answered: ${answeredCount}/${questions.length}</p>
      <p>Correct: ${score}/${questions.length} (${questions.length? Math.round((score/questions.length)*100):0}%)</p>
      <p>Avg Time/Q: ${Math.round(avgTime*10)/10}s</p>
      <p class='muted'>Attempt saved locally.</p>
      <p><a class='link' href='analytics.html?id=${encodeURIComponent(id)}'>View Analytics</a></p>
      <p><a class='link' href='dashboard.html'>Return to Dashboard</a></p>`;
    showMessage('ok','Attempt saved');
  };
  renderAll();
})();

// Analytics page logic
(function(){
  const analyticsRoot = document.getElementById('analytics-root');
  if(!analyticsRoot) return;
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  if(!id){ analyticsRoot.innerHTML = '<p class="muted">No test id provided.</p>'; return; }
  let test=null, attempt=null;
  try{ const tests = JSON.parse(localStorage.getItem('qgx_tests')||'{}'); test = tests[id]||tests[id.toUpperCase()]; }catch{}
  let attemptList = [];
  try{ const attempts = JSON.parse(localStorage.getItem('qgx_attempts')||'{}'); const raw = attempts[id]||attempts[id?.toUpperCase()]; if(raw){ attemptList = Array.isArray(raw)? raw : [raw]; } }catch{}
  if(!test){ analyticsRoot.innerHTML = '<p class="muted">Test not found.</p>'; return; }
  if(!attemptList.length){ analyticsRoot.innerHTML = '<p class="muted">No attempts found.</p>'; return; }
  // Update page header with test name if available
  const pageTag = document.querySelector('.page-header .tag');
  if(pageTag && test.name) pageTag.textContent = `Analytics - ${test.name}`;
  // Use latest attempt for per-question review
  attempt = attemptList[attemptList.length - 1];

  const questions = test.questions||[];
  // Difficulty breakdown
  const breakdown = { easy:{ total:0, correct:0 }, medium:{ total:0, correct:0 }, hard:{ total:0, correct:0 } };
  questions.forEach((q,idx)=>{
    const d = q.difficulty || 'easy';
    if(!breakdown[d]) breakdown[d] = { total:0, correct:0 };
    breakdown[d].total++;
    if(attempt.answers[idx] === q.answer) breakdown[d].correct++;
  });
  // Incorrect list
  const incorrect = [];
  questions.forEach((q,idx)=>{
    const chosen = attempt.answers[idx];
    if(chosen !== null && chosen !== q.answer){ incorrect.push({ index: idx, question: q, chosen }); }
    if(chosen === null){ incorrect.push({ index: idx, question: q, chosen: null }); }
  });

  function pct(a,b){ return b? ((a/b)*100).toFixed(1): '0.0'; }
  function escape(s){ return String(s).replace(/</g,'&lt;'); }

  const diffTable = Object.keys(breakdown).map(d=>{
    const row = breakdown[d];
    return `<tr><td>${d}</td><td>${row.correct}/${row.total}</td><td>${pct(row.correct,row.total)}%</td></tr>`;
  }).join('');

  const incBlocks = incorrect.map(item=>{
    const q = item.question;
    const opts = q.options.map((o,i)=>{
      const isCorrect = i===q.answer;
      const isChosen = i===item.chosen;
      return `<li class='${isCorrect?"correct":''} ${isChosen && !isCorrect?"chosen":''}'>${String.fromCharCode(65+i)}. ${escape(o)}</li>`;
    }).join('');
    const timeSpent = attempt.questionTimes && attempt.questionTimes[item.index] != null ? `${attempt.questionTimes[item.index]}s` : '—';
    return `<div class='anal-q'><div class='anal-q-head'><span class='badge ${q.difficulty}'>${q.difficulty}</span> Q${item.index+1} <span class='muted' style='margin-left:8px;font-size:11px'>Time: ${timeSpent}</span></div><div class='anal-q-text'>${escape(q.text)}</div><ul class='anal-opts'>${opts}</ul></div>`;
  }).join('');

  // Attempts trend data
  const trendPercents = attemptList.map(a=> a.percent || 0);
  const firstPercent = trendPercents[0]||0;
  const lastPercent = trendPercents[trendPercents.length-1]||0;
  const improvement = lastPercent - firstPercent;

  analyticsRoot.innerHTML = `
    <h2>Analytics</h2>
    <p class='muted'>Test ID: ${escape(id)}</p>
    <div class='grid-analytics'>
      <div class='card-anal'>
        <h3>Summary</h3>
        <ul class='stats'>
          <li>Total Questions: ${questions.length}</li>
          <li>Answered: ${attempt.answered}</li>
          <li>Correct: ${attempt.correct}</li>
          <li>Accuracy: ${attempt.percent}%</li>
          <li>Duration: ${attempt.durationSeconds||0}s</li>
          <li>Started: ${escape(attempt.startedAt||'')}</li>
          <li>Submitted: ${escape(attempt.submittedAt||'')}</li>
          <li>Attempts: ${attemptList.length}</li>
          <li>Trend Improvement: ${improvement>=0? '+'+improvement: improvement}%</li>
          <li>Avg Time/Question: ${escape(String(attempt.avgQuestionTimeSeconds||0))}s</li>
          <li>Total Measured Time: ${attempt.questionTimes? attempt.questionTimes.reduce((a,b)=>a+b,0).toFixed(1):'0.0'}s</li>
        </ul>
      </div>
      <div class='card-anal'>
        <h3>Difficulty Breakdown</h3>
        <table class='diff-table'>
          <thead><tr><th>Difficulty</th><th>Correct/Total</th><th>Percent</th></tr></thead>
          <tbody>${diffTable}</tbody>
        </table>
        <div style='margin-top:16px'>
          <h4 style='margin:0 0 8px'>Accuracy Chart</h4>
          <canvas id='diffChart' width='380' height='200' style='max-width:100%'></canvas>
        </div>
      </div>
      <div class='card-anal'>
        <h3>Attempts Trend</h3>
        <canvas id='attemptTrend' width='420' height='200' style='max-width:100%'></canvas>
        <p class='muted' style='font-size:11px; margin-top:6px'>Shows accuracy (%) for each attempt in chronological order.</p>
      </div>
    </div>
    <div class='card-anal'>
      <h3>Review (Incorrect / Unanswered)</h3>
      ${incBlocks || '<p class="muted">All correct.</p>'}
    </div>
    ${attempt.questionTimes? (()=>{ const indexed = attempt.questionTimes.map((t,i)=>({t,i})); const fastest = indexed.filter(x=>x.t>0).sort((a,b)=>a.t-b.t).slice(0,3); const slowest = indexed.filter(x=>x.t>0).sort((a,b)=>b.t-a.t).slice(0,3); function list(arr){ return arr.length? '<ol class="timelist">'+arr.map(x=>`<li>Q${x.i+1}: ${x.t.toFixed(1)}s</li>`).join('')+'</ol>':'<p class="muted">No data.</p>'; } return `<div class='card-anal'><h3>Timing Extremes</h3><div class='timing-split' style='display:flex; gap:30px; flex-wrap:wrap'><div><h4 style='margin:0 0 6px'>Fastest</h4>${list(fastest)}</div><div><h4 style='margin:0 0 6px'>Slowest</h4>${list(slowest)}</div></div></div>`; })() : ''}
    <p style='margin-top:24px'><a class='link' href='dashboard.html'>Back to Dashboard</a></p>
  `;

  // Draw bar chart for difficulty accuracy
  (function drawDifficultyChart(){
    const canvas = document.getElementById('diffChart');
    if(!canvas) return;
    const ctx = canvas.getContext('2d');
    const entries = Object.keys(breakdown).map(d=>({
      label: d,
      percent: breakdown[d].total ? (breakdown[d].correct / breakdown[d].total)*100 : 0
    }));
    const padding = { top:20, left:40, right:10, bottom:30 };
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    const maxVal = 100; // percent scale
    // Y axis
    ctx.strokeStyle = '#2a2a36';
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top);
    ctx.lineTo(padding.left, canvas.height - padding.bottom);
    ctx.lineTo(canvas.width - padding.right, canvas.height - padding.bottom);
    ctx.stroke();
    // Horizontal grid lines
    ctx.strokeStyle = '#1e1e28';
    for(let y=0; y<=5; y++){
      const val = (y/5)*maxVal;
      const py = canvas.height - padding.bottom - (val/maxVal)*(canvas.height - padding.top - padding.bottom);
      ctx.beginPath(); ctx.moveTo(padding.left, py); ctx.lineTo(canvas.width - padding.right, py); ctx.stroke();
      ctx.fillStyle='#aaa'; ctx.fillText(String(val)+'%', 5, py);
    }
    // Bars
    const barAreaWidth = canvas.width - padding.left - padding.right;
    const barWidth = barAreaWidth / (entries.length * 1.6);
    entries.forEach((e,i)=>{
      const x = padding.left + i * (barWidth*1.6) + barWidth*0.3;
      const h = (e.percent/maxVal)*(canvas.height - padding.top - padding.bottom);
      const y = canvas.height - padding.bottom - h;
      const color = e.label==='easy'? '#2cffa2' : e.label==='medium'? '#ffa62c' : '#ff2c6f';
      ctx.fillStyle = color;
      ctx.fillRect(x, y, barWidth, h);
      ctx.fillStyle = '#ffffff';
      ctx.save(); ctx.translate(x + barWidth/2, canvas.height - padding.bottom + 12); ctx.rotate(-Math.PI/10); ctx.textAlign='center'; ctx.fillText(e.label, 0,0); ctx.restore();
      ctx.fillStyle = '#ddd'; ctx.textAlign='center'; ctx.fillText(e.percent.toFixed(1)+'%', x + barWidth/2, y - 10);
    });
  })();

  // Draw attempts trend chart
  (function drawAttemptsTrend(){
    const canvas = document.getElementById('attemptTrend');
    if(!canvas) return;
    const ctx = canvas.getContext('2d');
    const data = trendPercents;
    const padding = { top:20, left:40, right:10, bottom:30 };
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.font='12px sans-serif'; ctx.textBaseline='middle';
    const maxVal = 100; // percent axis
    // Axes
    ctx.strokeStyle='#2a2a36';
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top);
    ctx.lineTo(padding.left, canvas.height - padding.bottom);
    ctx.lineTo(canvas.width - padding.right, canvas.height - padding.bottom);
    ctx.stroke();
    // Grid
    ctx.strokeStyle='#1e1e28';
    for(let y=0;y<=5;y++){
      const val=(y/5)*maxVal;
      const py = canvas.height - padding.bottom - (val/maxVal)*(canvas.height - padding.top - padding.bottom);
      ctx.beginPath(); ctx.moveTo(padding.left, py); ctx.lineTo(canvas.width - padding.right, py); ctx.stroke();
      ctx.fillStyle='#aaa'; ctx.fillText(val+'%', 5, py);
    }
    // Points & line
    const usableWidth = canvas.width - padding.left - padding.right;
    const usableHeight = canvas.height - padding.top - padding.bottom;
    const step = data.length>1 ? usableWidth/(data.length-1) : 0;
    ctx.strokeStyle='#2cffa2'; ctx.lineWidth=2; ctx.beginPath();
    data.forEach((v,i)=>{
      const x = padding.left + i*step;
      const y = canvas.height - padding.bottom - (v/maxVal)*usableHeight;
      if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    });
    ctx.stroke();
    // Points
    data.forEach((v,i)=>{
      const x = padding.left + i*step;
      const y = canvas.height - padding.bottom - (v/maxVal)*usableHeight;
      ctx.fillStyle='#ff2c6f'; ctx.beginPath(); ctx.arc(x,y,5,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#ddd'; ctx.textAlign='center'; ctx.fillText(v+'%', x, y - 12);
      ctx.fillStyle='#fff'; ctx.fillText('A'+(i+1), x, canvas.height - padding.bottom + 14);
    });
  })();
})();
