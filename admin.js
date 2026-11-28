
'use strict';

let adminState;
const adminLink = (url, label) => `<a class="button secondary" href="${url}" ${location.pathname===url?'aria-current="page"':''}>${label}</a>`;
const labelFields = {
  name:'Барилгын нэр',district:'Дүүрэг',address:'Хаяг',yearBuilt:'Ашиглалтад орсон он',totalArea:'Нийт м²',
  floors:'Давхрын тоо',elevators:'Лифтний тоо',ceilingHeight:'Таазны цэвэр өндөр',indoorParking:'Дулаан зогсоол',
  outdoorParking:'Гадна зогсоол',latitude:'Өргөрөг',longitude:'Уртраг',averageSale:'М² худалдааны дундаж үнэ',
  unit:'Талбайн дугаар',floor:'Давхар',area:'Талбай, м²',rentPerM2:'Түрээс, ₮ / м² / сар',status:'Төлөв',
  source:'Эх сурвалж',checkedAt:'Шалгасан огноо',nextCheck:'Дахин шалгах огноо',contact:'Холбоо барих',note:'Тайлбар'
};
const formatState = value => statusNames[value]||value;
const idPick = (rows,label) => [['',label],...rows.map(row=>[row.id,row.name])];
const formNotice = '<p class="form-status span-all" role="status"></p>';
const boolBox = (name,label,on) => `<label class="check-label"><input type="checkbox" name="${name}" ${on?'checked':''}> ${label}</label>`;
const numberField=(name,value,extra='step="any"')=>input(name,labelFields[name],{value,type:'number',extra});
const keyOptions=(values,label)=>[['',label],...values];
const fieldButton=(text)=>`<div class="form-actions span-all">${loadButton(text)}</div>${formNotice}`;
const fieldData = (form,data={})=>({...attrs(form),...data});
const outputCsv = rows=>'\ufeff'+rows.map(row=>row.map(value=>{
  const text=String(value??'');
  return '"'+(/^\s*[=+\-@\t\r\n]/.test(text)?"'"+text:text).replaceAll('"','""')+'"';
}).join(',')).join('\r\n');
const downloadCsv=(rows,name)=>saveBlob(new Blob([outputCsv(rows)],{type:'text/csv;charset=utf-8'}),name);
const sectionTitle=(title,text)=>`<h2>${title}</h2>${text?`<p class="micro">${text}</p>`:''}`;
const adminPanel=(title,body)=>`<section class="panel admin-panel">${sectionTitle(title)}${body}</section>`;

