// ==UserScript==
// @name         תלונה לתחבורה ציבורית
// @namespace    tluna
// @version      5.3
// @description  מילוי אוטומטי של טופס פנייה לרשות הארצית לתחבורה ציבורית, פרופילים שמורים ויומן פניות
// @match        https://govforms.gov.il/mw/forms/PublicTransportRequest*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      open-bus-stride-api.hasadna.org.il
// @run-at       document-start
// @noframes
// @updateURL    https://raw.githubusercontent.com/6274703-cmyk/tluna/main/tluna.user.js
// @downloadURL  https://raw.githubusercontent.com/6274703-cmyk/tluna/main/tluna.user.js
// @homepageURL  https://github.com/6274703-cmyk/tluna
// ==/UserScript==

(function(){
'use strict';
const W = unsafeWindow;
const log = (...a) => console.log('[AutoFill]', ...a);

/* ============================================================
   1. לכידת רשימת היישובים מהתשובה שהדף עצמו טוען (בלי פניות משלנו)
   ============================================================ */
function saveCities(data){
  if(!Array.isArray(data)||data.length<100||!data[0]?.city_code)return;
  const list=data.map(c=>[String(c.city_code),String(c.city_name_he).trim()]).sort((a,b)=>a[1].localeCompare(b[1],'he'));
  const old=GM_getValue('cities');
  if(!old||JSON.stringify(old)!==JSON.stringify(list)){GM_setValue('cities',list);log('נשמרה/עודכנה רשימת יישובים:',list.length);}
  CITIES=list;fillCityList();
}
(function hookCityList(){
  try{
    const XP=W.XMLHttpRequest.prototype, open=XP.open, send=XP.send;
    XP.open=function(m,u){this.__tl=String(u);return open.apply(this,arguments);};
    XP.send=function(){
      if(this.__tl&&this.__tl.includes('govLists/City'))
        this.addEventListener('load',()=>{try{saveCities(JSON.parse(this.responseText).data);}catch{}});
      return send.apply(this,arguments);
    };
    const f=W.fetch;
    W.fetch=function(u){const p=f.apply(this,arguments);
      if(String(u&&u.url||u).includes('govLists/City'))p.then(r=>r.clone().json()).then(j=>saveCities(j.data)).catch(()=>{});
      return p;};
  }catch(e){log('hook failed',e);}
})();
let CITIES=GM_getValue('cities')||[];

/* ============================================================
   2. ממשק
   ============================================================ */
const ICON_BUS='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 11h16M8 17v2.5M16 17v2.5"/><circle cx="8" cy="14" r=".9" fill="currentColor"/><circle cx="16" cy="14" r=".9" fill="currentColor"/></svg>';
const CSS=`
:host{all:initial}
*{box-sizing:border-box;font-family:"Rubik","Segoe UI","Arial Hebrew",Arial,sans-serif}
#fab{position:fixed;bottom:22px;left:22px;width:60px;height:60px;border-radius:50%;border:none;cursor:pointer;z-index:2147483646;
  background:linear-gradient(135deg,#14b8a6,#0f766e);color:#fff;box-shadow:0 10px 25px rgba(15,118,110,.45);display:grid;place-items:center;transition:transform .2s}
#fab:hover{transform:scale(1.07)}
#panel{position:fixed;top:14px;left:14px;bottom:14px;width:380px;z-index:2147483647;direction:rtl;display:flex;flex-direction:column;
  background:#f8fafc;color:#0f172a;border-radius:20px;overflow:hidden;box-shadow:0 25px 60px rgba(2,6,23,.28),0 0 0 1px rgba(15,23,42,.06);
  transition:transform .28s cubic-bezier(.2,.8,.2,1),opacity .2s;font-size:14px;line-height:1.5}
#panel.hidden{transform:translateX(-110%);opacity:0;pointer-events:none}
header{background:linear-gradient(135deg,#0f766e 0%,#115e59 55%,#134e4a 100%);color:#fff;padding:16px 18px 0}
.top{display:flex;align-items:center;gap:10px}
.top .logo{width:38px;height:38px;border-radius:12px;background:rgba(255,255,255,.16);display:grid;place-items:center}
.top h1{font-size:17px;font-weight:700;margin:0;flex:1}
.top small{display:block;font-size:12px;font-weight:400;opacity:.8}
.x{background:rgba(255,255,255,.14);border:none;color:#fff;width:32px;height:32px;border-radius:10px;cursor:pointer;font-size:18px}
.tabs{display:flex;gap:4px;margin-top:14px}
.tab{flex:1;background:none;border:none;color:rgba(255,255,255,.75);padding:10px 4px 12px;cursor:pointer;font-size:14px;font-weight:600;border-bottom:3px solid transparent}
.tab.on{color:#fff;border-bottom-color:#fbbf24}
main{flex:1;overflow:auto;padding:16px}
.page{display:none}.page.on{display:block}
.card{background:#fff;border-radius:16px;padding:14px;margin-bottom:12px;box-shadow:0 1px 3px rgba(15,23,42,.08)}
.card h3{margin:0 0 10px;font-size:13px;color:#475569;font-weight:600;letter-spacing:.2px}
label{display:block;font-size:12.5px;color:#475569;font-weight:500;margin-bottom:10px}
input,select,textarea{width:100%;margin-top:4px;padding:9px 11px;border:1.5px solid #e2e8f0;border-radius:11px;background:#fff;font-size:14px;color:#0f172a;outline:none;transition:border .15s,box-shadow .15s}
input:focus,select:focus,textarea:focus{border-color:#14b8a6;box-shadow:0 0 0 3px rgba(20,184,166,.15)}
textarea{resize:vertical;min-height:110px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:0 10px}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{border:1.5px solid #e2e8f0;background:#fff;border-radius:999px;padding:6px 12px;cursor:pointer;font-size:13px;color:#334155;transition:all .15s}
.chip.on{background:#0f766e;border-color:#0f766e;color:#fff}
.seg{display:flex;background:#f1f5f9;border-radius:12px;padding:3px;margin-top:4px}
.seg button{flex:1;border:none;background:none;padding:8px;border-radius:9px;cursor:pointer;font-size:14px;color:#475569}
.seg button.on{background:#fff;color:#0f766e;font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.1)}
.btn{border:none;border-radius:12px;padding:11px 14px;font-size:14px;font-weight:600;cursor:pointer;transition:filter .15s,transform .05s}
.btn:active{transform:scale(.98)}
.btn.primary{background:linear-gradient(135deg,#14b8a6,#0f766e);color:#fff;width:100%;font-size:15px;padding:13px;box-shadow:0 6px 16px rgba(15,118,110,.3)}
.btn.soft{background:#ccfbf1;color:#115e59}
.btn.ghost{background:#f1f5f9;color:#334155}
.btn.danger{background:#fee2e2;color:#b91c1c}
.btn:hover{filter:brightness(1.05)}
.row{display:flex;gap:8px;align-items:center}
.row>*{flex:1}
.hint{font-size:12px;color:#64748b;margin-top:-4px;margin-bottom:8px}
.ok{color:#059669}.bad{color:#dc2626}
#status{display:none;border-radius:14px;padding:12px 14px;margin-bottom:12px;font-size:13.5px;white-space:pre-wrap}
#status.info{display:block;background:#e0f2fe;color:#075985}
#status.good{display:block;background:#dcfce7;color:#166534}
#status.err{display:block;background:#fee2e2;color:#991b1b}
#status .todo{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#status .todo span{background:rgba(255,255,255,.7);border-radius:999px;padding:3px 10px;font-size:12.5px}
.hint a{color:#0f766e;font-weight:600}
#rideInfo{margin-top:6px}
.evbox{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;margin-bottom:4px}
.evrow{display:flex;gap:8px;align-items:flex-start;font-size:13px;padding:3px 0;line-height:1.5}
.evtag{flex:0 0 auto;font-size:11px;font-weight:700;border-radius:6px;padding:2px 8px;margin-top:1px}
.evtag.plan{background:#e0f2fe;color:#075985}
.evtag.real{background:#dcfce7;color:#166534}
.evmuted{color:#94a3b8}
.evverdict{margin-top:8px;border-radius:9px;padding:7px 10px;font-size:12.5px;font-weight:600}
.evverdict.ok{background:#f0fdf4;color:#166534;border:1px solid #bbf7d0}
.evverdict.warn{background:#fffbeb;color:#b45309;border:1px solid #fde68a}
.res{border-top:1px solid #e2e8f0;padding:8px 0;font-size:13px;white-space:pre-wrap}
.res small{display:block;color:#64748b;font-size:12px}
.trk{display:flex;gap:6px;align-items:center;margin-top:6px}
.trk input{margin:0;padding:6px 9px;font-size:13px}
.trk button{flex:0 0 auto;padding:7px 10px;font-size:12.5px}
:host([data-theme="dark"]) .res{border-color:#243344}
#stopWarn .box{background:#fef2f2;border:1.5px solid #fecaca;border-radius:12px;padding:10px;margin:-2px 0 10px}
#stopWarn .box>div{color:#b91c1c;font-size:13px;font-weight:600;margin-bottom:6px}
#stopWarn .box p{margin:4px 0 6px;font-size:12.5px;color:#475569}
#stopWarn .more{background:none;border:none;color:#0f766e;font-weight:600;cursor:pointer;padding:4px 0;font-size:12.5px}
#dateWarn .box{background:#fffbeb;border:1.5px solid #fde68a;border-radius:12px;padding:10px;margin:2px 0 10px}
#dateWarn .box>div{color:#b45309;font-size:13px;font-weight:600;margin-bottom:6px}
#dateWarn .box p{margin:4px 0 6px;font-size:12.5px;color:#475569}
#dateWarn .more{background:none;border:none;color:#b45309;font-weight:600;cursor:pointer;padding:4px 0;font-size:12.5px}
#party{position:fixed;inset:0;z-index:2147483647;background:rgba(2,6,23,.55);display:grid;place-items:center;direction:rtl;animation:fade .25s}
#party[hidden]{display:none}
#info{position:fixed;inset:0;z-index:2147483647;background:rgba(2,6,23,.55);display:grid;place-items:center;direction:rtl;animation:fade .25s;padding:16px}
#info[hidden]{display:none}
.ibox{background:#fff;border-radius:20px;padding:18px;width:360px;max-height:85vh;overflow:auto;box-shadow:0 30px 80px rgba(0,0,0,.35);animation:pop .4s cubic-bezier(.2,1.4,.4,1)}
.ihead{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
.ihead b{font-size:17px;color:#0f766e}
.ihead .x{background:#f1f5f9;color:#334155}
.ibody p{margin:6px 0 8px;font-size:13.5px;color:#334155}
.ibody ul{margin:0 0 10px;padding-inline-start:18px;font-size:13px;color:#475569;line-height:1.7}
.ipriv{background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:10px 12px;font-size:12.5px;color:#065f46;line-height:1.6}
.ibox .btn.primary{margin-top:12px}
:host([data-theme="dark"]) .ibox{background:#1e293b;color:#e2e8f0}
:host([data-theme="dark"]) .ihead b{color:#5eead4}
:host([data-theme="dark"]) .ihead .x{background:#334155;color:#e2e8f0}
:host([data-theme="dark"]) .ibody p{color:#cbd5e1}
:host([data-theme="dark"]) .ibody ul{color:#94a3b8}
:host([data-theme="dark"]) .ipriv{background:#064e3b;border-color:#065f46;color:#bbf7d0}
.pbox{background:#fff;border-radius:24px;padding:28px 26px 22px;width:340px;text-align:center;box-shadow:0 30px 80px rgba(0,0,0,.35);animation:pop .45s cubic-bezier(.2,1.4,.4,1)}
.pemoji{font-size:64px;line-height:1;animation:bounce 1.2s ease-in-out infinite}
.pnum{font-size:15px;font-weight:700;color:#0f766e;margin:12px 0 6px;letter-spacing:.3px}
.ptext{font-size:17px;color:#0f172a;line-height:1.55;margin-bottom:18px}
@keyframes pop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
footer{padding:9px 16px;font-size:12px;color:#64748b;text-align:center;border-top:1px solid #e2e8f0;background:#fff;font-style:italic}
.pick{display:block;width:100%;text-align:right;background:#fff;border:1.5px solid #e2e8f0;border-radius:12px;padding:9px 12px;margin-bottom:6px;cursor:pointer;font-size:13px;color:#0f172a}
.pick:hover{border-color:#14b8a6;background:#f0fdfa}
.pick b{color:#0f766e}
.pick small{display:block;color:#64748b}
.entry{border-right:3px solid #14b8a6;padding:8px 10px;margin-bottom:8px;background:#f8fafc;border-radius:8px;font-size:13px;display:flex;gap:8px;align-items:flex-start}
.entry.star{border-right-color:#f59e0b;background:#fffbeb}
.entry .body{flex:1}
.entry .acts{display:flex;gap:2px;flex:0 0 auto}
.entry .acts button{border:none;background:none;cursor:pointer;font-size:16px;padding:2px 4px;border-radius:6px;opacity:.55}
.entry .acts button:hover{opacity:1;background:#e2e8f0}
.entry .acts button.on{opacity:1}
.entry .ask{font-size:12.5px;color:#b91c1c;margin-top:6px}
.entry .ask button{font-size:12.5px;opacity:1;border:1px solid #fecaca;background:#fff;margin-right:6px;padding:2px 10px}
.entry small{color:#64748b}
#restoreAsk .ask{font-size:13px;margin-top:10px}
#restoreAsk .ask button{font-size:13px;border:1px solid #99f6e4;background:#fff;color:#0f766e;border-radius:8px;margin-right:6px;padding:4px 12px;cursor:pointer}
.warn{background:#fef3c7;color:#92400e;border-radius:12px;padding:10px 12px;margin-bottom:12px;font-size:13px}
.spin{display:inline-block;width:14px;height:14px;border:2px solid currentColor;border-top-color:transparent;border-radius:50%;animation:s 0.8s linear infinite;vertical-align:-2px;margin-left:6px}
@keyframes s{to{transform:rotate(360deg)}}
.switch{display:flex;align-items:center;gap:8px;font-size:13px;color:#334155;cursor:pointer;margin:4px 0 10px}
.switch input{width:auto;margin:0;accent-color:#0f766e;transform:scale(1.2)}
#cnt{float:left;font-weight:400}

:host([data-theme="dark"]) #panel{background:#0f172a;color:#e2e8f0;box-shadow:0 25px 60px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.06)}
:host([data-theme="dark"]) .card{background:#1e293b;box-shadow:none;border:1px solid #334155}
:host([data-theme="dark"]) .card h3,:host([data-theme="dark"]) label{color:#94a3b8}
:host([data-theme="dark"]) input,:host([data-theme="dark"]) select,:host([data-theme="dark"]) textarea{background:#0f172a;color:#e2e8f0;border-color:#334155}
:host([data-theme="dark"]) .chip{background:#0f172a;border-color:#334155;color:#cbd5e1}
:host([data-theme="dark"]) .chip.on{background:#14b8a6;border-color:#14b8a6;color:#042f2e}
:host([data-theme="dark"]) .seg{background:#0f172a}
:host([data-theme="dark"]) .seg button{color:#94a3b8}
:host([data-theme="dark"]) .seg button.on{background:#334155;color:#5eead4}
:host([data-theme="dark"]) .btn.soft{background:#134e4a;color:#99f6e4}
:host([data-theme="dark"]) .btn.ghost{background:#334155;color:#e2e8f0}
:host([data-theme="dark"]) .btn.danger{background:#450a0a;color:#fca5a5}
:host([data-theme="dark"]) .hint{color:#94a3b8}
:host([data-theme="dark"]) .hint a,:host([data-theme="dark"]) #rideInfo,:host([data-theme="dark"]) .pick b,:host([data-theme="dark"]) .pnum{color:#5eead4}
:host([data-theme="dark"]) footer{background:#1e293b;border-top-color:#334155;color:#94a3b8}
:host([data-theme="dark"]) .pick{background:#0f172a;border-color:#334155;color:#e2e8f0}
:host([data-theme="dark"]) .pick:hover{background:#134e4a;border-color:#14b8a6}
:host([data-theme="dark"]) .pick small,:host([data-theme="dark"]) .entry small{color:#94a3b8}
:host([data-theme="dark"]) .entry{background:#1e293b}
:host([data-theme="dark"]) .entry.star{background:#422006}
:host([data-theme="dark"]) .entry .acts button:hover{background:#334155}
:host([data-theme="dark"]) .pbox{background:#1e293b;color:#e2e8f0}
:host([data-theme="dark"]) .ptext{color:#e2e8f0}
:host([data-theme="dark"]) #status.info{background:#0c4a6e;color:#bae6fd}
:host([data-theme="dark"]) #status.good{background:#14532d;color:#bbf7d0}
:host([data-theme="dark"]) #status.err{background:#450a0a;color:#fecaca}
:host([data-theme="dark"]) #status .todo span{background:rgba(255,255,255,.12)}
:host([data-theme="dark"]) #stopWarn .box{background:#2a0e0e;border-color:#7f1d1d}
:host([data-theme="dark"]) #stopWarn .box p{color:#cbd5e1}
:host([data-theme="dark"]) #dateWarn .box{background:#2a1a05;border-color:#78541a}
:host([data-theme="dark"]) #dateWarn .box p{color:#cbd5e1}
:host([data-theme="dark"]) .evbox{background:#0f1b2a;border-color:#243344}
:host([data-theme="dark"]) .evtag.plan{background:#0c2d44;color:#7dd3fc}
:host([data-theme="dark"]) .evtag.real{background:#0c2e1a;color:#86efac}
:host([data-theme="dark"]) .evverdict.ok{background:#0c2e1a;color:#86efac;border-color:#14532d}
:host([data-theme="dark"]) .evverdict.warn{background:#2a1a05;color:#fde68a;border-color:#78541a}
:host([data-theme="dark"]) .warn{background:#422006;color:#fde68a}
.stats{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}
.stat{background:#fff;border-radius:12px;padding:12px;text-align:center;box-shadow:0 1px 3px rgba(15,23,42,.08)}
.stat.wide{grid-column:1/-1}
.stat .n{font-size:24px;font-weight:700;color:#0f766e;line-height:1.1}
.stat .l{font-size:12px;color:#64748b;margin-top:4px}
:host([data-theme="dark"]) .stat{background:#1e293b;border:1px solid #334155;box-shadow:none}
:host([data-theme="dark"]) .stat .n{color:#5eead4}
:host([data-theme="dark"]) .stat .l{color:#94a3b8}
.bars{display:flex;align-items:flex-end;gap:4px;height:46px;margin-top:8px}
.bars .b{flex:1;background:#14b8a6;border-radius:3px 3px 0 0;min-height:3px}
.bars .bl{font-size:9px;color:#94a3b8;text-align:center;margin-top:3px}
.themeBtn{background:rgba(255,255,255,.14);border:none;color:#fff;width:32px;height:32px;border-radius:10px;cursor:pointer;font-size:15px;margin-left:4px}
`;
const HTML=`
<button id="fab" title="תלונה לתחבורה ציבורית">${ICON_BUS}</button>
<div id="party" hidden><div class="pbox"><div class="pemoji" id="pemoji"></div><div class="pnum" id="pnum"></div><div class="ptext" id="ptext"></div><button class="btn primary" id="pclose">תודה, אני ממשיך לסבול</button></div></div>
<div id="info" hidden><div class="ibox">
  <div class="ihead"><b>מה התוסף עושה</b><button class="x" id="iclose" title="סגור">×</button></div>
  <div class="ibody">
    <p>התוסף ממלא בשבילך את טופס הפנייה לרשות הארצית לתחבורה ציבורית:</p>
    <ul>
      <li>מבין תיאור חופשי בעברית ומחלץ קו, תחנה, תאריך, שעה וסוג אירוע.</li>
      <li>מוצא בלוח הזמנים (Open Bus) את הנסיעה ואת שעת ההגעה המשוערת לתחנה.</li>
      <li>בודק אם האוטובוס נצפה ליד התחנה בפועל, לשעה מדויקת ומספר רכב.</li>
      <li>מזהה את המסלול לפי מספר התחנה ובוחר קו ותחנה בטופס.</li>
      <li>ממלא פרטים אישיים מפרופיל שמור, מסמן הסכמות, ושומר אימות טלפון לשימוש חוזר.</li>
      <li>שומר יומן של כל הפניות, עם סטטיסטיקה, שכפול פנייה ומעקב.</li>
      <li>בודק מול משרד התחבורה מה מצב הפניות שלך.</li>
      <li>מגבה את הכול לקובץ ומשחזר במחשב אחר.</li>
    </ul>
    <div class="ipriv">
      <b>פרטיות</b><br>
      התוסף לא אוסף שום מידע ולא שולח אותו לאף אחד. כל המידע, הפרופיל, היומן ומזהה האימות, נשמר רק במחשב הזה (באחסון של Tampermonkey).
      הפניות היחידות החוצה הן ללוח הזמנים של Open Bus (מספר קו, תחנה, תאריך ושעה בלבד, בלי פרטים אישיים), ולטופס של משרד התחבורה עצמו שאתה ממלא.
    </div>
  </div>
  <button class="btn primary" id="iok">הבנתי</button>
</div></div>
<div id="panel" class="hidden">
  <header>
    <div class="top"><div class="logo">${ICON_BUS}</div>
      <h1>תלונה לתחבורה ציבורית<small id="who">מילוי אוטומטי של הטופס</small></h1>
      <button class="themeBtn" id="infoBtn" title="מידע" aria-label="מידע">ℹ️</button><button class="themeBtn" id="settingsBtn" title="הגדרות" aria-label="הגדרות">⚙️</button><button class="x" id="close" title="סגור">×</button></div>
    <div class="tabs"><button class="tab on" data-p="p1">תלונה</button><button class="tab" data-p="p2">פרטים אישיים</button><button class="tab" data-p="p3">יומן</button></div>
  </header>
  <main>
    <div id="status"></div>
    <div id="picker"></div>

    <section class="page on" id="p1">
      <div class="card"><h3>✍ ספר במילים שלך</h3>
        <textarea id="free" style="min-height:70px" placeholder="למשל: אתמול ב-8 וחצי בבוקר קו 36 לא עצר בתחנה 22920"></textarea>
        <div class="hint" id="parsed" style="margin-top:6px"></div></div>
      <div class="card"><h3>מה קרה?</h3><div class="chips" id="types"></div></div>
      <div class="card"><h3>מתי ואיפה</h3>
        <div class="grid"><label>מספר קו<input id="line" inputmode="numeric" placeholder="למשל 36"></label><label>מספר תחנה<input id="stopq" inputmode="numeric" placeholder="5 ספרות"></label></div>
        <div id="stopWarn"></div>
        <label>תאריך<input id="date" type="date"></label>
        <div id="dateWarn"></div>
        <label>השעה שאני יודע<div class="seg" id="mode"><button data-m="event">שעת האירוע בתחנה</button><button data-m="dep">שעת יציאה מהמוצא</button></div></label>
        <label id="timeLbl">שעת האירוע<input id="time" type="time"></label>
        <label style="margin-top:4px">איזו נסיעה של הקו<select id="ride"><option value="">— הזנה ידנית (בלי נסיעה מלוח הזמנים) —</option></select></label>
        <button class="btn soft" id="check" style="width:100%">🔎 בדיקת האירוע</button>
        <div id="rideInfo"></div>
      </div>
      <div class="card"><h3>תוכן הפנייה <span id="cnt"></span></h3>
        <div class="seg" id="style" style="margin:0 0 8px"><button data-s="short">קצר</button><button data-s="long">מפורט</button><button data-s="mine">הטקסט שלי</button></div>
        <textarea id="text"></textarea>
        <label class="switch" style="margin:8px 0 0"><input type="checkbox" id="evidence"> צירוף ראיית מיקום לנוסח</label>
        <div class="hint" id="evHint" style="margin:0 0 4px"></div>
        <div class="hint" id="edited" hidden>ערכת את הנוסח ידנית. <a href="#" id="redraft">נסח מחדש</a></div></div>
      <button class="btn primary" id="fill">מלא את הטופס</button>
      <div class="card" style="margin-top:12px"><h3>אחרי השליחה</h3>
        <div class="row"><input id="ref" placeholder="מספר בקשה (נקלט אוטומטית)"><button class="btn ghost" id="log" style="flex:0 0 auto">שמור ביומן</button></div></div>
    </section>

    <section class="page" id="p2">
      <div class="card"><h3>פרופיל</h3>
        <div class="row"><select id="prof"></select><button class="btn ghost" id="newProf" style="flex:0 0 auto">+ חדש</button></div>
      </div>
      <div class="card"><h3>פרטים</h3>
        <div class="grid"><label>שם פרטי<input id="firstName"></label><label>שם משפחה<input id="lastName"></label></div>
        <label>תעודת זהות<input id="idnum" inputmode="numeric" maxlength="9"></label><div class="hint" id="idok"></div>
        <label>מגדר<div class="seg" id="gender"><button data-g="1">זכר</button><button data-g="2">נקבה</button></div></label>
        <label>טלפון נייד<input id="phone" inputmode="tel" placeholder="05X-XXXXXXX"></label>
        <label>דואר אלקטרוני<input id="email" type="email" dir="ltr"></label>
        <label>יישוב מגורים<input id="city" list="cities" placeholder="התחל להקליד..."></label><div class="hint" id="cityok"></div>
        <datalist id="cities"></datalist>
        <label class="switch"><input type="checkbox" id="remember"> לשמור את הפרופיל במחשב הזה</label>
        <div class="row"><button class="btn soft" id="saveProf">שמור</button><button class="btn danger" id="delProf">מחק פרופיל</button></div>
      </div>
    </section>

    <section class="page" id="p3">
      <div class="card"><div class="row"><h3 style="margin:0">פניות שנשלחו</h3><button class="btn ghost" id="export" style="flex:0 0 auto">ייצוא CSV</button></div></div>
      <div id="stats"></div>
      <div class="card"><h3>מצב הפניות במשרד התחבורה</h3>
        <button class="btn soft" id="statusAll" style="width:100%">📬 בדיקת מצב כל הפניות שלי</button>
        <div class="hint" style="margin:8px 0 0">הבדיקה נעשית בטופס הרשמי, לפי תעודת הזהות והטלפון שבפרופיל. לפנייה אחת: לחיצה על 📬 ליד הפנייה ביומן.</div>
        <div id="statusRes"></div></div>
      <div class="seg" id="jfilter" style="margin:0 0 12px"><button data-f="all">הכול</button><button data-f="star">⭐ במעקב</button></div>
      <div class="card" id="journal"></div>
    </section>

    <section class="page" id="p4">
      <div class="card"><h3>מראה</h3>
        <label class="switch"><input type="checkbox" id="darkToggle"> מצב כהה</label></div>
      <div class="card"><h3>מילוי אוטומטי</h3>
        <label class="switch"><input type="checkbox" id="autoNext"> מעבר אוטומטי לשלב הבא</label>
        <label class="switch"><input type="checkbox" id="autoConsent"> הסכמות הפרטיות</label>
        <label class="switch"><input type="checkbox" id="autoCheck"> בדיקת האירוע אוטומטית</label>
        <div class="hint" style="margin:-4px 0 8px">משווה את המתוכנן (לוח הזמנים) מול מה שקרה בפועל (מיקומי ה-GPS), ברקע, ברגע שיש קו, תחנה, תאריך ושעה.</div>
        <label class="switch"><input type="checkbox" id="autoSubmit"> שליחת הטופס המלא</label>
        <div class="hint">כבוי: התוסף עוצר לפני השליחה, ואתה שולח. דלוק: הוא שולח לבד, ואם צריך קוד הוא יקפוץ.</div></div>
      <div class="card"><h3>גיבוי ושחזור</h3>
        <div class="row"><button class="btn soft" id="backup">⬇ גיבוי לקובץ</button><button class="btn ghost" id="restore">⬆ שחזור מקובץ</button></div>
        <input type="file" id="restoreFile" accept=".json,application/json" hidden>
        <div id="restoreAsk"></div>
        <div class="hint" style="margin:8px 0 0">כולל פרופילים, יומן והגדרות. הקובץ מכיל תעודת זהות וטלפון ואינו מוצפן, אז כדאי למחוק אותו אחרי השחזור.</div></div>
      <button class="btn primary" id="saveSettings" style="width:100%">שמור הגדרות</button>
    </section>
  </main>
  <footer id="footer"></footer>
</div>`;

let root,$;
function showPage(id){
  root.querySelectorAll('.tab').forEach(x=>x.classList.toggle('on',x.dataset.p===id));
  root.querySelectorAll('.page').forEach(p=>p.classList.toggle('on',p.id===id));}
function buildUI(){
  const host=document.createElement('div');
  root=host.attachShadow({mode:'open'});
  root.innerHTML=`<style>${CSS}</style>${HTML}`;
  document.documentElement.append(host);
  $=id=>root.getElementById(id);
  const toggle=open=>{$('panel').classList.toggle('hidden',!open);$('fab').style.display=open?'none':'grid';GM_setValue('open',open);if(open)shuffleCopy();};
  $('fab').onclick=()=>toggle(true);$('close').onclick=()=>toggle(false);
  toggle(GM_getValue('open',true));
  root.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{
    root.querySelectorAll('.tab').forEach(x=>x.classList.toggle('on',x===t));
    root.querySelectorAll('.page').forEach(p=>p.classList.toggle('on',p.id===t.dataset.p));});
  $('settingsBtn').onclick=()=>{root.querySelectorAll('.tab').forEach(x=>x.classList.remove('on'));
    root.querySelectorAll('.page').forEach(p=>p.classList.toggle('on',p.id==='p4'));};
  $('saveSettings').onclick=()=>{
    GM_setValue('theme',$('darkToggle').checked?'dark':'light');
    GM_setValue('autoNext',$('autoNext').checked);
    GM_setValue('autoConsent',$('autoConsent').checked);
    GM_setValue('autoCheck',$('autoCheck').checked);
    GM_setValue('autoSubmit',$('autoSubmit').checked);
    root.querySelectorAll('.tab').forEach(x=>x.classList.toggle('on',x.dataset.p==='p1'));
    root.querySelectorAll('.page').forEach(p=>p.classList.toggle('on',p.id==='p1'));
    status('good','ההגדרות נשמרו ✓');};
  const showInfo=v=>$('info').hidden=!v;
  $('infoBtn').onclick=()=>showInfo(true);$('iclose').onclick=()=>showInfo(false);$('iok').onclick=()=>showInfo(false);
  initTheme();
  initComplaint();initProfiles();initBackup();initStatus();journal();fillCityList();watchRequestId();watchSuccess();shuffleCopy();
  $('ref').oninput=()=>{$('ref').dataset.touched=$('ref').value?'1':'';};
}


/* ============================================================
   מיקרוקופי: כל טקסט נבחר אקראית מכמה נוסחים
   ============================================================ */
const MC={
  btnFill:['מלא את הטופס','תמלא בשבילי','יאללה, תמלא','תעשה את הבירוקרטיה במקומי'],
  btnCheck:['🔎 בדיקת האירוע','🔎 מה היה אמור מול מה שקרה','🔎 מה קרה שם באמת','🔎 בוא נבדוק מה קרה'],
  btnLog:['שמור ביומן','הוסף ליומן','תייק לי את זה'],
  btnExport:['ייצוא CSV','ייצוא לאקסל','הורד את היומן'],
  fab:['תלונה לתחבורה ציבורית','קרה משהו בדרך?','מה קרה הפעם?','שוב לא הגיע?'],
  schedLoad:['מחפש בלוח הזמנים...','בודק מה היה אמור לקרות...','מברר מה הלוח מבטיח...'],
  siriLoad:['בודק מיקומי אוטובוסים ליד התחנה...','עוקב אחרי האוטובוס בנתוני ה-GPS...','מחפש איפה הרכב היה בפועל...'],
  fillStart:['ממלא את מסך הפתיחה...','מתחיל למלא את הטופס...','ממלא פרטים ראשונים...'],
  fillEvent:['ממלא את פרטי האירוע...','רושם תאריך, שעה ופרטים...','מזין את פרטי האירוע...'],
  fillLine:['מחפש את הקו במערכת של משרד התחבורה...','מאתר את הקו...','מוודא שהקו קיים במערכת...'],
  pickLine:['בוחר קו ותחנה...','מסמן את הקו והתחנה...','מזהה את הקו...'],
  filledOk:['הטופס מולא! נשאר רק לעבור ולשלוח.','הטופס מולא! עבור עליו ושלח.','סיימתי למלא — תורך לבדוק ולשלוח.','הטופס מוכן!'],
  filledTodo:['כמעט סיימנו. להשלים:','נשארו כמה פרטים:','כמעט! חסרים עוד פרטים:','עוד רגע מסיימים. להשלים:'],
  nextSteps:['\nבדוק ולחץ "שליחה". אם יבקש קוד, תזין אותו.','\nנשאר רק "שליחה". קוד — רק אם יתבקש.','\nהכול מוכן. עבור ולחץ "שליחה".'],
  saved:['נשמר ביומן.','נשמר.','נוסף ליומן.','התלונה תועדה ביומן.'],
  dupSaved:['בקשה {ref} כבר ביומן.','בקשה {ref} כבר שמורה ביומן.','את בקשה {ref} כבר תיעדנו.'],
  siriFound:['נמצא! הרכב נצפה ליד התחנה ב-{t}.','הרכב נצפה ליד התחנה ב-{t}.','מצאנו — הוא עבר ליד התחנה ב-{t}.'],
  siriNone:['הנסיעה לא נצפתה ליד התחנה.','לא נמצא תיעוד של הנסיעה ליד התחנה.','הנסיעה לא נראתה באזור התחנה.'],
  siriNoData:['אין נתוני מיקום לשעה הזו.','לא נמצאו נתוני מיקום לשעה הזו.','אין שידור מיקום לשעה הזו.'],
  obDown:['Open Bus לא זמין כרגע. אפשר להמשיך בהזנה ידנית.','השרת לא עונה כרגע. אפשר להמשיך ידנית.','שירות המידע מתעכב. אפשר להמשיך בהזנה ידנית.'],
  noRides:['לא נמצאו נסיעות של הקו בתחנה הזו בשעות האלה. אפשר להמשיך ידנית.','אין נסיעות מתאימות בשעות האלה. אפשר להמשיך בהזנה ידנית.','לפי הלוח אין פה נסיעה בשעות האלה.'],
  ridesFound:['נמצאו {n} נסיעות. הקרובה ביותר נבחרה.','{n} נסיעות בלוח. בחרתי את הקרובה.','מצאתי {n} נסיעות, ובחרתי את הקרובה.'],
  depEta:['הגעה משוערת לתחנה: {t}.','לפי הלוח, אמור להגיע לתחנה ב-{t}.','הגעה מתוכננת לתחנה: {t}.'],
  noStop:['אין תחנה עם המספר {code}.','מספר התחנה {code} לא נמצא.','לא מצאתי תחנה {code}.'],
  notStopping:['קו {line} לא עוצר בתחנה {code} ({name}).','לפי הלוח, קו {line} לא עוצר בתחנה {code} ({name}).','קו {line} עובר ליד, אך לא עוצר בתחנה {code} ({name}).'],
  noLine:['קו {line} לא נמצא בלוח הזמנים בתאריך הזה.','לא מצאתי את קו {line} בתאריך הזה.','קו {line} לא פעל בתאריך הזה לפי הלוח.'],
  partyClose:['יאללה, לתלונה הבאה','סגור','תודה, סגור','חזרה'],
  freeHint:['למשל: אתמול ב-8 וחצי בבוקר קו 36 לא עצר בתחנה 22920','למשל: היום קו 5 איחר ב-20 דקות לתחנה 12345','למשל: קו 480 שיצא מהמסוף ב-14:10 לא הגיע לתחנה 21345','ספר במילים שלך מה קרה.'],
  emptyLog:['עדיין אין תלונות ביומן.','היומן ריק בינתיים.','אין פה עדיין תלונות.'],
  footer:['אין רכבת? לפחות יש טופס.','כל תלונה היא צעד קטן לשירות טוב יותר.','שמור על מספר הבקשה.','התחנה הבאה: שירות טוב יותר.','כל תלונה נספרת.','הטופס עונה תמיד.','נוסע מתלונן הוא נוסע שעוד מאמין.','בירוקרטיה? בשביל זה יש אותי.'],
};
const mc=(k,v={})=>{const a=MC[k];return a[Math.floor(Math.random()*a.length)].replace(/\{(\w+)\}/g,(_,x)=>v[x]??'');};
function shuffleCopy(){
  $('fill').textContent=mc('btnFill');$('check').textContent=mc('btnCheck');
  $('log').textContent=mc('btnLog');$('export').textContent=mc('btnExport');$('fab').title=mc('fab');
  $('footer').textContent=mc('footer');$('pclose').textContent=mc('partyClose');$('free').placeholder=mc('freeHint');}

/* ---------- מצב כהה ---------- */
function initTheme(){
  const host=root.host;
  const apply=t=>{host.setAttribute('data-theme',t);if($('darkToggle'))$('darkToggle').checked=(t==='dark');};
  let saved=GM_getValue('theme');
  if(!saved)saved=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
  apply(saved);
  $('darkToggle').onchange=()=>{const t=$('darkToggle').checked?'dark':'light';GM_setValue('theme',t);apply(t);};
}

/* ---------- הודעות ---------- */
function status(kind,msg,todo=[]){
  const s=$('status');s.className=kind;s.innerHTML='';
  const t=document.createElement('div');t.textContent=msg;s.append(t);
  if(kind==='info'&&/\.\.\.$/.test(msg)){const sp=document.createElement('span');sp.className='spin';t.prepend(sp);}
  if(todo.length){const box=document.createElement('div');box.className='todo';
    todo.forEach(x=>{const c=document.createElement('span');c.textContent='✎ '+x;box.append(c);});s.append(box);}
}

/* ============================================================
   3. תלונה
   ============================================================ */
const TYPES={
  'לא הגיע': {code:'3',text:'אי הגעה',        phrase:'האוטובוס לא הגיע.'},
  'לא עצר':  {code:'8',text:'אי עצירה בתחנה', phrase:'האוטובוס לא עצר בתחנה.'},
  'איחור':   {code:'2',text:'הקדמה/ איחור',   phrase:'האוטובוס איחר.'},
  'הקדמה':   {code:'2',text:'הקדמה/ איחור',   phrase:'האוטובוס הקדים.'},
  'עומס':    {code:'4',text:'עומס נוסעים',    phrase:'האוטובוס היה עמוס ולא ניתן היה לעלות.'},
};
let curType='לא הגיע', rides=[], mode=GM_getValue('mode','event'), style=GM_getValue('style','short'), edited=false, dateAck=false;
// האם האירוע מלפני יותר משלושה חודשים
function dateStale(v){v=v||($('date')&&$('date').value);if(!v)return false;const d=new Date(v+'T00:00:00');if(isNaN(d))return false;const c=new Date();c.setHours(0,0,0,0);c.setMonth(c.getMonth()-3);return d<c;}
function checkDate(){if(!root)return;const box=$('dateWarn');if(!box)return;
  if(!dateStale()||dateAck){box.replaceChildren();return;}
  const w=document.createElement('div');w.className='box';
  w.innerHTML='<div>⏳ האירוע מלפני יותר משלושה חודשים</div><p>משרד התחבורה בדרך כלל לא מטפל בתלונות על אירועים מלפני יותר משלושה חודשים. אפשר להגיש בכל זאת — ההחלטה שלך.</p>';
  const b=document.createElement('button');b.className='more';b.textContent='הבנתי, להגיש בכל זאת';
  b.onclick=()=>{dateAck=true;box.replaceChildren();};
  w.appendChild(b);box.replaceChildren(w);}
const ride=()=>rides[$('ride').value];
function initComplaint(){
  $('types').replaceChildren(...Object.keys(TYPES).map(k=>{const b=document.createElement('button');b.className='chip'+(k===curType?' on':'');b.textContent=k;
    b.onclick=()=>{curType=k;root.querySelectorAll('#types .chip').forEach(c=>c.classList.toggle('on',c===b));draft();};return b;}));
  const now=new Date();$('date').value=now.toLocaleDateString('en-CA');$('time').value=now.toTimeString().slice(0,5);
  root.querySelectorAll('#mode button').forEach(b=>b.onclick=()=>{setMode(b.dataset.m);clearRides();autoSchedule();});
  root.querySelectorAll('#style button').forEach(b=>b.onclick=()=>{style=b.dataset.s;GM_setValue('style',style);renderStyle();edited=false;draft();});
  for(const id of ['line','stopq','date','time'])$(id).onchange=()=>{clearRides();autoSchedule();};
  for(const id of ['line','stopq'])$(id).oninput=()=>{autoSchedule();autoValidate();};
  $('date').addEventListener('change',()=>{dateAck=false;checkDate();autoValidate();});
  checkDate();
  $('autoCheck').checked=GM_getValue('autoCheck',GM_getValue('autoSiri',true));
  $('autoCheck').onchange=()=>{GM_setValue('autoCheck',$('autoCheck').checked);if($('autoCheck').checked){autoSchedule();maybeSiri();}};
  $('autoNext').checked=GM_getValue('autoNext',true);
  $('autoNext').onchange=()=>GM_setValue('autoNext',$('autoNext').checked);
  $('autoConsent').checked=GM_getValue('autoConsent',true);
  $('autoConsent').onchange=()=>GM_setValue('autoConsent',$('autoConsent').checked);
  $('autoSubmit').checked=GM_getValue('autoSubmit',false);
  $('autoSubmit').onchange=()=>GM_setValue('autoSubmit',$('autoSubmit').checked);
  let ft;$('free').oninput=()=>{clearTimeout(ft);ft=setTimeout(applyFree,600);};
  $('evidence').checked=GM_getValue('evidence',false);
  $('evidence').onchange=()=>{GM_setValue('evidence',$('evidence').checked);
    if(edited){                                   // נוסח שנערך ידנית: מוסיפים או מורידים רק את שורת הראיה
      let t=$('text').value;if(lastEvidence)t=t.replace('\n'+lastEvidence,'');
      $('text').value=withEvidence(t);count();
    }else draft();};
  $('ride').onchange=()=>{rideInfo();draft();maybeSiri();};
  $('text').oninput=()=>{edited=true;$('edited').hidden=false;count();};
  $('redraft').onclick=e=>{e.preventDefault();edited=false;draft();};
  $('check').onclick=runEventCheck;$('fill').onclick=fillForm;
  $('log').onclick=saveLog;$('export').onclick=exportCSV;
  renderMode();renderStyle();draft();
}
function setMode(m){mode=m;GM_setValue('mode',mode);renderMode();}
function setType(k){curType=k;root.querySelectorAll('#types .chip').forEach(c=>c.classList.toggle('on',c.textContent===k));}
function renderMode(){root.querySelectorAll('#mode button').forEach(b=>b.classList.toggle('on',b.dataset.m===mode));
  $('timeLbl').firstChild.textContent=mode==='dep'?'שעת היציאה מתחנת המוצא':'שעת האירוע';}
function renderStyle(){root.querySelectorAll('#style button').forEach(b=>b.classList.toggle('on',b.dataset.s===style));}
function clearRides(){rides=[];$('ride').replaceChildren(new Option('— הזנה ידנית (בלי נסיעה מלוח הזמנים) —',''));rideInfo();draft();}

/* שעת האירוע שנכנסת לטופס: לפי שעת יציאה -> ההגעה המשוערת לתחנה */
function eventTime(){const r=ride();
  if(r)return mode==='dep'||!$('time').value?hhmm(r.arr):$('time').value;
  return $('time').value;}
function values(){const r=ride();
  return {type:curType,date:$('date').value.split('-').reverse().join('/'),time:eventTime(),
    operator:r?.op||'',line:$('line').value.trim(),stop:$('stopq').value.trim(),
    dep:r?hhmm(r.dep):(mode==='dep'?$('time').value:''),delay:(curType==='איחור'||curType==='הקדמה')?(freeInfo.delay||computedDelay(r)||0):0,text:$('text').value};}
function computedDelay(r){try{if(r?.siri?.at)return Math.abs(Math.round((r.siri.at-r.arr)/60000));}catch(e){}return 0;}
function rideInfo(){const box=$('rideInfo');if(!box)return;box.replaceChildren();
  const r=ride();
  if(!r){if(mode==='dep'&&$('time').value){const h=document.createElement('div');h.className='hint';h.textContent='בלי נסיעה מלוח הזמנים, שעת האירוע תהיה שעת היציאה שהזנת. מומלץ ללחוץ "בדיקת האירוע".';box.appendChild(h);}return;}
  const card=document.createElement('div');card.className='evbox';
  const atOrigin=r.stopName&&r.origin&&r.stopName.trim()===r.origin.trim();
  const row=(cls,tag,txt,muted)=>{const d=document.createElement('div');d.className='evrow';
    const a=document.createElement('span');a.className='evtag '+cls;a.textContent=tag;
    const b=document.createElement('span');if(muted)b.className='evmuted';b.textContent=txt;
    d.append(a,b);return d;};
  // מתוכנן — מלוח הזמנים
  card.appendChild(row('plan','מתוכנן',
    atOrigin?`יצא מ${r.origin} ב-${hhmm(r.dep)} (${r.op}, לכיוון ${r.dest})`
            :`יצא מ${r.origin} ב-${hhmm(r.dep)}, אמור להגיע לתחנה ב-${hhmm(r.arr)} (${r.op}, לכיוון ${r.dest})`));
  // בפועל — ממיקומי ה-GPS
  let rt,muted=false;
  if(r.checking)rt='בודק מול נתוני המיקום...';
  else if(r.siri?.vehicle)rt=`נצפה ${r.siri.far?'באזור התחנה':'ליד התחנה'} ב-${r.siri.near} · רכב ${r.siri.vehicle} (${r.siri.dist} מ')`;
  else if(r.siri?.none)rt='לא נצפה ליד התחנה בנתוני המיקום';
  else if(r.siri?.nodata)rt='אין נתוני מיקום לשעה זו';
  else{rt='טרם נבדק — לחץ "בדיקת האירוע"';muted=true;}
  card.appendChild(row('real','בפועל',rt,muted));
  const vd=verdict(r);
  if(vd){const v=document.createElement('div');v.className='evverdict '+vd.cls;v.textContent=vd.text;card.appendChild(v);}
  box.appendChild(card);}
/* משפט מסקנה: האם מה שנמצא בפועל תומך בסוג התלונה שנבחר */
function verdict(r){
  if(!r||r.checking)return null;const s=r.siri;if(!s)return null;
  if(curType==='לא הגיע'){
    if(s.none)return{cls:'ok',text:'✓ מתאים ל"לא הגיע": האוטובוס לא נצפה ליד התחנה.'};
    if(s.vehicle&&s.far)return{cls:'warn',text:`⚠ האוטובוס נצפה באזור ב-${s.near}, אבל לא ממש בתחנה (${s.dist} מ'). אולי מתאים יותר "לא עצר".`};
    if(s.vehicle)return{cls:'warn',text:`⚠ שים לב: האוטובוס כן נצפה ליד התחנה ב-${s.near} — ייתכן שכן הגיע.`};
    return null;}
  if(curType==='לא עצר'){
    if(s.vehicle&&s.far)return{cls:'ok',text:`✓ מתאים ל"לא עצר": האוטובוס נצפה באזור ב-${s.near}, במרחק ${s.dist} מ' מהתחנה.`};
    if(s.vehicle)return{cls:'ok',text:`✓ מתאים ל"לא עצר": האוטובוס נצפה חולף ליד התחנה ב-${s.near}.`};
    if(s.none)return{cls:'warn',text:'⚠ האוטובוס לא נצפה ליד התחנה בנתונים — קשה לבסס "לא עצר".'};
    return null;}
  if(curType==='איחור'||curType==='הקדמה'){
    if(!s.at)return null;const diff=Math.round((s.at-r.arr)/60000);
    if(diff>0)return{cls:diff>=2?'ok':'warn',text:`היה אמור ${hhmm(r.arr)}, בפועל ${s.near} — איחור של כ-${diff} דקות.`};
    if(diff<0)return{cls:-diff>=2?'ok':'warn',text:`היה אמור ${hhmm(r.arr)}, בפועל ${s.near} — הקדמה של כ-${-diff} דקות.`};
    return{cls:'warn',text:`היה אמור ${hhmm(r.arr)}, בפועל ${s.near} — בערך בזמן.`};}
  return null;}
function draft(){
  if(edited)return count();
  const r=ride(), v=values(), ph=TYPES[curType].phrase;
  if(style==='mine'){$('text').value=withEvidence(clean($('free').value.trim())||ph);$('edited').hidden=true;return count();}
  const late=timingPhrase(r)||ph;
  if(style==='short'){$('text').value=withEvidence(late);$('edited').hidden=true;return count();}
  let t=`בתאריך ${v.date}${v.time?` בשעה ${v.time}`:''}, קו ${v.line||'___'}${r?` של ${r.op} לכיוון ${r.dest}`:''}, תחנה ${v.stop||'___'}${r?.stopName?` (${r.stopName})`:''}: ${late}`;
  t=withEvidence(t,`\nאבקש לטפל בנושא.`)+`\nאבקש לטפל בנושא.`;
  $('text').value=t;$('edited').hidden=true;count();}
/* ראיית מיקום: משפט אחד, ורק כשהנתונים באמת תומכים בסוג התלונה */
let lastEvidence='';
function evidenceText(r){const s=r?.siri;if(!s||r.checking)return '';
  if(curType==='לא הגיע')return s.none?'לפי נתוני המיקום (Open Bus), הנסיעה לא נצפתה בסביבת התחנה.':'';
  if(!s.vehicle)return '';
  const diff=Math.round((s.at-r.arr)/60000);
  if((curType==='איחור'&&diff<=0)||(curType==='הקדמה'&&diff>=0))return '';
  return `לפי נתוני המיקום (Open Bus), רכב ${s.vehicle} נצפה ${s.far?'בסביבת':'ליד'} התחנה בשעה ${s.near}.`;}
function withEvidence(t,tail=''){lastEvidence='';const h=$('evHint');h.textContent='';
  if(!$('evidence').checked)return t;
  const r=ride(), e=evidenceText(r);
  if(!e){h.textContent=r?.checking?'בודק מיקום, הראיה תתווסף כשהבדיקה תסתיים.':r?.siri?'אין בנתוני המיקום ראיה שתומכת בתלונה הזו, ולכן לא צורף כלום.':'הראיה תתווסף אחרי בדיקת האירוע.';return t;}
  if((t+'\n'+e+tail).length>400){h.textContent='הנוסח ארוך מדי, אין מקום לראיה.';return t;}
  lastEvidence=e;return t+'\n'+e;}
/* איחור/הקדמה: שעה מתוכננת מול שעה בפועל */
function timingPhrase(r){
  if(curType!=='איחור'&&curType!=='הקדמה')return '';
  const early=curType==='הקדמה';
  if(!r)return freeInfo.delay?`האוטובוס ${early?'הקדים':'איחר'} בכ-${freeInfo.delay} דקות.`:'';
  const atOrigin=r.stopName&&r.origin&&r.stopName.trim()===r.origin.trim();
  const verb=atOrigin?'לצאת':'להגיע', did=atOrigin?'יצא':'הגיע';
  const plan=hhmm(r.arr);
  if(r.siri?.at){
    const diff=Math.round((r.siri.at-r.arr)/60000);
    if(early&&diff<0)return `האוטובוס היה אמור ${verb} בשעה ${plan}, ו${did} כבר בשעה ${r.siri.near} (הקדמה של כ-${-diff} דקות).`;
    if(!early&&diff>0)return `האוטובוס היה אמור ${verb} בשעה ${plan}, ו${did} רק בשעה ${r.siri.near} (איחור של כ-${diff} דקות).`;
  }
  if(freeInfo.delay)return `האוטובוס היה אמור ${verb} בשעה ${plan}, ו${early?'הקדים':'איחר'} בכ-${freeInfo.delay} דקות.`;
  return `האוטובוס היה אמור ${verb} בשעה ${plan} ו${early?'הקדים':'איחר'}.`;
}
function count(){const n=$('text').value.length;$('cnt').textContent=`${n}/400`;$('cnt').className=n>400?'bad':'';}


/* ============================================================
   מלל חופשי: הבנת התיאור לפי מילות מפתח ומספרים
   ============================================================ */
let freeInfo={};
const DAYS=['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];
const ymd=d=>d.toLocaleDateString('en-CA');
const NUMW={'אחת':1,'אחד':1,'שתיים':2,'שתים':2,'שניים':2,'שתי':2,'שלוש':3,'שלושה':3,'ארבע':4,'ארבעה':4,'חמש':5,'חמישה':5,'שש':6,'שישה':6,'שבע':7,'שבעה':7,'שמונה':8,'תשע':9,'תשעה':9,'עשר':10,'עשרה':10,'אחת עשרה':11,'אחת-עשרה':11,'שתים עשרה':12,'שתים-עשרה':12,'חמש עשרה':15,'עשרים':20,'עשרים וחמש':25,'שלושים':30,'ארבעים':40,'חמישים':50};
const NUMW_RE=Object.keys(NUMW).sort((a,b)=>b.length-a.length).join('|');
const MONTHS=['ינואר','פברואר','מרץ','מרס','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
const MONTH_MAP={'ינואר':0,'פברואר':1,'מרץ':2,'מרס':2,'אפריל':3,'מאי':4,'יוני':5,'יולי':6,'אוגוסט':7,'ספטמבר':8,'אוקטובר':9,'נובמבר':10,'דצמבר':11};
const MONTH_IDX=m=>MONTH_MAP[m]??-1;
function parseFree(txt){
  let t=' '+String(txt).replace(/[״"]/g,'"').replace(/[׳']/g,"'").replace(/[–—]/g,'-').replace(/\s+/g,' ')+' ';
  const out={}, now=new Date();
  const back=days=>ymd(new Date(now-days*864e5));
  let m;
  // ----- סוג אירוע (הסדר חשוב: הביטוי הספציפי קודם) -----
  const TYPE_WORDS=[
    ['איחור',/לא\s*(הגיע|בא|יצא)\s*בזמן|לא\s*בזמן|לא\s*עמד\s*בלוח\s*הזמנים/],
    ['לא עצר',/לא\s*(עצר|עוצר|עצרה|נעצר|פתח|פותח|הוריד|נתן\s*לרדת)|דילג|עבר\s*(על\s*פני|בלי\s*לעצור|ליד|את\s*התחנה)|חלף|טס\s*(על\s*פני|ליד)|המשיך\s*(לנסוע|בלי)|התעלם|(סימנתי|נופפתי|הרמתי\s*יד)|עקף\s*את\s*התחנה|לא\s*נכנס\s*לתחנה|ראה\s*אותי\s*ו/],
    ['עומס',/עמוס|מפוצץ|צפוף|דחוס|סרדינים|מלא\s*(לגמרי|עד\s*אפס|באנשים)|אוטובוס\s*מלא|(אין|לא\s*היה)\s*מקום|לא\s*(הצלחתי|יכולתי|הספקתי)\s*לעלות|לא\s*(נתן|הסכים)\s*(לי\s*)?לעלות|לא\s*העלה|סגר\s*(את\s*)?הדלת\s*בפני/],
    ['לא הגיע',/לא\s*(הגיע|הגיעה|בא|הופיע|היה|יצא|עבר\s*בכלל|מגיע)|בוטל|בוטלה|נעלם|אף\s*אוטובוס|שום\s*אוטובוס|לא\s*ראיתי\s*(אף\s*)?אוטובוס|ירד\s*מה(אפליקציה|מוביט)|חיכיתי\s*(סתם|לשווא|לחינם)/],
    ['הקדמה',/הקדים|הקדימה|מוקדם|לפני\s*הזמן|יצא\s*לפני|הגיע\s*לפני|הקדמה|ברח\s*לי/],
    ['איחור',new RegExp('איחר|איחרה|באיחור|מאחר|איחור|התעכב|עיכוב|הגיע\\s*(מאוחר|רק\\s*ב)|לקח\\s*לו|(חיכיתי|המתנתי|עמדתי)\\s*(\\d|כמעט|יותר|חצי|רבע|שעה|'+NUMW_RE+')')],
  ];
  for(const [k,re] of TYPE_WORDS)if(re.test(t)){out.type=k;break;}
  // ----- משך איחור/המתנה -----
  const td=t.replace(/לפני\s*(\d{1,3}|רבע|חצי)?\s*(דק\S*|שעה)/g,' ');
  if((m=td.match(/שעה\s*וחצי/)))out.delay=90;
  else if((m=td.match(/(\d{1,3})\s*(דק|ד'|דקות)/)))out.delay=+m[1];
  else if((m=td.match(new RegExp('('+NUMW_RE+')\\s*דק'))))out.delay=NUMW[m[1]];
  else if(/רבע\s*שעה/.test(td))out.delay=15;
  else if(/חצי\s*שעה/.test(td))out.delay=30;
  else if(/(חיכיתי|המתנתי|איחר|התעכב)\s*(כמעט\s*|יותר\s*מ)?שעה/.test(td))out.delay=60;
  // ----- תאריך -----
  if((m=t.match(/(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?/))){
    let y=m[3]?+m[3]:now.getFullYear();if(y<100)y+=2000;
    out.date=ymd(new Date(y,+m[2]-1,+m[1]));t=t.replace(m[0],' ');
  }else if((m=t.match(new RegExp('(\\d{1,2})\\s*(?:ב|ל)?('+MONTHS.join('|')+')')))){
    out.date=ymd(new Date(now.getFullYear(),MONTH_IDX(m[2]),+m[1]));t=t.replace(m[0],' ');
  }else if((m=t.match(/(?:ה|ב)-?(\d{1,2})\s*(?:ל|ב)חודש/))){
    out.date=ymd(new Date(now.getFullYear(),now.getMonth(),+m[1]));t=t.replace(m[0],' ');
  }else if(/שלשום/.test(t))out.date=back(2);
  else if(/אתמול|אמש/.test(t))out.date=back(1);
  else if((m=t.match(/לפני\s*(\d|יומיים|שלושה|ארבעה|חמישה)\s*(ימים)?/))&&!/דק|שעה/.test(m[0]+t.slice(t.indexOf(m[0])+m[0].length,t.indexOf(m[0])+m[0].length+6)))
    out.date=back({'יומיים':2,'שלושה':3,'ארבעה':4,'חמישה':5}[m[1]]||+m[1]);
  else if(/היום|הבוקר|הערב|הצהריים|עכשיו|הרגע|לפני\s*(רבע|חצי)?\s*שעה|לפני\s*\d+\s*דק/.test(t))out.date=ymd(now);
  else{const dm=t.match(/(?:ב?יום\s*)(ראשון|שני|שלישי|רביעי|חמישי|שישי|[אבגדהו]')/);
    if(dm){const map={"א'":0,"ב'":1,"ג'":2,"ד'":3,"ה'":4,"ו'":5};const di=dm[1] in map?map[dm[1]]:DAYS.indexOf(dm[1]);
      let b=(now.getDay()-di+7)%7;if(/שעבר/.test(t)&&b===0)b=7;
      out.date=back(b);}}
  // ----- קו ותחנה -----
  if((m=t.match(/(?:קו|אוטובוס|באוטובוס|קוו)\s*(?:מספר\s*|מס'?\s*)?(\d{1,3})(?!\d)/))||(m=t.match(/(?:^|\s)ה-?(\d{1,3})(?=\s)/))){out.line=m[1];t=t.replace(m[0],' ');}
  if((m=t.match(/(?:תחנה|תחנת|קוד\s*תחנה|מספר\s*תחנה)\s*(?:מספר\s*|מס'?\s*|קוד\s*)?(\d{3,6})/))||(m=t.match(/(?:^|\D)(\d{5})(?!\d)/))){out.stop=m[1];t=t.replace(m[1],' ');}
  if(!out.line&&(m=t.match(/(?:^|\s)(\d{1,3})(?=\s+(?:לא|איחר|הקדים|עבר|היה|של|שיצא|דילג|חלף))/)))out.line=m[1];
  // ----- שעה -----
  let h=null,mi=0,rel=false;
  const MIN={'וחצי':30,'ורבע':15,'ועשרה':10,'ועשרים':20,'וחמישה':5,'ועשרים וחמש':25,'ועשרים וחמישה':25,'וארבעים':40,'וחמישים':50};
  const MIN_RE='(ועשרים וחמישה|ועשרים וחמש|וחצי|ורבע|ועשרה|ועשרים|וחמישה|וארבעים|וחמישים)';
  if(/עכשיו|הרגע/.test(t)){h=now.getHours();mi=now.getMinutes();rel=true;}
  else if((m=t.match(/לפני\s*(\d{1,3}|רבע|חצי)\s*(דק|שעה)/))){const back=m[1]==='רבע'?15:m[1]==='חצי'?30:(/שעה/.test(m[2])?+m[1]*60:+m[1]);
    const d=new Date(now-back*60000);h=d.getHours();mi=d.getMinutes();rel=true;}
  else if((m=t.match(/(\d{1,2}):(\d{2})/))){h=+m[1];mi=+m[2];}
  else if((m=t.match(new RegExp('(רבע|עשרה|עשרים|חמישה)\\s*ל-?\\s*(\\d{1,2}|'+NUMW_RE+')')))){
    h=(/\d/.test(m[2])?+m[2]:NUMW[m[2]])-1;mi=60-{'רבע':15,'עשרה':10,'עשרים':20,'חמישה':5}[m[1]];}
  else if((m=t.match(new RegExp('(?:בשעה|ב-|ב)\\s*(\\d{1,2})(?!\\d)(?!\\s*דק)\\s*'+MIN_RE+'?')))){h=+m[1];mi=MIN[m[2]]||0;}
  else if((m=t.match(new RegExp('(?:בשעה\\s*|ב)('+NUMW_RE+')(?!\\s*דק)\\s*'+MIN_RE+'?(?=\\s|$)')))){h=NUMW[m[1]];mi=MIN[m[2]]||0;}
  if(h!==null&&rel){out.time=String(h).padStart(2,'0')+':'+String(mi).padStart(2,'0');}
  else if(h!==null){
    if(/בערב|אחה"צ|אחר\s*הצהר|אחרי\s*הצהר|בצהריים|הערב/.test(t)&&h<12)h+=12;
    else if(/בלילה|אמש/.test(t)&&h>=7&&h<12)h+=12;
    else if(!/בבוקר|הבוקר|בלילה/.test(t)&&h>=1&&h<=5&&!/:/.test(txt))h+=12;   // "ב-3" בלי הקשר = כנראה 15:00
    if(h>=0&&h<24)out.time=String(h).padStart(2,'0')+':'+String(mi).padStart(2,'0');
  }
  // ----- שעת יציאה או שעת אירוע -----
  if(out.time&&/יצא\s*מ|שיצא|שיוצא|יוצא\s*מ|יציאה|מהמוצא|מהמסוף|מתחנת\s*המוצא|מתחנה\s*ראשונה|של\s*(השעה\s*)?\d{1,2}:\d{2}|של\s*ה?-?\d{1,2}(\s|:)/.test(t)&&!/יצא\s*לפני/.test(t))out.mode='dep';
  else if(out.time)out.mode='event';
  return out;
}
function applyFree(){
  const txt=$('free').value.trim();if(!txt){$('parsed').textContent='';return;}
  const p=parseFree(txt);freeInfo=p;
  if(p.line)$('line').value=p.line;
  if(p.stop)$('stopq').value=p.stop;
  if(p.date){$('date').value=p.date;dateAck=false;checkDate();}
  if(p.time)$('time').value=p.time;
  if(p.mode)setMode(p.mode);
  if(p.type)setType(p.type);
  const got=[p.type,p.line&&'קו '+p.line,p.stop&&'תחנה '+p.stop,p.date&&p.date.split('-').reverse().join('/'),
    p.time&&(p.mode==='dep'?'יציאה ':'')+p.time,p.delay&&p.delay+' דק\''].filter(Boolean);
  const miss=[!p.type&&'מה קרה',!p.line&&'קו',!p.stop&&'מספר תחנה',!p.time&&'שעה'].filter(Boolean);
  $('parsed').innerHTML='';
  const a=document.createElement('div');a.className='ok';a.textContent=got.length?'✓ הבנתי: '+got.join(' · '):'';
  const b=document.createElement('div');b.className='bad';b.textContent=miss.length?'חסר: '+miss.join(', ')+' (אפשר להשלים בשדות למטה)':'';
  $('parsed').append(a,b);
  clearRides();draft();autoSchedule();autoValidate();
}

/* ============================================================
   בדיקת תחנה: האם קיימת והאם הקו עוצר בה, והצעת תחנות מהמסלול
   ============================================================ */
const lineCache=new Map();
let valTimer, valKey='';
function autoValidate(){clearTimeout(valTimer);valTimer=setTimeout(validateStop,800);}
async function lineStops(line,d){                 // כל התחנות בכל המסלולים של הקו בתאריך הזה (2 פניות)
  const k=line+'|'+d;if(lineCache.has(k))return lineCache.get(k);
  const rides=await api('gtfs_rides',{gtfs_route__route_short_name:line,gtfs_route__date_from:d,gtfs_route__date_to:d,limit:2000});
  const one=new Map();rides.forEach(r=>{if(!one.has(r.gtfs_route_id))one.set(r.gtfs_route_id,r);});
  if(!one.size){lineCache.set(k,null);return null;}
  const day=new Date(d+'T00:00:00Z');
  const rows=await api('gtfs_ride_stops',{gtfs_ride_ids:[...one.values()].map(r=>r.id).join(','),
    arrival_time_from:iso(new Date(day-864e5)),arrival_time_to:iso(new Date(+day+2*864e5)),limit:10000,order_by:'stop_sequence asc'});
  const routes=new Map();
  for(const x of rows){const id=x.gtfs_ride__gtfs_route_id;
    if(!routes.has(id))routes.set(id,{op:x.gtfs_route__agency_name,mkt:x.gtfs_route__route_mkt,dir:x.gtfs_route__route_direction,alt:x.gtfs_route__route_alternative,...ends(x.gtfs_route__route_long_name),stops:[]});
    routes.get(id).stops.push({code:String(x.gtfs_stop__code),name:x.gtfs_stop__name,city:x.gtfs_stop__city,lat:x.gtfs_stop__lat,lon:x.gtfs_stop__lon,seq:x.stop_sequence});}
  routes.forEach(r=>r.stops.sort((a,b)=>a.seq-b.seq));
  const res={routes:[...routes.values()],codes:new Set(rows.map(x=>String(x.gtfs_stop__code)))};
  lineCache.set(k,res);return res;
}
async function validateStop(){
  const line=$('line').value.trim(), code=$('stopq').value.trim(), d=$('date').value;
  const k=[line,code,d].join('|');
  if(!/^\d{1,3}$/.test(line)||!/^\d{3,6}$/.test(code)||!d){$('stopWarn').replaceChildren();valKey='';return;}
  if(k===valKey)return;valKey=k;
  try{
    const [st]=await api('gtfs_stops',{code,date_from:d,date_to:d,limit:1});
    const ls=await lineStops(line,d);
    if(k!==valKey)return;                         // המשתמש כבר שינה משהו
    if(!ls)return warnStop(mc('noLine',{line}),null,null);
    if(st&&ls.codes.has(code))return $('stopWarn').replaceChildren();   // הכול תקין
    if(!st)return warnStop(mc('noStop',{code}),null,ls);
    warnStop(mc('notStopping',{line,code,name:`${st.name}, ${st.city}`}),st,ls);
  }catch{/* Open Bus לא זמין - לא חוסמים */}
}
function stopButton(x,extra){const b=document.createElement('button');b.className='pick';
  b.innerHTML='<b></b><small></small>';b.querySelector('b').textContent=`${x.name} · ${x.code}`;
  b.querySelector('small').textContent=extra;
  b.onclick=()=>{$('stopq').value=x.code;$('stopWarn').replaceChildren();valKey=[$('line').value.trim(),x.code,$('date').value].join('|');
    clearRides();draft();autoSchedule();};
  return b;}
function warnStop(msg,st,ls){
  const box=document.createElement('div');box.className='box';
  const h=document.createElement('div');h.textContent='✗ '+msg;box.append(h);
  if(ls){
    if(st){                                       // התחנות של הקו הכי קרובות למה שהוזן
      const seen=new Map();
      ls.routes.forEach(r=>r.stops.forEach(x=>{const dist=meters(st,x);const o=seen.get(x.code);
        if(!o||dist<o.dist)seen.set(x.code,{...x,dist,op:r.op,dest:r.dest});}));
      const near=[...seen.values()].sort((a,b)=>a.dist-b.dist).slice(0,6);
      const p=document.createElement('p');p.textContent='התחנות של הקו הכי קרובות לתחנה שהוזנה:';box.append(p);
      near.forEach(x=>box.append(stopButton(x,`${x.city} · ${x.dist<1000?x.dist+' מ\'':(x.dist/1000).toFixed(1)+' ק"מ'} · ${x.op} לכיוון ${x.dest}`)));
    }
    const more=document.createElement('button');more.className='more';more.textContent='☰ בחירה מתוך כל המסלול';
    more.onclick=()=>routeChooser(box,ls);box.append(more);
  }
  $('stopWarn').replaceChildren(box);
}
function routeChooser(box,ls){
  [...box.querySelectorAll('.pick,p,.more')].forEach(e=>e.remove());
  const p=document.createElement('p');p.textContent='איזה מסלול?';box.append(p);
  ls.routes.forEach(r=>{const b=document.createElement('button');b.className='pick';
    b.innerHTML='<b></b><small></small>';b.querySelector('b').textContent=r.op;
    b.querySelector('small').textContent=`${r.origin} ← ${r.dest} · ${r.stops.length} תחנות`;
    b.onclick=()=>{[...box.querySelectorAll('.pick,p')].forEach(e=>e.remove());
      const q=document.createElement('p');q.textContent=`תחנות במסלול ל${r.dest}:`;box.append(q);
      r.stops.forEach(x=>box.append(stopButton(x,x.city)));};
    box.append(b);});
}

/* ---------- Open Bus ---------- */
const API='https://open-bus-stride-api.hasadna.org.il/';
const getJSON=url=>new Promise((ok,fail)=>GM_xmlhttpRequest({url,timeout:60000,
  onload:x=>{try{if(x.status!==200)throw 0;ok(JSON.parse(x.responseText));}catch{fail();}},onerror:fail,ontimeout:fail}));
const api=(path,params)=>getJSON(API+path+'/list?'+new URLSearchParams(params));
const iso=d=>d.toISOString().slice(0,19)+'+00:00';
const meters=(a,b)=>{const y=(a.lat-b.lat)*111200,x=(a.lon-b.lon)*111200*Math.cos(a.lat*Math.PI/180);return Math.round(Math.hypot(x,y));};
function israel(date,hm){const [h,m]=hm.split(':').map(Number);
  const guess=new Date(date+'T00:00:00Z').getTime()+(h*60+m)*60000;
  const part=new Intl.DateTimeFormat('en',{timeZone:'Asia/Jerusalem',timeZoneName:'shortOffset'}).formatToParts(guess).find(p=>p.type==='timeZoneName').value;
  return new Date(guess-Number(part.replace('GMT',''))*3600000);}
const hhmm=d=>d.toLocaleTimeString('he-IL',{timeZone:'Asia/Jerusalem',hour:'2-digit',minute:'2-digit'});
const ends=ln=>{const [o,d]=String(ln||'').split('<->');const c=x=>(x||'').replace(/-\d+#?$/,'').replace(/-[^-]*$/,'').trim();return {origin:c(o)||'המוצא',dest:c(d)||''};};

/* לוח זמנים: כל הנסיעות של הקו שעוברות בתחנה, עם שעת יציאה מהמוצא ושעת הגעה לתחנה */
let schedKey='', schedTimer;
function autoSchedule(){clearTimeout(schedTimer);schedTimer=setTimeout(()=>{
  if(!$('autoCheck')?.checked)return;
  const k=[$('line').value.trim(),$('stopq').value.trim(),$('date').value,$('time').value,mode].join('|');
  if(k===schedKey||!/^\d{1,3}$/.test($('line').value.trim())||!/^\d{4,6}$/.test($('stopq').value.trim())||!$('date').value||!$('time').value)return;
  schedKey=k;schedule();},700);}
async function schedule(fromManual){
  const line=$('line').value.trim(), stop=$('stopq').value.trim(), d=$('date').value, t=$('time').value;
  if(!line||!/^\d+$/.test(stop)||!d||!t)return status('err','צריך קו, מספר תחנה, תאריך ושעה');
  schedKey=[line,stop,d,t,mode].join('|');
  status('info',mc('schedLoad'));
  try{
    const c=israel(d,t);
    const from=mode==='dep'?c:new Date(c-90*60000), to=mode==='dep'?new Date(+c+4*3600000):new Date(+c+90*60000);
    const rows=await api('gtfs_ride_stops',{gtfs_stop__code:stop,gtfs_route__route_short_name:line,
      gtfs_route__date_from:d,gtfs_route__date_to:d,arrival_time_from:iso(from),arrival_time_to:iso(to),limit:300,order_by:'arrival_time asc'});
    rides=rows.map(x=>({dep:new Date(x.gtfs_ride__start_time),arr:new Date(x.arrival_time),op:x.gtfs_route__agency_name,
      mkt:x.gtfs_route__route_mkt,dir:x.gtfs_route__route_direction,alt:x.gtfs_route__route_alternative,
      lineRef:x.gtfs_route__line_ref,opRef:x.gtfs_route__operator_ref,stopName:x.gtfs_stop__name,
      lat:x.gtfs_stop__lat,lon:x.gtfs_stop__lon,...ends(x.gtfs_route__route_long_name)}));
    const key=r=>Math.abs((mode==='dep'?r.dep:r.arr)-c);
    rides.sort((a,b)=>key(a)-key(b));
    if(mode==='dep')rides=rides.filter(r=>key(r)<=30*60000);
    $('ride').replaceChildren(new Option('— הזנה ידנית (בלי נסיעה מלוח הזמנים) —',''),
      ...rides.map((r,i)=>new Option(`יציאה ${hhmm(r.dep)} → בתחנה ${hhmm(r.arr)} · ${r.op} · ל${r.dest}`,i)));
    if(rides.length)$('ride').value='0';
    rideInfo();draft();
    if(!rides.length)status('info',mc('noRides'));
    else{status('good',mode==='dep'?mc('depEta',{t:hhmm(rides[0].arr)}):mc('ridesFound',{n:rides.length}));if(!fromManual)maybeSiri();}
  }catch{status('err',mc('obDown'));}
}

/* מיקום בפועל: האם הנסיעה הנבחרת עברה ליד התחנה (נתוני SIRI) */
function maybeSiri(){const r=ride();if(r&&!r.siri&&!r.checking&&$('autoCheck')?.checked)siriCheck(true);}
/* בדיקת האירוע הידנית: מחפש בלוח הזמנים ואז בודק את המיקום בפועל של הנסיעה שנבחרה */
async function runEventCheck(){
  await schedule(true);
  const r=ride();if(!r)return;
  r.siri=null;r.checking=false;
  await siriCheck(false);
}
const NEAR_M=120;                                  // עד כאן "ליד התחנה"; מעבר לזה (עד 400 מ') "באזור"
async function siriCheck(quiet){
  const r=ride();
  if(!r)return status('err','קודם בוחרים נסיעה מלוח הזמנים');
  if(r.checking)return;r.checking=true;rideInfo();
  if(!quiet)status('info',mc('siriLoad'));
  try{
    const dLat=400/111200,dLon=dLat/Math.cos(r.lat*Math.PI/180);
    const pts=await api('siri_vehicle_locations',{recorded_at_time_from:iso(new Date(r.arr-30*60000)),recorded_at_time_to:iso(new Date(+r.arr+30*60000)),
      lat__greater_or_equal:r.lat-dLat,lat__lower_or_equal:r.lat+dLat,lon__greater_or_equal:r.lon-dLon,lon__lower_or_equal:r.lon+dLon,limit:10000});
    const mine=pts.filter(p=>p.siri_route__line_ref===r.lineRef&&p.siri_route__operator_ref===r.opRef&&
      p.siri_ride__scheduled_start_time&&Math.abs(new Date(p.siri_ride__scheduled_start_time)-r.dep)<60000);
    if(!pts.length)r.siri={nodata:true};
    else if(!mine.length)r.siri={none:true};
    else{const best=mine.map(p=>({p,dist:meters(r,p)})).sort((a,b)=>a.dist-b.dist)[0];
      const at=new Date(best.p.recorded_at_time);r.siri={vehicle:best.p.siri_ride__vehicle_ref,near:hhmm(at),at,dist:best.dist,far:best.dist>NEAR_M};}
    r.checking=false;rideInfo();draft();
    if(!quiet)status(r.siri.vehicle?'good':'info',r.siri.vehicle?(r.siri.far?`הרכב נצפה באזור התחנה ב-${r.siri.near}, במרחק ${r.siri.dist} מ'.`:mc('siriFound',{t:r.siri.near})):r.siri.none?mc('siriNone'):mc('siriNoData'));
  }catch{r.checking=false;rideInfo();draft();if(!quiet)status('err',mc('obDown'));}
}

/* ============================================================
   4. פרופילים
   ============================================================ */
const FIELDS=['firstName','lastName','idnum','phone','email','city'];
let profiles=[], cur={}, curIdx=-1;
function validID(id){id=String(id||'').trim();if(!/^\d{5,9}$/.test(id))return false;id=id.padStart(9,'0');
  let s=0;for(let i=0;i<9;i++){let d=+id[i]*((i%2)+1);s+=d>9?d-9:d;}return s%10===0;}
function cityCode(name){name=String(name||'').trim();const c=CITIES.find(x=>x[1]===name);return c?c[0]:'';}
function fillCityList(){if(!root)return;$('cities').replaceChildren(...CITIES.map(c=>new Option(c[1])));checkCity();}
function checkCity(){if(!root)return;const n=$('city').value.trim();
  $('cityok').textContent=!n?'':!CITIES.length?'רשימת היישובים תיטען אוטומטית בפתיחה הבאה של הטופס':cityCode(n)?'✓ יישוב מזוהה':'✗ בחר יישוב מהרשימה';
  $('cityok').className='hint '+(cityCode(n)?'ok':n&&CITIES.length?'bad':'');}
function initProfiles(){
  profiles=GM_getValue('profiles',[]);
  const old=GM_getValue('me');                       // המרה מגרסאות קודמות
  if(old&&!profiles.length){const [f,...l]=(old.name||'').trim().split(/\s+/);
    profiles=[{firstName:old.firstName||f||'',lastName:old.lastName||l.join(' '),idnum:old.idnum||'',phone:old.phone||'',email:old.email||'',city:old.city||'',gender:''}];
    GM_setValue('profiles',profiles);GM_deleteValue('me');}
  curIdx=Math.min(GM_getValue('active',0),profiles.length-1);
  cur=curIdx>=0?{...profiles[curIdx]}:{};
  renderProfiles();
  FIELDS.forEach(k=>$(k).oninput=()=>{cur[k]=$(k).value.trim();validate();});
  $('city').onchange=()=>{checkCity();if(store()?.personalDetails)applyPersonal();refreshTodo();};
  root.querySelectorAll('#gender button').forEach(b=>b.onclick=()=>{cur.gender=b.dataset.g;renderGender();if(store()?.personalDetails)applyPersonal();refreshTodo();});
  $('prof').onchange=()=>{curIdx=+$('prof').value;cur={...profiles[curIdx]};GM_setValue('active',curIdx);renderProfiles();};
  $('newProf').onclick=()=>{curIdx=-1;cur={};renderProfiles();$('firstName').focus();};
  $('saveProf').onclick=()=>{
    if(!$('remember').checked){status('good','הפרטים בשימוש לפנייה הזו בלבד, ולא נשמרו במחשב.');return;}
    if(curIdx>=0)profiles[curIdx]={...cur};else{profiles.push({...cur});curIdx=profiles.length-1;}
    GM_setValue('profiles',profiles);GM_setValue('active',curIdx);renderProfiles();status('good','הפרופיל נשמר');};
  $('delProf').onclick=()=>{
    if(curIdx<0){cur={};renderProfiles();return;}
    if(!confirm(`למחוק את הפרופיל של ${profName(profiles[curIdx])}?`))return;
    profiles.splice(curIdx,1);GM_setValue('profiles',profiles);curIdx=profiles.length?0:-1;GM_setValue('active',Math.max(curIdx,0));
    cur=curIdx>=0?{...profiles[curIdx]}:{};renderProfiles();status('good','הפרופיל נמחק');};
}
function refreshTodo(){const box=$('status').querySelector('.todo');if(!box)return;
  box.querySelectorAll('span').forEach(sp=>{if((/יישוב/.test(sp.textContent)&&cityCode(cur.city))||(/מגדר/.test(sp.textContent)&&cur.gender))sp.remove();});
  if(!box.children.length)box.remove();}
const profName=p=>`${p.firstName||''} ${p.lastName||''}`.trim()||'ללא שם';
function renderProfiles(){
  $('prof').replaceChildren(...profiles.map((p,i)=>new Option(profName(p),i)),...(curIdx<0?[new Option('פרופיל חדש (לא שמור)',-1)]:[]));
  $('prof').value=String(curIdx);
  FIELDS.forEach(k=>$(k).value=cur[k]||'');
  $('remember').checked=curIdx>=0||!profiles.length;
  $('who').textContent=curIdx>=0||cur.firstName?'פונה: '+profName(cur):'מילוי אוטומטי של הטופס';
  renderGender();validate();
}
function renderGender(){root.querySelectorAll('#gender button').forEach(b=>b.classList.toggle('on',b.dataset.g===cur.gender));}
function validate(){const id=cur.idnum;
  $('idok').textContent=!id?'':validID(id)?'✓ תעודת זהות תקינה':'✗ ספרת ביקורת לא תקינה';
  $('idok').className='hint '+(id?(validID(id)?'ok':'bad'):'');checkCity();}

/* ============================================================
   5. מילוי הטופס
   ============================================================ */
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(fn,timeout=15000,step=200){const t0=Date.now();
  while(Date.now()-t0<timeout){try{const v=fn();if(v)return v;}catch{}await wait(step);}return null;}
const step=()=>+(new URLSearchParams(location.search).get('gbxid')||0);
const store=()=>W.store;
// כל רשימה בטופס היא אובייקט פנימי שמחובר לשירותי האתר - משנים רק את הערכים שלו, לא מחליפים אותו
const setOpt=(e,code,text)=>{e.dataCode=String(code);e.dataText=text;};
const clickButton=txt=>{const b=[...document.querySelectorAll('button')].find(b=>b.innerText.includes(txt));if(b)b.click();return !!b;};
const closeTour=()=>clickButton('לא תודה');
const clean=t=>String(t).replace(/[&<>]/g,' ').slice(0,400);
const lineLabel=o=>`${o.operatorName||''} · ${o.originStationName||''} ← ${o.targetStationName||''}`;

let filling=false;
async function fillForm(){
  if(filling)return;filling=true;const todo=[];$('picker').replaceChildren();
  const tour=setInterval(closeTour,1000);
  try{
    if(statusMode||(step()===0&&store()?.serviceLogin?.isStoreLoaded&&!document.querySelector('input[name^="requestedOption_"]')))
      throw new Error('הטופס פתוח על בירור מצב פנייה. רענן את הדף כדי להגיש פנייה חדשה');
    const r=ride();
    if($('evidence').checked&&r?.checking){status('info','מחכה לבדיקת המיקום...');await waitFor(()=>!r.checking,15000);}
    const v=values();
    if(!v.line||!v.date||!v.time)throw new Error('חסרים קו, תאריך או שעה');
    if(v.text.length>400)throw new Error('תוכן הפנייה ארוך מ-400 תווים');
    if(cur.idnum&&!validID(cur.idnum))throw new Error('תעודת הזהות בפרופיל לא תקינה');
    const s=await waitFor(()=>store()?.serviceLogin?.isStoreLoaded&&store());
    if(!s)throw new Error('הטופס עוד לא נטען');

    if(step()===0){
      status('info',mc('fillStart'));
      const radio=document.querySelector('input[name^="requestedOption_"][value="1"]');
      if(radio&&!radio.checked)radio.click();await wait(600);
      setOpt(s.serviceLogin.transportMeans,1,'אוטובוס');await wait(1300);
      setOpt(s.serviceLogin.requestSubjectTran,1,'זמנים ואי עצירה');await wait(1300);
      const t=TYPES[curType];setOpt(s.serviceLogin.requestComplaintAppealTran,t.code,t.text);await wait(700);
      clickButton('למילוי הטופס');
      if(!await waitFor(()=>step()>=1,10000))throw new Error('הטופס לא עבר לשלב פרטי הפנייה');
      await wait(1200);
    }

    const rd=s.requestDetails;
    status('info',mc('fillEvent'));
    rd.eventDate=v.date;rd.eventHour2=v.time;rd.referenceDetails=clean(v.text);
    if(r?.siri?.vehicle&&/^\d{5,8}$/.test(r.siri.vehicle))rd.busNumber=String(r.siri.vehicle);
    await wait(300);

    status('info',mc('fillLine'));
    rd.lineNumber1='';await wait(250);
    const before=rd.optionsLinesList1;rd.lineNumber1=Number(v.line);
    const lines=await waitFor(()=>rd.optionsLinesList1!==before&&rd.optionsLinesList1?.length&&rd.optionsLinesList1,20000,250);
    const stopCode=Number(v.stop)||0;
    if(!lines){todo.push('רשימת קווים','תחנת האירוע');}
    else{
      // בחירה מיידית: מק"ט + כיוון + חלופה מ-Open Bus זהים למשרד התחבורה
      const h=r, eq=(a,b)=>String(a)===String(b);
      const chosen=h?.mkt&&(lines.find(o=>eq(o.officeLineId,h.mkt)&&eq(o.direction,h.dir)&&eq(o.lineAlternative,h.alt))
                          ||lines.find(o=>eq(o.officeLineId,h.mkt)&&eq(o.direction,h.dir)));
      if(chosen){const ok=await pickLine(chosen,stopCode);if(!ok)todo.push('תחנת האירוע');}
      else if(stopCode&&await autoLine(lines,stopCode,v.line,$('date').value)){/* זוהה לפי מספר התחנה */}
      else{showPicker(lines,stopCode,r?.op);todo.push('בחירת קו (ברשימה למעלה)');}
    }

    applyPersonal(todo);watchSteps();
    lastComplaint=values();
    // מעבר אוטומטי לשלב הפרטים האישיים (לא שולח, עוצר לפני "שליחה")
    if(GM_getValue('autoNext',true)&&step()===1&&!todo.some(t=>/קו|תחנה|רשימת/.test(t))){
      await wait(500);clickButton('לשלב הבא');
      if(await waitFor(()=>step()>=2,8000)){await wait(1000);closeTour();applyPersonal([]);}
    }
    if(GM_getValue('autoSubmit',false)&&step()>=2&&!todo.length){
      if(dateStale()&&!dateAck){
        status('info','האירוע מלפני יותר משלושה חודשים — המשרד כנראה לא יטפל בו. הטופס מוכן; בדוק ולחץ "שליחה" בעצמך אם תרצה להגיש בכל זאת.');return;
      }
      await wait(600);closeTour();
      if(clickButton('שליחה')){status('good','שולח את הטופס... אם יקפוץ קוד, תזין אותו.');return;}
    }
    status(todo.length?'info':'good',
      (todo.length?mc('filledTodo'):mc('filledOk'))+mc('nextSteps'),todo);
  }catch(e){status('err','המילוי נעצר: '+e.message);log(e);}
  finally{filling=false;setTimeout(()=>clearInterval(tour),15000);}
}

/* זיהוי המסלול לפי מספר התחנה: אילו מסלולים של הקו עוצרים בה (Open Bus),
   ואם אין נתונים - בדיקה ישירה מול רשימות התחנות של הטופס */
async function autoLine(lines,stopCode,line,date){
  const eq=(a,b)=>String(a)===String(b), tried=new Set(), end=Date.now()+30000;   // 30 שניות לכל היותר, ואז בחירה מרשימה
  const left=()=>Math.min(12000,end-Date.now());
  const giveUp=()=>{setOpt(store().requestDetails.linesList1,'','');return false;};
  status('info','מזהה את המסלול לפי מספר התחנה...');
  try{
    const ls=await Promise.race([lineStops(line,date),wait(15000)]);   // לא נתקעים על Open Bus איטי
    if(ls){
      const cands=ls.routes.filter(r=>r.stops.some(x=>x.code===String(stopCode)));
      for(const r of cands){
        const o=lines.find(o=>eq(o.officeLineId,r.mkt)&&eq(o.direction,r.dir)&&eq(o.lineAlternative,r.alt))
             ||lines.find(o=>eq(o.officeLineId,r.mkt)&&eq(o.direction,r.dir));
        if(!o||tried.has(o))continue;tried.add(o);
        const ok=await pickLine(o,stopCode,left());if(ok)return true;
        if(ok===null)return giveUp();
      }
    }
  }catch(e){log('autoLine/OpenBus',e);}
  status('info','בודק את המסלולים אחד אחד מול הטופס...');
  for(const o of lines){if(tried.has(o))continue;tried.add(o);
    if(tried.size>20||left()<=0)break;
    const ok=await pickLine(o,stopCode,left());if(ok)return true;
    if(ok===null)break;}
  return giveUp();
}
/* מחזיר true = נבחר, false = התחנה לא במסלול, null = השרת לא ענה בזמן */
async function pickLine(o,stopCode,maxMs=12000){
  const rd=store().requestDetails, prev=rd.optionsStationEvent;
  setOpt(rd.linesList1,o.dataCode,o.dataText);log('קו:',o.dataText);
  if(!stopCode)return false;
  const st=await waitFor(()=>rd.optionsStationEvent!==prev&&rd.optionsStationEvent?.length&&rd.optionsStationEvent,Math.max(maxMs,1000),250);
  if(!st)return null;
  const hit=st.find(x=>Number(x.stationId??x.dataCode)===stopCode);
  if(hit){setOpt(rd.stationEvent,hit.dataCode,hit.dataText);log('תחנה:',hit.dataText);return true;}
  return false;
}
function showPicker(lines,stopCode,operator){
  const box=$('picker');box.replaceChildren();
  const card=document.createElement('div');card.className='card';
  const h=document.createElement('h3');h.textContent='באיזה קו מדובר? לחיצה אחת בוחרת קו ותחנה';card.append(h);
  let list=operator?lines.filter(o=>o.operatorName&&(operator.includes(o.operatorName)||o.operatorName.includes(operator))):[];
  if(!list.length)list=lines;
  list.forEach(o=>{const b=document.createElement('button');b.className='pick';
    b.innerHTML=`<b></b><small></small>`;b.querySelector('b').textContent=o.operatorName||o.dataText;
    b.querySelector('small').textContent=`${o.originStationName||''} ← ${o.targetStationName||''}`;
    b.onclick=async()=>{status('info',mc('pickLine'));const ok=await pickLine(o,stopCode);box.replaceChildren();
      status(ok?'good':'info',ok?'הקו והתחנה נבחרו':'הקו נבחר. התחנה לא נמצאה במסלול, צריך לבחור אותה ידנית בטופס',ok?[]:['תחנת האירוע']);};
    card.append(b);});
  box.append(card);
}

function applyPersonal(todo=[]){
  const pd=store()?.personalDetails;if(!pd)return;
  const set=(k,val)=>{if(val&&!pd[k])pd[k]=val;};
  set('clientName',cur.firstName);set('clientLastName',cur.lastName);
  if(cur.idnum&&validID(cur.idnum))set('clientID',cur.idnum.padStart(9,'0'));
  set('clientEmail',cur.email);set('clientValidationEmail',cur.email);
  if(cur.phone&&pd.clientPhone&&!pd.clientPhone.value){const digits=cur.phone.replace(/\D/g,'');pd.clientPhone.value=digits;reuseVerification(pd.clientPhone,digits);}
  if(cur.gender&&pd.clientGender&&!pd.clientGender.dataCode)setOpt(pd.clientGender,cur.gender,cur.gender==='1'?'זכר':'נקבה');
  const cc=cityCode(cur.city);
  if(cc&&pd.clientCity&&!pd.clientCity.dataCode)setOpt(pd.clientCity,cc,cur.city.trim());
  if(GM_getValue('autoConsent',true)){
    if('clientContact2'in pd&&!pd.clientContact2)pd.clientContact2=true;   // הסכמה לרישום (חובה)
    if('clientContact'in pd&&!pd.clientContact)pd.clientContact=true;      // הסכמה לדיוור
  }
  if(!cur.gender)todo.push('מגדר');
  if(!cc)todo.push('יישוב מגורים');
}
let watching=false;
function watchSteps(){if(watching)return;watching=true;let last=step();
  setInterval(()=>{captureVerification();if(step()!==last){last=step();setTimeout(()=>{closeTour();applyPersonal();},1200);}},500);}

/* שימוש חוזר באימות הטלפון: שומרים מזהה אימות אמיתי שהמשתמש הנפיק,
   ומנסים אותו בתלונה הבאה. השרת מחליט אם הוא עדיין בתוקף. */
const VERIFY_MAX_AGE=730*24*3600*1000;   // שנתיים (השרת מחליט אם עדיין בתוקף; אם לא, נופלים חזרה לקוד). verifyLog לומד את החלון האמיתי
try{unsafeWindow.__tlunaVerify=()=>{const v=GM_getValue('verify');return v?{phone3:String(v.phone).slice(-3),ageMin:Math.round((Date.now()-v.at)/60000),expired:Date.now()-v.at>VERIFY_MAX_AGE}:null;};}catch(e){}
try{unsafeWindow.__tlunaVerifyLog=()=>GM_getValue('verifyLog',[]);}catch(e){}
let injectedVid=null,injectedAgeH=null,freshVerify=false;
function captureVerification(){
  const ph=store()?.personalDetails?.clientPhone;if(!ph)return;
  const digits=String(ph.value||'').replace(/\D/g,'');
  if(digits&&ph.verificationId&&/^[0-9a-f-]{36}$/.test(ph.verificationId)){
    if(injectedVid&&ph.verificationId!==injectedVid)freshVerify=true;   // הונפק מזהה חדש => נדרש קוד
    const cur=GM_getValue('verify');
    if(!cur||cur.vid!==ph.verificationId)GM_setValue('verify',{phone:digits,vid:ph.verificationId,at:Date.now()});
  }
}
function reuseVerification(ph,digits){
  const v=GM_getValue('verify');
  if(!v||v.phone!==digits||Date.now()-v.at>VERIFY_MAX_AGE)return false;
  try{ if('setVerificationId'in ph)ph.setVerificationId(v.vid);else ph.verificationId=v.vid;
       if('setNoVerified'in ph)ph.setNoVerified(false);else ph.noVerified=false;
       injectedVid=v.vid;injectedAgeH=Math.round((Date.now()-v.at)/36e5*10)/10;freshVerify=false;
       log('ניסיון שימוש חוזר באימות טלפון בן',injectedAgeH,'שעות');return true;
  }catch(e){log('reuseVerification',e);return false;}
}

/* ============================================================
   6. יומן
   ============================================================ */
let jfilter='all';
function renderStats(log){
  const box=$('stats');if(!box)return;box.replaceChildren();
  if(log.length<2)return;                       // סטטיסטיקה רק כשיש על מה
  const count=log.length;
  const byLine={},byType={},byMonth={};let waited=0;
  for(const x of log){
    if(x.line)byLine[x.line]=(byLine[x.line]||0)+1;
    if(x.type)byType[x.type]=(byType[x.type]||0)+1;
    waited+=Number(x.delay)||0;
    const mm=(x.date||'').split('/').slice(1).join('/');if(mm)byMonth[mm]=(byMonth[mm]||0)+1;
  }
  const top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1])[0];
  const topLine=top(byLine), topType=top(byType);
  const grid=document.createElement('div');grid.className='stats';
  const tile=(n,l,wide)=>{const d=document.createElement('div');d.className='stat'+(wide?' wide':'');
    d.innerHTML='<div class="n"></div><div class="l"></div>';d.querySelector('.n').textContent=n;d.querySelector('.l').textContent=l;return d;};
  grid.append(tile(count,'תלונות בסך הכול'));
  if(topLine)grid.append(tile('קו '+topLine[0],`המוביל בתלונות (${topLine[1]})`));
  if(waited>0){const hrs=Math.floor(waited/60);grid.append(tile(hrs?`${hrs} שע'`:`${waited} דק'`,'זמן איחור מתועד'));}
  if(topType)grid.append(tile(topType[0],`הכי שכיח (${topType[1]})`));
  box.append(grid);
  // בר לפי חודש (עד 6 אחרונים)
  const months=Object.entries(byMonth).sort((a,b)=>{const p=x=>x.split('/').reverse().join('');return p(a[0])<p(b[0])?-1:1;}).slice(-6);
  if(months.length>=2){
    const max=Math.max(...months.map(m=>m[1]));
    const wrap=document.createElement('div');wrap.className='card';wrap.style.padding='12px';
    const h=document.createElement('h3');h.textContent='תלונות לפי חודש';wrap.append(h);
    const bars=document.createElement('div');bars.className='bars';
    months.forEach(([m,n])=>{const c=document.createElement('div');c.style.flex='1';
      const b=document.createElement('div');b.className='b';b.style.height=Math.round(n/max*40+3)+'px';b.title=`${m}: ${n}`;
      const bl=document.createElement('div');bl.className='bl';bl.textContent=m;
      c.append(b,bl);bars.append(c);});
    wrap.append(bars);box.append(wrap);
  }
}
function journal(){const log=GM_getValue('log',[]);
  renderStats(log);
  const j=$('journal');j.replaceChildren();
  root.querySelectorAll('#jfilter button').forEach(b=>{b.classList.toggle('on',b.dataset.f===jfilter);
    b.onclick=()=>{jfilter=b.dataset.f;journal();};});
  const stars=log.filter(x=>x.star).length;
  root.querySelector('#jfilter [data-f=star]').textContent=`⭐ במעקב${stars?` (${stars})`:''}`;
  if(!log.length){j.textContent=mc('emptyLog');return;}
  let list=log.map((x,i)=>({x,i})).reverse();
  if(jfilter==='star')list=list.filter(o=>o.x.star);
  list.sort((a,b)=>(b.x.star?1:0)-(a.x.star?1:0));     // במעקב למעלה
  if(!list.length){j.textContent='אין פניות במעקב. סמן פנייה בכוכב כדי לעקוב אחריה.';return;}
  list.forEach(({x,i})=>{
    const e=document.createElement('div');e.className='entry'+(x.star?' star':'');
    const body=document.createElement('div');body.className='body';
    body.append(`קו ${x.line} · תחנה ${x.stop} · ${x.type}`);
    const sm=document.createElement('small');sm.textContent=`${x.date} ${x.time}${x.ref?' · בקשה '+x.ref:''}`;
    body.append(document.createElement('br'),sm);
    const acts=document.createElement('div');acts.className='acts';
    const st=document.createElement('button');st.textContent=x.star?'⭐':'☆';st.title=x.star?'הסר ממעקב':'סמן למעקב';st.className=x.star?'on':'';
    st.onclick=()=>{const l=GM_getValue('log',[]);l[i].star=!l[i].star;GM_setValue('log',l);journal();};
    const del=document.createElement('button');del.textContent='🗑';del.title='מחק מהיומן';
    del.onclick=()=>{if(body.querySelector('.ask'))return;
      const ask=document.createElement('div');ask.className='ask';ask.append('למחוק את הפנייה מהיומן? ');
      const y=document.createElement('button');y.textContent='כן, למחוק';
      const n=document.createElement('button');n.textContent='ביטול';
      y.onclick=()=>{const l=GM_getValue('log',[]);l.splice(i,1);GM_setValue('log',l);journal();status('good','נמחק מהיומן');};
      n.onclick=()=>ask.remove();ask.append(y,n);body.append(ask);};
    const dup=document.createElement('button');dup.textContent='⧉';dup.title='פנייה חדשה כמו זו';dup.onclick=()=>duplicate(x);
    const chk=document.createElement('button');chk.textContent='📬';chk.title='בדיקת מצב הפנייה';
    chk.onclick=()=>{const open=body.querySelector('.trk');if(open)return open.remove();
      const t=document.createElement('div');t.className='trk';
      const inp=document.createElement('input');inp.placeholder='מזהה פנייה מהמייל או מהמסרון';inp.maxLength=25;inp.value=x.track||'';
      const go=document.createElement('button');go.className='btn soft';go.textContent='בדיקה';
      go.onclick=()=>{const id=inp.value.trim();if(!id)return status('err','צריך את מזהה הפנייה שהגיע ממשרד התחבורה. בלי מזהה אפשר לבדוק את כל הפניות יחד.');
        const l=GM_getValue('log',[]);if(l[i]){l[i].track=id;GM_setValue('log',l);}
        checkStatus(id);};
      t.append(inp,go);body.append(t);inp.focus();};
    if(x.status){const s=document.createElement('small');s.style.display='block';s.textContent=`📬 ${x.status}${x.statusAt?` (נבדק ${new Date(x.statusAt).toLocaleDateString('he-IL')})`:''}`;body.append(s);}
    acts.append(dup,chk,st,del);e.append(body,acts);j.append(e);});}
/* פנייה חדשה עם אותם קו, תחנה וסוג. התאריך היום, ואת השעה ממלאים */
function duplicate(x){
  $('free').value='';$('parsed').textContent='';freeInfo={};edited=false;dateAck=false;
  $('line').value=x.line||'';$('stopq').value=x.stop||'';
  $('date').value=ymd(new Date());$('time').value='';
  setMode('event');if(TYPES[x.type])setType(x.type);
  clearRides();checkDate();autoValidate();showPage('p1');
  status('info','הקו, התחנה וסוג האירוע הועתקו. נשאר למלא תאריך ושעה.');$('time').focus();
}

/* ============================================================
   7. בירור מצב פנייה, דרך המסלול הרשמי בטופס עצמו
   ============================================================ */
let statusMode=false;
const statusRows=()=>[...(store()?.statusExistingContact?.contactTableList?.array||[])]
  .map(x=>({id:String(x.tableContactID||'').trim(),date:String(x.referralDate||'').trim(),text:String(x.tableContactText||'').trim()})).filter(x=>x.id||x.text);
function initStatus(){
  $('statusAll').onclick=()=>checkStatus('');
  const p=GM_getValue('pendingStatus');if(!p)return;      // המשך אחרי טעינה מחדש של הטופס
  GM_deleteValue('pendingStatus');
  if(Date.now()-p.at<120000){showPage('p3');checkStatus(p.track||'',true);}
}
async function checkStatus(track,resumed){
  if(filling)return;
  const phone=(cur.phone||'').replace(/\D/g,'');
  if(!track&&(!validID(cur.idnum)||!phone)){showPage('p2');return status('err','לבדיקת כל הפניות צריך תעודת זהות תקינה וטלפון בפרופיל');}
  const opening=()=>step()===0&&store()?.serviceLogin?.isStoreLoaded&&document.querySelector('input[name^="requestedOption_"][value="3"]');
  if(!resumed&&!opening()){                               // הטופס כבר באמצע משהו: פותחים אותו מחדש
    if(!statusMode&&step()>0&&!isSuccessPage()&&!confirm('הבדיקה תפתח את הטופס מחדש, ומה שמולא בו ולא נשלח יימחק. להמשיך?'))return;
    GM_setValue('pendingStatus',{track,at:Date.now()});location.href=location.pathname+'?gbxid=0';return;
  }
  filling=true;$('statusRes').replaceChildren();
  const tour=setInterval(closeTour,1000);
  try{
    status('info','פותח את מסך בירור הפניות...');
    const radio=await waitFor(opening,30000);if(!radio)throw new Error('הטופס לא נטען');
    statusMode=true;
    await wait(800);radio.click();await wait(1200);clickButton('למילוי הטופס');
    const sel='input[name^="desiredOption_"][value="'+(track?2:1)+'"]';
    const opt=await waitFor(()=>document.querySelector(sel),12000);if(!opt)throw new Error('מסך הבירור לא נפתח');
    await wait(500);opt.click();await wait(1200);
    const s=store().statusExistingContact;
    if(track)s.contactID=track;
    else{s.statusExistingContactClientID=cur.idnum.trim().padStart(9,'0');s.statusExistingContactClientPhone.value=phone;}
    status('info','שואל את משרד התחבורה. אם הטופס מבקש קוד, הזן אותו...');
    await wait(800);
    const done=await waitFor(()=>statusRows().length||s.isNoContactsFoundAlertVisible,180000,500);
    if(!done)throw new Error('לא התקבלה תשובה. אפשר להמשיך ישירות בטופס');
    const rows=statusRows();
    if(!rows.length){status('info',track?`לא נמצאה פנייה עם המזהה ${track}. שים לב: זה המזהה שהגיע במייל או במסרון, לא מספר הבקשה.`:'משרד התחבורה לא מצא פניות על תעודת הזהות והטלפון האלה.');return;}
    const l=GM_getValue('log',[]);let hit=false;
    for(const e of l){const r=e.track&&rows.find(r=>r.id===e.track);if(r){e.status=r.text;e.statusAt=new Date().toISOString();hit=true;}}
    if(hit){GM_setValue('log',l);journal();}
    rows.forEach(r=>{const d=document.createElement('div');d.className='res';d.textContent=r.text||'(בלי פירוט)';
      const sm=document.createElement('small');sm.textContent=[r.id&&'מזהה '+r.id,r.date].filter(Boolean).join(' · ');d.prepend(sm);$('statusRes').append(d);});
    showPage('p3');status('good',rows.length===1?'נמצאה פנייה אחת. הפירוט ביומן.':`נמצאו ${rows.length} פניות. הפירוט ביומן.`);
  }catch(e){status('err','הבדיקה נעצרה: '+e.message);log(e);}
  finally{filling=false;clearInterval(tour);}
}

/* ============================================================
   8. גיבוי ושחזור (מזהה אימות הטלפון לא נכלל בקובץ)
   ============================================================ */
const BOOL_KEYS=['autoNext','autoConsent','autoCheck','autoSubmit','evidence'];
const ENUM_KEYS={theme:['dark','light'],mode:['event','dep'],style:['short','long','mine']};
const PROFILE_KEYS=['firstName','lastName','idnum','phone','email','city','gender'];
const LOG_KEYS=['type','date','time','operator','line','stop','dep','text','ref','saved','track','status','statusAt'];
function parseBackup(txt){
  const j=JSON.parse(txt);if(j?.app!=='tluna'||!j.data)throw 0;
  const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o[k]!=null).map(k=>[k,String(o[k])]));
  const objs=a=>Array.isArray(a)?a.filter(x=>x&&typeof x==='object'):[];
  const settings={};
  BOOL_KEYS.forEach(k=>{if(typeof j.data[k]==='boolean')settings[k]=j.data[k];});
  Object.entries(ENUM_KEYS).forEach(([k,ok])=>{if(ok.includes(j.data[k]))settings[k]=j.data[k];});
  return {profiles:objs(j.data.profiles).map(p=>pick(p,PROFILE_KEYS)),
    log:objs(j.data.log).map(x=>({...pick(x,LOG_KEYS),delay:Number(x.delay)||0,...(x.star===true?{star:true}:{})})),
    celebrated:Array.isArray(j.data.celebrated)?j.data.celebrated.filter(Number.isInteger):[],settings};
}
function applyBackup(b){                                  // מיזוג: לא מוחק ולא דורס פניות ופרופילים קיימים
  const pk=p=>p.idnum?p.idnum.padStart(9,'0'):profName(p), ps=GM_getValue('profiles',[]), have=new Set(ps.map(pk));
  let np=0,nl=0;
  for(const p of b.profiles)if(!have.has(pk(p))){have.add(pk(p));ps.push(p);np++;}
  const lk=x=>x.ref?'r'+x.ref:[x.date,x.time,x.line,x.stop,x.type].join('|'), l=GM_getValue('log',[]), seen=new Set(l.map(lk));
  for(const x of b.log)if(!seen.has(lk(x))){seen.add(lk(x));l.push(x);nl++;}
  if(nl)l.sort((x,y)=>String(x.saved||'').localeCompare(String(y.saved||'')));
  GM_setValue('profiles',ps);GM_setValue('log',l);
  GM_setValue('celebrated',[...new Set([...GM_getValue('celebrated',[]),...b.celebrated])]);
  Object.entries(b.settings).forEach(([k,v])=>GM_setValue(k,v));
  BOOL_KEYS.forEach(k=>{if(k in b.settings)$(k).checked=b.settings[k];});
  if(b.settings.mode)setMode(b.settings.mode);
  if(b.settings.style){style=b.settings.style;renderStyle();}
  if(b.settings.theme)initTheme();
  initProfiles();journal();clearRides();autoSchedule();
  return {np,nl};
}
function initBackup(){
  $('backup').onclick=()=>{
    const data={};['profiles','log','celebrated',...BOOL_KEYS,...Object.keys(ENUM_KEYS)].forEach(k=>{const v=GM_getValue(k);if(v!==undefined)data[k]=v;});
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'tluna',v:1,at:new Date().toISOString(),data},null,1)],{type:'application/json'}));
    a.download=`tluna-backup-${ymd(new Date())}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    status('good',`הגיבוי ירד: ${(data.profiles||[]).length} פרופילים, ${(data.log||[]).length} פניות.`);};
  $('restore').onclick=()=>$('restoreFile').click();
  $('restoreFile').onchange=async()=>{
    const f=$('restoreFile').files[0];$('restoreFile').value='';if(!f)return;
    let b;try{b=parseBackup(await f.text());}catch{return status('err','זה לא קובץ גיבוי של התוסף');}
    const box=document.createElement('div');box.className='ask';box.append(`בקובץ: ${b.profiles.length} פרופילים, ${b.log.length} פניות והגדרות. הם יתווספו למה שכבר קיים כאן, וההגדרות יוחלפו. `);
    const y=document.createElement('button');y.textContent='לשחזר';const n=document.createElement('button');n.textContent='ביטול';
    y.onclick=()=>{const r=applyBackup(b);$('restoreAsk').replaceChildren();status('good',`השחזור הושלם. נוספו ${r.np} פרופילים ו-${r.nl} פניות${r.np<b.profiles.length||r.nl<b.log.length?'; השאר כבר היו כאן':''}.`);};
    n.onclick=()=>$('restoreAsk').replaceChildren();
    box.append(y,n);$('restoreAsk').replaceChildren(box);};
}
/* מספר הבקשה שמופיע בראש הטופס ("מספר בקשה: 459735") */
function readRequestId(){const m=(document.body?.innerText||'').match(/מספר\s*בקשה\s*:?\s*(\d{4,})/);return m?m[1]:'';}
function watchRequestId(){setInterval(()=>{if(statusMode)return;const id=readRequestId();if(id&&!$('ref').dataset.touched&&$('ref').value!==id)$('ref').value=id;},2000);}
/* שמירה אוטומטית ביומן ברגע שמגיעים למסך "נשלח בהצלחה" */
let lastComplaint=null;
function isSuccessPage(){return /gbxid=success/.test(location.search)||/נשלח(ה)?\s*בהצלחה/.test(document.body?.innerText||'');}
function watchSuccess(){let handled=false;
  setInterval(()=>{
    if(statusMode)return;                         // טקסט של תשובה ישנה עלול להיראות כמו "נשלח בהצלחה"
    if(!isSuccessPage()){handled=false;return;}
    if(handled)return;handled=true;
    const ref=readRequestId();if(!ref)return;
    const log=GM_getValue('log',[]);
    if(log.some(x=>x.ref===ref)){$('ref').value=ref;return;}   // כבר נשמר
    const base=lastComplaint||{type:curType,date:$('date')?.value.split('-').reverse().join('/'),time:$('time')?.value,line:$('line')?.value.trim(),stop:$('stopq')?.value.trim(),operator:'',dep:'',delay:0,text:''};
    log.push({...base,ref,saved:new Date().toISOString()});
    GM_setValue('log',log);journal();if($('ref'))$('ref').value=ref;
    if(injectedAgeH!=null){const vl=GM_getValue('verifyLog',[]);
      vl.push({ageHours:injectedAgeH,result:freshVerify?'code':'reused',date:new Date().toISOString().slice(0,10)});
      GM_setValue('verifyLog',vl);log('תוקף מזהה: בגיל',injectedAgeH,'שעות ->',freshVerify?'נדרש קוד':'התקבל בלי קוד');}
    injectedVid=null;injectedAgeH=null;freshVerify=false;
    status('good',`${mc('saved')} · בקשה ${ref} · תלונה מספר ${log.length}`);
    celebrate(log.length);lastComplaint=null;
  },1500);}
const MILESTONES={
  10:  ['🥉','10 תלונות. בקצב הזה הנהגים יתחילו לזהות אותך בתחנה... אם יעצרו בה.'],
  20:  ['🥈','תלונה עשרים. משרד התחבורה כבר פתח לך תיקייה. קטנה, בינתיים.'],
  50:  ['🏅','50 תלונות. מישהו במשרד התחבורה מכיר את השם שלך בעל פה, ולא בגלל דברים טובים.'],
  100: ['🏆','מאה תלונות!!! אילו היה לזה תואר, היית מוסמך בתחבורה ציבורית (התמחות: עמידה בתחנה).'],
  200: ['👑','200 תלונות. בשלב הזה זה כבר לא תחביב, זו שליחות ציבורית.'],
  1000:['🚀','1000!!! ספר השיאים בדרך אליך. אגב, גם האוטובוס. כנראה.'],
};
function celebrate(n){const m=MILESTONES[n];if(!m)return;const done=GM_getValue('celebrated',[]);if(done.includes(n))return;GM_setValue('celebrated',[...done,n]);
  $('pemoji').textContent=m[0];$('pnum').textContent=`תלונה מספר ${n}`;$('ptext').textContent=m[1];
  $('party').hidden=false;$('pclose').onclick=()=>$('party').hidden=true;}
function saveLog(){const log=GM_getValue('log',[]);const ref=$('ref').value.trim()||readRequestId();
  if(ref&&log.some(x=>x.ref===ref))return status('info',mc('dupSaved',{ref}));
  log.push({...values(),ref,saved:new Date().toISOString()});
  GM_setValue('log',log);journal();status('good',`${mc('saved')}${ref?' · בקשה '+ref:''} · תלונה מספר ${log.length}`);
  celebrate(log.length);}
function exportCSV(){const log=GM_getValue('log',[]);const keys=['date','time','dep','line','stop','operator','type','ref','saved','track','status','text'];
  const csv='﻿'+[keys,...log.map(x=>keys.map(k=>x[k]))].map(r=>r.map(c=>`"${String(c??'').replace(/^[=+\-@]/,"'$&").replaceAll('"','""')}"`).join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='complaints.csv';a.click();}


if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',buildUI);else buildUI();
})();
