import {restaurantCatalog,restaurantBuild,recommendRestaurantCatalog,scoreRestaurantBuild,restaurantNutrients} from './restaurant-catalog.mjs?v=8.2.0';
import {EXERCISE_VARIATIONS,variationSettings,variationReviewWeeks} from './exercise-rotation.mjs?v=8.2.0';
import * as P from './progress.mjs?v=8.2.0';
import {WorkoutCoachReview} from './workout-coach-ui.mjs?v=8.2.0';
import {LiveServices,LIVE_AUTH_URL} from './live-services.mjs?v=8.2.0';
import {restaurantMealBudget,rankRestaurantMeals,restaurantOrder,restaurantMealSnapshot,restaurantMealPhoto,sourcedMenuItems} from './restaurant-meals.mjs?v=8.2.0';
import {WorkoutVoice,WORKOUT_VOICE_ENABLED} from './workout-voice.mjs?v=8.2.0';
import * as C from './core.mjs?v=8.2.0';
import {resolveLoadSetup,normalizeLoadSetup} from './equipment-loads.mjs?v=8.2.0';
import * as N from './nutrition.mjs?v=8.2.0';
import {CloudSync} from './cloud.mjs?v=8.2.0';
import {testNotification,enablePush,disablePush,calendarFile,workoutSchedule,requestPushTest} from './notifications.mjs?v=8.2.0';
import * as W from './workouts.mjs?v=8.2.0';
import {trainingStreak,dailyMotivation,streakMilestone} from './motivation.mjs?v=8.2.0';
import {ACCESSIBLE_SOURCES} from './accessible-exercises.mjs?v=8.2.0';
import {sessionPreparation} from './session-preparation.mjs?v=8.2.0';
import {buildPersonalizedProgram} from './personalized-plan.mjs?v=8.2.0';
import {smartPlanForm,personalizedProgramPreview,preparationDialogHtml,warmupRoutineHtml} from './training-options-ui.mjs?v=8.2.0';
import {applyWallBallFrame,wallBallSvg,disposeWallBallScene,WALL_BALL_DURATION} from './wall-ball.mjs?v=8.2.0';
import * as S from './supersets.mjs?v=8.2.0';
import * as T from './session-order.mjs?v=8.2.0';
import {restAfterCompletion,isCompletionRest,restPreferences,saveRestPreferences,RestTimer,RestAudio} from './rest-timers.mjs?v=8.2.0';
import {SPLITS,WORKOUT_FORMATS,TRAINING_STYLES,trainingStyle} from './training.mjs?v=8.2.0';
import {GYM_TYPES,COMMON_CABLE_ATTACHMENTS,lookupGyms,researchLink,gymResearchPrompt,buildGymAutofillPreview,applyGymAutofillPreview,sourceInfoMatchesGym,validateGymResearch} from './gyms.mjs?v=8.2.0';
import {preparePhoto,safePhoto} from './photos.mjs?v=8.2.0';
import * as R from './recipe-packs.mjs?v=8.2.0';
import * as U from './upgrade.mjs?v=8.2.0';
import {requireBetaBrowserContext,BetaBrowserContextError,invalidateChangedTabSession} from './beta-browser-context.mjs?v=8.2.0';
import {betaEntryHtml,temporaryBetaFailure,BETA_TEMPORARY_MESSAGE,joinBetaAccount,rememberBetaAdmission,savedBetaAdmission,forgetBetaAdmission} from './beta-entry.mjs?v=8.2.0';
const $=id=>document.getElementById(id);
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const foodQuantity=(q,unit)=>h(N.formatQuantity(q,unit,N.measurementSystem(state?.profile)));
const number=v=>Math.round((+v||0)*10)/10;
const option=(v,label,current)=>`<option value="${h(v)}" ${String(v)===String(current)?'selected':''}>${h(label)}</option>`;
const field=(label,name,value='',type='text',extra='')=>`<label class="field">${label}<input name="${name}" type="${type}" value="${h(value)}" ${extra}></label>`;
const select=(label,name,values,current)=>`<label class="field">${label}<select name="${name}">${values.map(v=>option(Array.isArray(v)?v[0]:v,Array.isArray(v)?v[1]:v,current)).join('')}</select></label>`;
const button=(label,action,attrs='',cls='')=>`<button type="button" class="btn ${cls}" data-action="${action}" ${attrs}>${label}</button>`;
const focusSummary=preset=>preset.summary.replace(/ · [^·]+ rest$/,' · 60 sec between sets');
let media={exercises:[],assets:[],lookup:{}};
let runtimeConfig={};
const localPreview=document.documentElement?.dataset?.preview==='local';
const testCloudPreview=document.documentElement?.dataset?.preview==='test-cloud';
const testCloudProject='bhyrrxrpqaxiwpfxnwpa';
const previewProject=document.documentElement?.dataset?.testProject;
const betaAdmissionPage=document.documentElement?.dataset?.betaAdmission==='menei';
let betaAdmissionConfig=betaAdmissionPage;
const store=new C.LocalStore(localStorage);
const workoutVoice=WORKOUT_VOICE_ENABLED?new WorkoutVoice({storage:localStorage,getScope:()=>store.scope}):null;
let state,view='today',selectedDate=C.iso(),nutritionTab='meals',libraryFilter={q:'',group:'All',gym:'All',equipment:'All',category:'All'},libraryLimit=36,programOffset=0;
let openingPhase='pending',openingTimer=null,openingDeadline=0,openingRun=0,openingFrame=0,openingStarted=0;
let restTimer=null;const restAudio=new RestAudio();let restReturnFocus=null;
const navItems=[['today','◫','Home'],['program','▦','Program'],['library','◇','Library'],['nutrition','◉','Nutrition'],['history','↗','History'],['settings','⚙','Settings']];
const progressFilters={history:{period:'90'},detail:{period:'all'}};
const progressSelected={history:null,detail:null};
let cloud,liveServices,workoutCoach;
let betaTemporaryFailure=null;
let betaMember=null,betaVerifiedUser=null,betaAdmissionSequence=0,betaConnectionSequence=0,betaAdmissionContext=null,betaNetworkAdmission=false,betaActionSequence=0,betaEntryBusy=false,betaEntryEmail='',betaEntryMessage='',betaRecovery=new URLSearchParams(location.hash.slice(1)).get('type')==='recovery',betaMediaLoaded=false;
const needsBetaAdmission=()=>betaAdmissionConfig||runtimeConfig.betaAdmissionRequired===true;
const hasBetaWorkspace=()=>!!state&&!!betaMember&&betaMember.userId===cloud.session?.user?.id&&state.ownerId===betaMember.userId;
const canUseBetaNetwork=()=>navigator.onLine!==false&&betaNetworkAdmission&&hasBetaWorkspace()&&!!betaAdmissionContext&&cloud.isCurrentAccount(betaAdmissionContext);
const gymResearchAvailable=()=>navigator.onLine!==false&&(runtimeConfig.gymResearchReady===true&&(!needsBetaAdmission()||canUseBetaNetwork())||!testCloudPreview&&!localPreview&&liveServices?.enabled===true&&!!cloud.session);
const canUsePush=()=>runtimeConfig.pushServiceReady===true&&(!needsBetaAdmission()||canUseBetaNetwork()&&betaMember?.role==='owner');
let workspaceGeneration=0;
const formContexts=new WeakMap();
function workspaceContext(){return {scope:store.scope,ownerId:state?.ownerId??null,accountVersion:cloud?.accountVersion,generation:workspaceGeneration}}
function programInputsSignature(){return C.canonicalJson({training:state.training,logs:state.logs,plan:state.plan,gyms:state.gyms,gymSchedules:state.gymSchedules,avoided:state.avoided,customExercises:state.customExercises,routines:state.routines,profile:{age:state.profile.age,units:state.profile.units}})}
function requireWorkspaceContext(context){if(!context||context.scope!==store.scope||context.ownerId!==(state?.ownerId??null)||context.accountVersion!==cloud?.accountVersion||context.generation!==workspaceGeneration)throw Error('Your account changed. Start this action again in the current account.')}
function bindWorkspaceForms(){for(const form of document.querySelectorAll('#modalBody form, #app form'))formContexts.set(form,workspaceContext())}
function requireCurrentForm(form){if(form.isConnected===false)throw Error('This form is no longer open. Start this action again.');if(formContexts.has(form))requireWorkspaceContext(formContexts.get(form))}
function cancelWorkspaceDrafts(){workoutCoach?.cancel();pauseRestTimer();workspaceGeneration++;cancelGymSearch();pendingProgram=null;pendingPreparation=null;pendingMeals=null;pendingBackup=null;backupReadSequence++;pendingRecipeImport=null;pendingGymSource=null;pendingGymPreview=null;gymSelectedResearch=null;gymEditContext=null;gymResearchLocations=[];gymResearchContext=null;clearTimeout(recipeFilter.timer);clearTimeout(libraryFilter.timer);if($('modal').open)$('modal').close();$('modalBody').innerHTML=''}
function notify(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('toast').classList.remove('show'),4000)}
function fail(e){const message=e?.message||String(e);const out=document.querySelector('dialog[open] .error')||document.querySelector('#app .error');if(out)out.textContent=message;notify(message)}
function save({render=false,sync=true}={}){state.updatedAt=C.now();state.notificationSchedule=Object.fromEntries(Array.from({length:60},(_,i)=>{const d=C.addDays(C.iso(),i),day=C.daySummary(state,d);return [d,day]}));try{store.save(state)}catch(e){throw Error('This change could not be saved to device storage. Your saved data was not cleared. Export a backup before retrying.');}if(sync)cloud?.schedule();if(render)draw()}
function setCloudStatus(s){$('cloudStatus').textContent=s;const target=$('connectionStatus');if(target)target.textContent=s}
cloud=new CloudSync({storage:localStorage,disabled:localPreview||(testCloudPreview&&previewProject!==testCloudProject),allowedProject:testCloudPreview?testCloudProject:null,getState:()=>state,applyState:s=>{state=s;seedRecipes();store.save(state);if(!document.querySelector('dialog[open]')&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))draw()},onStatus:setCloudStatus,canPush:canUsePush,canSync:()=>!!state&&(!needsBetaAdmission()||canUseBetaNetwork())&&!document.querySelector('dialog[open]')&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName),onAccount:async user=>{if(needsBetaAdmission())return betaAccountChanged(user);const scope=user?.id||'guest';if(store.scope===scope){if(user)state.ownerId=user.id;await enrollLiveAccount();return}cancelWorkspaceDrafts();$('app').innerHTML='';const old=state,wasGuest=store.scope==='guest'&&old.ownerId==null;store.snapshot();cloud.preferRemoteOnFirstSync=!localStorage.getItem('MGT_BETA_V8:'+scope);state=store.load(scope);if(user){state.ownerId=user.id;if(wasGuest&&!Object.keys(state.logs).length&&!Object.keys(state.plan).length&&Object.values(old.logs).some(l=>l.exercises?.some(e=>e.sets?.some(s=>s.done)))&&confirm('Import this device’s guest workouts into this signed-in account?')){state=C.mergeStates(state,old,{}).state;cloud.preferRemoteOnFirstSync=false;}state.ownerId=user.id}seedRecipes();save({sync:false});draw();await enrollLiveAccount()}});
liveServices=new LiveServices(cloud);
async function enrollLiveAccount(){
 if(testCloudPreview||localPreview||!liveServices?.enabled||navigator.onLine===false)return;
 try{await liveServices.admit()}catch{/* AI service availability cannot prevent cloud sign-in/sync. */}
 if(view==='settings'&&state&&!document.querySelector('dialog[open]')&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))draw();
}
function liveBetaStatusHtml(){
 if(testCloudPreview||localPreview||!liveServices?.enabled)return '';
 const admission=liveServices.admission?.userId===cloud.session?.user?.id?liveServices.admission:null;
 return `<div class="card"><h2>AI gym beta</h2><p class="sub">${!cloud.session?'Sign in to MENEI to check your beta place.':admission?.joined?'Your MENEI account has a beta place. AI searches use your remaining allowance; earlier attempts count toward the five-attempt limit.':admission?.full?'The 20-person AI beta is full. Please wait for more places; no email waitlist has been created. Your saved training and nutrition remain available.':'Beta admission is temporarily unavailable. Your saved data and cloud sync are preserved. Try again later.'}</p><p class="tiny">First 20 accounts · five attempts each · earlier usage counts. No separate AI account or download.</p></div>`;
}
store.onQuota=()=>cloud.compactLocalSyncBase(store.scope);
function seedRecipes(){state.leftovers??=[];state.routines??=[];state.resolvedConflicts??=[];N.addOriginalRecipes(state);C.restoreGeneratedSessionSizes(state)}
function showBetaEntry(message=betaEntryMessage){
 betaEntryMessage=message;
 $('nav').innerHTML='';$('mobileNav').innerHTML='';$('pageTitle').textContent='MENEI account';
 $('profileButton').innerHTML='';$('profileButton').hidden=true;
 for(const item of document.querySelectorAll('[data-action="tutorial"]'))item.hidden=true;
 $('app').innerHTML=betaEntryHtml({email:betaEntryEmail||cloud.session?.user?.email||'',message,recovery:betaRecovery,available:!cloud.disabled&&runtimeConfig.betaAdmissionRequired===true,signedIn:!!betaVerifiedUser&&betaVerifiedUser===cloud.session?.user?.id,busy:betaEntryBusy,temporary:!!betaTemporaryFailure,localAvailable:canContinueBetaLocal()});
 bindWorkspaceForms();
}
function pauseBetaWorkspace(){
 betaNetworkAdmission=false;betaAdmissionContext=null;cloud.stop();cancelWorkspaceDrafts();
 if(state)store.snapshot();
 state=undefined;betaMember=null;betaVerifiedUser=null;
}
function forgetDeniedBetaAdmission(error,userId){if(error?.status===401||error?.status===403||['BETA_FULL','INVALID_ADMISSION'].includes(error?.code))forgetBetaAdmission(localStorage,testCloudProject,userId)}
function canContinueBetaLocal(){return !!betaTemporaryFailure&&betaTemporaryFailure.allowLocal!==false&&!betaRecovery&&testCloudPreview&&previewProject===testCloudProject&&cloud.config?.url==='https://'+testCloudProject+'.supabase.co'&&cloud.isCurrentAccount(betaTemporaryFailure)&&!!savedBetaAdmission(localStorage,testCloudProject,betaTemporaryFailure.userId)}
function showBetaFailure(error,context,{allowLocal=true}={}){
 if(!cloud.isCurrentAccount(context))return;
 forgetDeniedBetaAdmission(error,context.userId);pauseBetaWorkspace();
 betaTemporaryFailure=temporaryBetaFailure(error)?{...context,allowLocal}:null;
 showBetaEntry(betaTemporaryFailure?BETA_TEMPORARY_MESSAGE:error.message);
}
async function betaAccountChanged(user,{localOnly=false}={}){
 betaTemporaryFailure=null;
 const attempt=++betaAdmissionSequence,context=cloud.accountContext(),offline=navigator.onLine===false||localOnly;
 pauseBetaWorkspace();betaVerifiedUser=user?.id||null;betaEntryEmail=user?.email||betaEntryEmail;
 showBetaEntry(user?'Checking your MENEI beta place…':'Sign in to open your MENEI workspace.');
 if(!user||betaRecovery)return;
 try{
  let member;
  if(offline){
   if(user.id!==context.userId)throw Error('The MENEI account changed. Reconnect and sign in again. Your saved data is preserved.');
   if(!testCloudPreview||previewProject!==testCloudProject||cloud.disabled||cloud.config?.url!=='https://'+testCloudProject+'.supabase.co')throw Error('Reconnect to verify your MENEI beta place. Your saved data is preserved.');
   member=savedBetaAdmission(localStorage,testCloudProject,user.id);
   if(!member)throw Error('Reconnect and sign in to verify this MENEI account before opening its saved workspace. Your saved data is preserved.');
  }else member=await joinBetaAccount(cloud);
  cloud.requireCurrentAccount(context);if(attempt!==betaAdmissionSequence)return;
  if(!offline)rememberBetaAdmission(localStorage,testCloudProject,member);
  if(!betaMediaLoaded){
   if(offline){try{const response=await globalThis.caches?.match(new URL('./media-manifest.json',location.href).href);if(response?.ok){media=await response.json();betaMediaLoaded=true}}catch{}}
   else{const response=await fetch('./media-manifest.json');if(response.ok)media=await response.json();betaMediaLoaded=true}
   cloud.requireCurrentAccount(context);if(attempt!==betaAdmissionSequence)return;
  }
  const scope=member.userId;
  if(offline){const raw=localStorage.getItem('MGT_BETA_V8:'+scope);if(!raw)throw Error('No saved workspace is available for this account on this device. Reconnect and sign in.');const saved=JSON.parse(raw);C.validateState(saved);if(saved.ownerId!==scope)throw Error('The saved workspace belongs to a different account. Reconnect and sign in.')}
  cloud.preferRemoteOnFirstSync=!localStorage.getItem('MGT_BETA_V8:'+scope);
  state=store.load(scope);state.ownerId=scope;betaMember=member;seedRecipes();save({sync:false});
  restoreRestTimer();
  view='today';if(location.hash==='#recipes'){view='nutrition';nutritionTab='recipes'}
  if(location.hash==='#program')view='program';if(location.hash==='#library')view='library';
  $('profileButton').hidden=false;for(const item of document.querySelectorAll('[data-action="tutorial"]'))item.hidden=false;
  betaNetworkAdmission=!offline&&navigator.onLine!==false;betaAdmissionContext=betaNetworkAdmission?cloud.accountContext():null;
  betaEntryMessage='';draw();if(betaNetworkAdmission)cloud.start();else cloud.status(localOnly?'Cloud unavailable · Saved on this device. Retry the cloud connection to sync.':'Offline · Saved on this device. Cloud and AI resume after MENEI admission is verified.');
 }catch(error){if(attempt===betaAdmissionSequence&&cloud.isCurrentAccount(context)){showBetaFailure(error,context)}throw error}
}
// The beta needs errors to reach its admission gate; the general cloud restore
// intentionally reports failures only as status messages.
async function restoreBetaSession(){
 betaTemporaryFailure=null;
 if(navigator.onLine===false)return betaAccountChanged(cloud.session?.user);
 if(!cloud.session)return betaAccountChanged(null);
 const connection=betaConnectionSequence;
 let context=cloud.accountContext();
 try{
  await cloud.refresh();cloud.requireCurrentAccount(context);if(connection!==betaConnectionSequence)return;
  if(navigator.onLine===false)return betaAccountChanged(cloud.session.user);
  const user=await cloud.request('/auth/v1/user');cloud.requireCurrentAccount(context);if(connection!==betaConnectionSequence)return;
  cloud.saveSession({...cloud.session,user});context=cloud.accountContext();
  await betaAccountChanged(user);cloud.requireCurrentAccount(context);
  if(canUseBetaNetwork())await cloud.sync();
 }catch(error){if(connection===betaConnectionSequence&&cloud.isCurrentAccount(context)){showBetaFailure(error,context)}throw error}
}
async function betaEntryAction(action){
 if(!needsBetaAdmission())return;
 if(betaEntryBusy&&action!=='signout')return;
 const form=$('betaEntryForm'),email=form?.elements.email?.value?.trim()||betaEntryEmail,password=form?.elements.password?.value||'';
 betaEntryEmail=email;
 const attempt=++betaActionSequence;
 betaEntryBusy=true;
 try{
  if(action==='signout'){betaRecovery=false;const disabled=cloud.disabled;if(navigator.onLine===false)cloud.disabled=true;try{await cloud.signOut()}finally{cloud.disabled=disabled}return}
  if(action==='offline'){
   if(!canContinueBetaLocal())throw Error('Reconnect and verify this MENEI account before opening its saved workspace.');
   const context=betaTemporaryFailure;cloud.requireCurrentAccount(context);
   cloud.disabled=false;runtimeConfig={supabase:cloud.config,pushServiceReady:false,gymResearchReady:false,betaAdmissionRequired:true};
   await betaAccountChanged(cloud.session.user,{localOnly:true});return;
  }
  if(action==='retry'){
   if(navigator.onLine===false){await restoreBetaSession();return}
   const connection=++betaConnectionSequence;++betaAdmissionSequence;betaTemporaryFailure=null;
   pauseBetaWorkspace();showBetaEntry('Rechecking your MENEI account and beta place…');
   await loadRuntimeConfig();if(connection!==betaConnectionSequence)return;await restoreBetaSession();return;
  }
  if(navigator.onLine===false)throw Error('Reconnect to sign in or update your MENEI account. Your saved data is preserved.');
  if(cloud.disabled||runtimeConfig.betaAdmissionRequired!==true)throw Error('The private beta connection is unavailable. Retry the connection to continue.');
  if(action==='password'){
   if(!betaRecovery)throw Error('Open the password reset link from your email first.');
   await cloud.changePassword(password);betaRecovery=false;await betaAccountChanged(cloud.session?.user);return;
  }
  if(!email)throw Error('Enter your MENEI account email.');
  if(action==='reset'){await cloud.resetPassword(email);betaEntryMessage='Check your email for the MENEI password reset link.';return}
  if(!password)throw Error('Enter your MENEI account password.');
  if(action==='signin')await cloud.signIn(email,password);
  if(action==='signup'){const result=await cloud.signUp(email,password);if(!result.access_token){cloud.status('Signup request received.');betaEntryMessage='Request received. If email confirmation is needed, check your inbox and spam folder. Already have a MENEI account? Choose Sign in & join beta, or Reset password.'}}
 }catch(error){if(attempt===betaActionSequence){if(temporaryBetaFailure(error)){showBetaFailure(error,cloud.accountContext(),{allowLocal:action!=='signin'||cloud.session?.user?.email?.toLowerCase()===email.toLowerCase()});notify(BETA_TEMPORARY_MESSAGE)}else{betaEntryMessage=error.message;notify(error.message)}}}
 finally{if(attempt===betaActionSequence){betaEntryBusy=false;if(!hasBetaWorkspace())showBetaEntry()}}
}
async function loadRuntimeConfig(){
 if(!testCloudPreview){
  liveServices.configure(null);
  try{const response=await fetch('./config.json',{cache:'no-store'});if(response.ok)runtimeConfig=await response.json();if(!localPreview&&runtimeConfig.supabase?.url&&!cloud.config)cloud.configure(runtimeConfig.supabase.url,runtimeConfig.supabase.key);if(!localPreview&&runtimeConfig.vapidPublicKey&&(!cloud.config||cloud.config.url===runtimeConfig.supabase?.url))localStorage.setItem('MGT_BETA_VAPID',runtimeConfig.vapidPublicKey)}catch{runtimeConfig={}}
  if(!localPreview&&location.origin==='https://412doubleb.github.io'&&location.pathname?.startsWith('/Muscle-Growth-Tracker/'))try{const response=await fetch('./live-services.json',{cache:'no-store',credentials:'omit',redirect:'error'});if(response.ok)liveServices.configure(await response.json())}catch{/* Provider outage never prevents local opening. */}
  return;
 }
 let failure='The test connection could not be reached. Check your connection and retry.';
 let receivedConfigResponse=false;
 try{
  if(previewProject!==testCloudProject){failure='This preview is not linked to the isolated test project. Reopen the latest private preview.';throw Error()}
  if(betaAdmissionPage&&navigator.onLine===false){
   if(cloud.disabled||cloud.config?.url!=='https://'+testCloudProject+'.supabase.co'){failure='Reconnect to verify the private beta connection. Your saved data is preserved.';throw Error()}
   runtimeConfig={supabase:cloud.config,pushServiceReady:false,gymResearchReady:false,betaAdmissionRequired:true};return;
  }
  const response=await fetch(betaAdmissionPage?'/api/preview-config':'./api/preview-config',{cache:'no-store',credentials:'same-origin',redirect:'error'});
  receivedConfigResponse=true;
  if(!response.ok){
   if(!betaAdmissionPage&&(response.status===401||response.status===403))throw new BetaBrowserContextError('Open Beta admission and sign in with your enrolled ChatGPT account. Saved device data is preserved.');
   failure=response.status===404?'The test connection setup is missing. Refresh the latest private preview and report this setup error if it persists.':response.status===503?'The private preview test connection has not been configured. Please report this setup error.':'The test connection setup is temporarily unavailable. Retry and report this setup error if it persists.';
   throw Object.assign(Error(failure),{status:response.status});
  }
  failure='The preview returned an invalid test connection response. Refresh the latest preview and report this setup error if it persists.';
  const config=await response.json();
  if(config?.betaAdmissionRequired===true)betaAdmissionConfig=true;
  if(typeof config?.pushServiceReady!=='boolean'||config.pushServiceReady&&(config.pushPilot!=='private-test'||!/^B[A-Za-z0-9_-]{86}$/.test(config.vapidPublicKey||''))||typeof config.supabase?.url!=='string'||typeof config.supabase?.key!=='string'||!config.supabase.key){failure='The private preview test connection is incomplete. Refresh the latest preview and report this setup error if it persists.';throw Error()}
  if(config.supabase.url.replace(/\/$/,'')!=='https://'+testCloudProject+'.supabase.co'){failure='The preview returned a different backend. Cloud is paused to keep your live app separate; please report this setup error.';throw Error()}
  failure='The private preview public test connection is invalid. Please report this setup error.';
  if(betaAdmissionPage&&config.betaAdmissionRequired!==true)throw Error();
  if(config.betaAdmissionRequired!==true&&(Object.hasOwn(config,'betaAccountContext')||Object.hasOwn(config,'betaMemberRole')))requireBetaBrowserContext(localStorage,config.betaAccountContext);
  cloud.disabled=false;cloud.configure(config.supabase.url,config.supabase.key);runtimeConfig={supabase:cloud.config,pushServiceReady:config.pushServiceReady,...(config.pushServiceReady?{vapidPublicKey:config.vapidPublicKey}:{}),gymResearchReady:config.gymResearchReady===true,workoutCoachReady:config.workoutCoachReady===true,...(config.betaAdmissionRequired===true?{betaAdmissionRequired:true,betaPhase:config.betaPhase,betaStorageReady:config.betaStorageReady===true}:{})};
 }catch(error){
  if(needsBetaAdmission()&&receivedConfigResponse&&!temporaryBetaFailure(error))forgetBetaAdmission(localStorage,testCloudProject,cloud.session?.user?.id);
  if(error instanceof BetaBrowserContextError){cloud.disabled=true;cloud.stopped=true;throw error}
  runtimeConfig={};cloud.disabled=true;cloud.stopped=true;cloud.status('Test cloud unavailable · Saved on this device. '+failure);if(needsBetaAdmission())throw temporaryBetaFailure(error)?error:Error(failure);
 }
}
function safeWebUrl(url){try{const u=new URL(url);return u.protocol==='https:'?u.href:''}catch{return ''}}
function avatarHtml(p,small=false){const photo=safePhoto(p.photo);return `<span class="avatar ${small?'avatarSmall':''}">${photo?`<img src="${h(photo)}" alt="Your profile photo">`:h(p.name?.trim()?.[0]?.toUpperCase()||'M')}</span>`}
function nutritionSetup(){openModal(`<div class="eyebrow">Your food, your goal</div><p class="sub">Choose your nutrition options here. You can return to them any time in Settings → Nutrition options.</p>${renderTargets(true)}`)}
function workoutSelect(){const groups=[...new Set(W.workoutChoices(state).map(o=>o.group))];return `<label class="field">Session title / workout<select name="workoutChoice" id="workoutChoice"><option value="keep">Keep current: ${h(current().title)}</option>${groups.map(g=>`<optgroup label="${h(g)}">${W.workoutChoices(state).filter(o=>o.group===g).map(o=>option(o.id,o.title,'keep')).join('')}</optgroup>`).join('')}<optgroup label="Automatic"><option value="match-gym">Match current workout to this gym</option><option value="auto">Auto-generate for this gym</option></optgroup></select></label>`}
function refreshSessionEditPreview({resetConditioning=false}={}){
 const form=$('dayForm'),output=$('workoutChoicePreview');
 if(!form?.elements?.workoutChoice||!form.elements.date||!form.elements.gymId||!form.elements.adjust||!form.elements.runMinutes||!form.elements.saunaMinutes||!output)return;
 const from=form.dataset.from||selectedDate,values=()=>({choice:form.elements.workoutChoice.value,date:form.elements.date.value,gymId:form.elements.gymId.value,adjust:form.elements.adjust.value,runMinutes:form.elements.runMinutes.value,saunaMinutes:form.elements.saunaMinutes.value});
 let day,result,error;
 try{
  requireCurrentForm(form);const draft=values();
  day=W.workoutFromChoice(C.clone(state),draft.choice,['keep','match-gym'].includes(draft.choice)?from:draft.date,draft.gymId);
  if(resetConditioning&&draft.choice!=='keep'){form.elements.runMinutes.value=day.run?.minutes||0;form.elements.saunaMinutes.value=day.sauna?.minutes||0}
  result=W.editSession(C.clone(state),from,values());day=result.state.logs[result.date];
 }catch(cause){error=cause}
 const draft=values(),gymName=id=>state.gyms.find(g=>g.id===id)?.name||'Choose an active gym',countLabel=value=>{const count=value.exercises?.length||0,target=value.plannedExerciseCount??count;return value.kind==='strength'?`${count} of ${target} planned exercises`:`${count} exercises · ${value.kind||'session'}`};
 const notes=value=>(value.notes||[]).length?`<ul>${[...new Set(value.notes)].map(note=>`<li>${h(note)}</li>`).join('')}</ul>`:'';
 let future='';
 if(draft.adjust==='regenerate'){
  if(result){const dates=Array.from({length:28},(_,i)=>C.addDays(draft.date,i+1)),rebuilt=dates.filter(date=>result.state.logs[date]&&!W.hasEntries(state.logs[date])).map(date=>result.state.logs[date]),protectedCount=dates.filter(date=>W.hasEntries(state.logs[date])).length;
   future=`<h3>Next 28 days</h3><p>${rebuilt.length} rebuilt days · ${rebuilt.filter(value=>value.kind==='strength').length} strength sessions · ${protectedCount} entered days protected.</p><details><summary>Review rebuilt days</summary><ul>${rebuilt.map(value=>`<li>${h(value.date)} · ${h(value.title)} · ${h(gymName(value.gymId))} · ${h(countLabel(value))}${notes(value)}</li>`).join('')}</ul></details>`;
  }else future='<h3>Next 28 days</h3><p>Future days cannot be rebuilt with these choices. Nothing has been saved.</p>';
 }
 const issues=error?.code==='AUTOMATIC_WORKOUT_REVIEW'&&Array.isArray(error.issues)?`<ul>${error.issues.map(issue=>`<li><b>${h(issue.date)} · ${h(issue.title)}</b><div>${h(gymName(issue.gymId))} · ${h(issue.count)} of ${h(issue.plannedExerciseCount)} planned exercises</div>${notes(issue)}</li>`).join('')}</ul>`:'';
 output.innerHTML=`${day?`<b>${h(day.title)}</b><p class="sub">${h(draft.date)} · ${h(gymName(draft.gymId))} · ${h(countLabel(day))}</p><p class="sub">Run: ${h(draft.runMinutes)} min · Sauna: ${h(draft.saunaMinutes)} min</p><p class="sub">${day.exercises.map(exercise=>h(exercise.name)).join(' · ')||h(day.kind)}</p>${notes(day)}`:''}${future}${error?`<div class="warningText" role="alert">${h(error.message||String(error))}${issues}</div>`:''}<p class="tiny">This is a preview. Nothing changes until you save the session.</p>`;
 const submit=$('saveSession');if(submit)submit.disabled=!!error;if(!error){const errorOutput=$('sessionEditError');if(errorOutput)errorOutput.textContent=''}
 return !error;
}
function gymLookupResults({locations=null,live=false}={}){
 if(!live)cancelGymSearch();
 const form=$('gymForm'),draft=gymDraft(form),name=draft.name,location=draft.location,matches=locations||lookupGyms(name,location);
 gymResearchLocations=matches;gymResearchContext={form,ownerId:state.ownerId,scope:store.scope,accountVersion:cloud.accountVersion,fingerprint:gymDraftFingerprint(draft)};pendingGymPreview=null;gymSelectedResearch=null;
 const sources=g=>[...new Set([g.url,...(g.sources||[]).map(source=>source.url)].filter(url=>safeWebUrl(url)))];
 const equipment=g=>{
  const published=g.equipment.filter(item=>item.status==='published'),names=new Set(published.map(item=>item.name));
  const estimated=[...(g.estimatedEquipment||[]),...g.equipment.filter(item=>item.status==='estimated')].filter(item=>!names.has(item.name));
  const rows=(items,estimate)=>items.length?`<h4>${estimate?'Estimated from broader gym research':'Published for this location'}</h4><ul>${items.map(item=>`<li><b>${h(item.name)}</b> <span class="tag ${estimate?'amber':'gray'}">${estimate?'Estimated · broader search':'Published'}</span><div class="tiny">${h(item.detail)}${item.checked?' · checked '+h(item.checked):''}${item.sourceUrl?` · <a href="${h(safeWebUrl(item.sourceUrl))}" target="_blank" rel="noopener">${estimate?'Estimate source':'Equipment source'}</a>`:''}</div></li>`).join('')}</ul>`:'';
  return rows(published,false)+rows(estimated,true)+'<p class="sub">Choose Use this location to open the combined equipment proposal, including common setup estimates for your selected gym type.</p>';
 };
 const setup=g=>g.setup&&GYM_TYPES[g.setup.gymType]?`<p class="sub">Suggested setup: <b>${h(GYM_TYPES[g.setup.gymType].label)}</b>. ${h(g.setup.basis)} <a href="${h(safeWebUrl(g.setup.sourceUrl))}" target="_blank" rel="noopener">Setup source</a>. Common setup suggestions remain estimates for this location.</p>`:'';
 $('gymLookupResults').innerHTML=`<p class="sub">${live?'AI-researched location candidates. Check the exact address and operating status before choosing.':'Source-backed directory · checked October 18, 2026. Match the exact address before choosing.'} Published information is not a physical inventory audit.</p>${matches.map(g=>`<div class="card compact"><h3>${h(g.name)}</h3><p class="sub">${h(g.address)}</p><span class="tag amber">${h(g.status||'Operating status needs review')}</span>${equipment(g)}${setup(g)}${g.amenities?.length?`<p class="sub">Location notes · check the sources: ${h(g.amenities.join(' · '))}</p>`:''}<p class="tiny">Unverified: ${h((g.unknown||[]).join('; ')||'Check equipment availability and condition at the location.')}</p>${sources(g).length?`<p class="tiny">Research sources${g.checked?' · checked '+h(g.checked):''}: ${sources(g).map((url,index)=>`<a href="${h(safeWebUrl(url))}" target="_blank" rel="noopener">Source ${index+1}</a>`).join(' · ')}</p>`:''}${button('Use this location','apply-gym-source',`data-id="${h(g.id)}"`,'small')}</div>`).join('')||`<p class="sub">${live?'No location candidates could be confirmed from this search. Your draft is unchanged. Published lookup and common setup suggestions are still available.':needsBetaAdmission()?'No exact published match yet. Search with AI above, or choose a common gym setup below.':'No exact researched match yet. Choose a common gym setup below, or use the ChatGPT research link to investigate this location.'}</p>`} ${needsBetaAdmission()?'':`<div class="row wrap"><a class="btn small" href="${h(researchLink(name,location))}" target="_blank" rel="noopener">Ask ChatGPT to research this gym ↗</a>${button('Copy research prompt','copy-gym-prompt','','small')}</div>`}<p class="tiny">${live?'AI research may miss equipment. Choose a candidate to preview its suggestions; adding them to the checklist and saving remain separate actions.':runtimeConfig.gymResearchReady===true?'Live AI search is available separately above.':needsBetaAdmission()?'Published lookup and editable common equipment suggestions are available while live AI search is unavailable.':'This published directory does not run live AI searches. The ChatGPT link opens a separate research conversation.'}</p>`;
}
let pendingGymSource=null,pendingGymPreview=null,gymSelectedResearch=null,gymEditContext=null,gymSearchSequence=0,gymResearchLocations=[],gymResearchContext=null,gymSearchTask=null;
const gymLimitForDisplay=value=>state.profile.units==='kg'?Math.round((+value||0)*.45359237*100)/100:+value||0;
function gymLimitFromInput(value,previous={}){const amount=+value;if(amount===gymLimitForDisplay(previous.dbMax))return +previous.dbMax||0;return state.profile.units==='kg'?amount/.45359237:amount}
function gymDraft(form=$('gymForm')){
 const previous=state.gyms.find(g=>g.id===gymEditContext?.id)||{};
 const value=(name,fallback='')=>form.elements?.[name]?.value??fallback;
 const inputs=[...document.querySelectorAll('#gymForm [name=equipment]')];
 return {...previous,name:value('name',previous.name),location:value('location',previous.location),address:value('address',previous.address),gymType:value('gymType',previous.gymType||'custom'),inventory:inputs.length?inputs.filter(input=>input.checked).map(input=>input.value):(previous.inventory||[]).slice(),dbMax:form.elements?.dbMax?gymLimitFromInput(value('dbMax'),previous):(+previous.dbMax||0),increment:+value('increment',previous.increment||5)||5,notes:value('notes',previous.notes)};
}
const gymQuery=draft=>({name:draft.name||'',location:draft.location||'',address:draft.address||''});
const gymDraftFingerprint=draft=>C.canonicalJson({query:gymQuery(draft),gymType:draft.gymType,inventory:draft.inventory.slice().sort(),dbMax:draft.dbMax,increment:draft.increment,notes:draft.notes});
const gymConfirmationFingerprint=draft=>C.canonicalJson({query:gymQuery(draft),inventory:draft.inventory.slice().sort(),dbMax:draft.dbMax});
function gymIdentityChanged(previous,draft){return ['name','location','address'].some(key=>C.norm(previous[key]||'')!==C.norm(draft[key]||''))}
function gymDraftSource(draft){
 if(pendingGymSource&&sourceInfoMatchesGym(pendingGymSource,gymQuery(draft)))return pendingGymSource;
 const previous=state.gyms.find(g=>g.id===gymEditContext?.id);
 return previous&&!gymIdentityChanged(previous,draft)?previous.sourceInfo||null:null;
}
function retainedGymResearch(draft){
 const selected=gymSelectedResearch;
 if(!selected)return null;
 if(!$('modal').open||selected.form!==$('gymForm')||selected.ownerId!==state.ownerId||selected.scope!==store.scope||selected.accountVersion!==cloud.accountVersion||!sourceInfoMatchesGym({requestSignature:selected.signature},gymQuery(draft))){gymSelectedResearch=null;pendingGymPreview=null;return null}
 return selected.research;
}
function refreshGymEvidence(){
 if(!gymEditContext)return;const draft=gymDraft();retainedGymResearch(draft);const source=gymDraftSource(draft),confirmed=gymEditContext.confirmedAt&&gymEditContext.confirmedFingerprint===gymConfirmationFingerprint(draft);
 for(const el of document.querySelectorAll('#gymForm [data-equipment-evidence]')){
  const name=el.dataset.equipmentEvidence,published=source?.equipment?.find(item=>item.name===name&&item.status==='published'),estimated=source?.estimates?.find(item=>item.name===name);
  el.innerHTML=confirmed&&draft.inventory.includes(name)?'<span class="tag gray">Confirmed by you</span>':published?'<span class="tag gray">Published</span>':estimated?`<span class="tag amber">${estimated.basis==='wider-web'?'Estimated · broader search':'Estimated · common setup'}</span><span class="tiny">${h(estimated.detail)}${estimated.sourceUrl?` · <a href="${h(safeWebUrl(estimated.sourceUrl))}" target="_blank" rel="noopener">Estimate source</a>`:''}</span>`:'';
 }
}
function previewGymAutofill(research=null){
 cancelGymSearch();const form=$('gymForm');if(!gymEditContext)throw Error('Open gym setup first.');
 if(research){form.elements.name.value=research.name;form.elements.location.value=research.city||research.location||'';if(form.elements.address)form.elements.address.value=research.address||'';if(form.elements.gymType?.value==='custom'&&research.setup&&Object.hasOwn(GYM_TYPES,research.setup.gymType))form.elements.gymType.value=research.setup.gymType}
 const draft=gymDraft(form),savedEvidence=gymDraftSource(draft),effectiveResearch=research||retainedGymResearch(draft)||(savedEvidence?.url&&savedEvidence?.address?savedEvidence:null),preview=buildGymAutofillPreview(draft,{query:gymQuery(draft),gymType:draft.gymType,research:effectiveResearch,allowedEquipment:C.EQUIPMENT});
 if(research)gymSelectedResearch={research:C.clone(research),signature:preview.signature,ownerId:state.ownerId,scope:store.scope,accountVersion:cloud.accountVersion,form};
 pendingGymPreview={preview,fingerprint:gymDraftFingerprint(draft),ownerId:state.ownerId,scope:store.scope,accountVersion:cloud.accountVersion,form};
 const commonAttachments=new Set(COMMON_CABLE_ATTACHMENTS);
 const group=(status,title,filter=()=>true)=>{const items=preview.items.filter(item=>item.status===status&&filter(item));return items.length?`<h4>${title}</h4><ul>${items.map(item=>`<li><b>${h(item.name)}</b>${item.alreadySelected?' · already selected':''}<div class="tiny">${h(item.detail)}${item.sourceUrl?` · <a href="${h(safeWebUrl(item.sourceUrl))}" target="_blank" rel="noopener">Source</a>`:''}${item.checked?' · '+h(item.checked):''}</div></li>`).join('')}</ul>`:''};
 $('gymLookupResults').innerHTML=`<div class="card compact"><h3>Review equipment autofill</h3><p class="sub">${preview.items.length} proposed equipment types · ${preview.additions.length} new additions · ${preview.items.filter(item=>item.alreadySelected).length} already selected. Existing selections, notes and limits stay in place. Broader-search and common-setup estimates are not confirmed equipment at this location.</p>${!preview.canApply?`<p class="warningText">${h(preview.reason)}</p>`:''}${group('published','Published for this location')}${group('estimated','Estimated from broader gym research',item=>item.basis==='wider-web')}${group('estimated','Estimated from the gym type',item=>item.basis!=='wider-web'&&!commonAttachments.has(item.name))}${group('estimated','Estimated common cable attachments',item=>item.basis!=='wider-web'&&commonAttachments.has(item.name))}${preview.dbMaxProposal?`<label class="listItem"><input id="usePublishedDbMax" type="checkbox"> Use published dumbbell maximum: ${h(preview.dbMaxProposal.value)} lb each (currently ${h(draft.dbMax)} lb).</label>`:''}${preview.canApply?button('Add suggestions to checklist','apply-gym-autofill','','small primary'):''}<p class="tiny">Common setup suggestions use unbranded equipment types. Attachment estimates still need the matching machine or cable station; a grip does not confirm a dual-cable station. Brand-specific machines need supporting research or your manual selection. Nothing is saved until you click Save gym. You can untick incorrect equipment or add anything missing.</p></div>`;
}
function applyGymAutofill(){
 const pending=pendingGymPreview,form=$('gymForm'),current=gymDraft(form);current.sourceInfo=gymDraftSource(current);
 if(!pending||pending.form!==form||pending.ownerId!==state.ownerId||pending.scope!==store.scope||pending.accountVersion!==cloud.accountVersion||pending.fingerprint!==gymDraftFingerprint(current))throw Error('The gym draft changed. Preview the suggestions again before adding them.');
 const draft=applyGymAutofillPreview(current,pending.preview,{query:gymQuery(current),usePublishedDbMax:!!$('usePublishedDbMax')?.checked});
 for(const input of document.querySelectorAll('#gymForm [name=equipment]'))input.checked=draft.inventory.includes(input.value);
 if(form.elements.dbMax)form.elements.dbMax.value=gymLimitForDisplay(draft.dbMax);
 pendingGymSource=draft.sourceInfo;pendingGymPreview=null;delete form.dataset.confirmedAt;refreshGymEvidence();
 $('gymLookupResults').innerHTML=`<div class="callout">${draft.inventory.length} equipment types selected in your editable checklist. Review the checked boxes below, then Save gym. Published facts and estimates retain their labels.</div>`;
}
function releaseGymSearch(task){
 clearTimeout(task.timeout);if(!gymSearchTask||gymSearchTask===task||gymSearchTask.button!==task.button){task.button.disabled=false;task.button.textContent=needsBetaAdmission()?'Search gym with AI':'Search location with AI';task.button.removeAttribute?.('aria-busy')}
 if(gymSearchTask===task)gymSearchTask=null;
}
function cancelGymSearch({draftChanged=false}={}){
 const task=gymSearchTask;if(!task)return;
 gymSearchSequence++;gymSearchTask=null;task.controller.abort();releaseGymSearch(task);
 if(draftChanged&&$('modal').open&&task.form===$('gymForm')&&task.ownerId===state.ownerId&&task.scope===store.scope)$('gymLookupResults').innerHTML='<p class="sub">Your draft changed. Search again with the current location; nothing was saved.</p>';
}
function gymResearchError(code,status){
 if(code==='BETA_FULL')return 'The 20-person AI beta is full. Please wait for more places; your draft and saved data are unchanged. Manual gym setup remains available.';
 if(code==='DISABLED')return 'Live AI gym search is not enabled. Your draft is unchanged; use published lookup or common setup suggestions.';
 if(['LIMIT_REACHED','BETA_DAILY_LIMIT','BETA_USER_LIMIT','BETA_GLOBAL_LIMIT'].includes(code))return 'The gym-search allowance has been reached. Your draft is unchanged; use published lookup or common setup suggestions.';
 if(code==='BUSY')return 'A gym search is already running or cooling down. Try again shortly; your draft is unchanged.';
 if(code==='UNAUTHORIZED'||code==='FORBIDDEN'||status===401||status===403)return needsBetaAdmission()||liveServices?.enabled?'Sign in to your MENEI account again, then retry. Your draft is unchanged.':'Open Beta admission while signed into your enrolled ChatGPT account, then try again. Your draft is unchanged.';
 if(['INVALID_QUERY','TOO_LARGE','UNSUPPORTED_MEDIA_TYPE'].includes(code)||status===400||status===413||status===415)return 'Check the gym name, city and address, then try again. Your draft is unchanged.';
 if(code==='INVALID_RESEARCH')return 'The AI response could not be validated. Your draft is unchanged; use published lookup or common setup suggestions.';
 return 'Live gym research is temporarily unavailable. Your draft is unchanged; try again later or use published lookup and common setup suggestions.';
}
async function searchGymWithAI(button){
 if(!gymResearchAvailable())throw Error(navigator.onLine===false?'AI gym search needs a connection. Your saved workspace and manual gym setup are available offline.':'Live AI gym search is not connected in this preview. Published lookup and common setup suggestions remain available.');
 const form=$('gymForm');if(!form||!gymEditContext||!$('modal').open)throw Error('Open gym setup first.');
 if(gymSearchTask?.form===form)return;
 const draft=gymDraft(form),query=Object.fromEntries(Object.entries(gymQuery(draft)).map(([key,value])=>[key,value.trim()]));
 if(!query.name||!query.location||query.name.length>300||query.location.length>500||query.address.length>500)throw Error('Enter a gym name and city or address within the field limits.');
 cancelGymSearch();
 const task={token:++gymSearchSequence,form,button,ownerId:state.ownerId,scope:store.scope,accountVersion:cloud.accountVersion,fingerprint:gymDraftFingerprint(draft),controller:new AbortController(),timedOut:false};
 gymSearchTask=task;button.disabled=true;button.textContent='Researching location…';button.setAttribute?.('aria-busy','true');
 const isCurrent=()=>!!state&&gymSearchTask===task&&task.token===gymSearchSequence&&!!gymEditContext&&!!$('modal').open&&task.ownerId===state.ownerId&&task.scope===store.scope&&task.accountVersion===cloud.accountVersion&&form===$('gymForm')&&task.fingerprint===gymDraftFingerprint(gymDraft(form));
 task.timeout=setTimeout(()=>{task.timedOut=true;task.controller.abort()},45000);
 gymResearchLocations=[];gymResearchContext=null;gymSelectedResearch=null;pendingGymPreview=null;
 $('gymLookupResults').innerHTML='<p class="sub" role="status">Researching this location and broader gym equipment sources. Your editable checklist stays unchanged.</p>';
 let message='Live research could not finish. Check your connection and try again; your draft is unchanged.';
 try{
  const headers={'Content-Type':'application/json'};
  if(needsBetaAdmission()){const context=cloud.accountContext();await cloud.refresh();cloud.requireCurrentAccount(context);if(!isCurrent()||!canUseBetaNetwork())return;headers.Authorization='Bearer '+cloud.session.access_token}
  if(navigator.onLine===false)return;
  const response=!testCloudPreview&&!localPreview&&liveServices.enabled?await liveServices.research(query,{signal:task.controller.signal}):await fetch(needsBetaAdmission()?'/api/gym-research':'./api/gym-research',{method:'POST',headers,credentials:'same-origin',cache:'no-store',redirect:'error',body:JSON.stringify(query),signal:task.controller.signal});
  if(!isCurrent())return;
  if(!response.ok){let code;try{code=(await response.json())?.error}catch{}if(!isCurrent())return;message=gymResearchError(code,response.status);throw Error()}
  message='The research result could not be verified. Your draft is unchanged; try a fuller address or published lookup.';
  const result=await response.json();if(!isCurrent())return;
  if(!Array.isArray(result?.locations)||result.locations.length>3)throw Error();
  const ids=new Set(),locations=result.locations.map(location=>{const validated=validateGymResearch(location,{allowedEquipment:C.EQUIPMENT});if(typeof validated.id!=='string'||!validated.id||validated.id.length>200||ids.has(validated.id)||validated.equipment.some(item=>item.status!=='published'))throw Error();ids.add(validated.id);return validated});
  if(!isCurrent())return;
  gymLookupResults({locations,live:true});
 }catch{
  if(!isCurrent())return;
  if(task.timedOut)message='Live research timed out. Your draft is unchanged; try again later or use published lookup.';
  $('gymLookupResults').innerHTML=`<p class="warningText" role="status">${h(message)}</p>`;throw Error(message);
 }finally{releaseGymSearch(task)}
}
let recipeFilter={q:'',slot:'All',fit:'all',time:'any',batch:false},recipeLimit=24,pendingRecipeImport=null;
function recipeImportPreview(){const p=pendingRecipeImport;if(!p)return;openModal(`<div class="eyebrow">Review recipe upload</div><h2>${p.recipes.length} recipes ready to add</h2><p class="sub">${p.duplicates.length} duplicates skipped · ${p.errors.length} invalid recipes excluded. Existing recipes, meals and workout history will stay saved.</p>${p.duplicates.length?`<details class="collapsible"><summary>Skipped duplicates</summary><p class="sub">${p.duplicates.map(r=>h(r.name)).join('<br>')}</p></details>`:''}${p.errors.length?`<details class="collapsible"><summary>Recipes needing correction</summary><p class="sub">${p.errors.map(e=>'Row '+e.row+' · '+h(e.name)+': '+h(e.message)).join('<br>')}</p></details>`:''}${p.warnings.length?`<details class="collapsible"><summary>Review ${p.warnings.length} nutrition notes</summary><p class="sub">${p.warnings.map(h).join('<br>')}</p></details>`:''}${p.recipes.map(r=>{const m=N.recipeMacros(r);return `<details class="collapsible"><summary>${h(r.name)} · ${Math.round(m.calories)} kcal / serving</summary><p class="sub">${h(r.slots.join(' · '))} · yield ${r.servings} · ${h(r.aiGenerated?'AI-authored · not kitchen tested':r.source)}</p><p class="sub">Whole-recipe ingredients: ${r.ingredients.map(i=>`${foodQuantity(i.qty,i.unit)} ${h(i.name)}`).join('; ')}</p><ol class="guideList">${r.steps.map(s=>`<li>${h(s)}</li>`).join('')}</ol></details>`}).join('')}<form id="recipeImportForm"><p class="sub">Custom ingredients without a completed allergen review stay out of automatic plans that have allergen exclusions.</p><label class="sub"><input name="reviewedAllergens" type="checkbox"> I checked the ingredients and allergen labels for this collection.</label><div class="modalButtons"><button class="btn primary" ${!p.recipes.length?'disabled':''}>Add ${p.recipes.length} recipes</button></div></form>`)}
function recipeUploadDialog(){openModal(`<div class="eyebrow">Grow your recipe collection</div><h2>Upload recipes</h2><p class="sub">Add a recipe JSON collection from your phone or computer. Each recipe needs measured ingredients, a yield and cooking steps. Use our template, or copy the AI prompt to create a compatible collection.</p><div class="row wrap">${button('Choose recipe file','choose-recipe-file','','primary')}${button('Download template','recipe-template','','small')}<a class="btn small" href="./recipe-library.json" download>Download original 100</a>${button('Copy AI recipe prompt','recipe-ai-prompt','','small')}</div><form id="recipePasteForm" style="margin-top:18px"><label class="field">Or paste recipe JSON<textarea name="recipeJson" style="min-height:140px" required placeholder='{"format":"mgt-recipes","version":1,"recipes":[...]}'></textarea></label><button class="btn small">Preview pasted recipes</button></form><p class="tiny">Up to 250 recipes / 5 MB per upload. Duplicate names are skipped, including archived recipes. Imported nutrition is estimated or supplied by the recipe author; review product labels.</p>`)}
function mediaFor(e){if(!e||e.mediaNeedsVariantReview)return null;const names=[e.name,...(e.aliases||[])];const ids=names.map(n=>media.lookup[C.norm(n)]).filter(Boolean);return media.exercises.find(m=>ids.includes(m.id))||media.exercises.find(m=>[m.name,...m.aliases].some(n=>names.some(a=>C.norm(a)===C.norm(n))))}
function thumbnail(e){const m=mediaFor(e);return `<div class="exerciseThumb">${m?.startPath?`<img src="./${h(m.startPath)}" alt="${h(e.name)} reference" loading="lazy">`:muscleMap(e?.group||'',true)}</div>`}
function muscleMap(group,small=false){const skin=({light:'#e7c4b0',medium:'#ba8c70',tan:'#ad7959',brown:'#76523d',dark:'#4c352b'})[state?.profile.skinTone]||'#ba8c70';const fill=(g)=>g===group?'#FFB81C':skin;return `<svg class="${small?'':'muscleSvg'}" width="${small?34:130}" height="${small?50:180}" viewBox="0 0 100 160" role="img" aria-label="${h(group)} highlighted"><circle cx="50" cy="15" r="10" fill="${skin}"/><path d="M36 32 Q50 26 64 32 L69 68 62 94H38L31 68Z" fill="${skin}"/><path d="M37 35L49 37 48 54 34 52ZM63 35L51 37 52 54 66 52Z" fill="${fill('Chest')}"/><path d="M36 31L25 35 23 50 34 50ZM64 31L75 35 77 50 66 50Z" fill="${fill('Shoulders')}"/><path d="M24 52L33 53 30 77 21 75ZM67 53L76 52 79 75 70 77Z" fill="${fill('Biceps')}"/><path d="M20 77L28 79 24 100 16 99ZM72 79L80 77 84 99 76 100Z" fill="${fill('Triceps')}"/><path d="M41 56H59L61 85H39Z" fill="${fill('Core')}"/><path d="M38 96H49L47 125 43 151H33L34 122ZM51 96H62L66 122 67 151H57L53 125Z" fill="${fill('Legs')}"/>${group==='Back'?'<path d="M36 40L50 34 64 40 60 77H40Z" fill="#a6e27b" opacity=".85"/>':''}</svg>`}
function gymFor(log){return state.gyms.find(g=>g.id===log.gymId)||C.scheduledGym(state,log.date)}
function current(){return C.dayFor(state,selectedDate)}
function openModal(html,{coach=false}={}){if(!coach)workoutCoach?.dismiss();pendingPreparation=null;$('modalBody').innerHTML=html+`<div class="error" role="alert"></div>`;bindWorkspaceForms();if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0;setTimeout(()=>document.querySelector('#modalBody input, #modalBody select')?.focus(),0)}
function closeModal(){workoutCoach?.dismiss();pendingBackup=null;backupReadSequence++;pendingMeals=null;pendingProgram=null;pendingPreparation=null;cancelGymSearch();gymSelectedResearch=null;$('modal').close();$('modalBody').innerHTML='';cloud?.schedule()}
workoutCoach=new WorkoutCoachReview({getState:()=>state,getContext:workspaceContext,requireContext:requireWorkspaceContext,getServices:()=>liveServices,
 isOnline:()=>navigator.onLine!==false,canGenerate:()=>runtimeConfig.workoutCoachReady===true&&!localPreview&&!testCloudPreview&&liveServices?.enabled===true&&!!cloud?.session,
 present:html=>openModal(html,{coach:true}),onSaved:()=>draw(),persist:(date,review,context)=>{
  requireWorkspaceContext(context);const log=state.logs[date];if(!log||log.status!=='completed')throw Error('The workout changed before its review could be saved.');
  const old=log.workoutCoach,updatedAt=log.updatedAt;log.workoutCoach=review;log.updatedAt=C.now();
  try{save()}catch(error){if(old===undefined)delete log.workoutCoach;else log.workoutCoach=old;log.updatedAt=updatedAt;throw error}
 }});
