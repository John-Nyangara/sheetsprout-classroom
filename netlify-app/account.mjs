import {createClient} from '@supabase/supabase-js';
const base=SHEET_API;
const entry=document.querySelector('#entry');
let auth,activeId,recovery=false,leaving=false,emailLinks=false;
const notices={
 login:['Welcome back','Sign in to open your classroom.','Sign in'],
 signup:['Create an account','Use the same email your tutor added to the class.','Create account'],
 forgot:['Reset your password','Enter your classroom email to request a reset link.','Send reset link'],
 password:['Choose a new password','Use at least eight characters.','Save password']
};
function render(mode,message=''){
 const logo=document.querySelector('.logo img'),art=document.querySelector('.hero img');
 const interactive=!!notices[mode];
 const [title,subtitle,button]=notices[mode]||['Your classroom','',null];
 entry.hidden=false;
 document.body.classList.add('signingIn');
 entry.innerHTML=`<div class="entryGrid">
   <section class="entryIntro">
    <div class="entryLogo"><img alt="" src="${logo.src}">SheetSprout</div>
    <div class="entryPicture"><img src="${art.src}" alt=""></div>
    <h1>Learn Google Sheets<br>with real data.</h1>
    <p>Practise formulas, explore a dataset and share what you discover with your tutor.</p>
   </section>
   <section class="entryCard">
    <h2>${title}</h2><p>${subtitle}</p>
    ${interactive?`<form id="accountForm">
      ${mode!=='password'?'<label>Email address<input type="email" name="email" required autocomplete="email" maxlength="240" placeholder="you@example.com"></label>':''}
      ${mode!=='forgot'?`<label>${mode==='password'?'New password':'Password'}<input type="password" name="password" minlength="${mode==='login'?1:8}" autocomplete="${mode==='login'?'current-password':'new-password'}" required></label>`:''}
      ${mode==='login'&&emailLinks?'<button type="button" data-mode="forgot" class="forgot">Forgot password?</button>':''}
      <button type="submit" class="primary">${button}</button>
     </form>`:''}
     <p id="authMessage" role="status"></p>
     ${mode==='login'||!interactive?'<a class="practiceLink" href="/practice/">Practise without signing in</a>':''}
     ${mode==='login'&&!emailLinks?'<p class="entrySwitch">Need an account or a password reset? Contact your tutor.</p>':mode==='login'?'<div class="entrySwitch">New to SheetSprout? <button data-mode="signup">Create account</button></div>':mode==='password'?'':interactive?'<div class="entrySwitch"><button data-mode="login">Back to sign in</button></div>':'<button class="outline" id="retryAccount">Try again</button>'}
   </section>
 </div>`;
 const status=document.getElementById('authMessage');
 status.textContent=message;
 entry.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>render(el.dataset.mode));
 if(!interactive){document.getElementById('retryAccount').onclick=()=>location.reload();return}
 const form=document.getElementById('accountForm');
 form.onsubmit=async event=>{
   event.preventDefault();
   const {email,password}=Object.fromEntries(new FormData(form));
   const buttons=entry.querySelectorAll('button');
   buttons.forEach(el=>el.disabled=true);
   status.textContent='Please wait…';
   const landing=location.origin+'/';
   try{
     let result;
     if(mode==='signup')result=await auth.signUp({email:email.trim(),password,options:{emailRedirectTo:landing}});
     if(mode==='login')result=await auth.signInWithPassword({email:email.trim(),password});
     if(mode==='forgot')result=await auth.resetPasswordForEmail(email.trim(),{redirectTo:landing});
     if(mode==='password')result=await auth.updateUser({password});
     if(result.error)throw result.error;
     if(mode==='forgot')return render('login','If an account exists, check your email for a password reset link.');
     if(mode==='signup'&&!result.data.session)return render('login','Check your inbox and confirm your email before signing in.');
     location.replace(landing);
   }catch(error){
     status.textContent=error.message||'Could not sign in. Please try again.';
     buttons.forEach(el=>el.disabled=false);
   }
 };
}
async function start(){
 if(!base){render('unavailable','Your tutor needs to connect the classroom server before sign-in is available.');return false}
 const waiting=setTimeout(()=>{entry.querySelector('.loading')?.replaceChildren('The classroom server is starting. The first visit can take a minute.')},3500);
 try{
   const config=await fetch(base+'/api/config',{cache:'no-store',signal:AbortSignal.timeout(95000)});
   if(!config.ok)throw Error('Classroom unavailable.');
   const settings=await config.json();
   const {url,publishableKey}=settings;
   emailLinks=settings.emailLinks===true;
   const params=new URLSearchParams(location.hash.slice(1));
   recovery=['recovery','invite'].includes(params.get('type'));
   const badLink=params.has('error')||new URLSearchParams(location.search).has('error');
   auth=createClient(url,publishableKey,{auth:{detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}}).auth;
   auth.onAuthStateChange((event,session)=>{
     if(event==='PASSWORD_RECOVERY')recovery=true;
     if(!leaving&&activeId&&(!session||activeId!==session.user.id))location.replace('/');
   });
   const {data:{session},error}=await auth.getSession();
   if(location.hash||badLink)history.replaceState(null,'','/');
   if(!session||error||badLink){
     render('login',badLink||recovery?'That email link is invalid or expired. Please request another one.':'');return false;
   }
   if(recovery){render('password');return false}
   activeId=session.user.id;
   entry.hidden=true;
   document.body.classList.remove('signingIn');
   return true;
 }catch{
   render('unavailable','We could not reach the classroom. Check your connection and try again.');return false;
 }finally{clearTimeout(waiting)}
}
async function logout(){
 if(!auth)return location.reload();
 leaving=true;
 const {error}=await auth.signOut({scope:'local'});
 if(error){leaving=false;throw error}
 location.replace('/');
}
async function request(options){
 const {data:{session}}=await auth.getSession();
 if(!session||session.user.id!==activeId)throw Error('Sign in again to continue.');
 return fetch(base+'/api/classroom',{...options,headers:{...options.headers,Authorization:`Bearer ${session.access_token}`}});
}
window.SheetAccount={start,logout,request};