function wireForm(selector,handler) {
  $(selector).onsubmit=async event=>{
    event.preventDefault();
    const form=event.currentTarget;
    const submit=event.submitter??form.querySelector('button[type=submit]');
    const status=form.querySelector('.form-status');
    submit.disabled=true;
    status.className='form-status span-all';status.textContent='Боловсруулж байна…';
    try {await handler(form,submit);status.textContent='Хадгаллаа.';}
    catch(error){failure(status,error);}
    finally{submit.disabled=false;}
  };
}
function areaHistory(type,id) {
  const rows=adminState.history.filter(h=>h.entity_type===type && (!id || h.entity_id===id));
  if (!rows.length) return '<p class="micro">Бүртгэгдсэн өөрчлөлт байхгүй.</p>';
  return rows.slice(0,25).map(h=>
    `<details class="history-row"><summary>${esc(h.created_at.slice(0,16).replace('T',' '))} · ${esc(formatState(h.data.status)||h.data.name||h.data.unit||type)}</summary><pre>${esc(JSON.stringify(h.data,null,2))}</pre></details>`
  ).join('');
}
window.renderAdmin=async function renderAdmin(preferred={}) {
  const view=location.pathname.split('/')[2]||'catalog';
  page.innerHTML=pageHead('iOffice админ','Барилга, сул талбай, үнэлгээ болон зах зээлийн тайлан.')+
    `<nav class="form-actions admin-nav" aria-label="Админ цэс">${adminLink('/admin','Бүртгэл ба импорт')}${adminLink('/admin/building-ratings','IBCS 2026 үнэлгээ')}${adminLink('/admin/market-reports','Тайлангийн удирдлага')}</nav><div id="admin-content"></div>`;
  const host=$('#admin-content');
  if (!config.dbReady) {
    host.innerHTML=adminPanel('Өгөгдлийн сан тохируулах',`<p>Админд хадгалахын тулд Vercel-д <code>DATABASE_URL</code> тохируулж, <code>npm run db:migrate</code> ажиллуулна уу. Дэлгэрэнгүй алхам README-д бий.</p>`);
    return;
  }
  adminState=await api('/admin/catalog');
  if(view==='building-ratings') ratingEditor(preferred.building);
  else if(view==='market-reports') reportEditor(preferred.report);
  else renderCatalog(preferred);
};
function renderCatalog(preferred={}) {
  const host=$('#admin-content');
  const chosenBuilding=adminState.buildings.find(b=>b.id===preferred.building);
  const chosenSpace=adminState.spaces.find(s=>s.id===preferred.space);
  const {settings}=adminState;
  host.innerHTML=`
    <div class="metric-grid">${[['Барилга',adminState.buildings.length],['Талбай',adminState.spaces.length],['Дахин шалгах',adminState.recheck.length]].map(([label,amount])=>
      `<article class="metric"><span class="metric-label">${label}</span><strong>${fmt(amount)}</strong></article>`).join('')}</div>
    ${adminPanel('Дахин шалгах талбай',adminState.recheck.length?
      `<div class="method-list">${adminState.recheck.map(s=>`<button type="button" class="text-link left" data-open-space="${esc(s.id)}">${esc(adminState.buildings.find(b=>b.id===s.buildingId)?.name)} · ${esc(s.unit)} · ${esc(s.nextCheck||'Огноо дутуу')}</button>`).join('')}</div>`:'<p>Дахин шалгах хугацаа болсон бүртгэл алга.</p>')}
    <div class="admin-columns">
    ${adminPanel('Барилгын бүртгэл',`
      <div class="module-form">${select('select-build','Барилга',idPick(adminState.buildings,'Шинэ барилга'),chosenBuilding?.id||'')}</div>
      <form id="building-form" class="form-grid admin-grid">
        ${input('name','Барилгын нэр',{value:chosenBuilding?.name,extra:'required maxlength="150"'})}
        ${select('district','Дүүрэг',keyOptions(config.districts,'Сонгоно уу'),chosenBuilding?.district,true)}
        ${input('address','Хаяг',{value:chosenBuilding?.address})}
        ${['yearBuilt','totalArea','floors','elevators','ceilingHeight','indoorParking','outdoorParking','latitude','longitude','averageSale'].map(name=>numberField(name,chosenBuilding?.[name])).join('')}
        ${boolBox('coverageVerified','Нийт нөөц ба сул м²-ийн хамрах хүрээ баталгаажсан',chosenBuilding?.coverageVerified)}
        ${fieldButton('Барилга хадгалах')}
      </form>
      ${chosenBuilding?`<h3 class="data-note">Өөрчлөлтийн түүх</h3>${areaHistory('building',chosenBuilding.id)}`:''}`)}
    ${adminPanel('Түрээсийн талбай',`
      <div class="module-form">${select('select-unit','Талбай',[['','Шинэ талбай'],...adminState.spaces.map(s=>[s.id,`${adminState.buildings.find(b=>b.id===s.buildingId)?.name} · ${s.unit}`])],chosenSpace?.id||'')}</div>
      <form id="space-form" class="form-grid admin-grid">
        ${select('buildingId','Барилга',idPick(adminState.buildings,'Сонгоно уу'),chosenSpace?.buildingId||chosenBuilding?.id||'',true)}
        ${input('unit','Талбайн дугаар',{value:chosenSpace?.unit,extra:'required maxlength="95"'})}
        ${input('floor','Давхар',{value:chosenSpace?.floor})}
        ${numberField('area',chosenSpace?.area,'required min="0.01" step="any"')}
        ${numberField('rentPerM2',chosenSpace?.rentPerM2,'min="1" step="any"')}
        ${select('status','Төлөв',['pending','available','reserved','rented'].map(key=>[key,formatState(key)]),chosenSpace?.status)}
        ${input('checkedAt','Шалгасан огноо',{value:chosenSpace?.checkedAt,type:'date',extra:'max="'+adminState.date+'"'})}
        ${input('nextCheck','Дахин шалгах огноо',{value:chosenSpace?.nextCheck,type:'date'})}
        ${input('source','Эх сурвалж',{value:chosenSpace?.source})}
        ${input('contact','Холбоо барих',{value:chosenSpace?.contact})}
        ${textbox('note','Тайлбар',chosenSpace?.note)}
        ${fieldButton('Талбай хадгалах')}
      </form>
      ${chosenSpace?`<h3 class="data-note">Өөрчлөлтийн түүх</h3>${areaHistory('space',chosenSpace.id)}`:''}`)}
    </div>
    ${adminPanel('Excel / CSV импорт',`
      <p>Файлын эхний хуудасны багануудыг тулгана. Барилга, дүүрэг, талбайн дугаар, м² шаардлагатай.</p>
      <div class="form-actions"><button class="button secondary" id="template" type="button">CSV загвар татах</button>
        <label class="module-form">Файл сонгох<input id="import-file" type="file" accept=".csv,.xlsx"></label></div>
      <div id="mapping"></div>`)}
    ${adminPanel('Аргачлал, үнийн босго ба багц',`<form id="settings-form" class="form-grid admin-grid settings-form">
      ${input('price','Жагсаалт авах үнэ, ₮',{value:settings.price,type:'number',extra:'required min="1"'})}
      ${settings.thresholds.map((value,i)=>input('p'+i,`${config.priceNames[i]} · доод босго`,{value,type:'number',extra:'required min="1"'})).join('')}
      ${textbox('methodology','Нийтэлсэн аргачлал',settings.methodology,'required maxlength="4500"')}
      ${fieldButton('Тохиргоо хадгалах')}
    </form>`)}
  `;
  $('[name=select-build]').onchange=event=>renderCatalog({building:event.target.value,space:chosenSpace?.id});
  $('[name=select-unit]').onchange=event=>renderCatalog({building:chosenBuilding?.id,space:event.target.value});
  for(const button of $$('[data-open-space]')) button.onclick=()=>{
    renderCatalog({building:chosenBuilding?.id,space:button.dataset.openSpace});
    $('#space-form').scrollIntoView({block:'start'});
  };
  wireForm('#building-form',async form=>{
    const {id}=await api('/admin/building',fieldData(form,{id:chosenBuilding?.id,coverageVerified:form.coverageVerified.checked}));
    await window.renderAdmin({building:id,space:chosenSpace?.id});
  });
  wireForm('#space-form',async form=>{
    const {id}=await api('/admin/space',fieldData(form,{id:chosenSpace?.id}));
    await window.renderAdmin({building:chosenBuilding?.id,space:id});
  });
  wireForm('#settings-form',async form=>{
    const data=attrs(form);
    const saved=await api('/admin/settings',{price:data.price,methodology:data.methodology,thresholds:[data.p0,data.p1,data.p2,data.p3]});
    config.settings=saved.settings;
  });
  $('#template').onclick=()=>downloadCsv([importKeys],'iOffice-import-template.csv');
  $('#import-file').onchange=async event=>{
    const target=$('#mapping');
    const file=event.currentTarget.files[0];
    if (!file) return;
    target.textContent='Файл уншиж байна…';
    try {mapImport(await sheet(file));} catch(error){failure(target,error);}
  };
}
const importKeys=['name','district','address','unit','floor','area','rentPerM2','status','checkedAt','nextCheck','source','contact','note'];
function parseCsv(text) {
  const cleaned=text.replace(/^\ufeff/,'');
  const delimiter=cleaned.split(/\r?\n/,1)[0].includes(';')&&!cleaned.split(/\r?\n/,1)[0].includes(',')?';':',';
  const rows=[];
  let row=[],value='',inQuote=false;
  for (let i=0;i<=cleaned.length;i++) {
    const char=cleaned[i];
    if(inQuote) {
      if (char==='"'&&cleaned[i+1]==='"') {value+='"';i++;}
      else if(char==='"') inQuote=false;
      else if(char===undefined) throw new Error('CSV ишлэлийн тэмдэг хаагдаагүй.');
      else value+=char;
    } else if(char==='"'&&!value) inQuote=true;
    else if(char===delimiter) {row.push(value);value='';}
    else if(char==='\n'||char==='\r'||char===undefined) {
      if(char==='\r'&&cleaned[i+1]==='\n') i++;
      row.push(value);
      if(row.some(cell=>cell.trim())) rows.push(row);
      row=[];value='';
    } else value+=char;
  }
  return rows;
}
async function zipLibrary() {
  if (window.JSZip) return window.JSZip;
  await new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='/assets/zip.js';
    script.onload=resolve;script.onerror=()=>reject(new Error('Excel уншигч ачаалагдсангүй.'));
    document.head.append(script);
  });
  return window.JSZip;
}
async function sheet(file) {
  if(file.size>3000000) throw new Error('Excel эсвэл CSV файл 3 МБ хүртэл байна.');
  if(file.name.toLowerCase().endsWith('.csv')) return {rows:parseCsv(await file.text()),excel1904:false};
  if(!file.name.toLowerCase().endsWith('.xlsx')) throw new Error('.xlsx эсвэл .csv файл сонгоно уу.');
  const zip=await (await zipLibrary()).loadAsync(file);
  const xml=async path=>{
    const entry=zip.file(path);
    if(!entry) return null;
    const text=await entry.async('string');
    if(text.length>5000000) throw new Error('Хүснэгтийн хэмжээ хэтэрсэн.');
    const doc=new DOMParser().parseFromString(text,'application/xml');
    if(doc.querySelector('parsererror')) throw new Error('Excel хүснэгтийн бүтэц буруу.');
    return doc;
  };
  const workbook=await xml('xl/workbook.xml');
  const relation=await xml('xl/_rels/workbook.xml.rels');
  const firstId=workbook?.getElementsByTagName('sheet')[0]?.getAttribute('r:id');
  const target=Array.from(relation?.getElementsByTagName('Relationship')||[]).find(item=>item.getAttribute('Id')===firstId)?.getAttribute('Target');
  const path=target?(target.startsWith('/')?target.slice(1):'xl/'+target):'xl/worksheets/sheet1.xml';
  const data=await xml(path);
  if(!data) throw new Error('Excel-ийн эхний хуудас олдсонгүй.');
  const share=await xml('xl/sharedStrings.xml');
  const strings=Array.from(share?.getElementsByTagName('si')||[]).map(si=>Array.from(si.getElementsByTagName('t'),n=>n.textContent).join(''));
  const rows=Array.from(data.getElementsByTagName('row'),line=>{
    const values=[];
    for (const cell of line.getElementsByTagName('c')) {
      const column=(cell.getAttribute('r')||'A1').match(/^[A-Z]+/)?.[0]||'A';
      const index=[...column].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
      const value=cell.getElementsByTagName('v')[0]?.textContent??'';
      const type=cell.getAttribute('t');
      values[index]=type==='s'?(strings[Number(value)]??''):type==='inlineStr'
        ?Array.from(cell.getElementsByTagName('t'),n=>n.textContent).join(''):value;
    }
    return values;
  }).filter(row=>row.some(cell=>String(cell).trim()));
  const offset=workbook?.getElementsByTagName('workbookPr')[0]?.getAttribute('date1904');
  return {rows,excel1904:['true','1'].includes(offset)};
}
function convertImport(key,value,excel1904) {
  const text=String(value??'').trim();
  if (['checkedAt','nextCheck'].includes(key) && /^\d{4,6}(?:\.\d+)?$/.test(text)) {
    return new Date((Math.floor(Number(text))-(excel1904?24107:25569))*86400000).toISOString().slice(0,10);
  }
  if (key==='status') return Object.keys(statusNames).find(code=>statusNames[code]===text)??text;
  return text;
}
function mapImport({rows,excel1904}) {
  const target=$('#mapping');
  if(rows.length<2||rows.length>201) throw new Error('Файл баганын гарчиг, 1–200 мэдээллийн мөртэй байна.');
  const [headers,...body]=rows;
  const numbering=Array.from(headers,(name,i)=>[String(i),name||'Багана '+(i+1)]);
  const selections=importKeys.map(key=>{
    const index=headers.findIndex(value=>String(value).trim().toLowerCase()===key.toLowerCase()||String(value).trim()===labelFields[key]);
    return select(key,labelFields[key],[['','Алгасах'],...numbering],index<0?'':String(index),['name','district','unit','area'].includes(key));
  });
  target.innerHTML=`<form id="map-form" class="form-grid admin-grid">
    ${selections.join('')}
    ${fieldButton('Импортыг шалгах')}
  </form><div id="import-preview"></div>`;
  const form=$('#map-form');
  form.onsubmit=async event=>{
    event.preventDefault();
    const mapped=attrs(form);
    const requests=body.map(row=>Object.fromEntries(importKeys.map(key=>[key,convertImport(key,row[mapped[key]],excel1904)])));
    const result=$('#import-preview');
    result.textContent='Мөрүүдийг шалгаж байна…';
    try {
      const data=await api('/admin/import',{rows:requests});
      const labels={create:'Шинэ',update:'Шинэчлэлт',duplicate:'Давхардсан',error:'Алдаатай'};
      result.innerHTML=sectionTitle('Импортын урьдчилсан шалгалт')+dataTable(['Мөр','Төлөв','Барилга','Талбай','Тайлбар'],
        data.rows.map(r=>[r.row,labels[r.type],r.name,r.unit,r.note]))+
        `<div class="form-actions"><button type="button" class="button" id="apply-import" ${data.rows.some(r=>['create','update'].includes(r.type))?'':'disabled'}>Зөв мөрүүдийг хадгалах</button><p id="apply-status" role="status"></p></div>`;
      $('#apply-import').onclick=async event=>{
        event.currentTarget.disabled=true;
        try {await api('/admin/import',{rows:requests,preview:data.preview,commit:true}); await window.renderAdmin();}
        catch(error){failure($('#apply-status'),error);event.target.disabled=false;}
      };
    } catch(error){failure(result,error);}
  };
}
function ratingEditor(buildingId) {
  const host=$('#admin-content');
  const b=adminState.buildings.find(b=>b.id===buildingId);
  const rating=b?.rating;
  const optionsLevel=[['','Мэдээлэлгүй'],[0,'0% · Хангаагүй'],[25,'25% · Сул'],[50,'50% · Дундаж'],[75,'75% · Сайн'],[100,'100% · Бүрэн хангасан']];
  host.innerHTML=adminPanel('IBCS 2026 · Барилгын үнэлгээ',`
    <p>Дэд шалгуурын оноо 100 хүртэл нийлнэ. Нийтлэхээс өмнө зөвшөөрөл, галын аюулгүй байдал, үнэлгээний хугацааг баталгаажуулна.</p>
    <div class="module-form">${select('current-building','Барилга',idPick(adminState.buildings,'Барилга сонгох'),buildingId||'')}</div>
    ${b?`<form id="rating-form" class="module-form">
      <div class="info-block" id="rating-calculation" role="status"></div>
      <div class="form-actions"><button class="button secondary" type="button" id="rating-csv">CSV татах</button>
        <button class="button secondary" type="button" id="rating-xlsx">Excel татах</button>
        <label>Оноо импортлох<input id="rating-file" type="file" accept=".csv,.xlsx"></label></div>
      <div class="method-list">${config.criteria.map(([,title,fields])=>`<details open><summary>${esc(title)} · ${fields.reduce((n,row)=>n+row[2],0)} оноо</summary>
        <div class="form-grid admin-grid">${fields.map(([key,label,max])=>select('s-'+key,`${label} · ${max} оноо`,optionsLevel,rating?.scores[key]??'')).join('')}</div></details>`).join('')}</div>
      <div class="form-grid admin-grid">
      ${boolBox('permitVerified','Ашиглалтын зөвшөөрөл баталгаатай',rating?.permitVerified)}
      ${boolBox('fireSafetyVerified','Галын аюулгүй байдал баталгаатай',rating?.fireSafetyVerified)}
      ${input('nextReview','Дахин үнэлэх огноо',{type:'date',value:rating?.nextReview})}
      ${textbox('notes','Үнэлгээний тайлбар',rating?.notes)}
      </div>
      <div class="form-actions">${[['Draft','Ноорог хадгалах'],['Under review','Хяналтад илгээх'],['Verified','Баталгаажуулах'],['Published','Нийтлэх'],['Expired','Дахин үнэлэх']].map(([value,label])=>
        `<button class="button ${value==='Published'?'':'secondary'}" name="status" value="${value}" type="submit">${label}</button>`).join('')}</div>${formNotice}
    </form>`:`<p>Барилга бүртгэсний дараа үнэлгээ үүсгэнэ. <a href="/admin">Барилгын бүртгэл</a></p>`}
  `)+(b?adminPanel('Нотлох баримт ба үнэлгээний түүх',`
    <form id="evidence-form" class="module-form">
      <label>Нотлох баримт эсвэл зураг<input type="file" name="file" accept="image/jpeg,image/png,image/webp,application/pdf" required></label>
      ${boolBox('isPhoto','Барилгын нийтлэгдсэн мэдээлэлд зураг болгон үзүүлэх',false)}
      ${fieldButton('Файл хадгалах')}
    </form>
    <ul>${adminState.evidence.filter(row=>row.building_id===b.id).map(row=>`<li><a href="${apiPath}/admin/evidence/${esc(row.id)}" target="_blank" rel="noopener">${esc(row.name)}</a></li>`).join('')}</ul>
    ${areaHistory('rating',b.id)}`):'');
  $('[name=current-building]').onchange=event=>ratingEditor(event.target.value);
  if(!b) return;
  const form=$('#rating-form');
  const fields=config.criteria.flatMap(row=>row[2]);
  const readScores=()=>Object.fromEntries(fields.map(([key])=>[key,form.elements['s-'+key].value===''?null:Number(form.elements['s-'+key].value)]));
  function calculation() {
    const data=readScores();
    const count=Object.values(data).filter(value=>value!=null).length;
    const score=fields.reduce((sum,[key,,max])=>sum+max*(data[key]??0)/100,0);
    $('#rating-calculation').textContent=(count===fields.length
      ? `${fmt(score)}/100 · ${config.gradeBands.find(row=>score>=row[1])[0]}`
      : `${count}/${fields.length} шалгуур · оруулсан оноо ${fmt(score)} · зэрэглэл хүлээгдэж байна`)
      +' · Төлөв: '+formatState(rating?.status||'Pending');
  }
  calculation();
  form.oninput=calculation;
  const scoresExport=()=>[['criterion','level'],...Object.entries(readScores())];
  $('#rating-csv').onclick=()=>downloadCsv(scoresExport(),'iOffice-IBCS-2026.csv');
  $('#rating-xlsx').onclick=async()=>{
    try {saveBlob(await newWorkbook(scoresExport()),'iOffice-IBCS-2026.xlsx');}
    catch(error){failure(form.querySelector('.form-status'),error);}
  };
  $('#rating-file').onchange=async event=>{
    try {
      const {rows}=await sheet(event.currentTarget.files[0]);
      const levels=new Map(rows.slice(1).map(([criterion,value])=>[criterion,value]));
      for (const [key] of fields) if (levels.has(key)) {
        const value=String(levels.get(key)??'');
        if (!['','0','25','50','75','100'].includes(value)) throw new Error('Дэд шалгуурын хувь буруу байна.');
      }
      for (const [key] of fields) if(levels.has(key)) form.elements['s-'+key].value=levels.get(key)??'';
      calculation();
    } catch(error){failure(form.querySelector('.form-status'),error);}
  };
  wireForm('#rating-form',async (form,button)=>{
    const data=attrs(form);
    await api('/admin/ratings',{buildingId:b.id,scores:readScores(),nextReview:data.nextReview,notes:data.notes,status:button.value,
      permitVerified:form.permitVerified.checked,fireSafetyVerified:form.fireSafetyVerified.checked});
    await window.renderAdmin({building:b.id});
  });
  wireForm('#evidence-form',async form=>{
    const data=new FormData(form);
    data.set('buildingId',b.id);data.set('isPhoto',String(form.isPhoto.checked));
    const response=await fetch(apiPath+'/admin/evidence',{method:'POST',headers:{'X-iOffice-Request':'1'},body:data});
    if(!response.ok) throw new Error((await response.json()).error);
    await window.renderAdmin({building:b.id});
  });
}
async function newWorkbook(rows) {
  const Zip=await zipLibrary();
  const zip=new Zip();
  const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const packages='http://schemas.openxmlformats.org/package/2006/relationships';
  zip.file('[Content_Types].xml',xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
  zip.file('_rels/.rels',xml+`<Relationships xmlns="${packages}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file('xl/workbook.xml',xml+`<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="IBCS 2026" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  zip.file('xl/_rels/workbook.xml.rels',xml+`<Relationships xmlns="${packages}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`);
  zip.file('xl/worksheets/sheet1.xml',xml+`<worksheet xmlns="${main}"><sheetData>${rows.map((row,index)=>`<row r="${index+1}">${row.map((value,i)=>
    `<c r="${String.fromCharCode(65+i)+String(index+1)}" t="inlineStr"><is><t>${esc(value)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`);
  const bytes=await zip.generateAsync({type:'arraybuffer'});
  return new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function reportEditor(key) {
  const host=$('#admin-content');
  const record=adminState.reports.find(r=>r.type+':'+r.period===key);
  const priceKeys=['id','district','grade','price','scope','building'];
  const vacancyKeys=['district','count','area','stock','scopeVerified'];
  function getRows(value,keys) {
    if(!value.trim()) return [];
    const [columns,...rows]=parseCsv(value);
    if(keys.some((key,i)=>columns[i]!==key)) throw new Error('CSV баганын дараалал тохирохгүй.');
    return rows.map(row=>Object.fromEntries(keys.map((key,index)=>[key,key==='scopeVerified'?row[index]==='true':row[index]??''])));
  }
  function text(data,keys) {
    return [keys,...(data||[]).map(row=>keys.map(key=>row[key]??''))].map(row=>row.join(',')).join('\n');
  }
  host.innerHTML=adminPanel('Зах зээлийн тайлан',`
    <p>Зарласан үнэ, хаагдсан хэлцлийг тусдаа мөрөөр бүртгэнэ. Сул талбайн хувийг ижил хамрах хүрээ баталгаатай үед тооцно.</p>
    <div class="module-form">${select('current-report','Тайлан сонгох',[['','Шинэ тайлан'],...adminState.reports.map(r=>[r.type+':'+r.period,`${r.period} · ${typeNames[r.type]} · ${r.state==='published'?'Нийтлэгдсэн':'Ноорог'}`])],key||'')}</div>
    <form id="report-form" class="module-form">
      <div class="form-grid admin-grid">
        ${input('period','Хугацаа, YYYY-MM эсвэл YYYY-Q1',{value:record?.period||adminState.date.slice(0,7),extra:'required maxlength="7"'})}
        ${select('type','Зах зээл',[['rent','Түрээс'],['sale','Худалдаа']],record?.type)}
      </div>
      ${textbox('rows','Үнийн түүвэр (CSV)',text(record?.rows,priceKeys),'spellcheck="false"')}
      <p class="micro">scope = asking эсвэл closed. id = давхардалгүй талбайн эсвэл хэлцлийн дугаар.</p>
      ${textbox('vacancy','Хугацааны эцсийн сул талбай (CSV)',text(record?.vacancy,vacancyKeys),'spellcheck="false"')}
      <p class="micro">scopeVerified = true бол нийт нөөц ба сул талбайн хамрах хүрээг баталгаажуулсан гэсэн үг.</p>
      ${textbox('notes','Тайлангийн тэмдэглэл',record?.notes)}
      <div class="form-actions"><button class="button secondary" value="draft" type="submit">Ноорог хадгалах</button>
        <button class="button" value="published" type="submit">Тайлан нийтлэх</button></div>${formNotice}
    </form>`);
  $('[name=current-report]').onchange=event=>reportEditor(event.target.value);
  wireForm('#report-form',async (form,button)=>{
    const draft=attrs(form);
    const {id}=await api('/admin/market',{...draft,rows:getRows(draft.rows,priceKeys),
      vacancy:getRows(draft.vacancy,vacancyKeys),state:button.value});
    await window.renderAdmin({report:id});
  });
}