function nav(){if($('appVersion'))$('appVersion').textContent=C.VERSION.replace('8.0.0-','');if($('profileButton'))$('profileButton').innerHTML=avatarHtml(state.profile,true);const html=navItems.map(([id,icon,title])=>`<button class="navBtn ${view===id?'active':''}" data-action="view" data-view="${id}" ${view===id?'aria-current="page"':''}><span class="navIcon">${icon}</span>${title}</button>`).join('');$('nav').innerHTML=html;$('mobileNav').innerHTML=html;$('pageTitle').textContent=navItems.find(x=>x[0]===view)?.[2]||'Your training'}
function dateControl(){return `<input aria-label="Selected date" class="dateField" id="selectedDate" type="date" value="${selectedDate}">`}
function draw(){if(!state||needsBetaAdmission()&&!hasBetaWorkspace())return;nav();const functions={today:renderToday,program:renderProgram,library:renderLibrary,nutrition:renderNutrition,history:renderHistory,settings:renderSettings};$('app').innerHTML=(state.profile.safetyNoticeVersion===1?'':healthNoticeHtml())+(functions[view]||renderToday)();bindWorkspaceForms();updateTimer();showOpening()}
function healthNoticeHtml(){return `<section class="callout" aria-label="Health and safety notice"><h2>Before you begin</h2><p>MENEI provides general fitness and nutrition information, not medical advice or treatment. Recommendations, calorie targets, equipment lists and AI output can be incomplete or wrong.</p><p>Consider your health conditions, medications, injuries and physical limitations. Get advice from a qualified clinician when needed. Choose safe loads and technique; stop for pain, dizziness or unusual symptoms. Seek urgent help for an emergency.</p><p>Check food labels, allergens, cross-contact, preparation and storage yourself. Suggested meals cannot guarantee allergy safety. You choose whether an activity or food is appropriate for you.</p><p>Keep backups. This notice does not replace professional advice or any rights provided by law.</p>${button('I have read this notice','accept-safety','','small primary')}</section>`}
function streakHtml(){const streak=trainingStreak(state);return `<section class="streakCard" aria-label="Training streak"><div class="row between wrap"><span class="eyebrow">Keep showing up</span>${button('How it counts','streak-details','','small ghost')}</div><div class="streakNumber">${streak.current}<span> ${streak.current===1?'day':'days'} in a row</span></div><p class="tiny">Best ${streak.best} · ${streak.total} completed training days${streak.recoveryDay?' · Recovery day':streak.todayCompleted?' · Today completed':''}</p></section>`}
function streakDetails(){const s=trainingStreak(state);openModal(`<div class="eyebrow">Consistency, with recovery</div><h2>Your training streak</h2><p>${s.current} days in a row · best ${s.best} · ${s.total} completed training days.</p><p>Complete and lock a workout with at least one valid checked set or completed run to start your streak and count that local calendar day. Bodyweight and timed exercises count. More than one workout on a date still counts as one day.</p><p>Scheduled rest days automatically add a day to an existing streak. You do not need to mark them complete. Your completed training days total still counts workouts only.</p><p>A missed workout day breaks the streak after that day ends. Today stays open until midnight. Days with no known schedule do not count as rest days.</p><p>Only your current records and known scheduled rest days count. Preserved copies, deleted records and future dates do not. Changing your program does not turn unknown days in older history into rest days.</p><p class="dailyQuote">${h(dailyMotivation())}</p><p class="tiny">Recovery matters. Do not train through pain or illness to keep a number.</p>`)}
function celebrateStreak(before,{defer=false}={}){
 const after=trainingStreak(state);if(selectedDate!==C.iso()||!streakMilestone(before,after))return;
 const key='MGT_BETA_STREAK_NOTICE:'+store.scope;try{if(localStorage.getItem(key)===selectedDate)return;localStorage.setItem(key,selectedDate)}catch{}
 const html=`<div class="eyebrow">A little progress, kept</div><h2>${after.current} ${after.current===1?'day':'days'} in a row</h2><p class="dailyQuote">${h(dailyMotivation())}</p><p>Your completed workout is saved. Recovery days are part of consistency, too.</p>${button('Keep going','close-modal','','primary')}`;if(defer)return html;openModal(html);
}
function workoutTimingHtml(log){const t=W.estimateWorkoutDuration(log);const scheduled=['strength','run'].includes(log.kind)&&selectedDate>=C.iso()&&!['completed','skipped'].includes(log.status)&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(state.reminders.workoutTime||'');return `<div class="callout workoutTiming" aria-label="Estimated workout duration"><b>${t.totalMinutes?'Estimated session · '+t.lowMinutes+'–'+t.highMinutes+' min':'Recovery day · no timed session planned'}</b>${workoutCycleText(log)?`<p class="sub" data-workout-format="${h(log.workoutFormat)}">${h(workoutCycleText(log))}</p>`:''}${t.totalMinutes?`<p class="tiny">Lifting ${t.liftingMinutes} min${t.runMinutes?' · Run '+t.runMinutes+' min':''}${t.saunaMinutes?' · Sauna '+t.saunaMinutes+' min':''}. Estimate includes a warm-up, set rests, recovery and transitions; your pace may differ.</p>`:''}${scheduled?`<p class="sub">Usual start · ${h(state.reminders.workoutTime)} ${h(state.reminders.workoutTimezone||state.reminders.timezone)} · reminder 1 hour before</p>`:''}</div>`}
function dailyMotivationHtml(){return `<section class="dailyMotivation" aria-labelledby="dailyMotivationTitle"><div id="dailyMotivationTitle" class="eyebrow">Daily motivation</div><blockquote class="dailyQuote">${h(dailyMotivation())}</blockquote><div class="row wrap">${button(restOptions().sound?'Mute sound':'Unmute sound','timer-sound',`aria-pressed="${!restOptions().sound}"`,'small ghost')}</div><p class="tiny">The daily quote stays on screen. Mute silences rest-timer chimes.</p></section>`}
function finishOpening(){
 if(openingPhase==='finished')return;openingPhase='finished';openingRun++;clearTimeout(openingTimer);window.cancelAnimationFrame?.(openingFrame);openingDeadline=0;
 disposeWallBallScene($);
 const scene=$('openingScene'),returnFocus=document.activeElement?.id==='skipLaunch';if(scene?.open)scene.close();
 if(returnFocus)$('replayOpening')?.focus();
}
function playOpening(){
 if(openingPhase!=='loading')return;
 openingPhase='playing';clearTimeout(openingTimer);openingStarted=Date.now();openingDeadline=openingStarted+WALL_BALL_DURATION;
 if($('openingUpper'))$('openingUpper').hidden=true;const status=$('openingStatus');if(status)status.hidden=true;
 $('openingScene')?.classList.add('playing');openingTimer=setTimeout(finishOpening,WALL_BALL_DURATION);renderOpeningFrame();
}
function renderOpeningFrame(){if(openingPhase!=='playing')return;applyWallBallFrame($,Date.now()-openingStarted);openingFrame=window.requestAnimationFrame?.(renderOpeningFrame)||0}
function showOpening(){
 if(openingPhase!=='pending'||view!=='today'||state.profile.safetyNoticeVersion!==1)return;
 const scene=$('openingScene');if(!scene||$('restDialog')?.open||document.querySelector('dialog[open]'))return;
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){openingPhase='finished';return}
 openingPhase='loading';scene.classList.remove('playing');
 scene.innerHTML=`<div class="openingContent">
 <div class="openingIdentity" aria-hidden="true"><span class="openingWord">MENEI</span>
 <img class="openingWreath openingWreathLeft" src="./brand-emblem.svg" alt="" width="1536" height="852">
 <img class="openingWreath openingWreathRight" src="./brand-emblem.svg" alt="" width="1536" height="852">
 <img class="openingEmblem" src="./brand-emblem.svg" alt="" width="1536" height="852"></div>
 <div class="openingAthlete" aria-hidden="true">${wallBallSvg()}
 <img id="openingUpper" class="openingLoadingArt" src="./artwork/greek-athlete-gold.webp" alt="" width="1024" height="1536">
 <img id="openingAtlas" src="./artwork/greek-wall-ball-reconstructed.png" alt="" width="1536" height="1024" hidden></div>
 <p id="openingStatus" class="tiny" role="status">Loading opening…</p><div class="openingMotivation"><div id="openingTitle" class="eyebrow">Daily motivation</div><p class="dailyQuote">${h(dailyMotivation())}</p></div>${button('Skip opening','skip-launch','id="skipLaunch"','small ghost')}</div>`;
 scene.showModal();$('skipLaunch')?.focus();
 // The separate scene survives Home redraws. Only the reconstructed atlas is needed
 // for playback; an unrelated original-art request must not skip a cold iPhone launch.
 // Each replay owns its callbacks so a late image event from a skipped run cannot start a new run.
 const run=++openingRun,image=$('openingAtlas');
 openingTimer=setTimeout(finishOpening,15000);
 const loaded=()=>{if(run!==openingRun||openingPhase!=='loading')return;const start=()=>{if(run===openingRun&&openingPhase==='loading')playOpening()};if(typeof image.decode==='function')image.decode().then(start,start);else start()};
 image?.addEventListener('load',loaded,{once:true});image?.addEventListener('error',()=>{if(run===openingRun)finishOpening()},{once:true});
 if(image?.complete){if(image.naturalWidth>0)loaded();else finishOpening()}
}
function catchUpOpening(){if(openingDeadline&&Date.now()>=openingDeadline)finishOpening()}
function localBetaStatusHtml(){return needsBetaAdmission()&&!canUseBetaNetwork()?`<div class="callout" role="status"><b>Saved on this device</b><p>Cloud sync, AI search and push setup are paused until your connection is verified.</p>${navigator.onLine!==false?button('Retry cloud connection','beta-retry','','small'):''}</div>`:''}
function renderToday(){const log=current(),gym=gymFor(log),done=log.exercises.flatMap(e=>e.sets).filter(s=>s.done).length,total=log.exercises.reduce((n,e)=>n+e.sets.length,0),locked=log.status==='completed',meals=N.dayMacros(state,selectedDate,true);return `${localBetaStatusHtml()}${dailyMotivationHtml()}<div class="intro meneiHero"><div class="heroCopy"><div class="eyebrow">Your next rep starts here</div><h1>Make progress.<br>Keep the record.</h1><p class="muted">A plan that fits your gym, your shifts, and your goals.</p>${streakHtml()}${workoutTimingHtml(log)}</div><div id="heroArtwork" class="heroArtwork" aria-hidden="true"><img class="heroCrest" src="./brand-emblem.svg" alt="" width="1536" height="852"><img class="heroAthlete" src="./artwork/greek-athlete-gold.webp" alt="" width="1024" height="1536" fetchpriority="high"></div><div class="heroDate"><div class="row wrap">${dateControl()}${button('Replay opening','replay-opening','id="replayOpening"','small ghost')}</div></div></div>${state.deviceUpgrade&&!state.deviceUpgrade.acknowledged?`<div class="callout"><b>Your previous workout history has been copied.</b><p>${state.deviceUpgrade.count} workout records restored. Both versions of any conflicting dates remain in History.</p><div class="row wrap">${button('Export original backup','export-original','','small')}${button('Got it','dismiss-upgrade','','small ghost')}</div></div>`:''}${overview(log,done,total,meals)}<div class="columns"><div><div class="card tint"><div class="row between"><div><div class="eyebrow">${h(C.dateOf(selectedDate).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}))}</div><h2 style="margin:8px 0 4px">${h(log.title)}</h2><div class="sub">${h(gym?.name||'Choose a gym')} · ${log.exercises.length} exercises</div></div><span class="tag ${locked?'':'blue'}">${locked?'COMPLETED':'TODAY’S SESSION'}</span></div><div class="heroMeta"><span class="tag gray">${h(state.training.experience)}</span><span class="tag gray">${h(trainingStyle(log.trainingStyle||state.training.trainingStyle).label)}</span><span class="tag gray">${state.training.frequency} days / week</span>${log.run?`<span class="tag blue">${h(log.run.type||'Easy aerobic run')}</span>`:''}${log.sauna?`<span class="tag gray">${log.sauna.minutes} min sauna</span>`:''}</div><div class="progressBar"><i style="width:${total?Math.min(100,done/total*100):0}%"></i></div><div class="row between"><span class="sub">${done} of ${total} sets checked</span><div class="row wrap">${button('Save routine','save-routine','','small')}${button('Edit session','edit-day','','small')}${log.kind==='strength'&&!W.hasEntries(log)&&log.exercises.some(e=>!C.supports(C.exerciseFor(e.exerciseId)||state.customExercises.find(x=>x.id===e.exerciseId),gym))?button('Match gym equipment','edit-day','data-match-gym="true"','small'):''}${button('Supersets','supersets',locked?'disabled':'','small')}</div></div>${locked||log.workoutCoach?`<div class="divider"></div><div class="row wrap">${button('Workout summary','workout-coach',`data-date="${h(selectedDate)}"`,'primary small')}<span class="sub">Saved with this workout · reopen anytime</span></div>`:''}<div class="divider"></div><nav class="row between" aria-label="Workout day navigation">${button('← Previous day','open-date',`data-date="${h(C.addDays(selectedDate,-1))}" aria-label="Previous day’s workout"`,'small')}${button('Next day →','open-date',`data-date="${h(C.addDays(selectedDate,1))}" aria-label="Next day’s workout"`,'small')}</nav></div>${C.shortSessionTarget(log,state.training)&&!locked?`<div class="callout">This saved generated session has ${log.exercises.length} of ${C.shortSessionTarget(log,state.training)} template exercises. ${button('Restore full session','restore-session','','small')}<p class="tiny">Adds equipment-compatible exercises and keeps all existing sets.</p></div>`:''}${(log.notes||[]).length?`<div class="callout">${log.notes.map(h).join('<br>')}</div>`:''}<div class="sectionTitle" id="todayWorkout"><h2>Your workout</h2>${button('+ Add exercise','picker','', 'small')}</div>${preparationActions(log)}${log.warmupRoutine?.enabled===true?warmupRoutineHtml(preparationModel(log,log.warmupRoutine.bands===true),{locked:locked||log.status==='skipped'}):''}${renderWorkout(log,locked)||`<div class="card empty">${log.kind==='rest'?'A recovery day is part of the plan.':'No strength exercises scheduled.'}<p>${button('Build a workout','generator','','primary')}</p></div>`}${log.run||log.sauna?`<div class="card"><h3>Recovery & conditioning</h3>${log.run?`<label class="statRow">Run · ${log.run.minutes} minutes · ${h(log.run.type||'Easy aerobic run')}<input type="checkbox" data-daycheck="run" ${log.run.done?'checked':''} ${locked?'disabled':''}></label>`:''}${log.run?.guidance?`<p class="sub">${h(log.run.intensity)}<br>${h(log.run.guidance)}</p>`:''}${log.sauna?`<label class="statRow">Sauna · ${log.sauna.minutes} minutes<input type="checkbox" data-daycheck="sauna" ${log.sauna.done?'checked':''} ${locked?'disabled':''}></label>`:''}</div>`:''}<div class="sectionTitle">${button(locked?'Unlock completed workout':'Complete workout',locked?'unlock':'complete','',locked?'':'primary')}${button('Skip day','skip','','ghost small')}</div></div><aside class="stack asideStats"><div class="card"><div class="label">Session tools</div><div class="divider"></div><div class="row between"><span class="sub">Rest timer</span><span class="timer" id="restTimer">01:00</span></div><div class="row wrap">${[[60,'1 min'],[90,'90 sec'],[120,'2 min'],[180,'3 min'],[240,'4 min'],[300,'5 min']].map(([s,label])=>button(label,'timer',`data-seconds="${s}"`,'small')).join('')}${button('Stop','stop-timer','','ghost small')}</div>${timerOptionsHtml()}<div class="sub" style="margin-top:12px">All exercises rest 60 seconds between individual sets, including supersets. Finishing every set of an exercise or superset pair automatically opens a 3-minute recovery screen. This applies to the selected workout regardless of its scheduled date or the set/round rest setting. The screen closes automatically at zero; Stop ends rest early. Timers catch up after sleep; sound is on unless muted, needs this app open and may be silenced by your phone.</div></div><div class="card"><div class="label">Nutrition today · eaten</div><div class="metric" style="margin-top:12px">${Math.round(meals.protein)} <small>/ ${state.nutrition.protein} g protein</small></div><div class="progressBar"><i style="width:${Math.min(100,meals.protein/(+state.nutrition.protein||1)*100)}%"></i></div><div class="statRow"><span class="muted">Calories</span><b>${Math.round(meals.calories)} / ${state.nutrition.calories}</b></div>${button('Open meal plan','view','data-view="nutrition"','small')}</div><div class="card"><div class="eyebrow">Progress, carried forward</div><h3 style="margin-top:10px">Every set informs the next.</h3><p class="sub">Check off working sets and enter RIR to earn your next load increase. Warm-ups and drop sets stay separate.</p></div>${state.conflicts.length?`<div class="card"><span class="tag amber">${state.conflicts.length} sync conflicts</span><p class="sub">Both versions are preserved for review.</p>${button('Review versions','conflicts','','small')}</div>`:''}</aside></div>`}
function workoutCycleText(day){return day.kind==='strength'&&[1,2].includes(day.formatWeek)?'Cycle week '+day.formatWeek+' · '+(day.workoutFormat==='supersets'?'Supersets where compatible':S.supersetGroups(day).length?'Straight sets planned · session pairs added':'Straight sets'):''}
function workoutPairingSummary(day){
 const groups=S.supersetGroups(day),shown=new Set();
 const summary=day.exercises.flatMap((e,index)=>{
  if(shown.has(index))return [];const pair=groups.find(g=>g.members.some(m=>m.index===index));
  if(!pair)return [h(e.name)+(groups.length?' · straight sets':'')];
  pair.members.forEach(m=>shown.add(m.index));return [pair.members.map((m,i)=>`<b>${h(pair.label)}${i+1}</b> ${h(m.exercise.name)}`).join(' ↔ ')];
 }).join('<br>')||'Recovery';
 const cycle=workoutCycleText(day);return (cycle?'<span class="tag">'+h(cycle)+'</span><br>':'')+summary;
}
function renderWorkout(log,locked){
 const groups=S.supersetGroups(log),shown=new Set();return log.exercises.map((e,index)=>{
  if(shown.has(index))return '';const pair=groups.find(g=>g.members.some(m=>m.index===index));if(!pair)return exerciseCard(e,index,log,locked);
  const status=S.roundStatus(pair);pair.members.forEach(m=>shown.add(m.index));
  return `<section class="supersetBlock" aria-label="Superset ${h(pair.label)}"><div class="supersetHeading"><div><span class="tag blue">SUPERSET ${h(pair.label)}</span><h3>${h(pair.members.map(m=>m.exercise.name).join(' + '))}</h3><p class="tiny">${h(S.pairingRationale(pair.members[0].exercise,pair.members[1].exercise,supersetMeta))}</p><p class="sub">One set of ${pair.label}1 → 60 sec rest → one set of ${pair.label}2 → 60 sec rest, then repeat. Warm-up, ramp, back-off and drop sets use the same rest timer. ${status.completed} / ${status.rounds} rounds complete.${status.next?' Next: round '+status.next+'.':''}${status.extraSets.some(Boolean)?' Finish extra sets as straight sets before the final pair rest.':''}</p><p class="tiny">Each exercise earns its own rep and load increases from its checked working sets and RIR. After every set of both exercises is finished, take a 3-minute pair rest. The rest screen closes automatically at zero.</p></div>${button('Start round rest','timer',`data-seconds="60"`,'small')}</div>${pair.members.map(m=>exerciseCard(m.exercise,m.index,log,locked)).join('')}</section>`;
 }).join('');
}
function saveSupersetDay(day){store.snapshot();state.logs[selectedDate]=C.touch(S.cleanSupersets(day));save({render:true})}
function supersetMeta(e){return C.exerciseFor(e.exerciseId||e.name)||state.customExercises.find(x=>x.id===e.exerciseId)||e}
function supersetAdviceHtml(first,second){
 const advice=S.pairingAdvice(current(),first,second,supersetMeta);
 return `<b>${h(advice.title)}</b>${advice.notes.map(note=>`<p class="sub">${h(note)}</p>`).join('')}${advice.alternatives.length?`<p class="sub">Alternatives with less estimated overlap for exercise 1:</p><div class="row wrap">${advice.alternatives.map(e=>button(h(e.name),'superset-alternative',`data-index="${e.index}"`,'small ghost')).join('')}</div>`:''}<p class="tiny">General guidance from exercise muscle information. ${advice.allowed?'Your chosen pair is allowed even when a caution appears.':'Choose two available exercises before saving.'}</p>`;
}
function refreshSupersetAdvice(){
 const form=$('supersetForm');if(!form||!$('modal').open)return;requireCurrentForm(form);
 $('supersetAdvice').innerHTML=supersetAdviceHtml(form.elements.first.value,form.elements.second.value);
 $('supersetSave').disabled=!S.pairingAdvice(current(),form.elements.first.value,form.elements.second.value,supersetMeta).allowed;
}
function supersetsDialog(){
 const day=current();if(day.status==='completed')throw Error('Unlock this workout before changing supersets.');
 const groups=S.supersetGroups(day),available=day.exercises.map((e,i)=>[i,e.name]).filter(([i])=>!S.pairingUnavailableReason(day,i));
 const first=available[0]?.[0],second=available[1]?.[0];
 const choices=(label,name,chosen)=>`<label class="field">${label}<select name="${name}">${day.exercises.map((e,i)=>{const reason=S.pairingUnavailableReason(day,i);return `<option value="${i}" ${i===chosen?'selected':''} ${reason?'disabled':''}>${h(e.name)}${reason?' · recorded sets protected':''}</option>`}).join('')}</select></label>`;
 openModal(`<div class="eyebrow">Session format</div><h2>Progressive overload supersets</h2><p class="sub">Alternate exercises with 60 seconds between every set. After all sets of both exercises, take 3 minutes of recovery. Both exercises keep separate weights, reps, RIR and progression. Superset history is compared with previous superset exposures.</p><div class="row wrap">${button('Rebalance unstarted pairs','auto-supersets','','small')}${button('Remove unstarted pairs','clear-supersets','','small ghost')}</div><p class="tiny">Rebalance replaces unstarted pairs, including custom pairs, with compatible partners from this workout. It uses your training focus and avoids shared main or assisting muscles. Strength-priority lifts and exercises without a suitable partner stay as straight sets. Recorded sets and their partners stay protected. Choose any two unstarted exercises below for an intentional custom pair. Guidance updates as you choose.</p>${groups.map(g=>{const started=g.members.some(m=>S.entered(m.exercise));return `<div class="listItem"><div><b>${h(g.label)} · ${h(g.members.map(m=>m.exercise.name).join(' + '))}</b><div class="sub">60 sec between sets · 3 min after the whole pair · ${started?'Recorded structure protected':'Ready to train'}</div></div>${button('Unpair','unpair',`data-pair="${h(g.id)}" ${started?'disabled':''}`,'small ghost')}</div>`}).join('')}${available.length>=2?`<form id="supersetForm" style="margin-top:18px"><h3>Choose a pair</h3><div class="grid formGrid">${choices('Exercise 1','first',first)}${choices('Exercise 2','second',second)}${field('Rest between sets · seconds','restSeconds',60,'number','min="60" max="60" readonly required')}</div><div class="callout" id="supersetAdvice" role="status" aria-live="polite" aria-atomic="true">${supersetAdviceHtml(first,second)}</div><p class="sub">Your selection changes only when you save. Warm-up, ramp, back-off and drop sets keep their own entries.</p><button class="btn primary" id="supersetSave">Save superset</button></form>`:'<p class="sub">Add two unstarted exercises to create another pair. Entered sets, their paired partners and completed workouts keep their recorded structure.</p>'}<p class="tiny">Supersets can save time and feel more demanding. Adjust loads to keep your selected rep range and RIR. <a href="https://pubmed.ncbi.nlm.nih.gov/39903375/" target="_blank" rel="noopener">Superset research</a>.</p>`);
}
function workoutOrderDialog(){
 const log=current(),timeline=T.sessionTimeline(log);
 openModal(`<div class="eyebrow">Session context</div><h2>Recorded workout order</h2><p class="sub">Set check times are recorded when you tick Done on today's workout. They show logging order, rather than measured exercise duration. Working and top sets determine the exercise order.</p>${timeline.unknown?`<p class="sub">${timeline.unknown} checked sets have unknown timing. Older entries and sets checked on another date stay untimed; the recorded order may be partial.</p>`:''}${timeline.exercises.length?`<div>${timeline.exercises.map(e=>`<div class="listItem"><div><b>${e.position}${e.tied?' (tied)':''} · ${h(e.name)}</b> · first working-set check ${h(e.first.label)} ${h(e.first.zone)}<p class="tiny">${e.earlierSets.length} earlier timed working ${e.earlierSets.length===1?'set':'sets'} from other exercises.</p></div></div>`).join('')}</div>`:'<p class="sub">No working-set order has been recorded yet. Check Done as you train today to build this view.</p>'}${timeline.sets.length?`<details class="collapsible"><summary>All timed set checks</summary><div class="tableWrap"><table class="dataTable"><thead><tr><th>Checked</th><th>Exercise</th><th>Set</th><th>Type</th></tr></thead><tbody>${timeline.sets.map(s=>`<tr><td>${h(s.label)} ${h(s.zone)}</td><td>${h(s.name)}</td><td>${s.setIndex+1}</td><td>${h(s.role)}</td></tr>`).join('')}</tbody></table></div></details>`:''}<p class="tiny">Earlier work using the same or assisting muscles may affect performance. Consider putting priority lifts earlier. Order guidance is an estimate; your reps, RIR, technique and recovery still guide load decisions.</p>`);
}
const exerciseCategories=[['All','All movement types'],['core','Core'],['bodyweight','Bodyweight'],['bands','Bands'],['calisthenics','Calisthenics'],['supported','Supported options'],['preparation','Warm-up & balance']];
function exerciseDefinition(e){return C.exerciseFor(e.exerciseId||e.name)||state.customExercises.find(x=>x.id===e.exerciseId)||e}
function manualExercise(e){return C.usesManualProgression(e,exerciseDefinition(e))}
function bandExercise(e){return e.loadMode==='band'||exerciseDefinition(e).loadMode==='band'}
function matchesExerciseCategory(e,category){if(!category||category==='All')return true;if(category==='supported')return e.programmingTier==='supported';if(category==='preparation')return ['mobility','balance'].includes(e.purpose);if(category==='core')return e.group==='Core';if(category==='bodyweight'||category==='calisthenics')return e.modalities?.includes(category)||e.loadMode==='bodyweight';return category==='bands'&&(e.loadMode==='band'||e.modalities?.includes('bands'))}
function loggedSetText(e,set){const cat=exerciseDefinition(e),measure=cat.repUnit||e.repUnit||'reps';return manualExercise(e)?`${bandExercise(e)?'Band: '+(set.band||'setting not recorded')+' · ':''}${set.r} ${measure}`:`${set.w} × ${set.r}`}
function exerciseLoadGuidance(e,log){return {rec:C.progression(state,e,selectedDate,gymFor(log)),next:['completed','skipped'].includes(log.status)?null:C.nextSetRecommendation(state,e,gymFor(log)),order:T.orderContext(log,log.exercises.indexOf(e),C.lastHistory(state,e,selectedDate,gymFor(log)?.id),supersetMeta)}}
function nextSetHasLoad(e,next){return !!next&&e.sets[next.targetIndex].w!==''&&e.sets[next.targetIndex].w!=null}
function loadActionLabel(e,next){return next?nextSetHasLoad(e,next)?`Set ${next.targetIndex+1} load entered`:`Use suggestion for set ${next.targetIndex+1}`:'Apply suggested loads'}
function recordedHistoryReferenceHtml(reference){
 if(!reference)return '';
 const gym=state.gyms.find(g=>g.id===reference.gymId),format=reference.context==='superset'?'supersets':reference.context==='straight'?'straight sets':'recorded format';
 return `<div class="previous"><b>Previous recorded sets · ${h(reference.date)}</b><div>${h(gym?.name||'Saved gym')} · ${h(format)} · reference only</div><div>${reference.sets.map(s=>`Set ${s.index}: ${h(s.w??'—')} ${h(state.profile.units)} × ${h(s.r??'—')}${s.rir!==''&&s.rir!=null?' @'+h(s.rir)+' RIR':''} · ${h(s.role)}${s.done?' · checked':' · not checked'}`).join('<br>')}</div><div>${h(reference.reason)}</div></div>`;
}
function loadGuidanceHtml(e,rec,next,order=[]){
 const title=next?`Next set ${next.targetIndex+1}: ${next.weight} ${h(state.profile.units)}${next.assistance?' assistance':''} × ${next.reps}${next.targetRir==null?'':` · ${next.targetRir} RIR`}`:rec.weight===null?`Target ${h(e.range)} ${h(exerciseDefinition(e).repUnit||e.repUnit||'reps')}`:`Next: ${rec.weight} ${h(state.profile.units)} × ${rec.reps}`;
 const detail=next?`<div class="previous">Based on checked set ${next.sourceIndex+1}: ${next.sourceReps} reps · ${next.sourceRir} RIR</div>`:rec.previous?`<div class="previous">Last ${h(rec.previous.date)}: ${rec.previous.sets.map(s=>`${s.w}×${s.r}${s.rir!==''?' @'+s.rir+' RIR':''}`).join(' · ')}</div>`:'';
 return `<b>${title}</b> · ${h(next?.reason||rec.reason)}${next?.loadDetail?`<div class="previous">${h(next.loadDetail)}</div>`:''}${detail}${recordedHistoryReferenceHtml(rec.reference)}${order.map(note=>`<div class="previous">${h(note)}</div>`).join('')}${nextSetHasLoad(e,next)?`<div class="sub">Set ${next.targetIndex+1} has an entered load. Adjust it manually if you want to use this suggestion.</div>`:''}`;
}
function refreshLoadGuidance(index){
 const log=current(),e=log.exercises[index];if(!e)return;
 const {rec,next,order}=exerciseLoadGuidance(e,log),box=$('loadGuidance-'+index),action=$('applyLoads-'+index);
 if(box)box.innerHTML=loadGuidanceHtml(e,rec,next,order);
 if(action){action.textContent=loadActionLabel(e,next);action.disabled=log.status==='completed'||nextSetHasLoad(e,next)}
 for(let j=0;j<e.sets.length;j++)for(const key of ['w','r']){const input=document.querySelector(`[data-set="${index}:${j}:${key}"]`);if(input)input.placeholder=j===next?.targetIndex?next[key==='w'?'weight':'reps']:rec.rows[j]?.[key]??(key==='w'?'—':'')}
}
function recommendedEquipment(e,gym,{compact=false}={}){
 const requirements=e.equipmentRequirements||e.equipment,known=Array.isArray(requirements),variant=!!e.needsVariantSelection;
 const label=variant?'Choose an exact variation to see its equipment.':e.equipmentLabel||(known?(requirements.length?requirements.map(c=>(Array.isArray(c)?c:[c]).join(' or ')).join(' + '):'Bodyweight'):'Equipment details need review.');
 const missing=known&&!variant&&gym?C.missingEquipment(e,gym):[];
 const status=known&&!variant&&gym&&requirements.length?`<p class="equipmentStatus ${missing.length?'warningText':'sub'}">${missing.length?'Missing from '+h(gym.name)+' inventory: '+h(missing.join(', ')):'Matches your saved '+h(gym.name)+' inventory'}</p>`:'';
 return `<div class="exerciseEquipment ${compact?'equipmentCompact':''}" role="group" aria-label="Recommended equipment"><div class="label">Recommended equipment</div><p class="equipmentList">${h(label==='Bodyweight'?'Bodyweight · no external equipment':label)}</p>${status}${!compact&&variant?`<ul class="guideList">${(e.variantOptions||[]).map(id=>C.exerciseFor(id)).filter(Boolean).map(v=>`<li><b>${h(v.name)}:</b> ${h(v.equipmentLabel)}</li>`).join('')}</ul>`:''}</div>`;
}
function exerciseCard(e,i,log,locked){
 const cat=exerciseDefinition(e),manual=manualExercise(e),band=bandExercise(e),{rec,next,order}=exerciseLoadGuidance(e,log),pair=S.supersetFor(log,i),pairLabel=pair?pair.label+(pair.members.findIndex(m=>m.index===i)+1):null,measure=cat.repUnit||e.repUnit||'reps',label=manual?(band?'Band setting':'Bodyweight'):cat.loadMode==='perHand'?'per hand':cat.loadMode==='assistance'?'assistance':cat.loadMode==='bodyweight'?'added load':state.profile.units;
 const input=(set,j,key,placeholder)=>`<td><input aria-label="${h(e.name)} set ${j+1} ${key==='w'?'weight':key==='r'?measure:'RIR'}" data-set="${i}:${j}:${key}" type="number" inputmode="${key==='r'&&!['seconds','metres'].includes(measure)?'numeric':'decimal'}" min="0" ${key==='rir'?'max="10"':''} step="${key==='w'?'0.5':key==='r'&&['seconds','metres'].includes(measure)?'any':'1'}" value="${h(set[key])}" placeholder="${h(placeholder)}" ${locked?'disabled':''}></td>`;
 return `<article class="card exercise"><div class="exerciseTop"><span class="exerciseNum">${pairLabel||String(i+1).padStart(2,'0')}</span>${thumbnail(cat)}<div class="grow"><button class="exerciseTitle" data-action="guide" data-exercise="${h(cat.id)}" data-guide-gym="${h(gymFor(log)?.id||'All')}">${h(e.name)}</button><div class="sub">${h(cat.primary||cat.group||'')} · ${e.sets.length} × ${h(e.range)} ${measure==='reps'?'':h(measure)} · 1 min between sets · 3 min after ${pair?'the pair':'exercise'}</div></div><span class="tag gray">${h(e.setType||'straight')}</span></div>${recommendedEquipment(cat,gymFor(log))}<div class="rec" id="loadGuidance-${i}">${loadGuidanceHtml(e,rec,next,order)}</div><div class="tableWrap"><table class="setTable"><thead><tr><th>Set</th><th>Type</th><th>${h(label)}</th><th>${measure==='seconds'?'Seconds':measure==='metres'?'Metres':'Reps'}</th><th>RIR</th><th>Done</th></tr></thead><tbody>${e.sets.map((set,j)=>`<tr class="${set.done?'done':''}"><td>${j+1}</td><td><select aria-label="Set ${j+1} role" data-set="${i}:${j}:role" ${locked?'disabled':''}>${['working','warmup','ramp','top','backoff','drop'].map(x=>option(x,x,set.role)).join('')}</select></td>${manual?band?`<td><input aria-label="${h(e.name)} set ${j+1} band brand, level and setup" data-set="${i}:${j}:band" type="text" maxlength="160" value="${h(set.band||'')}" placeholder="Brand / level / setup" ${locked?'disabled':''}></td>`:'<td><span class="tiny">Bodyweight</span></td>':input(set,j,'w',(j===next?.targetIndex?next.weight:rec.rows[j]?.w)??'—')}${input(set,j,'r',(j===next?.targetIndex?next.reps:rec.rows[j]?.r)??'')}${input(set,j,'rir','2')}<td><input aria-label="Complete set ${j+1}" type="checkbox" data-set="${i}:${j}:done" ${set.done?'checked':''} ${locked?'disabled':''}></td></tr>`).join('')}</tbody></table></div><div class="exerciseActions">${button('Edit sets','sets',`data-index="${i}" ${locked?'disabled':''}`,'small')}${manual?'':button('Load setup','load-setup',`data-index="${i}" ${locked?'disabled':''}`,'small')}${pair?'':button('Start set rest','timer',`data-seconds="60"`,'small')}${manual?'':button(loadActionLabel(e,next),'apply-loads',`id="applyLoads-${i}" data-index="${i}" ${locked||nextSetHasLoad(e,next)?'disabled':''}`,'small')}${button('Swap','picker',`data-index="${i}" ${locked?'disabled':''}`,'small ghost')}${button('Remove','remove-exercise',`data-index="${i}" ${locked?'disabled':''}`,'small ghost')}</div></article>`;
}
function renderProgram(){const start=C.addDays(selectedDate,programOffset),dates=Array.from({length:28},(_,i)=>C.addDays(start,i)),range=start+' – '+dates[27];const month=C.dateOf(selectedDate),first=new Date(month.getFullYear(),month.getMonth(),1),count=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();return `<div class="intro row between wrap"><div><div class="eyebrow">Built around your life</div><h1>Your training calendar.</h1><p class="muted">An ongoing calendar with fresh workouts, runs, recovery and gym schedules.</p></div><div class="row wrap">${button('Custom block','custom-block','','small')}${button('Original 28-day plan','original-program','','small')}${button('Smart plans','smart-plan','','primary')}${button('Generate a program','generator','','small')}</div></div>${state.sessionSizeRepair?`<div class="callout">Restored full session lengths in ${state.sessionSizeRepair.count} unstarted generated workouts. Recorded sessions and custom routines were kept.</div>`:''}<div class="columns"><div class="card"><div class="row between"><h2>${h(first.toLocaleDateString(undefined,{month:'long',year:'numeric'}))}</h2>${dateControl()}</div><div class="calendar">${['S','M','T','W','T','F','S'].map(x=>`<div class="calHead">${x}</div>`).join('')}${'<div></div>'.repeat(first.getDay())}${Array.from({length:count},(_,i)=>{const date=C.iso(new Date(first.getFullYear(),first.getMonth(),i+1)),log=C.dayFor(state,date),gym=state.gyms.find(g=>g.id===log.gymId),scheduled=C.scheduledGym(state,date),label=date+' · '+log.title+' · Workout gym: '+(gym?.name||'Unassigned')+' · Scheduled gym: '+(scheduled?.name||'Unassigned')+(scheduled?.id==='station'?' · Scheduled Fire Station marker':'');return `<button class="calDate ${date===selectedDate?'active':''} ${log.status==='completed'?'completed':''}" data-action="open-date" data-date="${date}" aria-label="${h(label)}" title="${h(label)}">${i+1} ${scheduled?.id==='station'?'<i class="shiftDot" title="Scheduled Fire Station marker" aria-hidden="true"></i>':''}<small>${h(log.title)}</small><small>Workout gym: ${h(gym?.name||'Unassigned')}</small></button>`}).join('')}</div><div class="sub" style="margin-top:14px">Gold dot: scheduled Fire Station marker · Gold underline: completed session. Workout gyms reflect saved or planned sessions; schedules can differ.</div><div class="sectionTitle"><h2>28-day schedule · ${h(range)}</h2><div class="row">${button('←','program-page','data-offset="-28"','small')}${button('→','program-page','data-offset="28"','small')}</div></div>${dates.map(date=>{const log=C.dayFor(state,date),gym=state.gyms.find(g=>g.id===log.gymId);return `<div class="planDay"><div class="dateBlock">${C.dateOf(date).toLocaleDateString(undefined,{weekday:'short'})}<b>${C.dateOf(date).getDate()}</b></div><div><h3 style="font-size:14px">${h(log.title)}</h3><div class="sub">${h(gym?.name||'Unassigned')} · ${log.exercises.length} exercises ${log.run?'· Run':''}${log.sauna?' · Sauna':''}</div>${S.supersetGroups(log).length||log.formatWeek?`<div class="sub">${workoutPairingSummary(log)}</div>`:''}${log.status==='completed'?'<span class="tag">Completed</span>':''}</div>${button('Open','open-date',`data-date="${date}"`,'small')}</div>`}).join('')}</div><aside class="stack"><div class="card"><div class="eyebrow">Program builder</div><h3 style="margin-top:12px">Your preferences</h3><div class="statRow"><span>Frequency</span><b>${state.training.frequency} / week</b></div><div class="statRow"><span>Structure</span><b>${h(SPLITS.find(s=>s[0]===state.training.split)?.[1]||state.training.split)}</b></div><div class="statRow"><span>Focus</span><b>${h(trainingStyle(state.training.trainingStyle).label)}</b></div><div class="statRow"><span>Format</span><b>${h(WORKOUT_FORMATS.find(([id])=>id===state.training.supersetMode)?.[1]||'Straight sets')}</b></div><div class="statRow"><span>${state.training.variationMode==='progression'?'Exercise review':'Avoid repeats'}</span><b>${state.training.variationMode==='progression'?variationReviewWeeks(state.training)+' weeks · stable lifts':(state.training.minRepeatDays??0)+' days'}</b></div><div class="statRow"><span>Runs</span><b>${state.training.runEvery?'Every '+state.training.runEvery+' days':'Off'}</b></div><p class="sub">The calendar keeps generating beyond the preview. Logged sessions are protected during generation. Limited equipment may require repeats; the plan explains each one.</p>${button('Change preferences',state.training.mode==='automatic'&&state.training.planApproach?'smart-plan':'generator','','small')}</div><div class="card"><h3>Firefighter schedule</h3>${state.gymSchedules.filter(r=>!r.deleted).map(r=>`<p class="sub">${h(state.gyms.find(g=>g.id===r.gymId)?.name)} · ${r.type==='weekly'?'Weekly':`Every ${r.every} ${r.type==='weeks'?'weeks':'days'}`} · from ${h(r.start)}</p>`).join('')}${button('Edit gym schedules','view','data-view="settings"','small')}</div><div class="card"><h3>Calendar reminders</h3><p class="sub">Export ${h(range)} to your phone’s calendar. Times use your calendar’s local time. Unfinished sessions include a 15-minute alert.</p>${button('Export '+h(range)+' (.ics)','calendar-export','data-scope="program"','small')}</div></aside></div>`}
function renderLibrary(){const gyms=state.gyms.filter(g=>!g.deleted),selectedGym=libraryFilter.gym==='All'?null:gyms.find(g=>g.id===libraryFilter.gym);const list=[...C.CATALOG,...state.customExercises].filter(e=>!e.deleted&&matchesExerciseCategory(e,libraryFilter.category)&&(libraryFilter.group==='All'||e.group===libraryFilter.group)&&(libraryFilter.equipment==='All'||e.equipmentRequirements.some(clause=>clause.includes(libraryFilter.equipment)))&&(libraryFilter.gym==='All'||C.supports(e,selectedGym))&&(!libraryFilter.q||[e.name,e.primary,e.equipmentLabel,...e.aliases].join(' ').toLowerCase().includes(libraryFilter.q.toLowerCase())));return `<div class="intro row between wrap"><div><div class="eyebrow">Learn the movement</div><h1>Your exercise library.</h1><p class="muted">${C.CATALOG.length} exercises, including supported, core, bodyweight and band options. Equipment details, clear cues and saved history.</p></div>${button('+ Custom exercise','custom-exercise','','primary')}</div><div class="filterRow"><input id="librarySearch" aria-label="Search exercises" placeholder="Search an exercise or muscle…" value="${h(libraryFilter.q)}"><select id="libraryCategory" aria-label="Filter by movement type">${exerciseCategories.map(([id,label])=>option(id,label,libraryFilter.category)).join('')}</select><select id="libraryGroup" aria-label="Filter by muscle">${['All','Chest','Back','Legs','Shoulders','Biceps','Triceps','Core','Full Body'].map(g=>option(g,g==='All'?'All muscles':g,libraryFilter.group)).join('')}</select><select id="libraryEquipment" aria-label="Filter by equipment">${option('All','All equipment',libraryFilter.equipment)}${C.EQUIPMENT.map(e=>option(e,e,libraryFilter.equipment)).join('')}</select><select id="libraryGym" aria-label="Filter by gym equipment">${option('All','Every gym',libraryFilter.gym)}${gyms.map(g=>option(g.id,g.name,libraryFilter.gym)).join('')}</select></div><div class="libraryGrid">${list.slice(0,libraryLimit).map(e=>{const m=mediaFor(e);return `<button class="card libItem" data-action="guide" data-exercise="${h(e.id)}" data-guide-gym="${h(libraryFilter.gym)}">${thumbnail(e)}<h3>${h(e.name)}</h3><p class="sub">${h(e.group)} · ${h(e.loadMode==='perHand'?'Per dumbbell':e.loadMode)}</p>${recommendedEquipment(e,selectedGym,{compact:true})}<span class="tag ${m?.startPath&&m?.finishPath?'gray':'amber'}">${m?.startPath&&m?.finishPath?'Reference pair recovered':'Media incomplete'}</span></button>`}).join('')}</div>${!list.length?'<div class="empty">No exercises match. Try another filter.</div>':''}${list.length>libraryLimit?`<div class="sectionTitle">${button(`Show more (${list.length-libraryLimit} remaining)`,'more-library','','primary')}</div>`:''}<p class="sub" style="margin-top:24px">Recovered image revisions are retained. Approval history is not encoded in the source files; the app marks uncertain media for verification.</p>`}
function restaurantSearchAvailable() {
 return !localPreview&&!testCloudPreview&&runtimeConfig.restaurantSearchReady===true&&liveServices?.enabled===true&&cloud.config?.url===LIVE_AUTH_URL&&Boolean(cloud.session?.user?.id);
}

