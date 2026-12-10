// First-visit splash for the website: the Envedine logo draws itself while images and fonts load in the
// background. The bar follows real progress. It closes once everything has loaded (at least 0.9 s so the logo
// can finish, at most 5 s), and shows only once per visit. Runs before the page paints, so there is no flash.
export const SPLASH = `(function(){try{
if(sessionStorage.getItem('ed-splash'))return;sessionStorage.setItem('ed-splash','1');
}catch(e){return}
var d=document,s=d.createElement('style');
s.textContent='#eds{position:fixed;inset:0;z-index:99999;background:#111;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;transition:opacity .35s}'+
'#eds.out{opacity:0;pointer-events:none}#eds .w{display:flex;align-items:baseline;font:700 46px "Space Grotesk",system-ui,sans-serif;letter-spacing:-.02em;opacity:0;animation:edsIn .5s .05s forwards}'+
'#eds svg{height:.74em;width:auto;margin:0 .02em}#eds line{stroke-dasharray:500;stroke-dashoffset:500;animation:edsDraw .45s .25s forwards}#eds line+line{animation-delay:.45s}'+
'#eds circle{transform-box:fill-box;transform-origin:center;transform:scale(0);animation:edsPop .3s .75s cubic-bezier(.3,1.6,.6,1) forwards}'+
'#eds p{margin:0;font:500 14px Inter,system-ui,sans-serif;color:#b7b7b7;opacity:0;animation:edsIn .5s .6s forwards}'+
'#eds .b{width:150px;height:3px;border-radius:3px;background:#2a2a2a;overflow:hidden;margin-top:10px}#eds .b i{display:block;height:100%;width:8%;background:#c6f432;border-radius:3px;transition:width .3s}'+
'@keyframes edsIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}@keyframes edsDraw{to{stroke-dashoffset:0}}@keyframes edsPop{to{transform:scale(1)}}'+
'@media (prefers-reduced-motion:reduce){#eds *{animation-duration:.01s!important;animation-delay:0s!important}}';
d.head.appendChild(s);
var el=d.createElement('div');el.id='eds';el.setAttribute('role','status');el.setAttribute('aria-label','Loading Envedine');
el.innerHTML='<div class="w">EN<svg viewBox="290 266 500 612" aria-hidden="true"><line x1="327" y1="326" x2="536" y2="742" stroke="#9cc90a" stroke-width="38" stroke-linecap="round"/><line x1="752" y1="302" x2="545" y2="746" stroke="#9cc90a" stroke-width="60" stroke-linecap="round"/><circle cx="540" cy="793" r="54" fill="#9cc90a"/></svg>EDINE</div><p>Every order, straight to the kitchen.</p><div class="b"><i></i></div>';
d.documentElement.appendChild(el);
var t0=Date.now(),bar=el.querySelector('.b i'),gone=false;
function progress(){if(gone)return;var im=d.images,n=im.length,k=0;for(var i=0;i<n;i++)if(im[i].complete)k++;
var p=d.readyState==='complete'?1:Math.max(.08,Math.min(.92,(n?k/n:0)*.7+(d.readyState==='interactive'?.25:0)));bar.style.width=(p*100)+'%';if(!gone)setTimeout(progress,120)}
progress();
function done(){if(gone)return;var wait=Math.max(0,900-(Date.now()-t0));setTimeout(function(){gone=true;bar.style.width='100%';setTimeout(function(){el.className='out';setTimeout(function(){el.remove()},400)},150)},wait)}
function ready(){var f=d.fonts&&d.fonts.ready?d.fonts.ready:Promise.resolve();f.then(done,done)}
if(d.readyState==='complete')ready();else window.addEventListener('load',ready);
setTimeout(done,5000);
})();`;
