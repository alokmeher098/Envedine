// First-visit splash for the website: small "tables" light up one by one in the shape of a V, a scan line sweeps over it, then the
// Envedine logo and tagline appear, then the splash slides up to show the page (it waits if the page is still loading).
// The page loads behind it the whole time. Shown each time the website is opened or reloaded, but not when moving between its own pages.
export const SPLASH = `(function(){try{
var r=document.referrer;if(r&&r.indexOf(location.origin+'/')===0&&!/\\/r\\/|\\/demo\\//.test(r))return;
}catch(e){}
var d=document;
var V='<svg viewBox="290 266 500 612"><line x1="327" y1="326" x2="536" y2="742" stroke="#c6f432" stroke-width="38" stroke-linecap="round"/><line x1="752" y1="302" x2="545" y2="746" stroke="#c6f432" stroke-width="60" stroke-linecap="round"/><circle cx="540" cy="793" r="54" fill="#c6f432"/></svg>';
var css='#eds{will-change:transform;position:fixed;inset:0;z-index:99999;background:#111;color:#fff;display:flex;align-items:center;justify-content:center;transition:transform .6s cubic-bezier(.7,0,.3,1)}'+
'#eds.up{transform:translateY(-100%)}'+
'#eds .edd{position:absolute;display:grid;grid-template-columns:repeat(5,11px);gap:10px;will-change:transform,opacity;animation:edfo .3s 1.85s cubic-bezier(.4,0,.2,1) forwards}'+
'#eds .edd i{position:relative;width:11px;height:11px;border-radius:3px;background:#262626}#eds .edd i.v:after{content:"";position:absolute;inset:0;border-radius:3px;background:#c6f432;box-shadow:0 0 9px #c6f432;opacity:0;transform:scale(.4);will-change:transform,opacity;animation:edlit .3s cubic-bezier(.2,.9,.3,1.3) forwards;animation-delay:inherit}'+
'#eds .edl{display:flex;flex-direction:column;align-items:flex-start;opacity:0;transform:scale(.85);will-change:transform,opacity;animation:edpop .45s 1.9s cubic-bezier(.2,.8,.2,1) forwards}'+
'#eds .edw{display:inline-flex;align-items:baseline;font:700 36px "Space Grotesk",system-ui,sans-serif;letter-spacing:-.02em}#eds .edw svg{height:.74em;width:auto;margin:0 .02em}'+
'#eds .edt{margin-top:8px;font:500 10px Inter,system-ui,sans-serif;color:#b9b9b9;white-space:nowrap;opacity:0;transform:translateY(6px);animation:edpop .45s 2.25s cubic-bezier(.2,.8,.2,1) forwards}'+
'#eds .eds{position:absolute;left:50%;top:50%;width:130px;height:2px;margin:-1px 0 0 -65px;border-radius:2px;background:#c6f432;box-shadow:0 0 10px 1px #c6f432;opacity:0;will-change:transform,opacity;animation:edsc .6s 1.2s cubic-bezier(.45,0,.55,1) forwards}'+
'@keyframes edsc{0%{opacity:0;transform:translateY(-54px)}15%{opacity:1}85%{opacity:1}100%{opacity:0;transform:translateY(54px)}}'+
'@keyframes edlit{to{opacity:1;transform:none}}@keyframes edfo{to{opacity:0;transform:scale(.6)}}@keyframes edpop{to{opacity:1;transform:none}}';
var s=d.createElement('style');s.textContent=css;d.head.appendChild(s);
var on=[0,4,5,9,10,14,16,18,22],g='';
for(var i=0;i<25;i++){var k=on.indexOf(i);g+=k<0?'<i></i>':'<i class="v" style="animation-delay:'+(k*0.11).toFixed(2)+'s"></i>'}
var el=d.createElement('div');el.id='eds';el.setAttribute('role','status');el.setAttribute('aria-label','Loading Envedine');
el.innerHTML='<div class="edd">'+g+'</div><div class="eds"></div><div class="edl"><div class="edw">EN'+V+'EDINE</div><div class="edt">Every order, straight to the kitchen.</div></div>';
d.documentElement.appendChild(el);
var W=el.querySelector('.edw'),TL=el.querySelector('.edt');
function fit(){TL.style.letterSpacing='0px';var n=TL.textContent.length-1,gap=W.offsetWidth-TL.offsetWidth;TL.style.letterSpacing=(gap/n)+'px';TL.style.marginRight=(-gap/n)+'px'}
fit();setTimeout(fit,1850);window.addEventListener('load',fit);
var t0=Date.now(),END=3.0,loaded=false,gone=false,started=false;
function finish(){if(gone)return;gone=true;el.classList.add('up');setTimeout(function(){el.remove()},650)}
function tick(){if(gone)return;var t=(Date.now()-t0)/1000;if((t>=END&&loaded)||t>=8)return finish();setTimeout(tick,50)}
// Some app browsers load the page in the background before showing it. Start (or restart) the animation and the
// timer only when the page is really on screen, so the full splash is always seen.
function start(){if(started||gone)return;if(d.prerendering||d.visibilityState==='hidden')return;started=true;d.documentElement.appendChild(el);el.offsetWidth;t0=Date.now();fit();tick()}
d.addEventListener('prerenderingchange',start);d.addEventListener('visibilitychange',start);start();
function ready(){var f=d.fonts&&d.fonts.ready?d.fonts.ready:Promise.resolve();f.then(function(){loaded=true},function(){loaded=true})}
if(d.readyState==='complete')ready();else window.addEventListener('load',ready);
})();`;