const finderMacros = [['protein','Protein','g'],['carbs','Carbs','g'],['fat','Fat','g'],['calories','Calories','kcal']];
const finderDrafts = new WeakMap();
const finderSlots = ['Breakfast','Lunch','Dinner','Snack'];
const finderMessages = {
 RESTAURANT_NEARBY_DISABLED:'Nearby search needs the Google Maps key. You can still search by restaurant name.',
 PILOT_AREA_ONLY:'This pilot covers the Pittsburgh area. Try a Pittsburgh address or ZIP code.',
 LOCATION_NOT_FOUND:'Location not found. Try a Pittsburgh ZIP code or street address.',
 NEARBY_PROVIDER_FAILED:'Google Maps could not finish the search. Check the API setup or search by restaurant name.',
 NEARBY_LIMIT:'Wait five seconds between nearby searches.',
 RESTAURANT_OWNER_REQUIRED:'The Pittsburgh pilot is enabled for the owner account.',
 RESTAURANT_LIMIT:'Wait one minute between AI menu searches.',
 RESTAURANT_UNAVAILABLE:'Live restaurant search is temporarily unavailable. Verified menus are still available.',
 RESTAURANT_DISABLED:'Live menu research is unavailable.',
 RESTAURANT_PROVIDER_LIMIT:'The menu provider is rate-limiting live lookups. Try again later or choose a restaurant with a Verified menu.',
 RESTAURANT_PROVIDER_QUOTA:'Live menu research has reached its provider quota. Verified menus are still available.',
 RESTAURANT_RESEARCH_FAILED:'The live menu lookup failed. Try again or select a restaurant with a Verified menu.',
};

function finderContext(date, mealsLeft) {
 const day = C.dayFor(state,date);
 const goal = N.targetsForDate(state,date);
 const status = day.status==='completed'||day.status==='skipped'?day.status:day.pausedAt?'paused':'planned';
 const workout = status!=='skipped'&&['strength','run'].includes(day.kind)?day.kind:'rest';
 const eaten = N.dayMacros(state,date,true);
 const remaining = restaurantMealBudget(goal,eaten,1);
 const profile = state.profile;
 const weightGoal = +profile.weight>0 && +profile.goalWeight>0 ? Math.sign(+profile.goalWeight - +profile.weight) : 0;
 const focus = ['muscle','fat-loss','recomposition','maintain'].includes(goal.goal) ? goal.goal :
  weightGoal<0?'fat-loss':weightGoal>0?'muscle':'maintain';
 const workoutLabel = workout==='rest' ? (status==='skipped'?'Workout skipped · Recovery':'Recovery day') :
  (day.name||day.title||(workout==='run'?'Run':'Strength workout'))+' · '+status;
 return {workout,status,workoutLabel,focus,remaining,budget:restaurantMealBudget(goal,eaten,mealsLeft)};
}

function finderMacroTiles(values) {
 return '<dl class="finderMacros">'+finderMacros.map(([key,label,unit])=>
  `<div><dt>${label}</dt><dd>${values[key].toLocaleString()} <small>${unit}</small></dd></div>`).join('')+'</dl>';
}

function finderSummary(form) {
 const context = finderContext(form.dataset.date,+form.elements.mealsLeft.value);
 $('finderSummary').innerHTML=`<span class="sub">Workout · ${h(form.dataset.date)}</span><h3>${h(context.workoutLabel)}</h3>
  <div class="finderDivider"></div><span class="sub">Remaining after meals logged as eaten</span>
  ${finderMacroTiles(context.remaining)}`;
 return context;
}

function finderOrderReason(order, context) {
 const {totals} = order, {budget,remaining,workout,status,focus} = context;
 const priority = workout==='run'?'carbs':'protein';
 const focusText = workout==='run'?(status==='completed'?'After your run':'For your run'):
  workout==='strength'?(status==='completed'?'After lifting':'For lifting'):
  focus==='muscle'?'For your muscle-gain goal':focus==='recomposition'?'For your recomposition goal':'On a recovery day';
 const kcalText = totals.calories>remaining.calories?`${Math.round(totals.calories-remaining.calories)} kcal over today’s remaining calories`:
  totals.calories>budget.calories?`${Math.round(totals.calories-budget.calories)} kcal above your meal target`:
  `${Math.round(remaining.calories-totals.calories)} kcal left for today`;
 return `${focusText}, this gives you ${totals[priority]} g of ${priority} · ${kcalText}`;
}

function finderEvidence(item) {
 if(item.evidence==='unavailable')return 'Menu source · nutrition unavailable';
 return item.evidence==='verified'?'Verified restaurant nutrition':item.evidence==='estimate'?'AI estimate · low confidence':'Restaurant data · AI extracted';
}

