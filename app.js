
'use strict';

const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const fmt=value=>value==null?'—':new Intl.NumberFormat('mn-MN',{maximumFractionDigits:2}).format(value);
const mnt=value=>value==null?'—':fmt(value)+' ₮';
const isoDate=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ulaanbaatar',dateStyle:'short'}).format(new Date());
const statusNames={pending:'Шалгаагүй',available:'Сул',reserved:'Захиалсан',rented:'Түрээслэгдсэн',
  Pending:'Мэдээлэл дутуу',Draft:'Ноорог','Under review':'Хянагдаж буй',Verified:'Баталгаажсан',Published:'Нийтлэгдсэн',Expired:'Дахин үнэлэх'};
const typeNames={rent:'Түрээс',sale:'Худалдаа'};
let config;
const page=$('#main');
const modal=$('#modal');
const modalBody=$('#modal-content');

const options=(items,selected='')=>items.map(item=>{
  const [value,label]=Array.isArray(item)?item:[item,item];
  return `<option value="${esc(value)}" ${String(value)===String(selected)?'selected':''}>${esc(label)}</option>`;
}).join('');
const select=(name,label,items,selected='',required=false)=>`<label><span>${label}</span><select name="${name}" ${required?'required':''}>${options(items,selected)}</select></label>`;
const input=(name,label,{value='',type='text',extra=''}={})=>`<label><span>${label}</span><input type="${type}" name="${name}" value="${esc(value)}" ${extra}></label>`;
const textbox=(name,label,value='',extra='')=>`<label><span>${label}</span><textarea name="${name}" rows="3" ${extra}>${esc(value)}</textarea></label>`;
const gradePill=grade=>grade?`<span class="grade" data-grade="${esc(grade)}">${esc(grade)}</span>`:'<span class="micro">Үнэлгээгүй</span>';
const attrs=form=>Object.fromEntries(new FormData(form));
const districtOptions=()=>[['','Бүх дүүрэг'],...config.districts];
const gradeOptions=()=>[['','Бүх зэрэглэл'],...config.gradeBands.map(row=>row[0])];
const apiPath='/api/v1';
function queries(path,values) {return apiPath+path+'?'+new URLSearchParams(values);}
async function api(path,body) {
  try {
    const response=await fetch(apiPath+path,body==null?{}:{method:'POST',headers:{'Content-Type':'application/json','X-iOffice-Request':'1'},body:JSON.stringify(body)});
    const content=await response.json();
    if (!response.ok) throw new Error(content.error||'Серверийн хүсэлт амжилтгүй.');
    return content;
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error('Серверийн хариу уншигдсангүй.');
    throw error;
  }
}
function pageHead(title,detail='') {
  return `<div class="section-heading module-title"><div><h1>${title}</h1>${detail?`<p>${detail}</p>`:''}</div></div>`;
}
function facts(values,className='summary') {
  return `<dl class="${className}">${values.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value??'—')}</dd></div>`).join('')}</dl>`;
}
function dataTable(head,rows) {
  return `<div class="table-scroll"><table><thead><tr>${head.map(label=>`<th scope="col">${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(value=>`<td>${esc(value??'—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function failure(element,error) {
  element.textContent=error.message;
  element.className='field-error';
}
function openModal(title,contents) {
  modalBody.innerHTML=`<h2 id="modal-title" tabindex="-1">${esc(title)}</h2>${contents}`;
  if (!modal.open) modal.showModal();
  $('#modal-title').focus();
}
function loadButton(text,extra='') {
  return `<button type="submit" class="button" ${extra}>${text}</button>`;
}
function methodology() {
  openModal('IBCS 2026 · Үнэлгээний аргачлал',`
    <p>${esc(config.settings.methodology)}</p>
    <div class="method-list">${config.criteria.map(([,name,fields])=>`<details><summary>${esc(name)} · ${fields.reduce((n,row)=>n+row[2],0)} оноо</summary>${dataTable(['Дэд шалгуур','Дээд оноо'],fields.map(([,label,max])=>[label,max]))}</details>`).join('')}</div>
    ${dataTable(['Зэрэглэл','Оноо','Нэршил'],config.gradeBands.map(([grade,min,name],i)=>[grade,i===0?'90–100':min+'–<' + config.gradeBands[i-1][1],name]))}
    <p class="micro data-note">Дэд шалгуурыг 0%, 25%, 50%, 75%, 100%-аар үнэлнэ. Мэдээлэл дутуу үед хоосон утга хадгална.</p>`);
}
function modeOptions() {return [['demo','Туршилтын өгөгдөл'],['catalog','Баталгаажсан бүртгэл']];}

function renderHome() {
  page.innerHTML=`
    <section class="hero">
      <div class="hero-copy"><p class="eyebrow"><span></span> УЛААНБААТАР · ОФФИСЫН ТҮРЭЭС</p>
        <h1>Улаанбаатарт сул байгаа түрээсийн оффисоо олоорой</h1>
        <p class="hero-description">Байршил, талбай, сарын төсвөөр шүүж, нөхцөлд тань тохирох оффисын жагсаалтыг аваарай.</p>
        <a class="button" href="#search">Сул оффис хайх</a>
      </div>
      <figure class="hero-photo"><img src="/assets/office-view.webp" alt="Улаанбаатар хотыг харсан оффисын жишээ интерьер" width="940" height="1410"><figcaption>Улаанбаатар, Монгол</figcaption></figure>
    </section>
    <section id="search" class="section search-section" aria-labelledby="search-title">
      <div class="section-heading"><div><h2 id="search-title">Сул оффис хайх</h2><p>Талбайн хэмжээ, байршил, төсвөө сонгоно уу.</p></div></div>
      <form id="search-form" class="panel form-grid">
        ${select('district','Байршил',districtOptions())}
        ${input('minArea','Талбайн доод хэмжээ, м²',{type:'number',extra:'min="0" step="any" placeholder="0"'})}
        ${input('maxArea','Талбайн дээд хэмжээ, м²',{type:'number',extra:'min="0" step="any" placeholder="Хязгааргүй"'})}
        ${select('priceMode','Үнийн нэгж',[['total','Сарын нийт түрээс'],['unit','М²-ийн сарын үнэ']])}
        ${input('minPrice','Доод үнэ, ₮',{type:'number',extra:'min="0" placeholder="0"'})}
        ${input('maxPrice','Дээд үнэ, ₮',{type:'number',extra:'min="0" placeholder="Хязгааргүй"'})}
        ${select('grade','Барилгын зэрэглэл',gradeOptions())}
        ${select('segment','Үнийн ангилал',[['','Бүх ангилал'],...config.priceNames])}
        ${select('sort','Эрэмбэ',[['total','Сарын нийт түрээс'],['price','М²-ийн сарын үнэ'],['area','Талбайн хэмжээ']])}
        ${select('mode','Өгөгдлийн горим',modeOptions())}
        <div class="form-actions span-all">${loadButton('Сул оффис хайх')}<button class="text-link" type="button" id="method">Зэрэглэлийг хэрхэн тогтоодог вэ?</button></div>
      </form>
      <div id="result" class="section result-section" aria-live="polite"></div>
    </section>`;
  $('#method').onclick=methodology;
  $('#search-form').onsubmit=event=>{event.preventDefault(); showListings(attrs(event.currentTarget));};
  showListings(attrs($('#search-form')));
}
function filterSummary(f) {
  return [f.district||'Бүх дүүрэг', f.grade||'Бүх зэрэглэл', f.segment||'Бүх үнийн ангилал',
    `${f.minArea||'0'}–${f.maxArea||'∞'} м²`,`${f.minPrice?fmt(f.minPrice):'0'}–${f.maxPrice?fmt(f.maxPrice):'∞'} ₮ ${f.priceMode==='unit'?'/ м² / сар':'/ сар'}`].join(' · ');
}
let requestNo=0;
async function showListings(filter) {
  const element=$('#result');
  const request=++requestNo;
  element.innerHTML='<p>Хайлтыг боловсруулж байна…</p>';
  try {
    const result=await api('/listings?'+new URLSearchParams(filter));
    if (request!==requestNo) return;
    element.innerHTML=`<div class="panel listing-summary">
      <div>
        <p class="eyebrow">${result.demo?'ТУРШИЛТЫН ЖАГСААЛТ':'БАТАЛГААЖСАН ЖАГСААЛТ'}</p>
        <h2>${result.count?`Таны нөхцөлд тохирох ${fmt(result.count)} сул талбай байна`:'Энэ нөхцөлд баталгаажсан сул талбай олдсонгүй'}</h2>
        <p class="micro data-note">${esc(filterSummary(filter))}</p>
        ${!result.count?'<p class="data-note">Шүүлтүүрээ өөрчилж дахин хайна уу.</p>':''}
      </div>
      ${facts([
        ['Давхардалгүй талбай',fmt(result.count)],['Байршлын хамрах хүрээ',result.districts.join(', ')||'—'],
        ['Сарын түрээс · м²-ийн үнэ',result.min==null?'—':`${mnt(result.min)} – ${mnt(result.max)} / м²`],
        ['Мэдээлэл шалгасан огноо',result.checkedFrom==null?'—':result.checkedFrom===result.checkedTo?result.checkedTo:result.checkedFrom+' – '+result.checkedTo],
        ['Жагсаалт авах үнэ',mnt(result.price)]
      ])}
      <div class="form-actions"><button class="button" id="buy" ${result.count?'':'disabled'}>Дэлгэрэнгүй жагсаалт авах</button>
        <button class="button secondary" id="sample-row" ${result.count?'':'disabled'}>Жишээ мөр харах</button></div>
    </div>`;
    if (!result.count) return;
    $('#sample-row').onclick=()=>openModal('Жишээ мөр',`
      <p>Дэлгэрэнгүй жагсаалтад барилгын нэр, нарийвчилсан хаяг, эх сурвалж, холбоо барих мэдээлэл орно.</p>
      ${dataTable(['Дүүрэг','Зэрэглэл','Талбай, м²','М²-ийн сарын түрээс','Сарын нийт түрээс','Шалгасан'],result.samples.map(row=>
        [row.district,row.grade,fmt(row.area),mnt(row.rentPerM2),mnt(row.monthly),row.checkedAt]))}`);
    $('#buy').onclick=()=>checkout(filter,result);
  } catch (error) {if(request===requestNo) failure(element,error);}
}
function checkout(filter,selection) {
  const summary=facts([['Сонгосон шүүлтүүр',filterSummary(filter)],['Талбайн тоо',fmt(selection.count)],
    ['Огноо',isoDate()],['Жагсаалт авах үнэ',mnt(selection.price)],['Бодитоор суутгах','0 ₮']]);
  openModal('Дэлгэрэнгүй жагсаалт авах',`
    <p>Туршилтын QPay нэхэмжлэл үүсгэхийн өмнө сонголтоо шалгана уу.</p>${summary}
    <form id="checkout-email" class="module-form">
      ${input('email','Хүлээн авах имэйл',{type:'email',extra:'required maxlength="254" placeholder="turshilt@example.mn"'})}
      <div class="form-actions">${loadButton('QPay нэхэмжлэл харах')}</div><p class="form-status" role="status"></p>
    </form>`);
  $('#checkout-email').onsubmit=async event=>{
    event.preventDefault();
    const form=event.currentTarget;
    form.querySelector('button').disabled=true;
    try {
      const order=await api('/checkout',{filter,email:attrs(form).email});
      openModal('QPay · Туршилтын нэхэмжлэл',`
        <p class="checkout-step">2 / 3 · ${esc(order.id)}</p>${summary}
        ${facts([['Хүлээн авах имэйл',order.email],['Баталгаажуулалтын төлөв','Хүлээгдэж буй']])}
        <div class="form-actions"><button class="button" id="simulate">Туршилтын төлбөр батлах</button></div><p id="qp-status" role="status"></p>`);
      $('#simulate').onclick=async event=>{
        event.currentTarget.disabled=true;
        try {
          const paid=await api('/checkout/confirm',{token:order.token});
          done(paid);
        } catch (error) {failure($('#qp-status'),error);event.target.disabled=false;}
      };
    } catch (error) {failure(form.querySelector('.form-status'),error);form.querySelector('button').disabled=false;}
  };
}
function done(order) {
  openModal('Жагсаалт бэлэн боллоо',`
    <p class="checkout-step">3 / 3 · Туршилтын төлбөр батлагдсан · 0 ₮</p>
    <div class="info-block"><strong>Имэйлийн урьдчилсан харагдац</strong>
      <p>Хүлээн авагч · ${esc(order.email)}</p><p>Гарчиг · iOffice.mn — Таны оффисын жагсаалт</p><p class="micro">Туршилтын горимд бодит имэйл илгээхгүй.</p></div>
    ${facts([['Нэхэмжлэл',order.id],['Талбайн тоо',fmt(order.count)],['Огноо',order.date]])}
    <div class="form-actions"><button class="button" data-format="pdf">PDF татах</button>
      <button class="button secondary" data-format="csv">CSV татах</button></div><p id="download-status" role="status"></p>`);
  for (const button of $$('[data-format]',modalBody)) button.onclick=async()=>{
    button.disabled=true;
    const format=button.dataset.format;
    try {
      const res=await fetch(apiPath+'/checkout/download',{method:'POST',headers:{'Content-Type':'application/json','X-iOffice-Request':'1'},
        body:JSON.stringify({token:order.token,format})});
      if (!res.ok) throw new Error((await res.json()).error);
      saveBlob(await res.blob(),`iOffice-${order.id}.${format}`);
    } catch (error) {failure($('#download-status'),error);} finally {button.disabled=false;}
  };
}
function saveBlob(blob,name) {
  const a=document.createElement('a');
  const url=URL.createObjectURL(blob);
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
}

function renderMarket() {
  const current=isoDate();
  const [year,month]=current.split('-');
  const years=Array.from({length:6},(_,i)=>String(Number(year)-i));
  page.innerHTML=pageHead('Зах зээлийн тойм','Түрээс, худалдааны сар ба улирлын архив.')+`
    <form id="market-form" class="panel form-grid">
      ${select('type','Зах зээл',[['rent','Түрээс'],['sale','Худалдаа']])}
      ${select('year','Он',years,year)}
      ${select('frequency','Хугацаа',[['month','Сараар'],['quarter','Улирлаар']])}
      ${select('part','Сар эсвэл улирал',Array.from({length:12},(_,index)=>[String(index+1).padStart(2,'0'),(index+1)+'-р сар']),month)}
      ${select('scope','Үнийн төрөл',[['asking','Зарласан үнэ'],['closed','Хаагдсан хэлцэл']])}
      ${select('district','Дүүрэг',districtOptions())}
      ${select('grade','Барилгын зэрэглэл',gradeOptions())}
      ${select('mode','Горим',[['catalog','Нийтэлсэн тайлан'],['demo','Туршилтын тайлан']])}
      <div class="form-actions span-all">${loadButton('Тойм харах')}</div>
    </form><div class="section result-section" id="market-result" aria-live="polite"></div>`;
  const form=$('#market-form');
  const frequencyField=form.elements.namedItem('frequency');
  const periodField=form.elements.namedItem('part');
  frequencyField.onchange=()=>{
    periodField.innerHTML= frequencyField.value==='month'
      ?options(Array.from({length:12},(_,i)=>[String(i+1).padStart(2,'0'),(i+1)+'-р сар']),month)
      :options(Array.from({length:4},(_,i)=>['Q'+(i+1),['I','II','III','IV'][i]+' улирал']),'Q'+Math.ceil(Number(month)/3));
    show();
  };
  form.onsubmit=event=>{event.preventDefault();show();};
  function show() {
    const {year,part,frequency,...data}=attrs(form);
    displayMarket({...data,period:year+'-'+part});
  }
  show();
}
async function displayMarket(filters) {
  const target=$('#market-result');
  const request=++requestNo;
  target.innerHTML='<p>Тайланг боловсруулж байна…</p>';
  try {
    const report=await api('/market?'+new URLSearchParams(filters));
    if (request!==requestNo) return;
    const r=report.stats;
    const unit=report.type==='sale'?'₮ / м²':'₮ / м² / сар';
    const trades=report.scope==='closed'?'Хаагдсан хэлцэл':'Ялгасан талбай';
    const summary=[
      ['Үнийн медиан',mnt(r.median),unit],['Дундаж үнэ',mnt(r.mean),unit],
      ['Өмнөх үеэс',r.change==null?'—':`${r.change>0?'+':''}${fmt(r.change)}%`,r.change==null?'Ижил хамрах хүрээтэй өмнөх/одоогийн түүвэр дутуу':report.period.previous],
      ['Түүврийн тоо',fmt(r.count),trades],['Бүртгэлтэй сул талбай',r.vacancyArea==null?'—':`${fmt(r.vacancyArea)} м²`,`${fmt(r.vacancyCount)} талбай`],
      ['Сул талбайн хувь',r.vacancyRate==null?'—':`${fmt(r.vacancyRate)}%`,r.stock==null?'Нийт нөөцийн хамрах хүрээ баталгаажаагүй':`${fmt(r.stock)} м² нийт нөөц`]
    ];
    target.innerHTML=`
      <div class="section-heading"><div><h2>${esc(typeNames[report.type])} · ${esc(report.period.key)}</h2>
        <p>${report.demo?'Сургалтын жишээ':esc(report.notes||'Нийтэлсэн өгөгдлийн тойм')} · ${fmt(r.buildings)} хамрагдсан барилга</p></div>
        <a class="button secondary" href="${esc(queries('/market/pdf',filters))}">Тойм PDF татах</a></div>
      <div class="metric-grid">${summary.map(([name,amount,note])=>`<article class="metric"><span class="metric-label">${name}</span><strong>${esc(amount)}</strong><small>${esc(note)}</small></article>`).join('')}</div>
      ${report.legacy?`<aside class="info-block">2026.11.17-ны зарын архив · ${fmt(report.legacy.indicators.total_listings)} зар · медиан ${mnt(report.legacy.indicators.median_advertised_mnt_per_m2)}/м². Төлбөрийн хугацаа ба давхардал баталгаажаагүй тул тусдаа харуулав.</aside>`:''}
      <div class="analysis-grid">
        <div class="panel"><h3>Дүүрэг тус бүрээр</h3>${marketBars(r.byDistrict)}</div>
        <div class="panel"><h3>Зэрэглэл тус бүрээр</h3>${marketBars(r.byGrade)}</div>
      </div>`;
  } catch(error) {if(request===requestNo) failure(target,error);}
}
function marketBars(rows) {
  const max=Math.max(1,...rows.map(row=>row.median||0));
  return `<ul class="bars">${rows.map(row=>`<li><span>${esc(row.name)}</span><div><i style="width:${100*(row.median||0)/max}%"></i></div><span>${mnt(row.median)} <small>(${fmt(row.count)})</small></span></li>`).join('')}</ul>`;
}

function renderGrades() {
  page.innerHTML=pageHead('Оффисын барилгын зэрэглэл','Улаанбаатар хотын оффисын барилгын чанар, байршил, инженерийн шийдэл, менежментийн нэгдсэн үнэлгээ.')+`
    <form id="grade-form" class="panel form-grid">
      ${select('district','Дүүрэг',districtOptions())}
      ${select('grade','Зэрэглэл',gradeOptions())}
      ${input('minPrice','Доод түрээс, ₮/м²/сар',{type:'number',extra:'min="0"'})}
      ${input('maxPrice','Дээд түрээс, ₮/м²/сар',{type:'number',extra:'min="0"'})}
      ${select('mode','Горим',modeOptions())}
      <div class="form-actions span-all">${loadButton('Барилга хайх')}<button type="button" class="text-link" id="method">Үнэлгээний аргачлал</button></div>
    </form>
    <div id="grade-result" class="section result-section" aria-live="polite"></div>`;
  $('#method').onclick=methodology;
  $('#grade-form').onsubmit=event=>{event.preventDefault();showGrades(attrs(event.currentTarget));};
  showGrades(attrs($('#grade-form')));
}
async function showGrades(filters) {
  const target=$('#grade-result');
  const request=++requestNo;
  try {
    const {buildings,demo}=await api('/grades?'+new URLSearchParams(filters));
    if (request!==requestNo) return;
    const directId=location.pathname.split('/')[2];
    const rows=config.gradeBands.map(([grade,,label])=>{
      const match=buildings.filter(b=>b.rating.grade===grade);
      const prices=match.map(b=>b.price).filter(n=>n!=null);
      const verified=match.length && match.every(b=>b.vacancyRate!=null);
      const areas=match.map(b=>b.totalArea).filter(n=>n!=null);
      const total=areas.length&&areas.length===match.length?areas.reduce((a,b)=>a+b,0):null;
      const vacant=verified&&total?match.reduce((sum,b)=>sum+b.vacancyArea,0)/total*100:null;
      return [grade,label,match.length,mnt(prices.length?prices.reduce((a,b)=>a+b,0)/prices.length:null),
        fmt(total),vacant==null?'—':fmt(vacant)+'%'];
    });
    target.innerHTML=`
      <h2>${demo?'Туршилтын зэрэглэл':'Нийтлэгдсэн зэрэглэл'}</h2>
      ${dataTable(['Зэрэглэл','Нэршил','Барилга','Дундаж түрээс, ₮/м²/сар','Нийт м²','Сул талбайн хувь'],rows)}
      ${buildings.length?`<div class="form-actions compare-controls"><button class="button secondary" id="compare" disabled>Сонгосон барилгыг харьцуулах</button><span class="micro">Хоёр барилга сонгоно уу.</span></div>
      <div class="listing-grid">${buildings.map(b=>`<article class="listing-card">
        <div class="listing-top"><div class="listing-title"><h3>${esc(b.name)}</h3><p>${esc(b.district)} · ${fmt(b.rating.total)} оноо</p></div>${gradePill(b.rating.grade)}</div>
        <div class="listing-meta"><span>${mnt(b.price)} / м² / сар</span><span>${b.sample?'Сургалтын үнэлгээ':'IBCS 2026'}</span></div>
        <div class="listing-bottom"><label class="check-label"><input type="checkbox" name="compare" value="${esc(b.id)}"> Харьцуулах</label><button class="text-link" data-building="${esc(b.id)}">Дэлгэрэнгүй</button></div>
      </article>`).join('')}</div>`:'<p class="micro data-note">Энэ шүүлтүүрээр нийтлэгдсэн барилга олдсонгүй.</p>'}`;
    if (directId) {
      const existing=buildings.find(b=>b.id===directId);
      if (existing) buildingDetail(existing);
    }
    for (const button of $$('[data-building]',target)) button.onclick=()=>buildingDetail(buildings.find(b=>b.id===button.dataset.building));
    const picks=$$('[name=compare]',target);
    if (picks.length) {
      const chosen=()=>picks.filter(item=>item.checked);
      for (const input of picks) input.onchange=()=>{
        if (chosen().length>2) input.checked=false;
        $('#compare').disabled=chosen().length!==2;
      };
      $('#compare').onclick=()=>{
        const columns=chosen().map(item=>buildings.find(b=>b.id===item.value));
        const fields=[['Зэрэглэл',b=>b.rating.grade],['Нийт оноо',b=>fmt(b.rating.total)],['Сарын м² үнэ',b=>mnt(b.price)],
          ['Нийт талбай',b=>fmt(b.totalArea)],['Сул талбайн хувь',b=>b.vacancyRate==null?'—':fmt(b.vacancyRate)+'%'],
          ...config.criteria.map(([key,label])=>[label,b=>fmt(b.rating.sections.find(x=>x.key===key)?.partial)])];
        openModal('Барилга харьцуулах',dataTable(['Үзүүлэлт',...columns.map(b=>b.name)],fields.map(([label,read])=>[label,...columns.map(read)])));
      };
    }
  } catch (error) {if(request===requestNo) failure(target,error);}
}
function buildingDetail(b) {
  openModal(b.name,`
    <p class="checkout-step">${b.sample?'Сургалтын үнэлгээ':'Баталгаажсан үнэлгээ'} · ${esc(b.rating.methodologyVersion)}</p>
    <img class="building-photo" src="${esc(b.photo)}" alt="${b.sample?'Оффисын жишээ зураг':'Барилгын зураг'}" hidden>
    ${facts([['Зэрэглэл',b.rating.grade],['Нийт оноо',fmt(b.rating.total)],['Дүүрэг',b.district],['Хаяг',b.address],['Ашиглалтад орсон он',b.yearBuilt],
      ['Давхар',b.floors],['Нийт оффисын талбай (м²)',fmt(b.totalArea)],['Дулаан / гадна зогсоол',`${fmt(b.indoorParking)} / ${fmt(b.outdoorParking)}`],
      ['Сарын дундаж түрээс, м²',mnt(b.price)],['Үнэлсэн огноо',b.rating.ratedAt?.slice(0,10)],['Баталгаажуулсан',b.rating.verifiedAt?.slice(0,10)]])}
    ${dataTable(['Шалгуур','Оноо','Дээд оноо'],b.rating.sections.map(row=>[row.title,fmt(row.partial),row.max]))}`);
  const photo=$('.building-photo',modalBody);
  photo.onload=()=>photo.hidden=false;
  if (photo.complete&&photo.naturalWidth) photo.hidden=false;
}
async function main() {
  try {
    config=await api('/settings');
    const locationPath=location.pathname.split('/')[1];
    const route=['market-reports','office-grades'].includes(locationPath)?'/'+locationPath:'/';
    if(locationPath!=='admin') $('nav a[href="'+route+'"]').setAttribute('aria-current','location');
    if(locationPath==='market-reports') renderMarket();
    else if(locationPath==='office-grades') renderGrades();
    else if(locationPath==='admin') await window.renderAdmin();
    else renderHome();
  } catch (error) {failure(page,error);}
}
window.addEventListener('DOMContentLoaded',main);