function finderCustomize(menu, order) {
 const main=order.items[0];
 const choices=(role)=>menu.filter(item=>item.role===role&&item.identity!==main.identity);
 const itemIndex = item => item?menu.findIndex(candidate=>candidate.name===item.name&&candidate.serving===item.serving):-1;
 const options = (items, selected) => items.map(item=>option(itemIndex(item),item.name+' · '+item.serving,itemIndex(selected))).join('');
 const mains=menu.filter(item=>item.role==='main'||item.role==='protein');
 const extras=order.items.slice(1);
 const choose=(label,name,items,selected)=>items.length?
  `<label>${label}<select name="${name}">${option('','None','')}${options(items,selected)}</select></label>`:'';
 return `<details class="finderDetails"><summary>Customize order</summary><div class="finderFields">
  <label>Main and serving<select name="main">${options(mains,main)}</select></label>
  ${choose('Extra protein','protein',choices('protein'),extras.find(item=>item.role==='protein'))}
  ${choose('Side','side',choices('side'),extras.filter(item=>item.role==='side')[0])}
  ${choose('Second side','side2',choices('side'),extras.filter(item=>item.role==='side')[1])}
  ${choose('Drink','drink',choices('drink'),extras.find(item=>item.role==='drink'))}
  ${choose('Sauce on the side (counted in full)','sauce',choices('sauce'),extras.find(item=>item.role==='sauce'))}
  </div><button type="button" data-action="finder-customize" class="btn small">Update order</button></details>`;
}

const catalogTabs = [
 ['recommended','Recommended Meals'],['menu','Full Menu'],['build','Build Your Own Meal'],
];
const catalogSignature=items=>JSON.stringify(items.map(({name,serving,source})=>[name,serving,source]));
const menuUnits={calories:'kcal',protein:'g protein',carbs:'g carbs',fat:'g fat',fiber:'g fiber',sodium:'mg sodium'};

function catalogMacros(values) {
 return restaurantNutrients.flatMap(name=>values[name]==null?[]:[values[name]+' '+menuUnits[name]]).join(' · ')||'Nutrition unavailable';
}

function catalogPrice(price) {
 return price?new Intl.NumberFormat(undefined,{style:'currency',currency:price.currency}).format(price.amount):'Price unavailable';
}

function finderCatalogOrder(order,draft,index) {
 const sourceRows=order.items.map(item=>`<li>
  <b>${h(item.name)}</b> · ${h(item.serving)}<p class="sub">${h(catalogMacros(item))}</p>
  <a href="${h(item.source)}" target="_blank" rel="noopener noreferrer">${h(finderEvidence(item))}</a>
  ${item.assumption?`<small> ${h(item.assumption)}</small>`:''}</li>`).join('');
 const photo=restaurantMealPhoto(order);
 const canLog=order.complete;
 const score=order.score===null?'Match score unavailable':order.score+'/100 match';
 const rest=restaurantNutrients.filter(name=>name!=='fiber'&&name!=='sodium').map(name=>order.remaining[name]==null?
  'Unknown '+name:Math.abs(order.remaining[name])+' '+menuUnits[name]+(order.remaining[name]<0?' over':' left')).join(' · ');
 return `<article class="finderOrder" data-index="${index}"><div class="finderOrderHead">
  ${photo?`<figure><img src="./media/restaurant-pilot/${photo}.jpg" alt="" width="320" height="320" loading="lazy"><figcaption>Illustrative</figcaption></figure>`:''}
  <div><p class="label">${h(draft.restaurant)}</p><h3>${h(order.main.name)}${order.items.length>1?` + ${h(order.items.slice(1).map(item=>item.name).join(' + '))}`:''}</h3>
  <p class="sub">${h(order.main.serving)}</p>
  <p class="finderMatch">${h([score,...order.labels].join(' · '))}</p><p class="sub">${order.estimated?'Estimated · ':''}${h(catalogMacros(order.totals))}</p>
  <p class="sub">${h(order.rationale?.join(' · ')||'Check the listed menu and nutrition sources.')}</p>
  <p class="sub">After this meal · ${h(rest)}</p></div></div>
  ${order.changes.length?`<p class="sub">Order changes · ${h(order.changes.join(' · '))}</p>`:''}
  <details class="finderDetails"><summary>Portions and nutrition sources</summary><ul class="restaurantOrderItems">${sourceRows}</ul></details>
  <div class="row wrap finderActions">
   <button type="button" class="btn primary small" data-action="finder-log" data-eaten="true" ${canLog?'':'disabled'}>Log as eaten</button>
   <button type="button" class="btn small" data-action="finder-log" ${canLog?'':'disabled'}>Plan for later</button>
   <button type="button" class="btn small" data-action="finder-build-from-order">Customize meal</button>
   <button type="button" class="btn small ghost" data-action="finder-save-meal" data-save-kind="favorite" ${canLog?'':'disabled'}>Save as favorite</button>
   <button type="button" class="btn small ghost" data-action="finder-save-meal" data-save-kind="usual" ${canLog?'':'disabled'}>Save as my usual order</button>
  </div></article>`;
}

function finderSavedOrders(draft,context) {
 const entries=(state.restaurantOrders||[]).filter(entry=>!entry.deleted&&entry.restaurant===draft.restaurant);
 const options=[...draft.catalog.items,...draft.catalog.items.flatMap(item=>item.groups.flatMap(group=>group.choices))];
 const itemKey=item=>catalogSignature([item]);
 const current=new Map(options.map(item=>[itemKey(item),item]));
 return entries.flatMap(entry=>{
  const items=entry.items.map(item=>current.get(itemKey(item)));
  const main=items[0];
  if(!main||items.some(item=>!item))return [];
  const selections=Object.fromEntries(main.groups.flatMap(group=>{
   const choice=group.choices.find(candidate=>items.includes(candidate));
   return choice?[[group.id,choice.id]]:[];
  }));
  const extras=items.slice(1).filter(item=>!main.groups.some(group=>group.choices.includes(item)));
  const order=scoreRestaurantBuild(restaurantBuild(main,selections,extras),context);
  return [{...order,savedKind:entry.kind,selections,extras}];
 });
}

function finderCatalogView(form,context) {
 const draft=finderDrafts.get(form),out=$('restaurantMealResults'),catalog=draft.catalog;
 const chosen=draft.catalogTab||'recommended';
 let content='';
 draft.orders=[];
 if(chosen==='recommended'){
  const recommended=recommendRestaurantCatalog(catalog,context);
  if(recommended[0]?.score>=80)recommended[0].labels.unshift('Best Overall Match');
  const saved=finderSavedOrders(draft,context);
  const unavailable=(state.restaurantOrders||[]).filter(entry=>!entry.deleted&&entry.restaurant===draft.restaurant).length-saved.length;
  draft.orders=[...recommended,...saved];
  content=`<h3>Recommended Meals</h3><p class="sub">Meal target · ${h(catalogMacros(context.budget))}</p>
   ${recommended.length?recommended.map((order,index)=>finderCatalogOrder(order,draft,index)).join(''):'<p>No meal can be scored with the current menu data and preferences. You can still browse the menu.</p>'}
   ${saved.length||unavailable?`<h3>Saved orders</h3>${saved.map((order,index)=>`<p class="sub">${order.savedKind==='usual'?'Usual order':'Favorite'}</p>${finderCatalogOrder(order,draft,recommended.length+index)}`).join('')}
    ${unavailable?`<p class="sub">${unavailable} saved ${unavailable===1?'order needs':'orders need'} menu details before scoring.</p>`:''}`:''}`;
 }else if(chosen==='menu'){
  const recommended=new Set(recommendRestaurantCatalog(catalog,context).map(order=>order.main.id));
  content=`<h3>Full Menu</h3><p class="sub">${catalog.coverage==='complete'?'Published menu':'Available items · menu coverage is partial'}${catalog.market?' · '+h(catalog.market):''}</p>
   ${catalog.groups.map(group=>`<details class="finderDetails" open><summary>${h(group.category)} · ${group.items.length}</summary>
    <ul class="restaurantOrderItems">${group.items.map(item=>`<li><b>${h(item.name)}</b> · ${h(item.serving)}
     <p class="sub">${item.asBuilt?'Choose options to see nutrition':h(catalogMacros(item))} · ${h(catalogPrice(item.price))}${recommended.has(item.id)?' · Recommended':''}</p>
     <a href="${h(item.source)}" target="_blank" rel="noopener noreferrer">${h(finderEvidence(item))}</a>
     <button type="button" class="btn small" data-action="finder-build-item" data-id="${h(item.id)}">Build with this</button></li>`).join('')}</ul></details>`).join('')}
   ${!catalog.items.length?'<p>No official menu was found for this restaurant.</p>':''}
   ${draft.menuRequest&&!form.elements.verifiedOnly.checked?`<button type="button" class="btn small" data-action="finder-refresh-menu">Load more menu items</button>`:''}`;
 }else{
  const main=catalog.items.find(item=>item.id===draft.buildId)||catalog.items.find(item=>['main','protein'].includes(item.role))||catalog.items[0];
  if(main){
   draft.buildId=main.id;
   const selections=draft.buildSelections||{}, extras=(draft.buildExtras||[]).map(id=>catalog.items.find(item=>item.id===id)).filter(Boolean);
   const order=scoreRestaurantBuild(restaurantBuild(main,selections,extras),context);
   draft.orders=[order];
   const sides=catalog.items.filter(item=>item.identity!==main.identity&&['side','protein','drink','sauce'].includes(item.role)&&!item.asBuilt);
   content=`<h3>Build Your Own Meal</h3><div class="finderFields">
    <label>Starting item<select data-menu-build="main">${catalog.items.filter(item=>item.id===main.id||['main','protein'].includes(item.role)).map(item=>option(item.id,item.name+' · '+item.serving,main.id)).join('')}</select></label>
    ${main.groups.map(group=>`<label>${h(group.name)}<select data-menu-build="option" data-group="${h(group.id)}">
     ${group.required?'':option('none','None',selections[group.id]??group.defaultChoice??'none')}
     ${group.required&&!group.defaultChoice?option('','Choose an option',selections[group.id]??''):''}
     ${group.choices.map(choice=>option(choice.id,choice.name+' · '+choice.serving,selections[group.id]??group.defaultChoice??'')).join('')}</select></label>`).join('')}
    ${[0,1].map(index=>sides.length?`<label>${index===0?'Add an item':'Add a second item'}<select data-menu-build="extra" data-index="${index}">
     ${option('','None',draft.buildExtras?.[index]??'')}${sides.map(item=>option(item.id,item.name+' · '+item.serving,draft.buildExtras?.[index]??'')).join('')}</select></label>`:'').join('')}
    </div>${!order.complete?'<p class="sub">Choose the required options. Logging is available when the full order has usable nutrition totals.</p>':''}
    ${finderCatalogOrder(order,draft,0)}`;
  }else content='<p>Menu details are needed before you can build an order.</p>';
 }
 out.innerHTML=`<div class="pillNav" aria-label="Restaurant menu views">${catalogTabs.map(([id,label])=>
  `<button type="button" data-action="finder-catalog-tab" data-id="${id}" aria-pressed="${chosen===id}" class="${chosen===id?'active':''}">${label}</button>`).join('')}</div>${content}`;
}

function finderMenuContext(form,context) {
 const day=C.dayFor(state,form.dataset.date);
 const workout=W.estimateWorkoutDuration(day);
 const now=Date.now(),done=Date.parse(day.completedAt);
 const minutesAgo=(now-done)/60000;
 const first=T.sessionTimeline(day).sets[0]?.ms;
 const recordedMinutes=(done-first)/60000;
 const workoutTime=state.reminders?.workoutTime;
 const scheduled=typeof workoutTime==='string'&&/^\d{2}:\d{2}$/.test(workoutTime)?Date.parse(form.dataset.date+'T'+workoutTime):NaN;
 const minutesUntil=(scheduled-now)/60000;
 const rirs=(day.exercises||[]).flatMap(exercise=>exercise.sets||[]).filter(set=>set.done&&set.rir!==''&&set.rir!=null&&Number.isFinite(+set.rir)).map(set=>+set.rir);
 const hard=day.run?.quality||rirs.length>=3&&rirs.reduce((a,b)=>a+b,0)/rirs.length<=2;
 const timing=form.elements.fuelTiming?.value||'auto';
 const recentOrders=Object.entries(state.meals).filter(([date])=>date>=C.addDays(form.dataset.date,-7)&&date<=form.dataset.date)
  .flatMap(([,day])=>day.items||[]).filter(item=>item.eaten&&!item.deleted)
  .flatMap(item=>item.recipeSnapshot?.restaurantOrder?.items?.slice(0,1).map(part=>part.name)||[]);
 return {...context,preferences:state.nutrition,recentOrders,
  timing:timing==='auto'?(context.status==='completed'&&minutesAgo>=0&&minutesAgo<=180?'post':
   context.status==='planned'&&context.workout!=='rest'&&minutesUntil>=0&&minutesUntil<=180?'pre':'none'):timing,
  durationMinutes:context.status==='completed'&&recordedMinutes>0&&recordedMinutes<360?recordedMinutes:
   context.workout!=='rest'?(workout.liftingMinutes+workout.runMinutes||null):null,
  trainingLoad:hard?'hard':null};
}

function finderCatalogAction(button,form,draft) {
 const action=button.dataset.action;
 const card=button.closest('.finderOrder'),order=draft.orders[+card?.dataset.index];
 if(action==='finder-refresh-menu'){
  return searchRestaurantMeals(form,{...draft.menuRequest,action:'full-menu',refresh:true,verifiedOnly:form.elements.verifiedOnly.checked});
 }
 if(action==='finder-catalog-tab'){
  draft.catalogTab=button.dataset.id;
 }else if(action==='finder-build-item'||action==='finder-build-from-order'){
  const current=action==='finder-build-from-order'?order?.main?.id:button.dataset.id;
  if(!current)return;
  draft.catalogTab='build';
  draft.buildId=current;
  draft.buildSelections=order?.selections||{};
  draft.buildExtras=order?.extras?.map(item=>item.id)||[];
 }else if(action==='finder-save-meal'){
  if(!order?.complete)return;
  const kind=button.dataset.saveKind;
  const items=order.items.map(({name,serving,source})=>({name,serving,source}));
  const before=C.clone(state);
  state.restaurantOrders??=[];
  const current=state.restaurantOrders.find(entry=>!entry.deleted&&entry.restaurant===draft.restaurant&&
   (kind==='usual'?entry.kind===kind:entry.kind===kind&&catalogSignature(entry.items)===catalogSignature(items)));
  const next=C.touch({...current,id:current?.id||C.uid(),kind,restaurant:draft.restaurant,items});
  if(current)state.restaurantOrders[state.restaurantOrders.indexOf(current)]=next;
  else state.restaurantOrders.push(next);
  try{save()}catch(error){state=before;throw error}
  notify(kind==='usual'?'Usual order saved.':'Favorite saved.');
 }
 finderOrders(form);
}

function finderOrders(form) {
 const draft=finderDrafts.get(form),context=finderSummary(form), out=$('restaurantMealResults');
 if(draft.catalog)return finderCatalogView(form,finderMenuContext(form,context));
 if(!draft.menu?.length){draft.orders=[];out.innerHTML='';return}
 draft.orders=rankRestaurantMeals(draft.menu,context.budget,context.workout,context.focus);
 if(draft.custom)draft.orders.unshift(restaurantOrder(draft.custom,context.budget,context.workout,context.focus));
 if(!draft.orders.length){out.innerHTML='<p>No full meal could be built from the available items.</p>';return}
 out.innerHTML=`<h3 class="finderHeading">Recommended meals</h3><p class="sub">Meal target · ${context.budget.calories} kcal · ${context.budget.protein} g protein · ${context.budget.carbs} g carbs · ${context.budget.fat} g fat</p>`+
  draft.orders.map((order,index)=>{
   const photo=restaurantMealPhoto(order);
   const estimate=order.items.some(item=>item.evidence==='estimate');
   return `<article class="finderOrder" data-index="${index}"><div class="finderOrderHead">
    ${photo?`<figure><img src="./media/restaurant-pilot/${photo}.jpg" alt="" width="320" height="320" loading="lazy"><figcaption>Illustrative</figcaption></figure>`:''}
    <div><p class="label">${h(draft.restaurant)}</p><h3>${h(order.items.map(item=>item.name).join(' + '))}</h3>
    <p class="finderMatch"><b>${order.compatibility}/100</b> · ${h(finderOrderReason(order,context))}</p>
    <p class="sub">${estimate?'~':''}${order.totals.calories} kcal · ${order.totals.protein} g protein · ${order.totals.carbs} g carbs · ${order.totals.fat} g fat${order.fiber===null?'':` · ${order.fiber} g fiber`}</p></div>
   </div>
   <details class="finderDetails"><summary>Order details and nutrition sources</summary><ul class="restaurantOrderItems">${order.items.map(item=>
    `<li><b>${h(item.name)}</b> · ${h(item.serving)}${item.role==='sauce'?' · on the side':''}
    <div class="sub">${item.calories} kcal · ${item.protein} g protein · ${item.carbs} g carbs · ${item.fat} g fat${item.fiber===null?'':` · ${item.fiber} g fiber`}</div>
    <a href="${h(item.source)}" target="_blank" rel="noopener noreferrer">${finderEvidence(item)}</a>${item.assumption?`<div class="sub">${h(item.assumption)}</div>`:''}</li>`).join('')}</ul></details>
   ${finderCustomize(draft.menu,order)}
   <div class="row wrap finderActions">
    <button type="button" class="btn primary small" data-action="finder-log" data-eaten="true">Log as eaten</button>
    <button type="button" class="btn small" data-action="finder-log">Plan for later</button>
   </div></article>`;
  }).join('');
}

function restaurantSearchDialog() {
 const message=!restaurantSearchAvailable()?'Sign in to your MENEI account in Settings to search.':navigator.onLine===false?'Reconnect to search current menus.':'';
 const disabled=message?'disabled':'';
 openModal(`<div class="restaurantFinder"><h2>Smart Restaurant Finder</h2>
  <form id="restaurantMealForm" data-date="${h(selectedDate)}">
   <div id="finderSummary" class="finderSummary"></div>
   <div class="finderFields">
    ${field('Location','location','Pittsburgh, PA','text','maxlength="160" placeholder="City, ZIP code or street address"')}
    ${select('Search radius','radius',[[1,'1 mile'],[3,'3 miles'],[5,'5 miles'],[10,'10 miles'],[15,'15 miles']],5)}
    ${select('Restaurant type (browse only)','type',[['restaurant','All restaurants'],['fast_food_restaurant','Fast food'],['american_restaurant','American'],['mexican_restaurant','Mexican'],['asian_restaurant','Asian'],['mediterranean_restaurant','Mediterranean'],['vegetarian_restaurant','Vegetarian']],'restaurant')}
    ${field('Restaurant name (optional)','restaurant','','text','maxlength="100" placeholder="e.g. Panda Express"')}
    ${select('Meals left today','mealsLeft',[[1,'1 meal'],[2,'2 meals'],[3,'3 meals'],[4,'4 meals']],1)}
    ${select('Log to','slot',finderSlots.map(slot=>[slot,slot]),'Lunch')}
   ${select('Meal timing','fuelTiming',[['auto','Automatic'],['pre','Before workout'],['post','After workout'],['none','Any time']],'auto')}
   </div>
   <label class="finderCheck"><input type="checkbox" name="verifiedOnly"> Verified menus only</label>
   ${message?`<p class="sub" role="status">${h(message)}</p>`:''}
   <div class="row wrap finderActions">
    <button value="nearby" class="btn primary" ${disabled}>Find nearby</button>
    <button type="button" class="btn" data-action="finder-gps" ${disabled}>Use my location</button>
    <button value="menu" class="btn" ${disabled}>Search menu by name</button>
   </div>
   <p id="restaurantSearchStatus" class="sub" role="status"></p><div id="finderPlaces"></div>
   <div id="restaurantMealResults"></div>
  </form></div>`);
 const form=$('restaurantMealForm');
 finderDrafts.set(form,{context:workspaceContext(),menu:[],orders:[],places:[],logged:new Set()});
 finderSummary(form);
}

function finderPlaces(form) {
 const draft=finderDrafts.get(form);
 const verified=form.elements.verifiedOnly.checked;
 const matches=draft.places.filter(place=>!verified||place.verifiedMenu);
 const heading=draft.searchedName?'Nearby matches for '+draft.searchedName:'Nearby restaurants';
 const empty=verified&&draft.places.length?'Turn off Verified menus only to see the nearby matches.':
  'No matching restaurants within this radius. Try a larger radius, another location, or Search menu by name.';
 $('finderPlaces').innerHTML=!draft.nearby ? '' : `<div class="finderPlaces">
  <h3>${h(heading)}</h3>${matches.map(place=>`<button type="button" class="finderPlace" data-action="finder-place"
  data-index="${draft.places.indexOf(place)}" aria-pressed="${draft.selectedPlace===place}">
  <span><b>${h(place.name)}</b><br><small>${h(place.address)}${place.verifiedMenu?' · Verified menu':''}</small></span><span>${h(place.miles)} mi</span></button>
  ${draft.selectedPlace===place&&!place.verifiedRestaurant?`
   <div class="finderSummary finderSelection">
    <label class="field">Restaurant name for menu search<input type="text" maxlength="100" value="${h(place.name)}"></label>
    <button type="button" class="btn small" data-action="finder-selected-menu">Find meals for this restaurant</button>
   </div>`:''}`).join('') ||
  `<p class="sub">${h(empty)}</p>`}
  <p class="finderAttribution">Google Maps</p></div>`;
}

async function searchRestaurantMeals(form, request) {
 if(!restaurantSearchAvailable()||navigator.onLine===false)throw Error('Live restaurant search is unavailable.');
 const draft=finderDrafts.get(form);
 requireWorkspaceContext(draft?.context);
 if(draft.pending)throw Error('A restaurant search is already in progress.');
 const statusLine=$('restaurantSearchStatus');
 const buttons=[...form.querySelectorAll('button[value], [data-action="finder-gps"], [data-action="finder-selected-menu"], [data-action="finder-refresh-menu"]')];
 draft.pending=true;
 if(!request.refresh){
  draft.menu=[];
  draft.catalog=null;
  draft.custom=null;
  draft.orders=[];
  $('restaurantMealResults').innerHTML='';
 }
 if(request.action==='nearby'){
  draft.places=[];
  draft.selectedPlace=null;
  draft.nearby=false;
  finderPlaces(form);
 }
 buttons.forEach(button=>button.disabled=true);
 statusLine.textContent=request.action==='nearby'?'Finding restaurants nearby…':'Checking the menu and building orders…';
 try {
  const response=await liveServices.restaurantMeals(request);
  const result=await response.json().catch(()=>null);
  if(!form.isConnected||!$('modal').open)return;
  requireWorkspaceContext(draft.context);
  if(!response.ok){
   if(result?.error==='RESTAURANT_BUDGET_LIMIT'){
    const reset=Number.isFinite(result.resetAt)? 'on '+new Date(result.resetAt).toLocaleDateString([],{
     month:'short',day:'numeric',timeZone:'UTC',
    })+' (UTC)':'at the start of next month';
    throw Error(`MENEI reached its $10 monthly restaurant search budget. Live search resumes ${reset}. Verified menus are still available.`);
   }
   if(result?.error==='NEARBY_DAILY_LIMIT'){
    const reset=Number.isFinite(result.resetAt)?new Date(result.resetAt).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):'the daily reset';
    throw Error(`Daily nearby search limit reached. Try after ${reset} or use Search menu by name.`);
   }
   throw Error(finderMessages[result?.error]||(response.status===401?'Sign in again to search.':'Search could not finish. Try again.'));
  }
  if(request.action==='nearby'){
   draft.places=Array.isArray(result?.places)?result.places:[];
   draft.nearby=true;
   draft.searchedName=request.name;
   finderPlaces(form);
   statusLine.textContent=draft.places.length?'Choose a restaurant to find a meal.':'';
  }else{
   let payload=result;
   if(request.refresh&&result?.menu?.items?.length){
    const known=draft.catalogPayload?.menu?.items||draft.catalogPayload?.items||[];
    const items=new Map();
    for(const item of [...known,...result.menu.items]){
     const id=JSON.stringify([C.norm(item.name),C.norm(item.serving)]);
     const existing=items.get(id);
     if(!existing||existing.evidence!=='verified')items.set(id,item);
    }
    payload={...result,menu:{...result.menu,items:[...items.values()]}};
   }
   const catalog=payload?.menu||payload?.items?.length?restaurantCatalog(payload):null;
   if(request.refresh&&!result?.menu?.items?.length)throw Error('No additional menu could be verified. The current menu is still available.');
   draft.menu=sourcedMenuItems(payload?.items);
   draft.catalogPayload=payload;
   draft.catalog=catalog;
   draft.menuRequest=request;
   draft.catalogTab=request.refresh?'menu':'recommended';
   draft.buildId=null;
   draft.buildSelections={};
   draft.buildExtras=[];
   draft.custom=null;
   draft.restaurant=result?.restaurant||request.restaurant;
   finderOrders(form);
   statusLine.textContent=(draft.orders.length||draft.catalog?.items.length)?'':request.verifiedOnly?
    'No verified menu is available. Turn off Verified menus only to check its published menu.':'The restaurant was found, but its published menu did not have enough detail to recommend an order.';
  }
 }catch(error){
  if(form.isConnected&&$('modal').open)statusLine.textContent=error.message;
 }finally{
  draft.pending=false;
  buttons.forEach(button=>button.disabled=false);
 }
}

function finderMenuRequest(form, restaurant, fromNearby=false, selectedPlace=false) {
 if(!restaurant)throw Error('Enter a restaurant name first.');
 const location=form.elements.location.value.trim();
 const market=fromNearby||!(/^[a-z .'-]+,\s*[a-z]{2}$/i.test(location))?'Pittsburgh, PA':location.slice(0,100);
 return searchRestaurantMeals(form,{action:'menu',restaurant,location:market||'Pittsburgh, PA',
  verifiedOnly:form.elements.verifiedOnly.checked,menuView:2,...(selectedPlace?{selectedPlace}: {})});
}

function finderNearbyRequest(form, center=null) {
 return searchRestaurantMeals(form,{action:'nearby',location:center?'':form.elements.location.value.trim(),
  radius:+form.elements.radius.value,type:form.elements.type.value,name:form.elements.restaurant.value.trim(),
  menuList:2,...(center?{center}:{})});
}

async function finderAction(button) {
 const form=button.closest('form'),draft=finderDrafts.get(form);
 requireWorkspaceContext(draft?.context);
 const action=button.dataset.action;
 if(action==='finder-gps'){
  if(!navigator.geolocation)throw Error('Location is unavailable. Enter a city or ZIP code instead.');
  button.disabled=true;
  try {
   const {coords}=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,
    ()=>reject(Error('Location access failed. Enter a city or ZIP code instead.')),{timeout:10000,maximumAge:60000}));
   if(form.isConnected&&$('modal').open)await finderNearbyRequest(form,{latitude:coords.latitude,longitude:coords.longitude});
  }finally{button.disabled=false}
  return;
 }
 if(action==='finder-place'){
  const place=draft.places[+button.dataset.index];
  if(!place||draft.pending)return;
  draft.selectedPlace=place;
  finderPlaces(form);
  if(place.verifiedRestaurant)return finderMenuRequest(form,place.verifiedRestaurant,true);
  draft.menu=[];
  draft.catalog=null;
  draft.orders=[];
  $('restaurantMealResults').innerHTML='';
  $('restaurantSearchStatus').textContent='';
  form.querySelector('.finderSelection input')?.focus();
  return;
 }
 if(action==='finder-selected-menu'){
  const restaurant=button.closest('.finderSelection').querySelector('input').value.trim();
  return finderMenuRequest(form,restaurant,true,true);
 }
 const card=button.closest('.finderOrder'),order=draft.orders[+card.dataset.index];
 if(!order)return;
 if(action==='finder-customize'){
  const items=[...card.querySelectorAll('select')].filter(select=>select.value!=='').map(select=>draft.menu[+select.value]);
  if(items.some(item=>!item)||new Set(items.map(item=>item.identity)).size!==items.length)throw Error('Choose only one serving of each menu item.');
  draft.custom=items;
  finderOrders(form);
  return;
 }
 const slot=form.elements.slot.value,date=form.dataset.date;
 if(!finderSlots.includes(slot))throw Error('Choose a meal slot.');
 if(draft.catalog&&!order.complete)throw Error('The order needs complete macros to be logged.');
 const snapshot=restaurantMealSnapshot({...order,fiber:order.fiber??order.totals.fiber},draft.restaurant);
 if(draft.catalog)snapshot.sodium=order.totals.sodium;
 const signature=JSON.stringify([date,slot,snapshot.restaurantOrder]);
 if(draft.logged.has(signature))throw Error('This order is already saved in this meal slot.');
 const before=C.clone(state);
 const meal=C.touch({id:C.uid(),recipeId:'restaurant-order',recipeSnapshot:snapshot,slot,servings:1,
  householdServings:1,eaten:button.dataset.eaten==='true',doneSteps:[]});
 store.snapshot();
 try{
  state.meals[date]??={id:date,date,items:[]};
  state.meals[date].items.push(meal);
  state.meals[date].updatedAt=C.now();
  save({render:true});
 }catch(error){state=before;throw error}
 draft.logged.add(signature);
 finderOrders(form);
 notify(meal.eaten?'Restaurant meal logged. Remaining macros updated.':'Restaurant meal planned.');
}

function renderNutrition(){const dates=state.meals[selectedDate],planned=N.dayMacros(state,selectedDate),eaten=N.dayMacros(state,selectedDate,true),n=N.targetsForDate(state,selectedDate);return `<div class="intro row between wrap"><div><div class="eyebrow">Fuel the work</div><h1>Train. Eat. Recover.</h1><p class="muted">${h(n.dayType)} · ${h(n.nextDayType)} · meals matched to your plan.</p></div><div class="row wrap">${button('Recipes · '+N.ORIGINAL_RECIPES.length,'nutrition-tab','data-tab="recipes"','small')}${button('Restaurant meals','restaurant-meals','','small')}${button('Nutrition options','nutrition-setup','','small')}${dateControl()}</div></div>${!state.nutrition.setupCompleted?`<div class="callout row between wrap"><span>Start with your current goal, diet and food choices.</span>${button('Set up nutrition','nutrition-setup','','primary small')}</div>`:''}<div class="macroGrid">${[['calories','Calories','kcal'],['protein','Protein','g'],['carbs','Carbs','g'],['fat','Fat','g']].map(([key,label,unit])=>`<div class="macro"><div class="label">${label}</div><p><strong>${Math.round(eaten[key])}</strong> <small>/ ${n[key]} ${unit}</small></p><div class="progressBar"><i style="width:${Math.min(100,eaten[key]/(+n[key]||1)*100)}%"></i></div><small>${Math.round(planned[key])} ${unit} planned</small></div>`).join('')}</div><div class="pillNav">${[['meals','Today’s Meals'],['schedule','Meal Schedule'],['recipes','Recipes'],['pantry','Pantry'],['shopping','Shopping list'],['targets','Targets & preferences']].map(([id,title])=>`<button data-action="nutrition-tab" data-tab="${id}" class="${nutritionTab===id?'active':''}">${title}</button>`).join('')}</div>${nutritionTab==='meals'?`<div class="columns"><div class="card"><div class="row between"><h2>Your meals</h2><div class="row">${button('Shopping','nutrition-tab','data-tab="shopping"','small')}${button('Import recipes','recipe-upload','','small')+button('+ Meal','add-meal','','small')}</div></div>${(dates?.items||[]).filter(m=>!m.deleted).map((m,i)=>{const r=m.recipeSnapshot||state.recipes.find(r=>r.id===m.recipeId),macros=r?N.recipeMacros(r,+m.servings||1):null;return `<div class="mealRow"><div class="mealIcon">${m.eaten?'✓':'◷'}</div><div><div class="eyebrow">${h(m.slot)} ${h(m.time||'')}</div><h3>${h(r?.name||'Recipe unavailable')}</h3><div class="sub">${macros?`${Math.round(macros.calories)} kcal · ${Math.round(macros.protein)}g protein · ${m.servings} personal servings`:''}</div><div class="tiny">${r?.restaurantOrder?(r.restaurantOrder.items.some(item=>item.evidence==='estimate')?'Restaurant order · includes AI estimates':'Restaurant order'):`Cooking ${m.householdServings||m.servings} servings for the household`}</div></div><div class="row wrap">${r?.restaurantOrder?'':button('Cook','cook',`data-id="${h(m.id)}"`,'small')}${button(m.eaten?'Eaten ✓':'Mark eaten','eaten',`data-id="${h(m.id)}"`,'small '+(m.eaten?'ghost':'primary'))}${r?.restaurantOrder?button('Order details','finder-log-details',`data-id="${h(m.id)}"`,'small ghost'):button('Edit','edit-meal',`data-id="${h(m.id)}"`,'small ghost')}${button('×','remove-meal',`data-id="${h(m.id)}" aria-label="Remove meal"`,'small ghost')}</div></div>`}).join('')||'<div class="empty">Your day is ready for a meal plan.</div>'}</div><aside class="stack"><div class="card tint"><div class="eyebrow">A week of good fuel</div><h3 style="margin-top:12px">Build your meal plan.</h3><p class="sub">Choose recipes that fit your diet and exclusions, then balance portions against your targets. Existing and eaten meals are protected.</p>${button('Generate 7 days','meal-generator','','primary')}</div><div class="card"><h3>Use what you have.</h3><p class="sub">Pantry stock is allocated by meal date and expiry. Shopping quantities cover the household; macro totals track your personal portions.</p>${button('Review pantry','nutrition-tab','data-tab="pantry"','small')}</div><div class="card"><h3>Recipe estimates</h3><p class="sub">Built-in macros are approximate. Match your food labels and raw or cooked weighing method when editing recipes.</p></div></aside></div>`:nutritionTab==='schedule'?renderMealSchedule():nutritionTab==='recipes'?renderRecipes():nutritionTab==='pantry'?renderPantry()+leftoversHtml():nutritionTab==='shopping'?renderShopping():renderTargets()}`}
function renderRecipes(){const active=state.recipes.filter(r=>!r.deleted),matched=active.filter(r=>{const m=N.recipeMacros(r),minutes=(r.prepMinutes??Infinity)+(r.cookMinutes??Infinity);return (!recipeFilter.q||[r.name,...r.ingredients.map(i=>i.name)].join(' ').toLowerCase().includes(recipeFilter.q.toLowerCase()))&&(recipeFilter.slot==='All'||(r.slots||[]).includes(recipeFilter.slot))&&(recipeFilter.fit!=='compatible'||N.allowedRecipe(r,state.nutrition))&&(recipeFilter.fit!=='protein'||m.protein>=25)&&(recipeFilter.fit!=='higher-carb'||m.carbs>=50)&&(recipeFilter.fit!=='lower-carb'||m.carbs<30)&&(recipeFilter.time==='any'||minutes<=+recipeFilter.time)&&(!recipeFilter.batch||r.servings>=3)});return `<div class="row between wrap"><div><h2>Your recipes</h2><p class="sub">${active.length} saved recipes · ${matched.length} match your filters</p></div><div class="row wrap">${button('Upload recipes','recipe-upload','','small')}${button('Export recipes','recipes-export','','small')}${button('+ Create recipe','recipe','','primary')}</div></div><div class="filterRow recipeFilters"><input id="recipeSearch" aria-label="Search recipes or ingredients" placeholder="Search a meal, flavor or ingredient…" value="${h(recipeFilter.q)}"><select id="recipeSlot" aria-label="Filter recipes by meal">${['All','Breakfast','Lunch','Dinner','Snack'].map(v=>option(v,v==='All'?'All meals':v,recipeFilter.slot)).join('')}</select><select id="recipeFit" aria-label="Filter recipes by nutrition">${[['all','All recipes'],['compatible','Fits my diet & exclusions'],['protein','25g+ protein / serving'],['higher-carb','50g+ carbs / serving'],['lower-carb','Under 30g carbs / serving']].map(([v,l])=>option(v,l,recipeFilter.fit)).join('')}</select><select id="recipeTime" aria-label="Filter recipes by total time">${[['any','Any prep/cook time'],['20','20 minutes or less'],['30','30 minutes or less'],['45','45 minutes or less']].map(([v,l])=>option(v,l,recipeFilter.time)).join('')}</select><label class="sub"><input id="recipeBatch" type="checkbox" ${recipeFilter.batch?'checked':''}> Batch recipes · 3+ servings</label></div><p class="sub">AI-authored originals include full instructions and approximate macros; they are not kitchen tested. Meal generation scales portions to your training/recovery targets. Existing meals stay saved.</p><div class="grid">${matched.slice(0,recipeLimit).map(r=>{const m=N.recipeMacros(r),allowed=N.allowedRecipe(r,state.nutrition);return `<div class="card"><div class="row between wrap"><div class="label">${h((r.slots||[]).join(' · ')||'Any meal')}</div><span class="tag ${allowed?'gray':'amber'}">${allowed?'Fits your options':'Excluded from planner'}</span></div><h3 style="margin-top:10px">${h(r.name)}</h3><div class="sub">${Math.round(m.calories)} kcal · P ${Math.round(m.protein)} · C ${Math.round(m.carbs)} · F ${Math.round(m.fat)} / serving</div><p class="tiny">${r.ingredients.length} ingredients · ${r.servings||1} recipe yield${r.prepMinutes!==undefined?` · ${r.prepMinutes} min prep · ${r.cookMinutes||0} min cook`:''}</p><p class="tiny">${h(r.aiGenerated||r.collection?'AI-authored original · not kitchen tested':r.source||'Your saved recipe')}</p>${r.allergenReviewRequired?'<p class="warningText">Custom ingredients: review allergens before automatic planning with exclusions.</p>':''}<div class="row wrap">${button('View recipe','recipe-view',`data-id="${h(r.id)}"`,'small')}${button('Plan this meal','plan-recipe',`data-id="${h(r.id)}"`,'small')}${button('Edit','recipe',`data-id="${h(r.id)}"`,'small ghost')}${button('Archive','archive-recipe',`data-id="${h(r.id)}"`,'small ghost')}</div></div>`}).join('')||'<div class="card empty">No matching recipes. Try another filter or upload a collection.</div>'}</div>${matched.length>recipeLimit?`<div class="sectionTitle">${button('Show more recipes','more-recipes','','small')}<span class="sub">${recipeLimit} of ${matched.length} shown</span></div>`:''}`}
function renderMealSchedule(){return `<div class="row between wrap"><h2>Your next 7 days of meals</h2>${button('Generate meal schedule','meal-generator','','primary')}</div><div class="grid">${Array.from({length:7},(_,i)=>{const date=C.addDays(selectedDate,i),targets=N.targetsForDate(state,date),macros=N.dayMacros(state,date),meals=state.meals[date]?.items.filter(m=>!m.deleted)||[];return `<div class="card"><div class="row between"><b>${h(C.dateOf(date).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}))}</b><span class="tag ${targets.dayType==='Training day'?'blue':'gray'}">${targets.dayType}</span></div><p class="sub">${Math.round(macros.calories)} / ${targets.calories} kcal · P ${Math.round(macros.protein)} / ${targets.protein}g</p>${meals.map(m=>`<p class="sub">${h(m.time||m.slot)} · ${h(m.recipeSnapshot?.name||state.recipes.find(r=>r.id===m.recipeId)?.name)}</p>`).join('')||'<p class="sub">No meals planned.</p>'}${button('Open meals','meal-date',`data-date="${date}"`,'small')}</div>`}).join('')}</div>`}
function leftoversHtml(){return `<div class="sectionTitle"><h2>Prepared leftovers</h2>${button('Use leftovers','use-leftover','','small')}</div><div class="card">${(state.leftovers||[]).filter(l=>!l.deleted).map(l=>`<div class="listItem"><div><b>${h(l.name)}</b><div class="sub">${number(N.leftoversAvailable(state,l))} servings available · use by ${h(l.expiry)}${l.expiry<selectedDate?' · expired':''}</div></div>${button('Remove','remove-leftover',`data-id="${h(l.id)}"`,'small ghost')}</div>`).join('')||'<p class="sub">Save cooked servings from a meal’s recipe, then schedule them within their use-by date.</p>'}</div><p class="sub">Next 3 days: ${N.shoppingList(state,selectedDate,3).items.length} ingredients to buy · Next 5 days: ${N.shoppingList(state,selectedDate,5).items.length} ingredients to buy. Review expiry dates before relying on leftovers.</p>`}
function renderPantry(){return `<div class="row between"><div><h2>Your pantry</h2><p class="sub">Track quantities and expiry. Stock is never counted twice across meals.</p></div>${button('+ Add ingredient','pantry','','primary')}</div><div class="card tableWrap"><table class="dataTable"><thead><tr><th>Ingredient</th><th>Available</th><th>Use by</th><th></th></tr></thead><tbody>${state.pantry.filter(p=>!p.deleted).map(p=>`<tr><td>${h(p.name)}</td><td>${foodQuantity(p.qty,p.unit)}</td><td class="${p.expiry&&p.expiry<selectedDate?'warningText':''}">${h(p.expiry||'—')}</td><td>${button('Edit','pantry',`data-id="${h(p.id)}"`,'small')}${button('Remove','remove-pantry',`data-id="${h(p.id)}"`,'small ghost')}</td></tr>`).join('')}</tbody></table>${state.pantry.filter(p=>!p.deleted).length?'':'<div class="empty">Add the ingredients you already have.</div>'}</div>`}
function renderShopping(){const list=N.shoppingList(state,selectedDate,+state.nutrition.horizon||7);return `<div class="row between wrap"><div><h2>Buy what’s missing.</h2><p class="sub">From ${selectedDate} · household portions · expired stock excluded</p></div><div class="row"><select id="shoppingHorizon" aria-label="Shopping period">${[1,3,7].map(x=>option(x,`${x} day${x===1?'':'s'}`,state.nutrition.horizon)).join('')}</select>${button('Add checked purchases','buy-checked','','small')}${button('Export list','shopping-export','','small')}</div></div><div class="card">${list.items.map(x=>`<label class="listItem"><div><input type="checkbox" data-shop="${h(x.id)}" ${state.shoppingChecks[x.id]?.checked?'checked':''}> <b>${h(x.name)}</b><div class="sub">${foodQuantity(x.qty,x.unit)} needed · ${foodQuantity(x.have,x.unit)} on hand</div><div class="tiny">${h(x.aisle)}${x.packages?` · ${x.packages} × ${foodQuantity(x.packageQty,x.unit)} suggested packages`:''}</div></div></label>`).join('')||'<div class="empty">No missing ingredients. Plan meals to build a shopping list.</div>'}${list.warnings.length?`<div class="callout">${list.warnings.map(h).join('<br>')}</div>`:''}</div><p class="sub">Suggested packages use editable reference sizes; store packaging varies. Different units are converted only when compatible.</p>`}
function preferenceChecks(label,name,options,selected=[]){return `<fieldset class="preferenceGroup"><legend>${label}</legend><div class="preferenceChoices">${options.map(([value,title])=>`<label><input type="checkbox" name="${name}" value="${h(value)}" ${selected.includes(value)?'checked':''}><span>${h(title)}</span></label>`).join('')}</div></fieldset>`}
function renderTargets(inModal=false){const n=state.nutrition;return `<form id="targetsForm" class="${inModal?'':'card'}"><h2>Nutrition options</h2><h3 class="formSection">1 · Your current target</h3><div class="grid formGrid">${select('Current goal','goal',[['muscle','Build muscle'],['fat-loss','Lose body fat'],['recomposition','Build muscle & lose fat'],['maintain','Maintain & perform'],['custom','Custom target']],n.goal||'muscle')}${select('Diet style','diet',['Any','High protein','Mediterranean','Lower carb','Vegetarian','Vegan'],n.diet||'Any')}${field('Household servings multiplier','servings',n.servings,'number','min="0.25" max="20" step="0.25" required')}${field('Minimum days before meal repeat','mealRepeatDays',n.mealRepeatDays??2,'number','min="0" max="14"')}</div><p class="sub">Your goal describes the plan. Enter the calorie target you want to use below; changing a goal will keep your targets until you edit them.</p><h3 class="formSection">2 · Foods you want to eat</h3>${preferenceChecks('Main meals','mealCategories',N.PREFERENCE_OPTIONS.meal,n.mealCategories)}${preferenceChecks('Breakfast','breakfastCategories',N.PREFERENCE_OPTIONS.breakfast,n.breakfastCategories)}${preferenceChecks('Snacks','snackCategories',N.PREFERENCE_OPTIONS.snack,n.snackCategories)}<p class="sub">Select as many as you like. Preferences guide recipe choice; exclusions below always take priority.</p>${preferenceChecks('Allergens to exclude','allergens',[['milk','Milk / dairy'],['egg','Eggs'],['fish','Fish'],['shellfish','Shellfish'],['peanut','Peanuts'],['tree nut','Tree nuts'],['soy','Soy'],['wheat','Wheat'],['sesame','Sesame']],n.allergens)}${field('Other foods / allergens to avoid · comma separated','exclude',n.exclude,'text','placeholder="e.g. mushrooms, mustard"')}<details class="collapsible"><summary>Specific favorite foods</summary>${field('Main meal favorites','preferredFoods',n.preferredFoods||'')}${field('Breakfast favorites','breakfastFoods',n.breakfastFoods||'')}${field('Snack favorites','snackFoods',n.snackFoods||'')}</details><h3 class="formSection">3 · Daily macro targets</h3><div class="grid formGrid">${field('Calories','calories',n.calories,'number','min="1" required')}${field('Protein · g','protein',n.protein,'number','min="0" required')}${field('Carbs · g','carbs',n.carbs,'number','min="0" required')}${field('Fat · g','fat',n.fat,'number','min="0" required')}</div>${button('Suggest macros for this diet style','diet-macros','','small')}<details class="collapsible"><summary>Training, recovery & tomorrow</summary><p class="sub">These targets follow the workout calendar automatically. On recovery days before training, you can choose a separate carbohydrate target.</p><div class="grid formGrid">${field('Training-day calories · optional','trainingCalories',n.trainingCalories??'','number','min="1"')}${field('Recovery-day calories · optional','restCalories',n.restCalories??'','number','min="1"')}${field('Training-day carbs · g','trainingCarbs',n.trainingCarbs??'','number','min="0"')}${field('Recovery-day carbs · g','restCarbs',n.restCarbs??'','number','min="0"')}${field('Recovery before training · carbs · optional','preTrainingCarbs',n.preTrainingCarbs??'','number','min="0"')}</div></details><label class="field">Notes<textarea name="notes">${h(n.notes)}</textarea></label><p class="sub">Your current macros calculate ${Math.round(+n.protein*4+ +n.carbs*4+ +n.fat*9)} kcal using 4/4/9. Recipe macros are estimates. Check your product labels and cross-contact information for allergens. Saving options preserves existing meals; generate future empty days to use your changes.</p><div class="modalButtons"><button class="btn primary">${inModal?'Save nutrition & finish setup':'Save nutrition options'}</button></div><div class="error"></div></form>`}
function renderHistory(){const logs=Object.values(state.logs).filter(l=>!l.deleted&&l.exercises?.some(e=>e.sets?.some(s=>s.done||s.w!==''||s.r!==''||typeof s.band==='string'&&s.band.trim()!==''))).sort((a,b)=>b.date.localeCompare(a.date)),volume=logs.reduce((sum,l)=>sum+l.exercises.reduce((a,e)=>a+(manualExercise(e)?0:e.sets.filter(s=>s.done&&s.role!=='warmup').reduce((a,s)=>a+(+s.w||0)*(+s.r||0)*(e.loadMode==='perHand'?2:1),0)),0),0);return `<div class="intro row between wrap"><div><div class="eyebrow">Your work, kept safe</div><h1>Every session counts.</h1><p class="muted">Real logs, original backups, and your progression history.</p></div><div class="row">${button('Import backup','import','','small')}${button('Export backup','export','','primary')}</div></div><div class="grid3"><div class="card"><div class="label">Saved sessions</div><div class="metric">${logs.length}</div></div><div class="card"><div class="label">Completed workouts</div><div class="metric">${logs.filter(l=>l.status==='completed').length}</div></div><div class="card"><div class="label">Logged external volume</div><div class="metric">${Math.round(volume).toLocaleString()} <small>${h(state.profile.units)}</small></div><p class="tiny">Per-hand dumbbell loads count twice. Machine stacks and bodyweight are not comparable across equipment.</p></div></div><div id="historyStrengthPanel" class="historyProgress">${strengthPanel('history')}</div><div class="sectionTitle"><h2>Your sessions</h2>${button('Exercise progress','progress','','small')}</div><div class="card">${logs.map(l=>`<div class="listItem"><div><b>${h(l.title)}</b><div class="sub">${h(l.date)} · ${h(gymFor(l)?.name)} · ${l.exercises.flatMap(e=>e.sets).filter(s=>s.done).length} checked sets</div>${l.legacyKey?'<span class="tag gray">Imported history</span>':''}</div>${button('Review','review-log',`data-id="${h(l.id)}"`,'small')}</div>`).join('')||'<div class="empty">Import your current app’s JSON backup, or log your first workout.</div>'}</div>${state.conflicts.length?`<div class="callout">${state.conflicts.length} versions need review. ${button('Review conflicts','conflicts','','small')}</div>`:C.reviewedConflicts(state).length?`<div class="callout">${C.reviewedConflicts(state).length} reviewed copies remain available for recovery. ${button('Reviewed copies','conflicts','','small')}</div>`:''}<details class="collapsible"><summary>Backup & migration details</summary><p class="sub">Version 8 keeps your original device records intact. Importing merges your logs and retains the full original snapshot, including fields version 8 does not use. Duplicate-date records are retained separately. ${state.legacySnapshots.filter(snapshot=>snapshot?.kind!=='reviewed-conflict').length} original snapshots saved.</p><p class="sub">Original device history is copied on first launch. For records entered in the private beta or on another device, import its exported backup or sign in to the same cloud account.</p></details>`}
function pushSettingsHtml(){return `<div class="card"><h2>MENEI push notifications</h2><p class="sub">${canUsePush()?'The private reminder service is ready for your owner test. Save a workout time below, enable this device and allow notifications. Workout reminders arrive one hour before your saved start time.':'Scheduled push is not active for this account.'}</p>${canUsePush()?`<div class="row wrap">${button('Enable push on this device','enable-push','','primary small')}${button('Test notification now','test-notification','','small')}${button('Test with app closed · 2 min','test-push-closed','','small')}</div>`:''}${canUsePush()||state.reminders.enabled?button('Disable push on this device','disable-push','','small ghost'):''}<p class="tiny">Use Test notification now to check this device’s notification display immediately. This does not test server delivery. For the server test, enable push, tap Test with app closed, close MENEI and allow about 2–3 minutes. Delivery depends on your phone allowing browser/app notifications. This device test is separate from calendar alerts. Disabling here stops push on this device. Other devices keep their own opt-in.</p></div>`}
function workoutScheduleHtml(){
 const r=state.reminders;return `<form id="workoutScheduleForm" class="card"><h2>Workout time &amp; reminders</h2><p class="sub">Set your usual start time for lifting and running. MENEI can remind you one hour before when push is enabled on this device.</p><div class="grid formGrid">${field('Usual workout start time','workoutTime',r.workoutTime||'','time','required')}${field('Workout time zone','workoutTimezone',r.workoutTimezone||r.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone,'text','required')}</div><p class="tiny">The time zone follows daylight-saving changes. If a clock time repeats, exports use its earlier occurrence; a missing clock time needs a different start time.</p><div class="row wrap"><button class="btn small primary">Save workout time</button>${button('Export calendar alerts','calendar-export','','small')}</div><p class="sub">Save a start time, then enable MENEI push in Notifications. Calendar export is also available for the next 28 days; import that file into your phone calendar to use its separate alerts.</p><p class="tiny">Re-export after schedule changes. Imported calendar events do not sync automatically with MENEI; manage outdated events in your calendar. New exports omit alerts for completed or skipped workouts.</p><div class="error"></div></form>`;
}
function renderSettings(){const p=state.profile,r=state.reminders,previewRevision=document.documentElement?.dataset?.previewRevision,previewBuild=(localPreview||testCloudPreview)&&/^[a-f0-9]{12}$/.test(previewRevision||'')?' · Preview build '+previewRevision:'';return `<div class="intro"><div class="eyebrow">Make it yours</div><h1>Your training workspace.</h1><p class="muted">Profile, equipment, shift schedules, cloud, and notifications.</p></div><div class="callout row between wrap"><span>Running ${h(C.VERSION)}${h(previewBuild)} · ${N.ORIGINAL_RECIPES.length} original recipes · ${state.recipes.filter(r=>!r.deleted).length} saved recipes</span><a class="btn small" href="./update.html">Refresh latest version</a></div><div class="grid"><div class="stack"><form id="profileForm" class="card"><div class="row">${avatarHtml(p)}<div><h2>Your profile</h2><span class="sub">Your photo and profile travel with your backup and cloud account.</span></div></div><div class="row wrap photoActions">${button('Upload profile photo','upload-photo','','small')}${safePhoto(p.photo)?button('Remove photo','remove-photo','','small ghost'):''}</div><p class="tiny">Choose a photo from your phone or computer. It is center-cropped and resized before saving.</p><div class="divider"></div>${field('Name','name',p.name)}<div class="grid formGrid">${select('Gender','gender',['Male','Female'],p.gender)}${field('Age','age',p.age,'number','min="13" max="120"')}${field('Body weight','weight',p.weight,'number','min="0" step="0.1"')}${field('Goal weight','goalWeight',p.goalWeight,'number','min="0" step="0.1"')}${p.units==='kg'?field('Height · cm','heightCm',p.heightFt!==''||p.heightIn!==''?number((+p.heightFt||0)*30.48+(+p.heightIn||0)*2.54):'','number','min="0" max="300" step="0.1"'):field('Height · feet','heightFt',p.heightFt,'number','min="0" max="8"')+field('Height · inches','heightIn',p.heightIn,'number','min="0" max="11.99" step="0.01"')}${select('Measurement system','measurementSystem',[['us','US customary · lb / oz / fl oz'],['metric','Metric · kg / g / ml']],N.measurementSystem(p))}<p class="tiny">Changing systems converts saved workout/body weights on Save. Food amounts follow this system; nutrition macros stay in grams. Values shown now use ${h(p.units)}.</p></div><div class="label" style="margin-bottom:10px">Muscle map skin tone</div><div class="skinSwatches">${Object.entries({light:'#e7c4b0',medium:'#ba8c70',tan:'#ad7959',brown:'#76523d',dark:'#4c352b'}).map(([name,color])=>`<label><i style="background:${color}"></i><input type="radio" name="skinTone" value="${name}" ${p.skinTone===name?'checked':''}>${name}</label>`).join('')}</div><p class="sub">Recovered exercise photos retain their approved appearance. The muscle map reflects your selection.</p><button class="btn primary">Save profile</button><div class="error"></div></form><div class="card"><div class="row between"><h2>Your gyms</h2>${button('+ Gym','gym','','small')}</div>${state.gyms.filter(g=>!g.deleted).map(g=>`<div class="listItem"><div><b>${h(g.name)}</b><div class="sub">${g.inventory.length} equipment types · dumbbells to ${g.dbMax||'—'} lb</div><div class="tiny">${h(g.notes)}</div><div class="tiny">${g.equipmentConfirmedAt?'Checklist confirmed by you '+h(g.equipmentConfirmedAt.slice(0,10))+' · ':''}${g.sourceInfo?.url?'Published source checked '+h(g.sourceInfo.checked)+' · remaining equipment user-entered / estimated':g.sourceInfo?.estimates?.length?'Includes editable estimates for this gym type. Review the equipment checklist.':'Equipment is user-entered or estimated; review this inventory.'}</div></div>${button('Edit','gym',`data-id="${h(g.id)}"`,'small')}</div>`).join('')}</div><div class="card"><div class="row between"><h2>Gym schedules</h2>${button('+ Schedule','schedule','','small')}</div><p class="sub">A 24-on / 72-off shift is every 4 days for 1 day. Higher-priority rules win when schedules overlap.</p>${state.gymSchedules.filter(r=>!r.deleted).map(r=>`<div class="listItem"><div><b>${h(state.gyms.find(g=>g.id===r.gymId)?.name)}</b><div class="sub">${r.type==='weekly'?`Weekdays ${(r.weekdays||[]).map(d=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][+d]).join(', ')}`:`Every ${r.every} ${r.type==='weeks'?'weeks':'days'} · ${r.durationDays||1} day(s)`} · from ${h(r.start)}</div><div class="tiny">Priority ${r.priority||0}</div></div>${button('Edit','schedule',`data-id="${h(r.id)}"`,'small')}</div>`).join('')}</div></div><div class="stack"><div class="card"><div class="eyebrow">Lifting & running</div><h2 style="margin-top:10px">Your ongoing program</h2><p class="sub">${h(SPLITS.find(s=>s[0]===state.training.split)?.[1]||'Original program')} · ${h(trainingStyle(state.training.trainingStyle).label)}</p><p class="sub">Choose Full Body, Upper/Lower, Push/Pull, PPL or Bro split, sets, reps, rest and goal-matched running.</p>${button('Edit lifting & running options','generator','','small')}</div><div class="card tint"><div class="eyebrow">Food & fuel</div><h2 style="margin-top:10px">Nutrition options</h2><p class="sub">${h(({muscle:'Build muscle','fat-loss':'Lose body fat',recomposition:'Build muscle & lose fat',maintain:'Maintain & perform',custom:'Custom target'})[state.nutrition.goal]||'Choose your current goal')} · ${h(state.nutrition.diet)} · ${state.nutrition.calories} kcal</p><p class="sub">Select diet style, main meals, breakfast, snacks and allergies, then set training and recovery targets.</p>${button(state.nutrition.setupCompleted?'Edit nutrition options':'Set up nutrition','nutrition-setup','','primary')}</div><div class="card"><h2>Help & getting started</h2><p class="sub">A tour of workouts, meals, gym schedules and backups.</p>${button('Health & safety','safety-info','','small')}${button('Quick tour','tutorial','','small')}</div>${localPreview?'<div class="card"><h2>Private preview</h2><p class="sub">Test data is saved on this device. MENEI account &amp; cloud syncs, sync and scheduled push are disabled here. Your live app stays separate.</p><a class="btn small" href="./preview-guide.html">Testing checklist</a></div>':`<form id="cloudForm" class="card"><div class="row between"><h2>${needsBetaAdmission()?'MENEI account':testCloudPreview?'Private beta cloud account':'MENEI account &amp; cloud sync'}</h2><span class="tag blue">${needsBetaAdmission()?'MENEI':'SUPABASE'}</span></div><p class="sub">${needsBetaAdmission()?'Your MENEI account keeps this beta workspace in sync across your devices. Use synthetic test entries.':testCloudPreview?'This is a separate private beta test account. Your live account and history stay separate. Use synthetic test entries.':'Your cloud connection is configured. Sign in or create your account. Changes queue on this device when offline; original backups remain available.'}</p>${testCloudPreview?'':`<details class="collapsible"><summary>Advanced connection settings</summary>${field('Project URL','url',cloud.config?.url||'','url','placeholder="https://your-project.supabase.co" required')}${field('Publishable / anon key','key',cloud.config?.key||'','password','autocomplete="off" required')}<button class="btn small">Save connection</button></details>`}<div class="divider"></div>${!testCloudPreview&&runtimeConfig.authSettingsUrl?`<div class="callout">Before first signup or password reset, add this app’s address to <a href="${h(runtimeConfig.authSettingsUrl)}" target="_blank" rel="noopener">Supabase Auth → Redirect URLs</a>:<p><code style="overflow-wrap:anywhere">${h(new URL('./',location.href).href)}</code></p>Keep your existing GitHub redirect. This one-time setting cannot be changed through the connected integration.</div>`:''}${field('Email','email',cloud.session?.user?.email||'','email','autocomplete="email"')}${field('Password','password','','password','autocomplete="current-password"')}<div class="row wrap">${needsBetaAdmission()?'':button('Sign in','signin','','primary')+button('Create account','signup','','small')}${button('Sign out','signout','','small')}${button('Reset password','reset-password','','small ghost')}${button('Set new password','change-password','','small ghost')}</div>${needsBetaAdmission()?'<p class="tiny">To switch accounts, sign out; your saved workspaces stay separate.</p>':''}<p id="connectionStatus" class="sub">${h(cloud.lastStatus)}</p>${testCloudPreview&&cloud.disabled?button('Retry test connection','retry-test-cloud','','small'):''}<div class="row wrap">${button('Sync now','sync','','small')}${testCloudPreview?'':button('Import original cloud backup','legacy-cloud','','small')}${button('Review conflicts','conflicts','','small')}</div><div class="error"></div></form>${testCloudPreview?pushSettingsHtml():`<form id="reminderForm" class="card"><h2>Notifications</h2><div class="grid formGrid">${field('Reminder time','time',r.time,'time','required')}${field('Time zone','timezone',r.timezone,'text','required')}</div><div class="checks"><label><input name="workout" type="checkbox" ${r.workout?'checked':''}> Workout reminders</label><label><input name="meals" type="checkbox" ${r.meals?'checked':''}> Meal reminder</label></div><p class="sub">${runtimeConfig.pushServiceReady?'The scheduled reminder service is active. Sign in, save your reminder time, then enable push on this device. Test delivery with the app closed.':'Closed-app push needs the included reminder service to be configured.'}</p><details class="collapsible"><summary>Advanced push settings</summary>${field('VAPID public key','vapid',localStorage.getItem('MGT_BETA_VAPID')||'','text','autocomplete="off"')}</details><div class="row wrap"><button class="btn small">Save reminders</button>${button('Enable push','enable-push','','primary')}${button('Test device notification','test-notification','','small')}${button('Test with app closed · 2 min','test-push-closed','','small')}${button('Disable push','disable-push','','small ghost')}${button('Export calendar alerts','calendar-export','','small')}</div><div class="error"></div></form>`}`}${workoutScheduleHtml()}${liveBetaStatusHtml()}<div class="card"><h2>Your data</h2><p class="sub">Keep a backup before importing or changing devices. Version 8 keeps your original device records intact.</p><div class="row wrap">${button('Export backup','export','','primary')}${button('Import / merge backup','import','','small')}${button('Saved device snapshots','snapshots','','small')}${U.originalDeviceBackup(localStorage)?button('Copy previous device history','copy-original','','small'):''}</div><p class="tiny">${C.VERSION} · ${state.ownerId?'Account workspace':'Guest workspace'} · all features unlocked</p></div><details class="collapsible"><summary>Help & version checks</summary><p class="sub">1. Import your existing JSON backup.<br>2. Review your gym inventory and schedules.<br>3. Generate a program and inspect its warnings.<br>4. Check sets as you train; RIR drives progression.<br>5. Generate meals, adjust recipes, and review shopping.<br>6. Sign in to your cloud account.<br>7. Test sign-in/sync with two devices and RLS with two accounts before sharing.</p><p class="sub"><a href="./start.html">Installation &amp; setup guide</a> · <a href="./setup.html">Account &amp; reminder help</a>. The current version preserves original device records for recovery.</p></details></div></div>`}
function programStartStatus(date){
 const label=date===C.iso()?"Today’s workout":'Workout on '+h(date),reason=W.programDayProtection(state,date);
 return `<b>${label} ${reason?'stays protected':'can be updated'}.</b><p class="sub">${reason?h(reason)+' New options apply only to unstarted workouts.':'Saving from this date updates unstarted lifting and running workouts, including today when selected. Any saved load (including 0), reps, RIR or checked set protects that day.'}</p>`;
}
function refreshProgramStart(){const form=$('generatorForm');if(form&&$('modal').open){requireCurrentForm(form);$('programStartStatus').innerHTML=programStartStatus(form.elements.start.value)}}
function preparationActions(log){const rest=log.kind==='rest',locked=['completed','skipped'].includes(log.status),added=log.warmupRoutine?.enabled===true;return `<section class="card compact" aria-label="Warm-up and cool-down options"><h3>Prepare and recover</h3><p class="sub">Optional movement prep and gentle stretches matched to this session.</p><div class="row wrap">${button(rest?'Optional mobility':added?'View warm-up routine':locked?'Warm-up guide':'Add warm-up routine','session-warmup','','small')}${rest?'':button('Cool-down','session-cooldown','','small')}</div></section>`}
function preparationModel(day,bands){const inventory=C.normalizedInventory(gymFor(day)||{inventory:[]});return sessionPreparation(day,{catalog:[...C.CATALOG,...(state.customExercises||[])],bands,movementLevel:day.movementLevel||state.training.movementLevel,allowFloorWork:day.allowFloorWork??state.training.allowFloorWork,supportAvailable:['Stable Chair','Stable Support','Wall'].some(item=>inventory.has(item)),chairAvailable:['Stable Chair','Bench','Flat Bench'].some(item=>inventory.has(item)),loopBandAvailable:inventory.has('Loop Resistance Band')})}
function preparationSignature(day){return C.canonicalJson({date:selectedDate,kind:day.kind,title:day.title,status:day.status,gym: gymFor(day),movementLevel:day.movementLevel||state.training.movementLevel,allowFloorWork:day.allowFloorWork??state.training.allowFloorWork,runMinutes:day.run?.minutes,customExercises:state.customExercises,exercises:(day.exercises||[]).map(exercise=>({exerciseId:exercise.exerciseId,name:exercise.name,group:exercise.group,primary:exercise.primary,muscleTags:exercise.muscleTags}))})}
function showSessionPreparation(phase,bands){phase=phase==='cooldown'?'cooldown':'warmup';const day=current(),useBands=bands===undefined?day.warmupRoutine?.bands===true:bands===true,model=preparationModel(day,useBands),canAdd=phase==='warmup'&&day.kind!=='rest'&&!['completed','skipped'].includes(day.status);const draft=canAdd?{context:workspaceContext(),date:selectedDate,signature:preparationSignature(day),bands:useBands}:null;openModal(preparationDialogHtml(model,{phase,bands:useBands})+(canAdd?`<div class="modalButtons">${button(day.warmupRoutine?.enabled?'Update warm-up routine':'Add to this workout','add-session-warmup','','primary')}</div>`:''));pendingPreparation=draft}
function addSessionWarmup(){const draft=pendingPreparation;if(!$('modal').open||!draft)throw Error('Open the warm-up routine preview before adding it.');requireWorkspaceContext(draft.context);if(draft.date!==selectedDate||draft.signature!==preparationSignature(current()))throw Error('This workout or its equipment changed. Review the warm-up again before adding it.');const before=state;state=C.clone(state);try{const log=editable();log.warmupRoutine={...(log.warmupRoutine||{}),enabled:true,bands:draft.bands,addedAt:log.warmupRoutine?.addedAt||C.now()};log.updatedAt=C.now();save({sync:false})}catch(error){state=before;throw error}closeModal();draw();cloud?.schedule();notify('Warm-up routine added to this workout.')}
function removeSessionWarmup(){const day=current();if(!day.warmupRoutine?.enabled)return;if(['completed','skipped'].includes(day.status))throw Error('Unlock this workout before changing its warm-up routine.');const before=state;state=C.clone(state);try{const log=editable();log.warmupRoutine={...log.warmupRoutine,enabled:false};log.updatedAt=C.now();save({sync:false})}catch(error){state=before;throw error}draw();cloud?.schedule();notify('Warm-up routine removed. Your exercise entries are unchanged.')}

function smartPlanDialog(){pendingProgram=null;const start=view==='settings'?C.iso():selectedDate;openModal(smartPlanForm(state,start,programStartStatus(start)))}
function generatorDialog(){const t=state.training,preset=trainingStyle(t.trainingStyle),start=view==='settings'?C.iso():selectedDate;openModal(`<form id="generatorForm"><div class="eyebrow">Automatic workout builder</div><h2>Build your ongoing program.</h2><p class="sub">Preview up to a year. The calendar continues automatically beyond the saved preview with new exercise selections, gym rules and progression; it does not replay the same 28 workouts.</p><div class="grid formGrid">${field('Start date','start',start,'date','id="programStartDate" required')}${select('Preview length','days',[[28,'4 weeks'],[42,'6 weeks'],[84,'12 weeks'],[168,'24 weeks'],[364,'52 weeks']],84)}${select('Lifting split','split',SPLITS,t.split)}${select('Workout format','supersetMode',WORKOUT_FORMATS,t.supersetMode||'off')}${select('Training focus','trainingStyle',Object.entries(TRAINING_STYLES).map(([k,v])=>[k,v.label]),t.trainingStyle||'hypertrophy')}${select('Training days / week','frequency',[1,2,3,4,5,6,7],t.frequency)}${select('Experience','experience',['Beginner','Intermediate','Advanced'],t.experience)}${select('Default gym','defaultGym',state.gyms.filter(g=>!g.deleted).map(g=>[g.id,g.name]),t.defaultGym)}${field('Working sets / exercise','sets',t.sets,'number','min="2" max="6" required')}${field('Rep range','range',t.range,'text','pattern="[0-9]{1,2}(-[0-9]{1,2})?" required')}${field('Rest between sets · seconds','restSeconds',60,'number','min="60" max="60" readonly required')}${select('Exercise variation','variationMode',EXERCISE_VARIATIONS,t.variationMode||'progression')}${select('Exercise review interval','variationReviewWeeks',[[4,'4 weeks'],[6,'6 weeks · recommended'],[8,'8 weeks']],variationReviewWeeks(t))}${field('Avoid repeats · Variety mode only','minRepeatDays',t.variationMode==='variety'?t.minRepeatDays??0:0,'number','min="0" max="42" required')}<p class="sub">Progression first repeats stable lifts with 0 avoid-repeat days. Reviews retain benchmark lifts and can swap at most one accessory when comparable completed records show sustained unchanged load, reps and RIR. Choose Variety to use repeat avoidance instead.</p>${select('Running frequency','runEvery',[[0,'No runs'],[2,'About every 2 days'],[3,'About every 3 days'],[4,'About every 4 days']],t.runEvery)}${field('Sauna after strength · minutes','saunaMinutes',t.saunaMinutes,'number','min="0" max="60"')}</div>${button('Start today','program-start-today','','small ghost')}<div class="callout" id="programStartStatus" role="status" aria-live="polite">${programStartStatus(start)}</div><p class="sub">Every generated lifting session needs 6–9 total exercises. Superset pairs count as two exercises. Split defaults contain 6–9 exercises per lifting session; The MENEI Split uses 9 / 8 / 8 / 8. Equipment limits appear in the preview. Supersets keep the exercise count and track progression separately for each exercise. Automatic pairs avoid competing main and assisting muscles; exercises without a suitable partner stay as straight sets. MENEI Overload repeats 7 days of supersets, then 7 days of straight sets, anchored to your start date.</p><div class="callout" id="trainingStyleSummary"><b>${h(focusSummary(preset))}</b><p>${h(preset.cue)}</p></div><label class="sub"><input name="runningQuality" type="checkbox" ${t.runningQuality?'checked':''}> Include controlled running intervals for endurance focus when recovery allows</label><p class="sub">Runs are mostly conversational aerobic work. Lower-body days and adjacent days use shorter recovery runs; demanding intervals need a clear recovery window. Beginners use easy run/walk sessions. These are adjustable starting plans, not a promise of one best program.</p><fieldset><legend>No lifting on these weekdays</legend><div class="checks">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((x,i)=>`<label><input name="restWeekdays" type="checkbox" value="${i}" ${t.restWeekdays.includes(i)?'checked':''}> ${x}</label>`).join('')}</div></fieldset><label class="sub"><input name="excludePullups" type="checkbox" ${t.excludePullups?'checked':''}> Exclude pull-ups & chin-ups from automatic workouts</label><p class="sub">Entered workouts are protected. The preview explains equipment limits and unavoidable repeats. <a href="https://acsm.org/resistance-training-guidelines-update-2026/" target="_blank" rel="noopener">Training guidance</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/34757594/" target="_blank" rel="noopener">Combining lifting and aerobic work</a>.</p><div class="modalButtons"><button class="btn primary">Preview ongoing program</button></div></form>`)}
function showGuide(id,{gymId}={}){const e=C.exerciseFor(id)||state.customExercises.find(x=>x.id===id);if(!e)throw Error('Exercise not found.');const g=C.guideFor(e),m=mediaFor(e),gym=gymId===undefined?gymFor(current()):gymId==='All'?null:state.gyms.find(value=>value.id===gymId&&!value.deleted),context=gymId??gym?.id??'All';openModal(`<div class="eyebrow">${h(e.group)} · ${h(e.loadMode)}</div><h2>${h(e.name)}</h2>${recommendedEquipment(e,gym)}${context==='All'?'<p class="sub">Every gym · Equipment requirements shown without checking a saved gym inventory.</p>':''}<div class="guideMedia">${[['startPath','Start'],['finishPath','Finish']].map(([key,label])=>`<figure>${m?.[key]?`<img src="./${h(m[key])}" alt="${h(e.name)} ${label.toLowerCase()} reference">`:`<div class="mediaMissing">Matching ${label.toLowerCase()} image not recovered</div>`}<figcaption>${label}${m?.[key]?' · recovered reference':''}</figcaption></figure>`).join('')}</div>${m?.startPath||m?.finishPath?'<p class="warningText">Approval history needs verification. Original revisions are retained.</p>':''}${e.needsVariantSelection?`<div class="callout">This legacy label combines variants. Choose an exact movement when adding or swapping.</div>`:''}<div class="grid"><div class="card compact">${muscleMap(e.group)}<div class="sub"><b>Primary:</b> ${h(e.primary)}<br><b>Secondary:</b> ${h(e.secondary)}</div></div><div><h3>Setup</h3><ol class="guideList">${g.setup.map(x=>`<li>${h(x)}</li>`).join('')}</ol></div></div><div class="grid" style="margin-top:20px"><div><h3>Form cues</h3><ul class="guideList">${g.cues.map(x=>`<li>${h(x)}</li>`).join('')}</ul></div><div><h3>Common mistakes</h3><ul class="guideList">${g.mistakes.map(x=>`<li>${h(x)}</li>`).join('')}</ul></div></div><p class="sub">${h(e.loadNote||'Enter the displayed external load consistently.')}</p>${e.newFamily==='accessible'?`<p class="tiny">Original MENEI movement instructions informed by ${ACCESSIBLE_SOURCES.filter(source=>e.sourceIds?.includes(source.id)).map(source=>`<a href="${h(source.url)}" target="_blank" rel="noopener">${h(source.title)}</a>`).join(' · ')}. Choose a comfortable variation and stop for pain or dizziness.</p>`:''}<div class="row wrap">${button('Add to this session','add-from-guide',`data-exercise="${h(e.id)}"`,'primary')}${button(state.avoided.includes(e.id)?'Allow in generator':'Avoid in generator','avoid',`data-exercise="${h(e.id)}" data-guide-gym="${h(context)}"`,'small')}${button('View progression','progress',`data-exercise="${h(e.id)}"`,'small')}${m?.gallery?.length?button('Image revisions','media-gallery',`data-media="${h(m.id)}"`,'small'):''}</div>`)}
function pickerDialog(index){if(current().status==='completed')throw Error('Unlock the completed workout before editing.');const gym=gymFor(current());openModal(`<h2>${index===undefined?'Add an exercise':'Choose a replacement'}</h2><p class="sub">Equipment available at ${h(gym?.name)}. Choose an exact movement and setup.</p><input id="pickerSearch" placeholder="Search exercises…" aria-label="Search exercises"><select id="pickerCategory" aria-label="Filter by movement type">${exerciseCategories.map(([id,label])=>option(id,label,'All')).join('')}</select><div id="pickerList" data-index="${index??''}"></div>`);renderPicker('')}
function renderPicker(q){const holder=$('pickerList');if(!holder)return;const index=holder.dataset.index,gym=gymFor(current());holder.innerHTML=[...C.CATALOG,...state.customExercises].filter(e=>!e.deleted&&!e.needsVariantSelection&&C.supports(e,gym)&&matchesExerciseCategory(e,$('pickerCategory')?.value||'All')&&e.name.toLowerCase().includes(q.toLowerCase())).map(e=>`<div class="listItem"><div><b>${h(e.name)}</b><div class="tiny">${h(e.equipmentLabel)}</div></div>${button('Choose','choose-exercise',`data-exercise="${h(e.id)}" data-index="${index}"`,'small')}</div>`).join('')||'<div class="empty">No match for this gym’s equipment. Update the inventory in Settings.</div>'}
function setsDialog(i){const e=current().exercises[i],manual=manualExercise(e);if(current().status==='completed')throw Error('Unlock this workout first.');openModal(`<form id="setsForm" data-index="${i}"><h2>Set structure · ${h(e.name)}</h2><div class="grid formGrid">${select('Structure','setType',[['straight','Straight working sets'],['ramp','Ramp to one working set'],['top','Top set + back-off'],['drop','Working set + drops']],e.setType||'straight')}${field('Total sets','count',e.sets.length,'number','min="1" max="12" required')}${field('Rep range','range',e.range,'text','required')}${manual?'':field('Back-off reduction · %','backoffPercent',e.backoffPercent||10,'number','min="1" max="50"')}${manual?'':field('Drop reduction each step · %','dropPercent',e.dropPercent||20,'number','min="1" max="60"')}${manual?'':field('Load increment · '+state.profile.units,'increment',e.increment||'','number','min="0.1" step="0.1"')}</div><p class="sub">${manual?'Record controlled repetitions or hold duration. Bands use the brand, level and setup you enter; no load percentages or weight increases are calculated.':'Top sets and final ramp sets drive progression. Back-off and drop loads are calculated separately. You can change any row to a warm-up or working set. A saved Load setup takes priority over this increment.'}</p><div class="modalButtons"><button class="btn primary">Save structure</button></div></form>`)}
function loadSetupDialog(i){
 const log=current();if(log.status==='completed')throw Error('Unlock this workout first.');
 const e=log.exercises[i],gym=gymFor(log);if(!e||!gym||gym.deleted)throw Error('Choose an exercise and saved gym first.');
 const meta=C.exerciseFor(e.exerciseId||e.name)||state.customExercises.find(x=>x.id===e.exerciseId)||e,setup=resolveLoadSetup(state,e,gym,meta),unit=setup.unit;
 openModal(`<form id="loadSetupForm" data-index="${i}" data-date="${h(selectedDate)}" data-gym="${h(gym.id)}" data-exercise="${h(e.id)}" data-unit="${h(unit)}"><h2>Load setup · ${h(e.name)}</h2><p class="sub">${h(gym.name)} · ${h(unit)}. ${setup.configured?'Your saved setup.':'Suggested setup: check the actual machine and available weights.'}</p><div class="grid formGrid">${select('Loading type','kind',[['stack','Machine / cable weight stack'],['plates','Plates'],['free','Dumbbells / other free weights']],setup.kind)}${field('Stack or free-weight increment · '+h(unit),'step',setup.step,'number','min="0.01" step="any" required')}${field('Available plate sizes · '+h(unit)+' per side','plates',setup.plates.join(', '),'text','placeholder="'+(unit==='lb'?'10, 25, 35, 45':'1.25, 2.5, 5, 10, 15, 20, 25')+'"')}${select('Plate loading','sides',[[2,'Two matching sides'],[1,'One loaded end / central post']],setup.sides)}${field('Minimum / empty-bar logged load · '+h(unit),'minimum',setup.minimum,'number','min="0" step="any" required')}</div><p class="sub">Stack/free-weight increments apply to the number you log. For plates, list the sizes available for one side. ${unit==='lb'?'Plate-loaded recommendations use only 10, 25, 35 or 45 lb changes per side, with one matching plate per side. ':''}Two matching sides means one 10 ${h(unit)} plate on each side adds 20 ${h(unit)} total. Landmines and single posts use one loaded end.</p><p class="sub">${meta.loadMode==='perHand'?'Keep logging the weight of one dumbbell; the recommendation stays per hand.':'Keep logging total external load, including both loaded sides. Do not double a weight already entered.'} For a stack, set the minimum to its first weight marking. For plates, use the empty-bar or machine weight only if it is included in your logged total. Plate sizes are used only when loading type is Plates.</p><p class="tiny">Saved for this exercise at this gym. Your ${unit==='kg'?'lb':'kg'} settings and all recorded sets stay intact.</p><div class="modalButtons">${button('Cancel','close-modal','','small ghost')}<button class="btn primary">Save load setup</button></div></form>`);
}
function gymDialog(id){cancelGymSearch();pendingGymSource=null;pendingGymPreview=null;gymSelectedResearch=null;gymResearchLocations=[];gymResearchContext=null;gymSearchSequence++;const g=state.gyms.find(g=>g.id===id)||{id:'',name:'',inventory:[],dbMax:0,increment:5,notes:''};const all=[...new Set([...C.EQUIPMENT,...C.CATALOG.flatMap(e=>e.equipmentRequirements.flat()),...(g.inventory||[])])].sort();const rendered={...g,name:g.name||'',location:g.location||'',address:g.address||'',inventory:all.filter(name=>C.normalizedInventory(g).has(name))};gymEditContext={id:g.id,confirmedAt:g.equipmentConfirmedAt||null,confirmedFingerprint:gymConfirmationFingerprint(rendered)};openModal(`<form id="gymForm" data-id="${h(g.id)}"><h2>${id?'Edit gym':'Build your gym'}</h2>${field('Gym name','name',g.name,'text','required')}${field('City / state or location','location',g.location||'','text','placeholder="e.g. Pleasant Hills, PA"')}${field('Street address · optional','address',g.address||'','text','placeholder="Confirm the exact location"')}<div class="row wrap">${button(needsBetaAdmission()?'Search gym with AI':'Search location with AI','gym-ai-search',gymResearchAvailable()?'':'disabled','small')}${button('Look up published equipment','gym-lookup','','small')}</div>${gymResearchAvailable()?'':'<p class="tiny">Live AI search is not connected in this preview. Published location lookup and common setup suggestions are available.</p>'}<div class="divider"></div>${select('Gym type for common equipment suggestions','gymType',Object.entries(GYM_TYPES).map(([key,type])=>[key,type.label]),g.gymType||'custom')}<p class="sub">Start with published location facts when available and an estimated common setup. Common suggestions use unbranded equipment types; research can add sourced brands and machine variants. Check each estimate before saving.</p>${button('Preview equipment autofill','gym-autofill','','small')}<div id="gymLookupResults" class="lookupResults" aria-live="polite"></div>${g.sourceInfo?.url?`<p class="sub">Published source checked ${h(g.sourceInfo.checked)} · <a href="${h(safeWebUrl(g.sourceInfo.url))}" target="_blank" rel="noopener">Saved source</a></p>`:''}<div class="row wrap" style="margin:10px 0">${button('Select all','equipment-preset','data-preset="all"','small')}${button('Clear','equipment-preset','data-preset="clear"','small')}${button('Station basics','equipment-preset','data-preset="station"','small')}${button('Confirm my equipment','confirm-equipment','','small')}</div><div class="equipGrid">${all.map(x=>`<label><input name="equipment" type="checkbox" value="${h(x)}" ${C.normalizedInventory(g).has(x)?'checked':''}> ${h(x)} <span data-equipment-evidence="${h(x)}"></span></label>`).join('')}</div><div class="grid formGrid" style="margin-top:15px">${field('Dumbbell max · '+state.profile.units+' each','dbMax',gymLimitForDisplay(g.dbMax),'number','min="0" step="any"')}${field('Increment · lb','increment',g.increment||5,'text','inputmode="decimal" list="loadStepsLb" required')+field('Increment · kg','incrementKg',g.incrementKg||2.5,'text','inputmode="decimal" list="loadStepsKg" required')+'<datalist id="loadStepsLb"><option value="2.5"><option value="5"><option value="10"></datalist><datalist id="loadStepsKg"><option value="1"><option value="1.25"><option value="2.5"><option value="5"></datalist>'}${button('Use 5 lb / 2.5 kg steps','gym-default-steps','','small')}</div><label class="field">Notes<textarea name="notes">${h(g.notes)}</textarea></label><p class="sub">Tick attachments, rack, plates and bench as well as the main machine. A generic cable does not imply every attachment. Saved equipment is used for workout compatibility; remove incorrect suggestions before saving.</p><div class="modalButtons">${id?button('Archive gym','archive-gym',`data-id="${h(id)}"`,'danger'):''}<button class="btn primary">Save gym</button></div></form>`);refreshGymEvidence()}
function scheduleDialog(id){const r=state.gymSchedules.find(r=>r.id===id)||{id:'',gymId:'station',type:'interval',every:4,start:'2026-10-04',durationDays:1,priority:10,weekdays:[]};openModal(`<form id="scheduleForm" data-id="${h(r.id)}"><h2>Gym recurrence</h2><div class="grid formGrid">${select('Gym','gymId',state.gyms.filter(g=>!g.deleted).map(g=>[g.id,g.name]),r.gymId)}${select('Repeat rule','type',[['interval','Every X days'],['weeks','Every X weeks'],['weekly','Weekly on weekdays']],r.type)}${field('Every X days / weeks','every',r.every||4,'number','min="1" max="365" required')}${field('Start date','start',r.start,'date','required')}${field('Consecutive days per recurrence','durationDays',r.durationDays||1,'number','min="1" max="365" required')}${field('Priority','priority',r.priority||0,'number','min="0" max="100"')}${field('End date · optional','end',r.end||'','date')}</div><fieldset><legend>For weekly rules</legend><div class="checks">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((x,i)=>`<label><input name="weekdays" type="checkbox" value="${i}" ${(r.weekdays||[]).map(Number).includes(i)?'checked':''}> ${x}</label>`).join('')}</div></fieldset><p class="sub">A 24-on / 72-off pattern uses every 4 days, 1 consecutive day. Schedules apply when a new program is generated; existing logs are retained.</p><div class="modalButtons">${id?button('Remove rule','remove-schedule',`data-id="${h(id)}"`,'danger'):''}<button class="btn primary">Save schedule</button></div></form>`)}
function recipeDialog(id){const r=state.recipes.find(r=>r.id===id)||{id:'',name:'',servings:1,slots:['Lunch'],ingredients:[],steps:[],tags:[],calories:500,protein:40,carbs:50,fat:15};const macro=N.recipeMacros(r);openModal(`<form id="recipeForm" data-id="${h(r.id)}"><h2>${id?'Edit recipe':'Create a recipe'}</h2>${field('Recipe name','name',r.name,'text','required')}<div class="grid formGrid">${field('Recipe yield · servings','servings',r.servings||1,'number','min="0.25" step="0.25" required')}${select('Meal slot','slot',['Breakfast','Lunch','Dinner','Snack'],r.slots?.[0]||'Lunch')}${select('Diet suitability','diet',['Any','Vegetarian','Vegan'],r.tags?.includes('Vegan')?'Vegan':r.tags?.includes('Vegetarian')?'Vegetarian':'Any')}</div><div class="grid formGrid">${field('Prep minutes · optional','prepMinutes',r.prepMinutes??'','number','min="0" max="1440"')}${field('Cook minutes · optional','cookMinutes',r.cookMinutes??'','number','min="0" max="1440"')}</div><label class="field">Ingredients · one per line: quantity | unit | ingredient<textarea name="ingredients" style="min-height:150px" required>${h(r.ingredients.map(i=>`${i.qty} | ${i.unit} | ${i.name}`).join('\n'))}</textarea></label><p class="sub">Stored quantities below preserve the recipe's exact units. Cooking views and shopping use your selected system. Use g, kg, oz, lb, ml, l, fl oz or each. Built-in food names link to the food values; custom ingredients use your entered per-serving totals.</p><label class="field">Cooking steps · one per line<textarea name="steps" style="min-height:120px">${h(Array.isArray(r.steps)?r.steps.join('\n'):r.steps)}</textarea></label><div class="grid formGrid">${field('Calories / serving','calories',Math.round(macro.calories),'number','min="0" required')}${field('Protein g / serving','protein',number(macro.protein),'number','min="0" step="0.1" required')}${field('Carbs g / serving','carbs',number(macro.carbs),'number','min="0" step="0.1" required')}${field('Fat g / serving','fat',number(macro.fat),'number','min="0" step="0.1" required')}</div><label class="sub"><input name="manualMacros" type="checkbox" ${r.manualMacros?'checked':''}> Use my entered macros instead of ingredient estimates</label><div class="divider"></div>${field('Source / author · optional','source',r.source||'')}${field('Original source URL · optional','sourceUrl',r.sourceUrl||'','url')}<label class="field">Storage & reheating<textarea name="storage">${h(r.storage||'')}</textarea></label><label class="sub"><input name="aiGenerated" type="checkbox" ${r.aiGenerated||r.collection?'checked':''}> AI-authored recipe · not kitchen tested</label>${preferenceChecks('Known allergens','recipeAllergens',[['milk','Milk'],['egg','Egg'],['fish','Fish'],['shellfish','Shellfish'],['peanut','Peanut'],['tree nut','Tree nuts'],['soy','Soy'],['wheat','Wheat'],['sesame','Sesame']],r.allergens)}<label class="sub"><input name="reviewedAllergens" type="checkbox" ${!r.allergenReviewRequired?'checked':''}> I checked the ingredients and product allergen labels.</label><div class="modalButtons"><button class="btn primary">Save recipe</button></div></form>`)}
function showRecipe(r,meal){if(!r)throw Error('Recipe not found.');const f=meal?(meal.householdServings||meal.servings||1)/(+r.servings||1):1,steps=Array.isArray(r.steps)?r.steps:String(r.steps||'').split('\n').filter(Boolean);openModal(`<div class="eyebrow">${h(meal?.slot||'Recipe')}</div><h2>${h(r.name)}</h2><p class="sub">${h(r.aiGenerated||r.collection?'AI-authored original · not kitchen tested':r.source||'Your saved recipe')}${r.sourceUrl?` · <a href="${h(safeWebUrl(r.sourceUrl))}" target="_blank" rel="noopener">Supplied source</a>`:''}${r.prepMinutes!==undefined?` · ${r.prepMinutes} min prep · ${r.cookMinutes} min cook`:''}</p><p class="sub">Ingredients for ${number((+r.servings||1)*f)} cooking servings${meal?` · your portion ${meal.servings} servings`:''}</p><div class="card compact">${r.ingredients.map(i=>`<label class="statRow ingredientCheck"><span><input type="checkbox" ${meal?`data-cook-ingredient="${h(meal.id)}:${r.ingredients.indexOf(i)}"`:''} ${meal?.doneIngredients?.includes(r.ingredients.indexOf(i))?'checked':''}> ${h(i.name)}</span><b>${foodQuantity(+i.qty*f,i.unit)}</b></label>`).join('')}</div>${meal?`<div class="row wrap" style="margin-top:14px">${button('Save leftover servings','leftover',`data-id="${h(meal.id)}"`,'small')}${button('Use saved leftovers','use-leftover','','small')}</div>`:''}<h3 style="margin-top:22px">Cooking steps</h3><div class="recipeSteps">${steps.map((step,i)=>`<label><input type="checkbox" ${meal?`data-cook-step="${h(meal.id)}:${i}"`:''} ${meal?.doneSteps?.includes(i)?'checked':''}> <span>${h(step)}</span></label>`).join('')}</div>${meal&&!meal.leftoverId?button(meal.pantryConsumed?'Pantry already adjusted':'Deduct cooking ingredients from pantry','consume-pantry',`data-id="${h(meal.id)}" ${meal.pantryConsumed?'disabled':''}`,'small'):''}${r.storage?`<p class="sub">${h(r.storage)}</p>`:''}<p class="tiny"><a href="https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures" target="_blank" rel="noopener">FoodSafety.gov cooking temperatures</a> · <a href="https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts" target="_blank" rel="noopener">Storage guidance</a>. Macros are estimates based on your saved recipe.</p>`)}
function mealDialog(id,recipeId){const picked=state.recipes.find(r=>r.id===recipeId);const m=state.meals[selectedDate]?.items.find(m=>m.id===id)||{id:'',recipeId:recipeId||state.recipes.find(r=>!r.deleted)?.id,slot:picked?.slots?.[0]||'Lunch',servings:1,householdServings:state.nutrition.servings};openModal(`<form id="mealForm" data-id="${h(m.id)}"><h2>${id?'Edit meal':'Add a meal'}</h2>${select('Recipe','recipeId',[...(m.recipeSnapshot?[[m.recipeId,m.recipeSnapshot.name+' · saved meal recipe']]:[]),...state.recipes.filter(r=>!r.deleted&&(!m.recipeSnapshot||r.id!==m.recipeId)).map(r=>[r.id,r.name])],m.recipeId)}${m.recipeSnapshot?'<p class="sub">Keeping this recipe preserves its saved ingredients and instructions. Choosing another recipe uses its current library version.</p>':''}<div class="grid formGrid">${select('Meal','slot',['Breakfast','Lunch','Dinner','Snack'],m.slot)}${field('Meal time · optional','time',m.time||'','time')}${field('Your personal servings','servings',m.servings,'number','min="0.25" max="20" step="0.25" required')}${field('Total cooking servings · household','householdServings',m.householdServings||m.servings,'number','min="0.25" max="100" step="0.25" required')}</div><div class="modalButtons"><button class="btn primary">Save meal</button></div></form>`)}
function pantryDialog(id){const p=state.pantry.find(p=>p.id===id)||{id:'',name:'',qty:100,unit:'g',expiry:''};openModal(`<form id="pantryForm" data-id="${h(p.id)}"><h2>${id?'Edit pantry ingredient':'Add to your pantry'}</h2>${field('Ingredient name','name',p.name,'text','list="foods" required')}<datalist id="foods">${N.FOODS.map(f=>`<option value="${h(f.name)}"></option>`).join('')}</datalist><div class="grid formGrid">${field('Quantity','qty',p.qty,'number','min="0" step="0.1" required')}${select('Unit','unit',['g','kg','oz','lb','ml','l','each'],p.unit)}${field('Use-by date · optional','expiry',p.expiry,'date')}</div><p class="sub">Match ingredient names to your recipes for accurate subtraction. Raw/dry and cooked foods need separate entries.</p><div class="modalButtons"><button class="btn primary">Save ingredient</button></div></form>`)}
let pendingProgram=null,pendingPreparation=null,pendingMeals=null,pendingBackup=null,backupReadSequence=0,installPrompt=null,waitingWorker=null;
$('modal').addEventListener('cancel',()=>{workoutCoach?.dismiss();pendingPreparation=null;pendingMeals=null;pendingBackup=null;backupReadSequence++});
function showAppUpdate(worker){waitingWorker=worker;$('appUpdate').hidden=false}
async function registerOffline(){
 const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
 const watch=worker=>{if(!worker)return;const changed=()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)showAppUpdate(reg.waiting||worker)};worker.addEventListener('statechange',changed);changed()};
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(registerOffline.applying)location.reload()});
 if(reg.waiting)showAppUpdate(reg.waiting);watch(reg.installing);reg.addEventListener('updatefound',()=>watch(reg.installing));
 const check=()=>reg.update().catch(()=>{});await check();window.addEventListener('online',check);document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});return reg;
}
function download(name,data,type='application/json'){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function exportBackup(){download(`muscle-growth-tracker-v8-${C.iso()}.json`,JSON.stringify(state,null,2));notify('Backup exported.')}
function editable(){if(current().status==='completed')throw Error('Unlock the completed workout before making changes.');return C.ensureLog(state,selectedDate)}
function progressModel(context){const model=P.buildProgress(state,C.CATALOG,progressFilters[context]);progressFilters[context]={...model.selection};return model}
function strengthPanel(context){return P.progressPanel(progressModel(context),context,progressSelected[context])}
function refreshProgress(context){const target=$(context+'StrengthPanel');if(target)target.innerHTML=strengthPanel(context)}
function showProgress(id){if(id){progressFilters.detail.exercise=id;delete progressFilters.detail.gym;delete progressFilters.detail.format;delete progressFilters.detail.metric}progressSelected.detail=null;openModal(`<div id="detailStrengthPanel">${strengthPanel('detail')}</div>`)}
function overview(log,done,total,meals){const target=N.targetsForDate(state,selectedDate);return `<div class="meneiOverview"><article class="card"><div class="eyebrow">Strength</div><h3>${h(log.title)}</h3><div class="metric">${done} <small>/ ${total} sets</small></div><div class="progressBar"><i style="width:${total?Math.min(100,done/total*100):0}%"></i></div><p class="sub">${log.exercises.length} exercises · ${h(gymFor(log)?.name)}</p><a class="btn small ghost" href="#todayWorkout">Your workout ↓</a>${log.exercises.length?button('Workout order','workout-order','','small ghost'):''}</article><article class="card"><div class="eyebrow">Nutrition</div><h3>Fuel your progress.</h3><div class="metric">${Math.round(meals.protein)} <small>/ ${target.protein} g protein</small></div><div class="progressBar"><i style="width:${Math.min(100,meals.protein/(+target.protein||1)*100)}%"></i></div><p class="sub">${Math.round(meals.calories)} / ${target.calories} kcal eaten</p>${button('Your meal plan ↗','view','data-view="nutrition"','small ghost')}</article>${P.compactProgress(P.buildProgress(state,C.CATALOG))}</div>`}

let conflictReviewChangedValues=false;
function nutritionReviewSummary(value){return `Diet: ${h(value?.diet??'Any')} · Household cooking: ${h(value?.servings??1)}× · Meal repeat gap: ${h(value?.mealRepeatDays??2)} days`}
function savedConflictVersions(conflict){return `<div class="grid">${[['local','Saved version A'],['remote','Saved version B']].map(([key,label])=>`<section style="min-width:0"><h4>${label}</h4>${conflict.collection==='nutrition'?`<p class="sub">${nutritionReviewSummary(conflict[key])}</p>`:''}<pre style="font-size:10px;overflow:auto;max-height:200px;max-width:100%">${h(JSON.stringify(conflict[key],null,2))}</pre></section>`).join('')}</div>`}
function conflictsDialog(){
 const matching=state.conflicts.filter(C.conflictCopiesMatch),differing=state.conflicts.filter(conflict=>!C.conflictCopiesMatch(conflict)),reviewed=C.reviewedConflicts(state);
 const title=conflict=>conflict.collection==='nutrition'?'Nutrition settings':conflict.collection+' · '+conflict.key;
 const card=(conflict,isMatching)=>`<div class="card" style="margin:10px 0"><h3>${h(title(conflict))}</h3><p class="sub">${isMatching?'The two saved copies match in content. They may differ from your current settings.':h(conflict.reason)}</p><details><summary>Compare saved versions</summary><p class="sub">These copies were saved when the review was created. Neither label means your current settings.</p>${savedConflictVersions(conflict)}</details><div class="row wrap" style="margin-top:15px">${button(['profile','training','nutrition','reminders'].includes(conflict.collection)?'Keep current settings':'Keep current item','keep-current-conflict',`data-id="${h(conflict.id)}"`,'small primary')}${button('Use saved version A','resolve-conflict',`data-id="${h(conflict.id)}" data-choice="local"`,'small ghost')}${button('Use saved version B','resolve-conflict',`data-id="${h(conflict.id)}" data-choice="remote"`,'small ghost')}</div><p class="tiny">Keeping current leaves active values unchanged and saves both older copies for recovery.</p></div>`;
 const archive=reviewed.length?`<details class="collapsible"><summary>Reviewed copies · ${reviewed.length}</summary><p class="sub">Both saved versions and the value active at review remain in your backup. Restoring a reviewed copy changes the current value and saves it for recovery first.</p>${reviewed.map(entry=>{const conflict=entry.data?.conflict,current=entry.data?.current;return `<details class="card compact"><summary>${h(conflict?title(conflict):'Saved recovery copy')} · ${h(entry.reviewedAt||'')}</summary><p class="tiny">Review decision: ${h(entry.decision||'saved')}</p>${conflict?savedConflictVersions(conflict):''}<details><summary>Value active at review</summary><pre style="font-size:10px;overflow:auto;max-height:200px">${h(JSON.stringify(current,null,2))}</pre></details>${conflict?`<div class="row wrap">${button('Restore saved version A','restore-reviewed-conflict',`data-id="${h(entry.id)}" data-choice="local"`,'small ghost')}${button('Restore saved version B','restore-reviewed-conflict',`data-id="${h(entry.id)}" data-choice="remote"`,'small ghost')}${current?.exists===true?button('Restore value kept at review','restore-reviewed-conflict',`data-id="${h(entry.id)}" data-choice="current"`,'small ghost'):''}</div>`:''}</details>`}).join('')}</details>`:'';
 openModal(`<h2>Review saved versions</h2><p class="sub">Your current settings stay active until you choose an action. Reviewed copies remain available for recovery and in exported backups.</p><div class="callout"><b>Current nutrition settings</b><p>${nutritionReviewSummary(state.nutrition)}</p></div>${state.conflicts.length?`<p class="sub">${differing.length} differing ${differing.length===1?'item':'items'} · ${matching.length} matching ${matching.length===1?'item':'items'}. Differing saved copies appear first.</p>`:`<div class="empty">No pending reviews. ${conflictReviewChangedValues?'Your chosen values are active.':'Your current settings are unchanged.'} Close to sync.</div>`}${matching.length?`<div class="callout"><p>${matching.length} pairs contain matching saved content. Acknowledging them leaves all current settings unchanged and keeps both saved copies in Reviewed copies.</p>${button('Acknowledge '+matching.length+' matching copies','acknowledge-matching-conflicts','','small primary')}</div>`:''}${differing.map(conflict=>card(conflict,false)).join('')}${matching.length?`<details class="collapsible"><summary>Matching saved copies · ${matching.length}</summary>${matching.map(conflict=>card(conflict,true)).join('')}</details>`:''}${archive}`);
}
function applyConflictReview(change,{changesCurrent=false}={}){
 const before=C.clone(state);store.snapshot();
 try{change();save({sync:false});if(changesCurrent)conflictReviewChangedValues=true}catch(error){state=before;throw error}
 draw();conflictsDialog();
}
function customExerciseDialog(){openModal(`<form id="customExerciseForm"><h2>Add a custom exercise</h2>${field('Exercise name','name','','text','required')}<div class="grid formGrid">${select('Muscle group','group',['Chest','Back','Legs','Shoulders','Biceps','Triceps','Core','Full Body'],'Chest')}${select('Load convention','loadMode',[['total','Total external load'],['perHand','Per dumbbell'],['bodyweight','Added load over bodyweight'],['assistance','Assistance counterweight']],'total')}</div>${field('Primary muscles','primary','','text','required')}<label class="field">Equipment · comma separated<input name="equipment" placeholder="e.g. Dumbbells, Adjustable Bench"></label><label class="field">Setup instructions<textarea name="setup" required></textarea></label><label class="field">Form cues<textarea name="cues" required></textarea></label><label class="field">Common mistakes<textarea name="mistakes" required></textarea></label><div class="modalButtons"><button class="btn primary">Save custom exercise</button></div></form>`)}
async function action(b){if(b.dataset.action?.startsWith('beta-'))return betaEntryAction(b.dataset.action.slice(5));if(needsBetaAdmission()&&!hasBetaWorkspace())return;if(b.isConnected===false)throw Error('This action is no longer open. Start it again.');const a=b.dataset.action,id=b.dataset.id,i=Number(b.dataset.index);if(restTimer?.blocking&&!['stop-timer','timer-sound'].includes(a))return;if(needsBetaAdmission()&&a==='signout')return betaEntryAction('signout');if(needsBetaAdmission()&&['signin','signup'].includes(a))throw Error('To switch accounts, sign out; your saved workspaces stay separate.');if(needsBetaAdmission()&&navigator.onLine===false&&['signin','signup','reset-password','change-password'].includes(a))throw Error('Reconnect to sign in or update your MENEI account. Your saved data is preserved.');if(localPreview&&['signin','signup','signout','reset-password','change-password','sync','legacy-cloud','enable-push','disable-push'].includes(a))throw Error('Cloud and scheduled push are disabled in this private preview. Test entries stay on this device.');if(testCloudPreview&&a==='legacy-cloud')throw Error('Original cloud imports remain disabled in this test preview.');if(testCloudPreview&&['enable-push','test-notification','test-push-closed'].includes(a)&&!canUsePush())throw Error('Scheduled push is disabled for this test account.');switch(a){
 case'accept-safety':state.profile=C.touch({...state.profile,safetyNoticeVersion:1,safetyNoticeAcknowledgedAt:C.now()});save({render:true});break;
 case'safety-info':openModal(healthNoticeHtml());break;
 case'streak-details':streakDetails();break;
 case'skip-launch':finishOpening();break;
 case'replay-opening':if(openingPhase==='finished'){openingPhase='pending';showOpening()}break;
 case'view':view=b.dataset.view;draw();window.scrollTo(0,0);break;
 case'close-modal':closeModal();break;
 case'open-date':selectedDate=b.dataset.date;programOffset=0;view='today';draw();window.scrollTo(0,0);break;
 case'nutrition-setup':nutritionSetup();break;
 case'upload-photo':$('avatarFile').click();break;
 case'remove-photo':state.profile=C.touch({...state.profile,photo:''});save({render:true});notify('Profile photo removed.');break;
 case'gym-lookup':gymLookupResults();break;
 case'copy-gym-prompt':{const f=$('gymForm');await navigator.clipboard.writeText(gymResearchPrompt(f.elements.name.value,f.elements.location.value));notify('Research prompt copied.');break}
 case'confirm-equipment':{const f=$('gymForm');gymEditContext.confirmedAt=C.now();gymEditContext.confirmedFingerprint=gymConfirmationFingerprint(gymDraft(f));f.dataset.confirmedAt=gymEditContext.confirmedAt;refreshGymEvidence();notify('Current checklist marked as confirmed by you. Save gym to keep it.');break}
 case'apply-gym-source':{const g=gymResearchLocations.find(g=>g.id===id),context=gymResearchContext;if(!g||!context||context.form!==$('gymForm')||context.ownerId!==state.ownerId||context.scope!==store.scope||context.accountVersion!==cloud.accountVersion||context.fingerprint!==gymDraftFingerprint(gymDraft()))throw Error('The gym draft changed. Look up the current location again before choosing a result.');previewGymAutofill(g);break}
 case'gym-autofill':previewGymAutofill();break;
 case'apply-gym-autofill':applyGymAutofill();break;
 case'gym-ai-search':await searchGymWithAI(b);break;
 case'tutorial':openModal(`<div class="eyebrow">Your first session</div><h2>A quick tour.</h2><ol class="guideList"><li>Import your original app’s backup in History. Keep an exported backup before changing devices.</li><li>In Settings, verify each gym’s equipment and your every-four-days station schedule.</li><li>Generate a program in Program. Preview the equipment and repeat notes before saving.</li><li>On Home, log load, reps and RIR; check each completed set. Edit sets for drops, ramps, top sets and back-off work.</li><li>Save any session as a routine to build a custom block. Complete Day locks its entries.</li><li>In Nutrition, set training/rest targets, food preferences and exclusions; build meals and review their recipes and shopping list.</li><li>Sign in and enable notifications on your device. Export a backup before moving devices.</li></ol>`);break;
 case'save-routine':if(!current().exercises.length)throw Error('Add exercises to this workout before saving a routine.');openModal(`<form id="routineForm"><h2>Save this workout as a routine</h2>${field('Routine name','name',current().title,'text','required')}<p class="sub">Exercise order and set structures are saved. Logged loads and reps stay in your history.</p><div class="modalButtons"><button class="btn primary">Save routine</button></div></form>`);break;
 case'custom-block':if(!state.routines.length)throw Error('Use Save routine on Home to create your first custom workout.');openModal(`<form id="customBlockForm"><h2>Build a custom training block</h2><div class="grid formGrid">${field('Start date','start',selectedDate,'date','required')}${select('Length','days',[[28,'4 weeks'],[42,'6 weeks']],28)}${select('Days per week','frequency',[1,2,3,4,5,6,7],state.training.frequency)}${select('Workout format','supersetMode',WORKOUT_FORMATS,state.training.supersetMode||'off')}</div><p class="sub">Enter a rotation order for the routines you want to use (1, 2, 3…). Leave 0 to exclude one. Rest weekdays, runs and gym rules follow your training preferences.</p>${state.routines.filter(r=>!r.deleted).map((r,i)=>field(h(r.name),'routine-'+r.id,i+1,'number','min="0" max="50"')).join('')}<div class="modalButtons"><button class="btn primary">Preview custom block</button></div></form>`);break;
 case'copy-original':{const result=U.prepareDeviceUpgrade(state,localStorage,{hasCurrentState:true});if(!result.changed){notify('This original snapshot is already copied, or none is available.');break}store.snapshot();state=result.state;save({render:true});notify('Previous device history copied. Conflicting records are retained.');break}
 case'export-original':{const backup=U.originalDeviceBackup(localStorage);if(!backup)throw Error('No previous-version device backup was found.');download('muscle-growth-tracker-original-backup.json',backup.text,'application/json');break}
 case'dismiss-upgrade':if(state.deviceUpgrade){state.deviceUpgrade.acknowledged=true;save({render:true})}break;
 case'original-program':if(confirm('Use the original 28-day program for unlogged dates? Generated plans and workout history stay saved.')){state.training=C.touch({...state.training,mode:'original'});save({render:true})}break;
 case'program-page':programOffset+=+b.dataset.offset;draw();break;
 case'smart-plan':smartPlanDialog();break;
 case'session-warmup':showSessionPreparation('warmup');break;
 case'add-session-warmup':addSessionWarmup();break;
 case'remove-session-warmup':removeSessionWarmup();break;
 case'session-cooldown':showSessionPreparation('cooldown');break;
 case'generator':generatorDialog();break;
 case'program-start-today':{const form=$('generatorForm');if(!form||!$('modal').open)break;requireCurrentForm(form);form.elements.start.value=C.iso();refreshProgramStart();form.elements.start.focus();break}
 case'apply-program':{
  if(!pendingProgram)break;
  if(pendingProgram.context){requireWorkspaceContext(pendingProgram.context);if(pendingProgram.inputSignature!==programInputsSignature())throw Error('Your training or gym equipment changed while this preview was open. Preview the plan again before saving.');}
  if(pendingProgram.invalid)throw Error('Every generated lifting session needs 6–9 exercises. Review gym equipment or exclusions, then generate again.');
  const updateToday=pendingProgram.start===C.iso()&&!W.programDayProtection(state,pendingProgram.start)&&pendingProgram.days.some(d=>d.date===pendingProgram.start),before=state;
  store.snapshot();state=C.clone(state);
  try{
   state.training=C.touch(pendingProgram.training);
   for(const d of pendingProgram.days){if(W.programDayProtection(state,d.date))continue;state.plan[d.date]=C.packPlanDay(W.carryWarmupRoutine(state.logs[d.date]&&!state.logs[d.date].deleted?state.logs[d.date]:C.expandPlanDay(state.plan[d.date]),d));if(state.logs[d.date]&&!W.hasEntries(state.logs[d.date]))delete state.logs[d.date]}
   save({sync:false});
  }catch(error){state=before;throw error}
  selectedDate=pendingProgram.start;pendingProgram=null;closeModal();view=updateToday?'today':'program';draw();cloud?.schedule();notify(updateToday?'Today’s workout and future unstarted workouts updated.':'Program saved. Recorded workouts preserved.');break
 }
 case'guide':showGuide(b.dataset.exercise,{gymId:b.dataset.guideGym});break;
 case'media-gallery':{const m=media.exercises.find(x=>x.id===b.dataset.media);openModal(`<h2>Recovered image revisions</h2><p class="sub">${h(m.name)} · retained for approval verification</p><div class="guideMedia">${m.gallery.map(id=>media.assets.find(x=>x.id===id)).filter(a=>a?.webPath).map(a=>`<figure><img src="./${h(a.webPath)}" loading="lazy" alt="${h(a.originalName)}"><figcaption>${h(a.originalName)}<br>${h(a.reviewStatus)}</figcaption></figure>`).join('')}</div>`);break}
 case'picker':pickerDialog(b.dataset.index===undefined?undefined:i);break;
 case'choose-exercise':{const log=editable(),e=C.exerciseFor(b.dataset.exercise)||state.customExercises.find(x=>x.id===b.dataset.exercise);if(b.dataset.index!==''){if(!confirm(`Replace ${log.exercises[i].name} with ${e.name}? The previous version is kept in a device snapshot.`))break;store.snapshot();log.exercises[i]=C.makeExercise(e);Object.assign(log,S.cleanSupersets(log))}else log.exercises.push(C.makeExercise(e));log.updatedAt=C.now();closeModal();save({render:true});break}
 case'add-from-guide':{const log=editable(),e=C.exerciseFor(b.dataset.exercise)||state.customExercises.find(x=>x.id===b.dataset.exercise);if(e.needsVariantSelection)throw Error('Choose an exact variant in the exercise picker.');if(!C.supports(e,gymFor(log))&&!confirm('This gym is missing some required equipment. Add the exercise anyway?'))break;log.exercises.push(C.makeExercise(e));log.updatedAt=C.now();closeModal();save({render:true});break}
 case'avoid':state.avoided=state.avoided.includes(b.dataset.exercise)?state.avoided.filter(x=>x!==b.dataset.exercise):[...state.avoided,b.dataset.exercise];save();showGuide(b.dataset.exercise,{gymId:b.dataset.guideGym});break;
 case'sets':setsDialog(i);break;
 case'load-setup':if(manualExercise(current().exercises[i]))throw Error('This movement uses repetitions, control and a recorded band setting rather than calculated weights.');loadSetupDialog(i);break;
 case'apply-loads':{if(manualExercise(current().exercises[i]))throw Error('This movement uses manual resistance guidance; no calculated weight is applied.');const log=editable(),e=log.exercises[i],{rec,next}=exerciseLoadGuidance(e,log);if(next){const target=e.sets[next.targetIndex];if(nextSetHasLoad(e,next))throw Error('This set already has an entered load. Edit it manually to use the suggestion.');target.w=next.weight;if(target.r===''||target.r==null)target.r=next.reps}else{if(rec.rows.every(s=>s.w===null))throw Error('Enter your first working/top-set load, or log a prior session, before calculating suggested loads.');e.sets.forEach((s,j)=>{if(!s.done&&s.w===''&&Number.isFinite(rec.rows[j]?.w)){s.w=rec.rows[j].w;if(s.r===''||s.r==null)s.r=rec.rows[j].r}})}log.updatedAt=C.now();save({render:true});break}
 case'remove-exercise':{const log=editable();if(!confirm(`Remove ${log.exercises[i].name} from this session?`))break;store.snapshot();log.exercises.splice(i,1);Object.assign(log,S.cleanSupersets(log));log.updatedAt=C.now();save({render:true});break}
 case'workout-order':workoutOrderDialog();break;
 case'complete':{const streakBefore=trainingStreak(state),log=editable(),voiceBefore=C.clone(log),all=log.exercises.flatMap(e=>e.sets),done=all.filter(s=>s.done).length;if(!confirm(`${done} of ${all.length} sets are checked. Complete and lock this workout?`))break;log.status='completed';log.completedAt=C.now();log.updatedAt=C.now();save({render:true});observeWorkoutVoice(voiceBefore,log);if(runtimeConfig.workoutCoachReady===true||log.workoutCoach){const celebration=celebrateStreak(streakBefore,{defer:true})||'';await workoutCoach.open(selectedDate,{autoGenerate:true,celebration})}else celebrateStreak(streakBefore);break}
 case'workout-coach':await workoutCoach.open(b.dataset.date||selectedDate);break;
 case'coach-generate':await workoutCoach.open(b.dataset.date||selectedDate,{autoGenerate:true});break;
 case'coach-regenerate':await workoutCoach.open(b.dataset.date||selectedDate,{regenerate:true});break;
 case'unlock':if(confirm('Unlock this completed workout for editing?')){const log=C.ensureLog(state,selectedDate);log.status='in-progress';log.updatedAt=C.now();save({render:true})}break;
 case'skip':if(current().status==='completed')throw Error('Unlock this completed day before skipping.');if(confirm('Mark this day skipped? All entered sets stay saved.')){const log=C.ensureLog(state,selectedDate);log.status='skipped';log.updatedAt=C.now();save({render:true})}break;
 case'restore-session':{const old=C.clone(current()),restored=C.restoreSessionExercises(state,selectedDate);store.snapshot();if(W.hasEntries(old)){const key=selectedDate+'~restore-'+C.uid();state.logs[key]={...old,id:key}}state.logs[selectedDate]=restored;save({render:true});notify('Full session restored. Existing exercises and entered sets kept.');break}
 case'supersets':supersetsDialog();break;
 case'superset-alternative':{const form=$('supersetForm');if(!form||!$('modal').open)break;requireCurrentForm(form);const index=Number(b.dataset.index);if(!Number.isInteger(index)||S.pairingUnavailableReason(current(),index))throw Error('Choose an available unstarted exercise.');form.elements.second.value=String(index);refreshSupersetAdvice();form.elements.second.focus();break}
 case'auto-supersets':{const day=S.autoSupersets(current(),e=>C.exerciseFor(e.exerciseId)||state.customExercises.find(x=>x.id===e.exerciseId),60,{rebuild:true,trainingStyle:state.training.trainingStyle,goal:state.training.planGoal});saveSupersetDay(day);supersetsDialog();notify(S.supersetGroups(day).length?'Compatible pairs saved. Unmatched exercises stay as straight sets.':'No compatible automatic pairs. Exercises stay as straight sets.');break}
 case'unpair':saveSupersetDay(S.removeSuperset(current(),b.dataset.pair));supersetsDialog();break;
 case'clear-supersets':{let day=C.clone(current());for(const g of S.supersetGroups(day))if(!g.members.some(m=>S.entered(m.exercise)))day=S.removeSuperset(day,g.id);saveSupersetDay(day);supersetsDialog();break}
 case'edit-day':if(current().status==='completed')throw Error('Unlock this completed day to edit it.');openModal(`<form id="dayForm" data-from="${h(selectedDate)}"><h2>Edit session</h2>${workoutSelect()}<p class="sub">Choose a workout, or select “Match current workout to this gym” to replace unavailable exercises and rebuild compatible pairs before entering sets. Review the preview before saving.</p>${field('Actual workout date','date',selectedDate,'date','required')}${select('Gym','gymId',state.gyms.filter(g=>!g.deleted).map(g=>[g.id,g.name]),current().gymId)}<div class="grid formGrid">${field('Run minutes · 0 to remove','runMinutes',current().run?.minutes||0,'number','min="0" max="300"')}${field('Sauna minutes · 0 to remove','saunaMinutes',current().sauna?.minutes||0,'number','min="0" max="60"')}</div>${select('After changing the workout','adjust',[['keep','Keep other days as planned'],['swap-next','Swap with next matching unfinished workout'],['regenerate','Auto-generate the next 28 unlogged days']],'keep')}<p class="sub">Changing the date swaps the destination’s unfinished workout back to this date. Dates containing entered work are protected. Replacing a started workout preserves its entered version in History.</p><div id="workoutChoicePreview" class="callout" aria-live="polite"></div><div id="sessionEditError" class="error" role="alert"></div><div class="modalButtons"><button id="saveSession" class="btn primary">Save session</button></div></form>`);if(b.dataset.matchGym==='true')$('dayForm').elements.workoutChoice.value='match-gym';refreshSessionEditPreview();break;
 case'timer':startRestTimer({kind:'manual',seconds:+b.dataset.seconds,label:'Rest timer'});break;
 case'stop-timer':stopRestTimer();break;
 case'timer-auto':{const p=restOptions();saveRestPreferences(localStorage,store.scope,{...p,auto:!p.auto});draw();notify('Set and round rest '+(!p.auto?'automatic':'manual')+'. Completion rest stays automatic.');break}
 case'timer-sound':{const p=restOptions();saveRestPreferences(localStorage,store.scope,{...p,sound:!p.sound});if(p.sound){restAudio.silence();workoutVoice?.cancel()}else if(!await restAudio.arm())notify('Sound is unavailable in this browser. The visible timer still works.');updateTimer();for(const el of document.querySelectorAll('[data-action="timer-sound"]')){el.textContent=!p.sound?'Mute sound':'Unmute sound';el.setAttribute('aria-pressed',String(p.sound))}break}
 case'more-library':libraryLimit+=36;draw();break;
 case'restaurant-meals':restaurantSearchDialog();break;
 case'finder-log-details':{
  const receipt=state.meals[selectedDate]?.items.find(item=>item.id===b.dataset.id&&!item.deleted)?.recipeSnapshot?.restaurantOrder;
  if(receipt)openModal(`<h2>${h(receipt.restaurant)}</h2><ul class="restaurantOrderItems">${receipt.items.map(item=>
    `<li><b>${h(item.name)}</b> · ${h(item.serving)} · ${h(finderEvidence(item))}<div class="sub">${item.calories} kcal · ${item.protein} g protein · ${item.carbs} g carbs · ${item.fat} g fat</div></li>`).join('')}</ul>`);
  break;
 }
 case'finder-catalog-tab':case'finder-refresh-menu':case'finder-build-item':case'finder-build-from-order':case'finder-save-meal':{
  const form=b.closest('form'),draft=finderDrafts.get(form);requireWorkspaceContext(draft?.context);if(draft.catalog)await finderCatalogAction(b,form,draft);break;
 }
 case'finder-gps':case'finder-place':case'finder-selected-menu':case'finder-log':case'finder-customize':await finderAction(b);break;
 case'nutrition-tab':nutritionTab=b.dataset.tab;view='nutrition';draw();break;
 case'meal-generator':{const result=N.previewMealPlan(state,{start:selectedDate,days:7});pendingMeals=result;openModal(`<h2>Your 7-day meal plan</h2><p class="sub">Existing meals are preserved. Targets: ${state.nutrition.calories} kcal · ${state.nutrition.protein}g protein.</p>${Object.values(result.meals).map(d=>`<div class="listItem"><div><b>${d.date}</b><div class="sub">${d.items.map(m=>`${h(m.recipeSnapshot.name)} (${m.servings})`).join('<br>')}</div></div>`).join('')}${result.warnings.length?`<div class="callout">${result.warnings.map(h).join('<br>')}</div>`:''}<div class="modalButtons">${button('Save meal plan','apply-meals',Object.keys(result.meals).length?'':'disabled','primary')}</div>`);break}
 case'apply-meals':{if(!pendingMeals||!$('modal').open||!Object.keys(pendingMeals.meals).length)break;const meals=N.applyMealPlan(state,pendingMeals),before=C.clone(state);store.snapshot();try{state.meals=meals;save({render:true})}catch(error){state=before;throw error}pendingMeals=null;closeModal();view='nutrition';draw();notify('Meal plan saved.');break}
 case'meal-date':selectedDate=b.dataset.date;nutritionTab='meals';view='nutrition';draw();break;
 case'diet-macros':{const form=$('targetsForm'),kcal=+form.elements.calories.value,diet=form.elements.diet.value;const ratios=diet==='Lower carb'?[.3,.25,.45]:diet==='High protein'?[.35,.4,.25]:[.25,.45,.3];if(!(kcal>0))throw Error('Enter a calorie target first.');if(confirm('Apply a starting macro split of '+ratios.map((x,i)=>Math.round(x*100)+'% '+['protein','carbs','fat'][i]).join(' / ')+'? You can edit every target.')){form.elements.protein.value=Math.round(kcal*ratios[0]/4);form.elements.carbs.value=Math.round(kcal*ratios[1]/4);form.elements.fat.value=Math.round(kcal*ratios[2]/9)}break}
 case'leftover':{const m=state.meals[selectedDate]?.items.find(m=>m.id===id);if(!m)throw Error('Meal not found.');openModal(`<form id="leftoverForm" data-id="${h(id)}"><h2>Save cooked leftovers</h2><p class="sub">Enter the prepared servings actually remaining. Use your own safe storage / use-by date.</p>${field('Remaining servings','qty',1,'number','min="0.25" max="100" step="0.25" required')}${field('Use-by date','expiry',C.addDays(selectedDate,3),'date','required')}<div class="modalButtons"><button class="btn primary">Save leftovers</button></div></form>`);break}
 case'use-leftover':{const left=(state.leftovers||[]).filter(l=>!l.deleted&&l.expiry>=selectedDate&&N.leftoversAvailable(state,l)>0);if(!left.length)throw Error('No unexpired, unreserved leftover servings are available.');openModal(`<form id="useLeftoverForm"><h2>Schedule prepared leftovers</h2>${select('Prepared meal','leftoverId',left.map(l=>[l.id,l.name+' · '+number(N.leftoversAvailable(state,l))+' servings']),left[0].id)}${select('Meal slot','slot',['Lunch','Dinner','Snack'],'Lunch')}${field('Your servings','servings',1,'number','min="0.25" step="0.25" required')}${field('Total household servings','householdServings',1,'number','min="0.25" step="0.25" required')}<div class="modalButtons"><button class="btn primary">Add to ${selectedDate}</button></div></form>`);break}
 case'remove-leftover':{const l=state.leftovers.find(l=>l.id===id);if(N.leftoversAvailable(state,l)<+l.qty)throw Error('Some servings are assigned to meals. Remove those meal assignments before removing the leftovers.');if(confirm('Remove these leftovers from inventory?')){Object.assign(l,C.touch({deleted:true}));save({render:true})}break}
 case'buy-checked':{const list=N.shoppingList(state,selectedDate,+state.nutrition.horizon||7).items.filter(x=>state.shoppingChecks[x.id]?.checked);if(!list.length)throw Error('Check the ingredients you purchased first.');if(confirm('Add checked purchases to the pantry using the suggested package quantities? Add their expiry dates in Pantry.')){for(const x of list){state.pantry.push(C.touch({id:C.uid(),foodId:x.foodId,name:x.name,qty:x.packages?x.packages*x.packageQty:x.qty,unit:x.unit,expiry:''}));state.shoppingChecks[x.id]=C.touch({id:x.id,checked:false})}save({render:true})}break}
 case'add-meal':mealDialog();break;
 case'edit-meal':mealDialog(id);break;
 case'cook':{const m=state.meals[selectedDate]?.items.find(m=>m.id===id);showRecipe(m?.recipeSnapshot||state.recipes.find(r=>r.id===m?.recipeId),m);break}
 case'eaten':{const result=N.toggleMealEaten(state,selectedDate,id),before=C.clone(state);store.snapshot();try{const day=state.meals[selectedDate];day.items[day.items.findIndex(m=>m.id===id)]=result.meal;if(result.leftover)state.leftovers[state.leftovers.findIndex(l=>l.id===result.leftover.id)]=result.leftover;day.updatedAt=C.now();save({render:true})}catch(error){state=before;throw error}break}
 case'remove-meal':if(confirm('Remove this meal?')){state.meals[selectedDate].items.find(m=>m.id===id).deleted=true;state.meals[selectedDate].updatedAt=C.now();save({render:true})}break;
 case'consume-pantry':if(confirm('Deduct cooking ingredients from available pantry stock? This can be done once per meal.')){N.consumePantry(state,selectedDate,id);save();notify('Pantry quantities updated.');b.disabled=true;b.textContent='Pantry adjusted'}break;
 case'recipe-upload':recipeUploadDialog();break;
 case'choose-recipe-file':$('recipeFile').click();break;
 case'recipe-template':download('mgt-recipe-template.json',JSON.stringify(R.exportRecipePack([N.ORIGINAL_RECIPES[0]]),null,2));break;
 case'recipe-ai-prompt':{const prompt=R.recipePrompt(state.nutrition);try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(prompt);notify('AI recipe prompt copied. Paste it into ChatGPT, then upload or paste the returned JSON.')}catch{openModal(`<h2>Your AI recipe prompt</h2><p class="sub">Copy this text into ChatGPT, then paste or upload the returned recipe JSON.</p><textarea aria-label="AI recipe prompt" readonly style="width:100%;min-height:250px">${h(prompt)}</textarea>`)}break}
 case'recipes-export':download('mgt-recipes-'+C.iso()+'.json',JSON.stringify(R.exportRecipePack(state.recipes),null,2));break;
 case'more-recipes':recipeLimit+=24;draw();break;
 case'plan-recipe':mealDialog(undefined,id);break;
 case'recipe':recipeDialog(id);break;
 case'recipe-view':showRecipe(state.recipes.find(r=>r.id===id));break;
 case'archive-recipe':if(confirm('Archive this recipe? Existing planned meals keep their recipe snapshot.')){Object.assign(state.recipes.find(r=>r.id===id),C.touch({deleted:true}));save({render:true})}break;
 case'pantry':pantryDialog(id);break;
 case'remove-pantry':if(confirm('Remove this pantry item?')){Object.assign(state.pantry.find(p=>p.id===id),C.touch({deleted:true}));save({render:true})}break;
 case'shopping-export':{const list=N.shoppingList(state,selectedDate,+state.nutrition.horizon||7);download(`mgt-shopping-${selectedDate}.txt`,list.items.map(x=>`[ ] ${x.name}: ${N.formatQuantity(x.qty,x.unit,N.measurementSystem(state.profile))}${x.packages?` (${x.packages} packages × ${N.formatQuantity(x.packageQty,x.unit,N.measurementSystem(state.profile))})`:''}`).join('\n'),'text/plain');break}
 case'gym':gymDialog(id);break;
 case'archive-gym':if(state.gyms.filter(g=>!g.deleted).length<=1)throw Error('Keep at least one active gym.');if(confirm('Archive this gym? Old workout references stay saved.')){Object.assign(state.gyms.find(g=>g.id===id),C.touch({deleted:true}));if(state.training.defaultGym===id)state.training.defaultGym=state.gyms.find(g=>!g.deleted).id;state.gymSchedules.filter(r=>r.gymId===id).forEach(r=>Object.assign(r,C.touch({deleted:true})));save({render:true});closeModal()}break;
 case'equipment-preset':{cancelGymSearch({draftChanged:true});delete $('gymForm').dataset.confirmedAt;const station=C.defaultState().gyms[1];document.querySelectorAll('#gymForm [name=equipment]').forEach(el=>el.checked=b.dataset.preset==='all'||b.dataset.preset==='station'&&station.inventory.includes(el.value));refreshGymEvidence();break}
 case'gym-default-steps':{const f=$('gymForm');if(f.elements.increment)f.elements.increment.value='5';if(f.elements.incrementKg)f.elements.incrementKg.value='2.5';cancelGymSearch({draftChanged:true});refreshGymEvidence();notify('Step sizes changed in this draft. Save gym to keep them.');break}
 case'schedule':scheduleDialog(id);break;
 case'remove-schedule':if(confirm('Remove this schedule?')){Object.assign(state.gymSchedules.find(r=>r.id===id),C.touch({deleted:true}));closeModal();save({render:true})}break;
 case'custom-exercise':customExerciseDialog();break;
 case'progress':showProgress(b.dataset.exercise);break;
 case'progress-metric':if(progressFilters[b.dataset.context]){progressFilters[b.dataset.context].metric=b.dataset.metric;progressSelected[b.dataset.context]=null;refreshProgress(b.dataset.context)}break;
 case'progress-point':if(progressFilters[b.dataset.context]){progressSelected[b.dataset.context]=b.dataset.date;refreshProgress(b.dataset.context)}break;
 case'review-log':{const l=state.logs[id];if(id===l.date){selectedDate=l.date;view='today';draw()}else openModal(`<h2>Preserved imported session · ${h(l.date)}</h2><p class="sub">${h(l.title)} · duplicate date retained separately.</p>${l.exercises.map(e=>`<p>${h(e.name)}: ${e.sets.map(s=>h(loggedSetText(e,s))).join(' · ')}</p>`).join('')}`);break}
 case'conflicts':conflictReviewChangedValues=false;conflictsDialog();break;
 case'keep-current-conflict':applyConflictReview(()=>C.keepCurrentConflict(state,id));break;
 case'acknowledge-matching-conflicts':if(!state.conflicts.some(C.conflictCopiesMatch))throw Error('No matching copies are available to acknowledge. Differing items still need review.');applyConflictReview(()=>C.acknowledgeMatchingConflicts(state));break;
 case'resolve-conflict':applyConflictReview(()=>C.resolveConflict(state,id,b.dataset.choice),{changesCurrent:true});break;
 case'restore-reviewed-conflict':applyConflictReview(()=>C.restoreReviewedConflict(state,id,b.dataset.choice),{changesCurrent:true});break;
 case'export':exportBackup();break;
 case'import':$('backupFile').click();break;
 case'snapshots':{const list=store.recoverySnapshots();openModal(`<h2>Device recovery snapshots</h2><p class="sub">Snapshots are made before imports, account switches, and destructive edits.</p>${list.map((s,i)=>`<div class="listItem"><div>${h(s.at)}<div class="sub">${Object.keys(s.state?.logs||{}).length} logs</div></div>${button('Export','export-snapshot',`data-index="${i}"`,'small')}</div>`).join('')||'<div class="empty">No recovery snapshots yet.</div>'}`);break}
 case'apply-backup':{if(!pendingBackup||!$('modal').open)break;requireWorkspaceContext(pendingBackup.context);const result=C.applySnapshotPreview(state,pendingBackup.preview),before=C.clone(state);store.snapshot();try{state=result.state;seedRecipes();save({render:true})}catch(error){state=before;throw error}pendingBackup=null;closeModal();notify(`Imported ${result.count} workout records. Original app data was not changed.`);break}
 case'export-snapshot':{const list=store.recoverySnapshots();if(!list[i]?.state)throw Error('This recovery entry has no workspace to export. The saved entry is unchanged.');download(`mgt-recovery-${i+1}.json`,JSON.stringify(list[i].state,null,2));break}
 case'signin':case'signup':{const form=$('cloudForm'),email=form.elements.email.value.trim(),password=form.elements.password.value;if(!email||!password)throw Error('Enter your email and password.');b.disabled=true;try{await (a==='signin'?cloud.signIn(email,password):cloud.signUp(email,password));form.elements.password.value=''}finally{b.disabled=false}break}
 case'signout':if(!testCloudPreview&&'serviceWorker'in navigator&&'PushManager'in globalThis){try{await disablePush(cloud)}catch{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();if(sub)await sub.unsubscribe()}}await cloud.signOut();draw();break;
 case'reset-password':await cloud.resetPassword($('cloudForm').elements.email.value.trim());break;
 case'change-password':await cloud.changePassword($('cloudForm').elements.password.value);$('cloudForm').elements.password.value='';break;
 case'retry-test-cloud':if(testCloudPreview)location.reload();break;
 case'sync':if(testCloudPreview&&cloud.disabled)throw Error(cloud.lastStatus);await cloud.sync();if(!cloud.session)throw Error('Sign in to synchronize.');break;
 case'legacy-cloud':{if(!cloud.session)throw Error('Sign in first.');const backup=await cloud.legacyBackup();if(confirm('Merge the original cloud backup from '+backup.updated_at+' into version 8? The original cloud table will not be changed.')){store.snapshot();const result=C.importSnapshot(state,backup.app_data);state=result.state;seedRecipes();save({render:true});notify(`Imported ${result.count} original sessions.`)}break}
 case'test-notification':await testNotification();notify('Chrome accepted the device test. Check the notification panel for MENEI.');break;
 case'enable-push':{if(!canUsePush())throw Error('The reminder service is not ready.');workoutSchedule(state.reminders.workoutTime,state.reminders.workoutTimezone||state.reminders.timezone);const context=workspaceContext();await enablePush(cloud,{...state.reminders,enabled:true},runtimeConfig.vapidPublicKey||localStorage.getItem('MGT_BETA_VAPID'));requireWorkspaceContext(context);state.reminders=C.touch({...state.reminders,enabled:true});save({render:true});notify('Push enabled. Try the closed-app test.');break;}
 case'disable-push':{const context=workspaceContext();const result=await disablePush(cloud);requireWorkspaceContext(context);state.reminders=C.touch({...state.reminders,enabled:false});save({render:true});notify(result?.serverCleanup===false?'Notifications stopped on this device. Server cleanup needs a retry.':'Push stopped on this device.');break;}
 case'test-push-closed':{if(!canUsePush())throw Error('Enable push on this device first.');await requestPushTest(cloud,state.reminders);notify('Test scheduled in about 2 minutes. Close MENEI and watch for a notification.');break;}
 case'calendar-export':{const start=view==='program'?C.addDays(selectedDate,programOffset):selectedDate;download('muscle-growth-tracker-calendar.ics',calendarFile(state,Array.from({length:28},(_,i)=>C.dayFor(state,C.addDays(start,i)))),'text/calendar');break}
 case'update-app':if(waitingWorker){save();registerOffline.applying=true;waitingWorker.postMessage('activate-update')}else location.reload();break;
 case'install':if(installPrompt){await installPrompt.prompt();installPrompt=null}else notify('Use your browser menu → Add to Home screen / Install app.');break;
 default:break;
}}
document.addEventListener('click',event=>{const b=event.target.closest('[data-action]');if(!b||b.disabled)return;event.preventDefault();Promise.resolve(action(b)).catch(fail)});
document.addEventListener('input',event=>{if(restTimer?.blocking)return;if(needsBetaAdmission()&&!hasBetaWorkspace())return;const el=event.target;if(el.isConnected===false)return;if(el.closest?.('#gymForm'))cancelGymSearch({draftChanged:true});if(el.closest?.('#gymForm'))refreshGymEvidence();if(el.dataset.set&&['w','r','rir','band'].includes(el.dataset.set.split(':')[2])){try{const [i,j,key]=el.dataset.set.split(':'),value=key==='band'?el.value.slice(0,160):el.value===''?'':+el.value;if(key==='band'||value===''||Number.isFinite(value)&&value>=0&&(key!=='rir'||value<=10)){const log=editable();log.exercises[+i].sets[+j][key]=value;log.updatedAt=C.now();save()}}catch(e){fail(e)}}if(el.id==='recipeSearch'){recipeFilter.q=el.value;recipeLimit=24;clearTimeout(recipeFilter.timer);recipeFilter.timer=setTimeout(()=>{const start=el.selectionStart;draw();$('recipeSearch').focus();$('recipeSearch').setSelectionRange(start,start)},200)}if(el.id==='pickerSearch')renderPicker(el.value);if(el.id==='librarySearch'){libraryFilter.q=el.value;clearTimeout(libraryFilter.timer);libraryFilter.timer=setTimeout(()=>{const start=el.selectionStart;draw();$('librarySearch').focus();$('librarySearch').setSelectionRange(start,start)},250)}});
document.addEventListener('change',event=>{if(restTimer?.blocking)return;if(needsBetaAdmission()&&!hasBetaWorkspace())return;try{const el=event.target;if(el.isConnected===false)return;if(el.closest?.('#gymForm'))cancelGymSearch({draftChanged:true});if(el.closest?.('#gymForm'))refreshGymEvidence();if(el.dataset?.preparationPhase){showSessionPreparation(el.dataset.preparationPhase,el.checked===true);return}if(el.name==='start'&&el.closest?.('#generatorForm')){refreshProgramStart();return}if(el.closest?.('#supersetForm')&&['first','second'].includes(el.name)){refreshSupersetAdvice();return}if(el.dataset?.progressKey){const context=el.dataset.progressContext;if(progressFilters[context]){progressFilters[context][el.dataset.progressKey]=el.value;if(el.dataset.progressKey==='exercise'){delete progressFilters[context].gym;delete progressFilters[context].format;delete progressFilters[context].metric}progressSelected[context]=null;refreshProgress(context);$(el.id)?.focus()}return}if(['recipeSlot','recipeFit','recipeTime','recipeBatch'].includes(el.id)){recipeFilter[({recipeSlot:'slot',recipeFit:'fit',recipeTime:'time',recipeBatch:'batch'})[el.id]]=el.id==='recipeBatch'?el.checked:el.value;recipeLimit=24;draw()}if(el.name==='trainingStyle'&&el.closest?.('#generatorForm')){const f=$('generatorForm'),preset=trainingStyle(el.value);f.elements.sets.value=preset.sets;f.elements.range.value=preset.range;f.elements.restSeconds.value=60;$('trainingStyleSummary').innerHTML=`<b>${h(focusSummary(preset))}</b><p>${h(preset.cue)}</p>`}if(el.name==='equipment'&&el.closest?.('#gymForm'))delete $('gymForm').dataset.confirmedAt;if(el.id==='selectedDate'){selectedDate=el.value;programOffset=0;draw()}if(el.id==='pickerCategory'){renderPicker($('pickerSearch').value);return}if(['libraryGroup','libraryGym','libraryEquipment','libraryCategory'].includes(el.id)){libraryFilter[el.id==='libraryGroup'?'group':el.id==='libraryGym'?'gym':el.id==='libraryCategory'?'category':'equipment']=el.value;libraryLimit=36;draw()}if(el.closest?.('#dayForm')&&['workoutChoice','date','gymId','adjust','runMinutes','saunaMinutes'].includes(el.name))refreshSessionEditPreview({resetConditioning:el.name==='workoutChoice'});if(el.id==='shoppingHorizon'){state.nutrition=C.touch({...state.nutrition,horizon:+el.value});save({render:true})}if(el.dataset.set){const [i,j,key]=el.dataset.set.split(':'),log=editable(),set=log.exercises[+i].sets[+j],before=key==='done'?C.clone(log):null;if(key==='done'){const exercise=log.exercises[+i];if(el.checked&&manualExercise(exercise)){if(bandExercise(exercise)&&!String(set.band||'').trim())throw Error('Record the band brand, level and setup before checking this set.');if(set.w===''||set.w==null)set.w=0}if(el.checked&&(set.w===''||set.r===''||+set.w<0||+set.r<=0||!Number.isFinite(+set.w)||!Number.isFinite(+set.r)))throw Error('Enter a valid load (0 for bodyweight) and reps before checking a set.');Object.assign(set,T.completionCheck(set,el.checked,log.date))}else if(key==='role')set.role=el.value;else if(key==='band')set.band=el.value.slice(0,160);else{const v=el.value===''?'':+el.value;if(v!==''&&(!Number.isFinite(v)||v<0||key==='rir'&&v>10))throw Error('Enter a valid non-negative number; RIR is 0–10.');set[key]=v}log.updatedAt=C.now();try{save()}catch(error){if(before)Object.assign(log,before);throw error}if(key==='done'){const rest=restAfterCompletion(before,log,+i,+j);if(rest&&(isCompletionRest(rest)||restOptions().auto)){restReturnFocus=`[data-set="${i}:${j}:done"]`;startRestTimer(rest)}draw();observeWorkoutVoice(before,log)}else refreshLoadGuidance(+i)}if(el.dataset.daycheck){const log=editable();if(log[el.dataset.daycheck])log[el.dataset.daycheck].done=el.checked;log.updatedAt=C.now();save()}if(el.dataset.shop){state.shoppingChecks[el.dataset.shop]=C.touch({id:el.dataset.shop,checked:el.checked});save()}if(el.dataset.cookIngredient){const [id,index]=el.dataset.cookIngredient.split(':'),m=state.meals[selectedDate].items.find(m=>m.id===id);m.doneIngredients=m.doneIngredients||[];m.doneIngredients=el.checked?[...new Set([...m.doneIngredients,+index])]:m.doneIngredients.filter(x=>x!==+index);state.meals[selectedDate].updatedAt=C.now();save()}if(el.dataset.cookStep){const [id,index]=el.dataset.cookStep.split(':'),m=state.meals[selectedDate].items.find(m=>m.id===id);m.doneSteps=m.doneSteps||[];if(el.checked)m.doneSteps.push(+index);else m.doneSteps=m.doneSteps.filter(x=>x!==+index);m.doneSteps=[...new Set(m.doneSteps)];state.meals[selectedDate].updatedAt=C.now();save()}}catch(e){if(event.target.type==='checkbox')event.target.checked=false;fail(e)}});
document.addEventListener('input',event=>{
 const form=event.target.closest?.('#restaurantMealForm');
 if(!form)return;
 if(event.target.name==='verifiedOnly')finderPlaces(form);
 if(['mealsLeft','fuelTiming'].includes(event.target.name))finderOrders(form);
 const field=event.target, kind=field.dataset.menuBuild;
 if(!kind)return;
 const draft=finderDrafts.get(form);
 requireWorkspaceContext(draft?.context);
 if(kind==='main'){
  draft.buildId=field.value;
  draft.buildSelections={};
  draft.buildExtras=[];
 }else if(kind==='option')draft.buildSelections[field.dataset.group]=field.value;
 else if(kind==='extra'){
  const index=Number(field.dataset.index);
  const siblings=draft.buildExtras.slice();
  const option=draft.catalog.items.find(item=>item.id===field.value);
  const other=draft.catalog.items.find(item=>item.id===siblings[1-index]);
  if(option&&other&&option.identity===other.identity)siblings[1-index]='';
  siblings[index]=field.value;
  draft.buildExtras=siblings;
 }
 finderOrders(form);
});
document.addEventListener('submit',event=>{event.preventDefault();const form=event.target;Promise.resolve(submitForm(form,event.submitter)).catch(fail)});
async function submitForm(form,submitter){if(restTimer?.blocking)return;requireCurrentForm(form);if(form.id==='betaEntryForm')return betaEntryAction(betaRecovery?'password':betaVerifiedUser===cloud.session?.user?.id&&betaVerifiedUser?'retry':'signin');if(needsBetaAdmission()&&!hasBetaWorkspace())return;if(testCloudPreview&&['cloudForm','reminderForm'].includes(form.id))throw Error('The test connection is fixed; scheduled push remains disabled.');if(localPreview&&['cloudForm','reminderForm'].includes(form.id))throw Error('Cloud and scheduled push are disabled in this private preview.');const data=new FormData(form),v=Object.fromEntries(data),id=form.dataset.id;if(form.id==='recipePasteForm'){if(v.recipeJson.length>R.MAX_PACK_BYTES)throw Error('Recipe collection exceeds 5 MB.');pendingRecipeImport={...R.previewRecipePack(JSON.parse(v.recipeJson),state.recipes),scope:store.scope,context:workspaceContext()};recipeImportPreview();return}
 if(form.id==='recipeImportForm'){if(pendingRecipeImport?.context)requireWorkspaceContext(pendingRecipeImport.context);if(!pendingRecipeImport||pendingRecipeImport.scope!==store.scope)throw Error('Your account changed. Upload the collection again.');const result=R.mergeRecipePack(state,pendingRecipeImport,{reviewedAllergens:data.has('reviewedAllergens')});if(!result.added)throw Error('No new recipes to add.');store.snapshot();const before=state;state=result.state;try{save()}catch(e){state=before;throw e}pendingRecipeImport=null;closeModal();view='nutrition';nutritionTab='recipes';recipeLimit=24;draw();notify(result.added+' recipes added. Existing recipes and meals preserved.');return}
 if(form.id==='smartPlanForm'){const result=buildPersonalizedProgram(W.programGenerationState(state),{...v,restWeekdays:data.getAll('restWeekdays').map(Number),excludePullups:data.has('excludePullups')});pendingProgram={...result,context:workspaceContext(),inputSignature:programInputsSignature(),invalid:result.days.some(day=>day.kind==='strength'&&(day.exercises.length<6||day.exercises.length>9))};openModal(personalizedProgramPreview(result,{startStatus:programStartStatus(result.start),daySummary:workoutPairingSummary,gymName:day=>state.gyms.find(gym=>gym.id===day.gymId)?.name||'Unassigned'}));return}
 if(form.id==='generatorForm'){const [lo,hi]=C.rangeOf(v.range);if(!/^\d{1,2}(-\d{1,2})?$/.test(v.range)||lo>hi)throw Error('Use an ordered rep range, such as 8-10.');const focus=v.trainingStyle||state.training.trainingStyle||'hypertrophy',preset=trainingStyle(focus),restSeconds=+(v.restSeconds||state.training.restSeconds||preset.rest);if(+v.sets<preset.setMin||+v.sets>preset.setMax||lo<preset.repMin||hi>preset.repMax||!Number.isFinite(restSeconds)||(restSeconds!==60&&(restSeconds<preset.restMin||restSeconds>preset.restMax)))throw Error('For '+preset.label+', use '+focusSummary(preset)+'. Change focus to apply its starting values.');const rest=data.getAll('restWeekdays').map(Number);if(+v.frequency>7-rest.length)throw Error('Training frequency exceeds the available weekdays after rest days.');if(!WORKOUT_FORMATS.some(([key])=>key===(v.supersetMode||'off')))throw Error('Choose a valid workout format.');const training=C.touch({...state.training,mode:'automatic',frequency:+v.frequency,experience:v.experience,split:v.split,supersetMode:v.supersetMode||'off',trainingStyle:focus,restSeconds,runningQuality:data.has('runningQuality'),defaultGym:v.defaultGym,sets:+v.sets,range:v.range,...variationSettings(v,state.training),runEvery:+v.runEvery,saunaMinutes:+v.saunaMinutes,restWeekdays:rest,excludePullups:data.has('excludePullups'),startDate:v.start});const generated=C.generateProgram({...W.programGenerationState(state),training},{start:v.start,days:+v.days});const incomplete=generated.days.filter(d=>d.kind==='strength'&&d.exercises.length<6);pendingProgram={...generated,training,start:v.start,invalid:incomplete.length>0};openModal(`<div class="eyebrow">Review before saving</div><h2>Your ${v.days}-day training block</h2><div class="callout">${programStartStatus(v.start)}</div><p class="sub">${training.variationMode==='progression'?'Progression first · 0 avoid-repeat days · review every '+training.variationReviewWeeks+' weeks. Benchmark lifts stay stable; reviews do not force every exercise to change.':'Variety mode · avoid repeats for '+training.minRepeatDays+' days.'}</p><p class="sub">${generated.days.filter(d=>d.kind==='strength').length} strength days · ${generated.days.filter(d=>d.run).length} runs · existing logs protected</p>${generated.days.slice(0,42).map(d=>`<div class="listItem"><div><b>${d.date} · ${h(d.title)}</b><div class="sub">${h(state.gyms.find(g=>g.id===d.gymId)?.name)} · ${d.exercises.length}${d.plannedExerciseCount&&d.exercises.length<d.plannedExerciseCount?'/'+d.plannedExerciseCount:''} exercises${S.supersetGroups(d).length?' · '+S.supersetGroups(d).length+' supersets':''} · ${workoutPairingSummary(d)}</div></div></div>`).join('')}${generated.days.length>42?`<p class="sub">Showing the first 42 preview days. Saving includes all ${generated.days.length} days, through ${generated.days.at(-1).date}. The calendar continues after that.</p>`:''}${generated.warnings.length?`<details class="collapsible"><summary>${generated.warnings.length} planning notes</summary><p class="sub">${generated.warnings.slice(0,120).map(h).join('<br>')}${generated.warnings.length>120?'<br>Additional notes appear on each workout.':''}</p></details>`:''}<div class="modalButtons">${incomplete.length?`<p class="error">${incomplete.length} lifting sessions have fewer than 6 equipment-compatible exercises. Review gym inventory or exclusions and generate again before saving.</p>`:''}${button('Export backup','export','','small ghost')}${button(v.start===C.iso()&&!W.programDayProtection(state,v.start)?'Save program + update today':'Save this program','apply-program',incomplete.length?'disabled':'','primary')}</div>`);return}
 if(form.id==='restaurantMealForm'){await (submitter?.value==='menu'?finderMenuRequest(form,v.restaurant.trim()):finderNearbyRequest(form));return}
 if(form.id==='routineForm'){const log=current();const exercises=C.clone(log.exercises).map(e=>({...e,id:C.uid(),sets:e.sets.map(s=>({...T.withoutCompletionTiming(s),id:C.uid(),w:'',r:'',rir:'',done:false}))}));state.routines.push(C.touch({id:C.uid(),name:v.name.trim(),exercises}));closeModal();save({render:true});notify('Routine saved. Use Custom block in Program to repeat it.');return}
 if(form.id==='customBlockForm'){const routines=state.routines.filter(r=>!r.deleted&&+v['routine-'+r.id]>0).sort((a,b)=>+v['routine-'+a.id]- +v['routine-'+b.id]);if(!routines.length)throw Error('Choose at least one routine with an order above 0.');if(+v.frequency>7-state.training.restWeekdays.length)throw Error('Reduce training days or change the rest weekdays.');const supersetMode=v.supersetMode||state.training.supersetMode||'off';if(!WORKOUT_FORMATS.some(([key])=>key===supersetMode))throw Error('Choose a valid workout format.');const training=C.touch({...state.training,mode:'custom',startDate:v.start,frequency:+v.frequency,supersetMode,routineOrder:routines.map(r=>r.id)});const result=C.generateProgram({...W.programGenerationState(state),training},{start:v.start,days:+v.days});let n=0;result.warnings=[];for(const d of result.days){if(d.kind!=='strength')continue;const routine=routines[n++%routines.length];d.title=routine.name;d.exercises=C.clone(routine.exercises).map(e=>({...e,id:C.uid(),sets:e.sets.map(s=>({...T.withoutCompletionTiming(s),id:C.uid(),w:'',r:'',rir:'',...(Object.hasOwn(s,'band')?{band:''}:{}),done:false}))}));d.notes=[];for(const e of d.exercises){const cat=C.exerciseFor(e.exerciseId)||state.customExercises.find(x=>x.id===e.exerciseId);const missing=C.missingEquipment(cat,gymFor(d));if(missing.length)d.notes.push(e.name+': equipment to check at '+gymFor(d).name+': '+missing.join(', '))}Object.assign(d,C.applyWorkoutFormat(d,training,supersetMeta,+training.restSeconds||60));result.warnings.push(...d.notes)}pendingProgram={...result,training,start:v.start};openModal(`<h2>Review your custom block</h2>${result.days.map(d=>`<div class="listItem"><div><b>${d.date} · ${h(d.title)}</b><div class="sub">${h(gymFor(d)?.name)} · ${d.exercises.length} exercises</div><div class="sub">${workoutPairingSummary(d)}</div></div></div>`).join('')}${result.warnings.length?`<div class="callout">${result.warnings.map(h).join('<br>')}</div>`:''}<div class="modalButtons">${button('Save custom block','apply-program','','primary')}</div>`);return}
 if(form.id==='supersetForm'){saveSupersetDay(S.pairExercises(current(),v.first,v.second,+v.restSeconds));closeModal();notify('Superset saved. Rest 60 seconds between sets and 3 minutes after finishing the whole pair.');return}
 if(form.id==='loadSetupForm'){
  const log=current();if(log.status==='completed')throw Error('Unlock the completed workout before making changes.');
  const e=log.exercises[+form.dataset.index],gym=gymFor(log);
  if(!e||!gym||gym.deleted||selectedDate!==form.dataset.date||gym.id!==form.dataset.gym||e.id!==form.dataset.exercise||state.profile.units!==form.dataset.unit)throw Error('This workout or unit setting changed. Open Load setup again.');
  const meta=C.exerciseFor(e.exerciseId||e.name)||state.customExercises.find(x=>x.id===e.exerciseId)||e,setup=resolveLoadSetup(state,e,gym,meta),normalized=normalizeLoadSetup(v,setup.unit),before=C.clone(state),previous=gym.loadProfiles?.[setup.key]||{};
  const updated=C.touch({...gym,loadProfiles:{...gym.loadProfiles,[setup.key]:{...previous,[setup.unit]:{...previous[setup.unit],...normalized}}}});
  try{state.gyms[state.gyms.findIndex(g=>g.id===gym.id)]=updated;save({render:true})}catch(error){state=before;throw error}
  closeModal();notify('Load setup saved. Recorded sets are unchanged.');return;
 }
 if(form.id==='setsForm'){const log=editable(),e=log.exercises[+form.dataset.index],count=+v.count,[lo,hi]=C.rangeOf(v.range);if(!Number.isInteger(count)||count<1||count>12||!/^\d{1,2}(-\d{1,2})?$/.test(v.range)||lo>hi)throw Error('Use 1–12 sets and an ordered rep range.');if(count<e.sets.length&&e.sets.slice(count).some(s=>s.done||s.w!==''||s.r!==''||typeof s.band==='string'&&s.band.trim()!=='')){if(!confirm('Reducing the set count removes entered sets. Continue? A recovery snapshot will be kept.'))return;store.snapshot()}const structure=C.setsFor(e,v.setType,count);e.sets=structure.map((s,i)=>({...s,...(e.sets[i]||{}),role:s.role}));Object.assign(e,{setType:v.setType,range:v.range,...(manualExercise(e)?{}:{backoffPercent:+v.backoffPercent||10,dropPercent:+v.dropPercent||20,increment:+v.increment||null})});log.updatedAt=C.now();closeModal();save({render:true});return}
 if(form.id==='dayForm'){const from=form.dataset.from||selectedDate;let result;try{result=W.editSession(C.clone(state),from,{choice:v.workoutChoice,date:v.date,gymId:v.gymId,adjust:v.adjust,runMinutes:v.runMinutes,saunaMinutes:v.saunaMinutes})}catch(error){refreshSessionEditPreview();throw error}if(v.workoutChoice!=='keep'&&W.hasEntries(C.dayFor(C.clone(state),from))&&!confirm('Replace this workout? Its entered version will remain in History.'))return;store.snapshot();state=result.state;selectedDate=result.date;closeModal();save({render:true});if(result.notices.length)openModal(`<h2>Session updated</h2><p class="sub">${result.notices.map(h).join('<br>')}</p>`);else notify('Session updated.');return}
 if(form.id==='profileForm'){const units=v.measurementSystem?(v.measurementSystem==='metric'?'kg':'lb'):(v.units||state.profile.units),changed=units!==state.profile.units,before=C.clone(state);if(v.measurementSystem&&!['metric','us'].includes(v.measurementSystem))throw Error('Choose a measurement system.');if(changed&&!confirm('Convert saved workout loads and body weights to '+units+'? A recovery copy is kept; original imported snapshots stay intact.'))return;const factor=changed?(units==='kg'?.45359237:1/.45359237):1;for(const key of ['weight','goalWeight'])if(v[key]!==''&&v[key]!=null){if(!Number.isFinite(+v[key])||+v[key]<0)throw Error('Use a valid non-negative body weight.');v[key]=Math.round(+v[key]*factor*10)/10}if(v.heightCm!==undefined){if(v.heightCm===''){v.heightFt='';v.heightIn=''}else{const cm=+v.heightCm;if(!Number.isFinite(cm)||cm<0||cm>300)throw Error('Use a height from 0 to 300 cm.');v.heightFt=Math.floor(cm/30.48);v.heightIn=Math.round((cm/2.54-v.heightFt*12)*100)/100;if(v.heightIn>=12){v.heightFt++;v.heightIn=0}}delete v.heightCm}if(changed)store.snapshot();try{state=C.convertLoadUnits(state,units);state.profile=C.touch({...state.profile,...v,units,measurementSystem:units==='kg'?'metric':'us'});save({render:true})}catch(error){state=before;throw error}closeModal();notify('Profile saved.');return}
 if(form.id==='gymForm'){if(!v.name.trim())throw Error('Enter a gym name.');if(state.gyms.some(g=>g.id!==id&&!g.deleted&&C.norm(g.name)===C.norm(v.name)))throw Error('A gym already has that name.');const previous=state.gyms.find(g=>g.id===id)||{},draft={...previous,name:v.name.trim(),location:v.location||'',address:v.address??previous.address??'',gymType:v.gymType??previous.gymType??'custom',inventory:data.getAll('equipment'),dbMax:gymLimitFromInput(v.dbMax,previous),increment:+v.increment,incrementKg:v.incrementKg==null?(previous.incrementKg||2.5):+v.incrementKg,notes:v.notes},source=gymDraftSource(draft),confirmed=gymEditContext?.confirmedAt&&gymEditContext.confirmedFingerprint===gymConfirmationFingerprint(draft)?gymEditContext.confirmedAt:null;if(!Number.isFinite(draft.dbMax)||draft.dbMax<0)throw Error('Enter a valid non-negative dumbbell limit.');if(!Number.isFinite(draft.increment)||draft.increment<=0||!Number.isFinite(draft.incrementKg)||draft.incrementKg<=0)throw Error('Enter positive increments, such as 5 lb and 2.5 kg.');const gym=C.touch({...draft,id:id||C.uid(),sourceInfo:source?C.clone(source):null,equipmentConfirmedAt:confirmed}),before=C.clone(state);store.snapshot();try{if(id)state.gyms[state.gyms.findIndex(g=>g.id===id)]=gym;else state.gyms.push(gym);save({render:true})}catch(error){state=before;throw error}gymSearchSequence++;gymEditContext=null;pendingGymSource=null;pendingGymPreview=null;closeModal();return}
 if(form.id==='scheduleForm'){if(v.end&&v.end<v.start)throw Error('End date must be after the start date.');if(v.type==='weekly'&&!data.getAll('weekdays').length)throw Error('Choose at least one weekday.');if(['interval','weeks'].includes(v.type)&&+v.durationDays>+v.every*(v.type==='weeks'?7:1))throw Error('The duration cannot exceed the repeat interval.');const rule=C.touch({id:id||C.uid(),gymId:v.gymId,type:v.type,every:+v.every,start:v.start,end:v.end,durationDays:+v.durationDays,priority:+v.priority||0,weekdays:data.getAll('weekdays').map(Number)});if(id)state.gymSchedules[state.gymSchedules.findIndex(r=>r.id===id)]=rule;else state.gymSchedules.push(rule);closeModal();save({render:true});return}
 if(form.id==='targetsForm'){const n=C.touch({...state.nutrition,...v,calories:+v.calories,protein:+v.protein,carbs:+v.carbs,fat:+v.fat,servings:+v.servings,mealRepeatDays:+v.mealRepeatDays,mealCategories:data.getAll('mealCategories'),breakfastCategories:data.getAll('breakfastCategories'),snackCategories:data.getAll('snackCategories'),allergens:data.getAll('allergens'),setupCompleted:true,setupPromptSeen:true});if(!Number.isFinite(n.calories)||n.calories<=0||[n.protein,n.carbs,n.fat,n.servings].some(x=>!Number.isFinite(x)||x<0)||n.servings<=0)throw Error('Use positive calorie and serving targets and non-negative macros.');for(const key of ['trainingCalories','restCalories','trainingCarbs','restCarbs','preTrainingCarbs'])if(n[key]!==''&&n[key]!=null&&(!Number.isFinite(+n[key])||+n[key]<0))throw Error('Use valid non-negative training and recovery targets.');state.nutrition=n;closeModal();save({render:true});notify('Nutrition options saved. Existing meals preserved.');return}
 if(form.id==='recipeForm'){const ingredients=v.ingredients.split('\n').filter(x=>x.trim()).map(line=>{const [qty,unit,...parts]=line.split('|').map(x=>x.trim()),name=parts.join('|'),food=N.foodFor(name);return {qty:+qty,unit,name,...(food?{foodId:food.id}:{})}});const recipe=R.normalizeRecipe({name:v.name.trim(),servings:+v.servings,slots:[v.slot],tags:v.diet==='Any'?[]:[v.diet],ingredients,steps:v.steps.split('\n').map(x=>x.trim()).filter(Boolean),calories:+v.calories,protein:+v.protein,carbs:+v.carbs,fat:+v.fat,manualMacros:data.has('manualMacros'),prepMinutes:v.prepMinutes,cookMinutes:v.cookMinutes,source:v.source||'Your recipe',sourceUrl:v.sourceUrl||'',storage:v.storage||'',aiGenerated:data.has('aiGenerated'),allergens:data.getAll('recipeAllergens')});recipe.id=id||C.uid();recipe.origin='custom';if(data.has('reviewedAllergens'))recipe.allergenReviewRequired=false;if(state.recipes.some(r=>r.id!==recipe.id&&C.norm(r.name)===C.norm(recipe.name)))throw Error('A recipe already has that name. Edit it or choose a different name.');if(id)state.recipes[state.recipes.findIndex(r=>r.id===id)]=recipe;else state.recipes.push(recipe);closeModal();save({render:true});return}
 if(form.id==='mealForm'){const m=N.editMeal(state,selectedDate,id,v),before=C.clone(state);store.snapshot();try{state.meals[selectedDate]??={id:selectedDate,date:selectedDate,items:[]};const day=state.meals[selectedDate];if(id)day.items[day.items.findIndex(item=>item.id===id)]=m;else day.items.push(m);day.updatedAt=C.now();save({render:true})}catch(error){state=before;throw error}closeModal();return}
 if(form.id==='leftoverForm'){const m=state.meals[selectedDate]?.items.find(m=>m.id===id);if(!m)throw Error('Source meal not found.');if(v.expiry<selectedDate)throw Error('Use-by date must be this date or later.');const recipe=m.recipeSnapshot||state.recipes.find(r=>r.id===m.recipeId);state.leftovers.push(C.touch({id:C.uid(),name:recipe.name,recipeId:recipe.id,recipeSnapshot:C.clone(recipe),qty:+v.qty,preparedDate:selectedDate,expiry:v.expiry}));closeModal();save({render:true});notify('Leftover servings saved.');return}
 if(form.id==='useLeftoverForm'){const l=state.leftovers.find(l=>l.id===v.leftoverId&&!l.deleted);if(!l||l.expiry<selectedDate||+v.householdServings>N.leftoversAvailable(state,l)||+v.householdServings<+v.servings)throw Error('Check leftover availability and your personal portion.');state.meals[selectedDate]??={id:selectedDate,date:selectedDate,items:[]};state.meals[selectedDate].items.push({id:C.uid(),recipeId:l.recipeId,recipeSnapshot:C.clone(l.recipeSnapshot),slot:v.slot,servings:+v.servings,householdServings:+v.householdServings,leftoverId:l.id,eaten:false,doneSteps:[]});state.meals[selectedDate].updatedAt=C.now();closeModal();save({render:true});return}
 if(form.id==='pantryForm'){const f=N.foodFor(v.name),p=C.touch({id:id||C.uid(),name:v.name.trim(),foodId:f?.id,qty:+v.qty,unit:v.unit,expiry:v.expiry});if(p.qty<0||!Number.isFinite(p.qty))throw Error('Enter a valid pantry quantity.');if(id)state.pantry[state.pantry.findIndex(p=>p.id===id)]=p;else state.pantry.push(p);closeModal();save({render:true});return}
 if(form.id==='cloudForm'){cloud.configure(v.url.trim(),v.key.trim());return}
 if(form.id==='workoutScheduleForm'){const settings=workoutSchedule(v.workoutTime,v.workoutTimezone),before=C.clone(state);state.reminders=C.touch({...state.reminders,...settings});try{save()}catch(error){state=before;store.state=before;throw error}notify('Workout time saved.');return}
 if(form.id==='reminderForm'){try{new Intl.DateTimeFormat('en',{timeZone:v.timezone}).format(new Date())}catch{throw Error('Use a valid time zone, such as America/New_York.')}state.reminders=C.touch({...state.reminders,time:v.time,timezone:v.timezone,workout:data.has('workout'),meals:data.has('meals')});localStorage.setItem('MGT_BETA_VAPID',v.vapid.trim());save();if(state.reminders.enabled){const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();if(sub)await cloud.savePush(sub.toJSON(),state.reminders)}notify('Reminder preferences saved.');return}
 if(form.id==='customExerciseForm'){const requirements=v.equipment.split(',').map(x=>x.trim()).filter(Boolean).map(x=>[x]);const e=C.touch({id:'custom-'+C.uid(),name:v.name.trim(),aliases:[],group:v.group,primary:v.primary,secondary:'',equipment:requirements,equipmentRequirements:requirements,equipmentLabel:requirements.flat().join(' + ')||'Bodyweight',loadMode:v.loadMode,loadNote:'Use the same load convention for every session.',movement:'custom',compound:false,sets:3,range:'8-12',setup:v.setup.split('\n').filter(Boolean),cues:v.cues.split('\n').filter(Boolean),mistakes:v.mistakes.split('\n').filter(Boolean)});if([...C.CATALOG,...state.customExercises].some(x=>C.norm(x.name)===C.norm(e.name)))throw Error('That exercise name already exists.');state.customExercises.push(e);closeModal();save({render:true});return}
}
$('recipeFile').addEventListener('change',async event=>{const context=workspaceContext();try{const file=event.target.files?.[0];if(!file)return;if(file.size>R.MAX_PACK_BYTES)throw Error('Recipe collection exceeds 5 MB.');const raw=JSON.parse(await file.text());requireWorkspaceContext(context);pendingRecipeImport={...R.previewRecipePack(raw,state.recipes),scope:store.scope,context};recipeImportPreview()}catch(e){fail(e)}finally{event.target.value=''}});
$('avatarFile').addEventListener('change',async event=>{const context=workspaceContext(),file=event.target.files?.[0];if(!file)return;try{const photo=await preparePhoto(file);requireWorkspaceContext(context);const before=C.clone(state.profile);state.profile=C.touch({...state.profile,photo});try{save({render:true})}catch(e){state.profile=before;throw e}notify('Profile photo saved.')}catch(e){fail(e)}finally{event.target.value=''}});
$('backupFile').addEventListener('change',async event=>{const context=workspaceContext(),sequence=++backupReadSequence;pendingBackup=null;try{const file=event.target.files[0];if(!file)return;if(file.size>25*1024*1024)throw Error('Backup exceeds the 25 MB import limit.');const raw=JSON.parse(await file.text());requireWorkspaceContext(context);if(sequence!==backupReadSequence)return;const preview=C.previewSnapshot(state,raw),s=preview.summary;pendingBackup={preview,context};openModal(`<h2>Review backup import</h2><p class="sub">${h(file.name||'Selected backup')} · ${h(s.format)}</p><p>Your saved data has not changed. Merge adds records and keeps conflicting versions for review.</p><div class="card compact"><p>${s.workoutRecords} workout records · ${s.setRows} set rows</p><p>${s.mealItems} meal items · ${s.recipes} recipes · ${s.gyms} gyms</p><p>Backup units: ${h(s.sourceUnits)} · current units: ${h(s.currentUnits)}</p><p>${s.pendingReviews} pending reviews after merging</p></div><p class="sub">Counts include removed and preserved records. Your current account stays signed in. A recovery copy is saved before merging. Cancel leaves everything unchanged.</p><div class="modalButtons">${button('Cancel','close-modal','','small')}${button('Merge this backup','apply-backup','','primary')}</div>`)}catch(e){fail(e)}finally{event.target.value=''}});
function observeWorkoutVoice(before,after){workoutVoice?.observe(before,after,{date:selectedDate,today:C.iso(),enabled:restOptions().sound&&!document.hidden})}
function restOptions(){return restPreferences(localStorage,store.scope)}
function timerOptionsHtml(){const p=restOptions();return `<div class="row wrap restOptions">${button('Set/round rest: '+(p.auto?'Auto':'Manual'),'timer-auto',`aria-pressed="${p.auto}"`,'small')}${button(p.sound?'Mute sound':'Unmute sound','timer-sound',`aria-pressed="${!p.sound}"`,'small ghost')}</div>`}
function restoreRestTimer(){restTimer=new RestTimer({storage:sessionStorage,scope:store.scope,legacyCompatibility:true})}
function pauseRestTimer(){workoutVoice?.cancel();restAudio.silence();restTimer=null;if($('restDialog')?.open)$('restDialog').close();if($('restTray'))$('restTray').hidden=true;document.body?.classList.remove('hasRestTimer');restReturnFocus=null}
function startRestTimer(rest){if(!restTimer)restoreRestTimer();if(!restTimer.start({...rest,date:selectedDate}))return;if(restOptions().sound)void restAudio.arm();updateTimer()}
function stopRestTimer(){restTimer?.stop();workoutVoice?.cancel();restAudio.silence();if($('restDialog')?.open)$('restDialog').close();updateTimer();if(restReturnFocus){document.querySelector(restReturnFocus)?.focus();restReturnFocus=null}cloud?.schedule()}
function updateTimer(){
 const finished=restTimer?.tick();
 if(finished){notify(isCompletionRest(finished)?'Recovery rest complete. Ready to continue.':'Rest complete. Ready for your next set.');if(restOptions().sound)restAudio.cue();try{navigator.vibrate?.([150,50,150])}catch{}}
 const record=restTimer?.record,remaining=record?restTimer.remaining:60,display=`${String(Math.floor(remaining/60)).padStart(2,'0')}:${String(remaining%60).padStart(2,'0')}`;
 for(const id of ['restTimer','restTrayTime','restDialogTime']){const target=$(id);if(target)target.textContent=display}
 if($('restTray'))$('restTray').hidden=!record||restTimer.blocking;
 document.body?.classList.toggle('hasRestTimer',!!record&&!restTimer.blocking);
 if(record){if($('restTrayLabel'))$('restTrayLabel').textContent=record.label;if($('restDialogLabel'))$('restDialogLabel').textContent=record.label;}
 if(restTimer?.blocking){
  if($('restDialogEyebrow'))$('restDialogEyebrow').textContent=record.kind==='exercise'?'Exercise complete':'Superset complete';
  if($('restDialogStatus'))$('restDialogStatus').textContent=remaining?'Recover, breathe, and prepare for what is next.':'Rest complete. Ready to continue.';
  if($('restDialog')&&!$('restDialog').open){$('restDialog').showModal();$('restDialogStop')?.focus()}
 }else if($('restDialog')?.open){$('restDialog').close();if(restReturnFocus){document.querySelector(restReturnFocus)?.focus();restReturnFocus=null}cloud?.schedule()}
 for(const el of document.querySelectorAll('[data-action="timer-sound"]')){el.textContent=restOptions().sound?'Mute sound':'Unmute sound';el.setAttribute('aria-pressed',String(!restOptions().sound))}
}
$('restDialog')?.addEventListener('cancel',event=>{event.preventDefault();stopRestTimer()});
$('openingScene')?.addEventListener('cancel',event=>{event.preventDefault();finishOpening()});
document.addEventListener('animationend',event=>{if(event.animationName==='meneiOpeningClock'&&event.target?.id==='openingScene')finishOpening()});
document.addEventListener('visibilitychange',catchUpOpening);
window.addEventListener('pageshow',catchUpOpening);
window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change',event=>{if(event.matches&&['loading','playing'].includes(openingPhase))finishOpening()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)workoutVoice?.cancel();updateTimer()});
window.addEventListener('pageshow',updateTimer);
setInterval(updateTimer,500);
document.addEventListener('focusout',()=>cloud.schedule());
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event});
window.addEventListener('storage',event=>{if(!testCloudPreview||!invalidateChangedTabSession(cloud,event))return;Promise.resolve(cloud.onAccount?.(null)).then(()=>cloud.status('MENEI account &amp; cloud sync changed in another tab. Sign in again in this tab; saved workspaces are preserved.')).catch(fail)});
// Register before CloudSync.start: its retained online listeners must observe
// a paused gate while this connection verifies auth and membership again.
window.addEventListener('offline',()=>{
 if(!needsBetaAdmission())return;
 ++betaConnectionSequence;++betaAdmissionSequence;betaNetworkAdmission=false;betaAdmissionContext=null;cloud.stop();cancelGymSearch();
 if(hasBetaWorkspace())cloud.status('Offline · Saved on this device. Cloud and AI resume after MENEI admission is verified.');
 else betaAccountChanged(cloud.session?.user).catch(error=>{if(!hasBetaWorkspace())showBetaEntry(error.message)});
});
window.addEventListener('online',async()=>{
 if(!needsBetaAdmission()||navigator.onLine===false)return;
 const connection=++betaConnectionSequence;++betaAdmissionSequence;
 pauseBetaWorkspace();showBetaEntry('Rechecking your MENEI account and beta place…');
 try{await loadRuntimeConfig();if(connection!==betaConnectionSequence||navigator.onLine===false)return;await restoreBetaSession()}
 catch(error){if(connection===betaConnectionSequence)showBetaFailure(error,cloud.accountContext())}
});
window.addEventListener('error',event=>{if(state)fail(Error('Something went wrong. Your saved data remains on this device. '+event.message))});
window.addEventListener('unhandledrejection',event=>fail(event.reason));
try{
 await loadRuntimeConfig();
 if(needsBetaAdmission()){
  cloud.stop();showBetaEntry('Sign in to open your MENEI workspace.');
  const callback=navigator.onLine===false?false:await cloud.acceptCallback();
  if(!callback)await restoreBetaSession();
  if(!hasBetaWorkspace())showBetaEntry(betaRecovery?'Enter a new password to recover your MENEI account.':betaEntryMessage);
  if('serviceWorker' in navigator)registerOffline().catch(e=>setCloudStatus('Offline installation unavailable: '+e.message));
 }else{
state=store.load(cloud.session?.user?.id||'guest');const upgrade=U.commitDeviceUpgrade(store,localStorage);state=upgrade.state;state.leftovers??=[];state.routines??=[];state.resolvedConflicts??=[];seedRecipes();restoreRestTimer();const response=await fetch('./media-manifest.json');if(response.ok)media=await response.json();save({sync:false});view='today';if(location.hash==='#recipes'){view='nutrition';nutritionTab='recipes'}if(location.hash==='#program')view='program';if(location.hash==='#library')view='library';draw();if(localPreview||testCloudPreview)setCloudStatus(cloud.lastStatus);if('serviceWorker' in navigator)registerOffline().catch(e=>setCloudStatus('Offline installation unavailable: '+e.message));const callback=await cloud.acceptCallback();if(!callback)await cloud.restoreSession();cloud.start();
 }
}catch(e){
 if(needsBetaAdmission())showBetaFailure(e,cloud.accountContext())
 else $('app').innerHTML=`<div class="card"><h1>The app could not open.</h1><p class="error">${h(e.message)}</p><p class="sub">Existing stored data was not cleared. Keep your original app and JSON backup.</p>${e instanceof BetaBrowserContextError?'<a class="btn primary" href="/beta">Open beta admission</a>':U.originalDeviceBackup(localStorage)?button('Export original backup','export-original','','primary'):''}</div>`;
}
