
const districts = ['Баянгол','Баянзүрх','Сонгинохайрхан','Сүхбаатар','Хан-Уул','Чингэлтэй'];
const gradeBands = [
  ['A+',90,'Premium Office'],['A',80,'Grade A Office'],['B+',70,'Upper Grade B'],
  ['B',55,'Standard Office'],['C',0,'Economy Office']
];
const priceNames = ['Premium','High','Upper Middle','Middle','Economy'];
const defaults = { price: 29000, thresholds: [100000,70000,50000,35000],
  methodology: 'IBCS 2026 нь барилгын чанарыг 10 бүлгийн 100 оноогоор үнэлдэг. Мэдээлэл дутуу, барилгын ашиглалтын зөвшөөрөл эсвэл галын аюулгүй байдал баталгаажаагүй үед зэрэглэлийг нийтлэхгүй.',
  version: 'IBCS 2026'
};
const criteria = [
  ['location','Байршил, хүртээмж',[['cbd','Бизнесийн төв бүсийн байршил',8],['roads','Авто замын хүртээмж',5],['transit','Нийтийн тээврийн хүртээмж',4],['nearby','Ойр орчмын үйлчилгээ',3]]],
  ['engineering','Инженерийн систем',[['hvac','Халаалт, хөргөлт, агааржуулалт',6],['power','Цахилгааны нөөц эх үүсвэр',3],['lift','Лифтний хүчин чадал',4],['internet','Интернэт дэд бүтэц',2]]],
  ['architecture','Барилгын чанар, архитектур',[['facade','Архитектур, фасад',5],['construction','Барилгын материал, хийц',5],['lobby','Лобби, нийтийн эзэмшлийн талбай',5]]],
  ['parking','Автомашины зогсоол',[['indoor','Дулаан зогсоолын хүрэлцээ',6],['visitor','Гадна болон зочны зогсоол',4]]],
  ['management','Барилгын менежмент',[['manager','Мэргэжлийн менежмент',4],['maintenance','Цэвэрлэгээ, засвар үйлчилгээ',3],['service','Үйлчилгээний шуурхай байдал',3]]],
  ['layout','Дотоод зохион байгуулалт',[['ceiling','Таазны цэвэр өндөр',3],['daylight','Байгалийн гэрэлтүүлэг',3],['efficiency','Талбайн ашиглалтын үр ашиг',4]]],
  ['safety','Аюулгүй байдал',[['fire','Галын хамгаалалтын систем',3],['security','Харуул, камер, нэвтрэх систем',2]]],
  ['amenities','Нэмэлт үйлчилгээ',[['food','Ресторан, кофе шоп',2],['meetings','Хурлын танхим, бусад үйлчилгээ',3]]],
  ['condition','Ашиглалтын бодит төлөв',[['operation','Барилгын ашиглалтын бодит нөхцөл',5]]],
  ['sustainability','Ногоон барилга, эрчим хүч',[['energy','Эрчим хүчний хэмнэлт',3],['environment','Байгаль орчны гэрчилгээ, гүйцэтгэл',2]]]
];
const ratingStates = ['Pending','Draft','Under review','Verified','Published','Expired'];
const spaceStates = ['pending','available','reserved','rented'];
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const uuid = () => crypto.randomUUID();
const today = (date = new Date()) => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ulaanbaatar',dateStyle:'short'}).format(date);
const shift = (days, date = today()) => new Date(Date.parse(date + 'T12:00:00Z') + days * 86400000).toISOString().slice(0,10);
const safeKey = input => String(input ?? '').toLocaleLowerCase('mn').normalize('NFKC').trim().replace(/\s+/g,' ');
const amount = value => new Intl.NumberFormat('mn-MN',{maximumFractionDigits:2}).format(value);
const list = (value, max = 500) => Array.isArray(value) && value.length <= max ? value : fail(400,'Жагсаалтын бүтэц эсвэл хэмжээ буруу.');
const now = () => new Date().toISOString();
class ApiError extends Error { constructor(status, message) {super(message); this.status = status;} }
function fail(status, message) { throw new ApiError(status, message); }
function string(value, max, label, required = false) {
  const result = String(value ?? '').trim();
  if (result.length > max || (required && !result)) fail(400, label + ' талбарыг шалгана уу.');
  return result;
}
function numeric(value, min, max, label, integer = false) {
  if (value === '' || value == null) return null;
  if (typeof value === 'boolean' || Array.isArray(value) || typeof value === 'object') fail(400, label + ' буруу байна.');
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) fail(400, label + ' буруу байна.');
  return n;
}
function validDate(value, label) {
  if (value === '' || value == null) return null;
  if (typeof value !== 'string' || !datePattern.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) fail(400, label + ' буруу байна (YYYY-MM-DD).');
  return value;
}
function enumValue(value, values, label) {
  if (!values.includes(value)) fail(400, label + ' буруу байна.');
  return value;
}
function normalizeId(value) {
  if (typeof value !== 'string' || !/^[a-f\d-]{36}$/i.test(value)) fail(400,'Бүртгэлийн дугаар буруу байна.');
  return value;
}
function ratingFor(scores) {
  let complete = true;
  let count = 0;
  const sections = criteria.map(([key, title, fields]) => {
    const max = fields.reduce((sum,x) => sum+x[2],0);
    let partial = 0;
    let missing = 0;
    for (const [id,,weight] of fields) {
      const value = scores[id];
      if (value == null) { complete = false; missing++; }
      else { partial += weight * value / 100; count++; }
    }
    return { key,title,max,partial,missing };
  });
  const subtotal = sections.reduce((sum,s) => sum+s.partial,0);
  return { complete, count, subtotal, total: complete ? subtotal : null,
    grade: complete ? gradeBands.find(([,threshold])=>subtotal>=threshold)[0] : null, sections };
}
function effectiveRating(rating, date = today()) {
  if (!rating) return 'Pending';
  return ['Verified','Published'].includes(rating.status) && rating.nextReview && rating.nextReview < date ? 'Expired' : rating.status;
}
function priceSegment(price, settings) {
  if (price == null) return null;
  const band = settings.thresholds.findIndex(value => price >= value);
  return priceNames[band === -1 ? 4 : band];
}
function currentSpace(space, date = today()) {
  return space.status === 'available' && !!space.checkedAt && space.checkedAt <= date
    && !!space.nextCheck && space.nextCheck >= date && space.rentPerM2 > 0 && space.area > 0 && !!space.source;
}
function limitDate(value, max, label) {
  if (value && value > max) fail(400,label + ' ирээдүйн огноо байж болохгүй.');
  return value;
}
function normalizeBuilding(data) {
  const building = {
    name: string(data.name,150,'Барилгын нэр',true), district: enumValue(data.district,districts,'Дүүрэг'),
    address: string(data.address,300,'Хаяг'), imageNote: string(data.imageNote,200,'Зургийн тайлбар'),
  };
  for (const [key,min,max,label,integer] of [
    ['latitude',-90,90,'Өргөрөг'],['longitude',-180,180,'Уртраг'],['yearBuilt',1900,2100,'Ашиглалтад орсон он',true],
    ['totalArea',1,10000000,'Оффисын нийт талбай'],['floors',1,250,'Давхар',true],['elevators',0,100,'Лифт',true],
    ['ceilingHeight',1,20,'Таазны өндөр'],['indoorParking',0,100000,'Дулаан зогсоол',true],
    ['outdoorParking',0,100000,'Гадна зогсоол',true],['averageSale',0,1000000000,'Дундаж худалдааны үнэ']
  ]) building[key] = numeric(data[key],min,max,label,integer);
  return building;
}
function normalizeSpace(data) {
  const status = enumValue(data.status || 'pending',spaceStates,'Төлөв');
  const checkedAt = limitDate(validDate(data.checkedAt,'Шалгасан огноо'),today(),'Шалгасан огноо');
  const nextCheck = validDate(data.nextCheck,'Дахин шалгах огноо');
  if (checkedAt && nextCheck && nextCheck < checkedAt) fail(400,'Дахин шалгах огноо шалгасан өдрөөс өмнө байна.');
  const unit = string(data.unit,95,'Талбайн дугаар',true);
  const space = {
    unit, floor: string(data.floor,30,'Давхар'), area:numeric(data.area,0.01,1000000,'Талбай'),
    rentPerM2:numeric(data.rentPerM2,1,1000000000,'М² сарын үнэ'), status, checkedAt,nextCheck,
    source:string(data.source,350,'Эх сурвалж'), contact:string(data.contact,200,'Холбоо барих мэдээлэл'),
    note:string(data.note,1500,'Тайлбар')
  };
  if (space.area == null) fail(400,'Талбайн хэмжээг оруулна уу.');
  if (status === 'available' && (!checkedAt || !nextCheck || !space.source || !space.rentPerM2)) fail(400,'Сул төлөвт үнэ, эх сурвалж, шалгасан болон дахин шалгах огноо шаардлагатай.');
  return space;
}
function normalizeSettings(data) {
  const thresholds = list(data.thresholds,4).map(value=>numeric(value,1,1000000000,'Үнийн босго',true));
  if (thresholds.length !== 4 || thresholds.some((value,i)=>value == null || (i > 0 && value >= thresholds[i-1]))) fail(400,'Үнийн дөрвөн босгыг ихээс бага руу ялгаатай дүнгээр оруулна уу.');
  return {price:numeric(data.price,1,100000000,'Багцын үнэ',true) ?? fail(400,'Багцын үнийг оруулна уу.'),
    thresholds,methodology:string(data.methodology,4500,'Аргачлалын тайлбар',true),version:defaults.version};
}
function normalizeFilters(data) {
  const filter = {
    demo:data.mode === 'demo',
    district:data.district ? enumValue(data.district,districts,'Дүүрэг') : '',
    grade:data.grade ? enumValue(data.grade,gradeBands.map(row=>row[0]),'Зэрэглэл') : '',
    segment:data.segment ? enumValue(data.segment,priceNames,'Үнийн ангилал') : '',
    priceMode:data.priceMode === 'unit' ? 'unit' : 'total',
    minArea:numeric(data.minArea,0,1000000,'Талбайн доод хэмжээ'),
    maxArea:numeric(data.maxArea,0,1000000,'Талбайн дээд хэмжээ'),
    minPrice:numeric(data.minPrice,0,100000000000,'Үнийн доод хэмжээ'),
    maxPrice:numeric(data.maxPrice,0,100000000000,'Үнийн дээд хэмжээ'),
    sort:['total','price','area'].includes(data.sort) ? data.sort : 'total'
  };
  if ((filter.minArea != null && filter.maxArea != null && filter.minArea > filter.maxArea) ||
    (filter.minPrice != null && filter.maxPrice != null && filter.minPrice > filter.maxPrice)) fail(400,'Доод хязгаар дээд хязгаараас их байна.');
  return filter;
}
function typical(values, field) {
  if (!values.length) return { count:0, mean:null, median:null };
  const sorted=values.map(field).sort((a,b)=>a-b);
  const i=Math.floor(sorted.length/2);
  return {count:sorted.length,mean:Math.round(sorted.reduce((sum,value)=>sum+value,0)/sorted.length),
    median:sorted.length % 2 ? sorted[i] : Math.round((sorted[i-1]+sorted[i])/2)};
}
const demoBuildingsData = [
  ['Сургалтын Төв Плаза','Сүхбаатар','A+',2019,18,21000,120],
  ['Сургалтын Оргил Тауэр','Хан-Уул','A',2021,14,13500,87],
  ['Сургалтын Нарлаг Центр','Чингэлтэй','B+',2016,11,9400,48],
  ['Сургалтын Энх Плаза','Баянгол','B',2014,9,6200,29],
  ['Сургалтын Зүүн Төв','Баянзүрх','C',2012,7,4200,16],
  ['Сургалтын Баруун Оффис','Сонгинохайрхан','B',2017,8,5500,25]
];
function sampleCatalog() {
  const buildings = demoBuildingsData.map(([name,district,grade,yearBuilt,floors,totalArea,indoorParking],i) => {
    const base = {'A+':100,'A':75,'B+':75,'B':50,'C':50}[grade];
    const scores = Object.fromEntries(criteria.flatMap(([,,fields])=>fields.map(([id])=>[id,base])));
    if (grade === 'A') for (const id of ['cbd','hvac','roads','construction','operation','facade']) scores[id]=100;
    if (grade === 'B') for (const id of ['cbd','hvac','roads','operation']) scores[id]=100;
    return {id:'demo-b'+i,name,district,address:'Сургалтын зориулалттай байршил',yearBuilt,floors,totalArea,indoorParking,
      outdoorParking:Math.round(indoorParking/3), sample:true,rating:{...ratingFor(scores),status:'Published',ratedAt:shift(-25),verifiedAt:shift(-20),nextReview:shift(180),
        methodologyVersion:defaults.version,permitVerified:true,fireSafetyVerified:true}};
  });
  const values = [
    [0,'1401',185,105000],[0,'1201',240,96000],[1,'801',122,86500],[1,'1101',148,92000],[2,'606',96,67500],
    [2,'504',77,52500],[3,'402',74,48500],[3,'303',81,43000],[4,'230',45,33000],
    [4,'301',56,35000],[5,'701',86,48000],[5,'501',120,46000],
    [0,'1501',175,102000,'reserved'],[1,'802',95,75000,'rented'],[2,'602',62,55000,'overdue']
  ];
  const spaces = values.map(([b,unit,area,rentPerM2,state='available'],i)=>({
    id:'demo-s'+i,buildingId:buildings[b].id,unit,area,rentPerM2,floor:unit.slice(0,-2),
    status:state==='overdue'?'available':state,checkedAt:shift(state==='overdue'?-20:-(i%6)),
    nextCheck:shift(state==='overdue'?-2:7+i%3),source:'Сургалтын бүртгэл',contact:'demo@example.invalid',
    note:'Туршилтын талбай',sample:true
  }));
  return { buildings,spaces };
}
function matchingSpaces(catalog, filter, settings) {
  const buildings=new Map(catalog.buildings.map(b=>[b.id,b]));
  return catalog.spaces.filter(space=>currentSpace(space)).map(space=>{
    const b=buildings.get(space.buildingId);
    return {...space,buildingName:b.name,district:b.district,address:b.address,
      grade:effectiveRating(b.rating)==='Published'?b.rating.grade:null,segment:priceSegment(space.rentPerM2,settings),
      monthly:Math.round(space.area*space.rentPerM2*100)/100};
  }).filter(item=>{
    const price=filter.priceMode==='unit'?item.rentPerM2:item.monthly;
    return (!filter.district || filter.district===item.district) && (!filter.grade || filter.grade===item.grade)
      && (!filter.segment || filter.segment===item.segment) && (filter.minArea==null || item.area>=filter.minArea)
      && (filter.maxArea==null || item.area<=filter.maxArea) && (filter.minPrice==null || price>=filter.minPrice)
      && (filter.maxPrice==null || price<=filter.maxPrice);
  }).sort((a,b)=> filter.sort==='area'?a.area-b.area:filter.sort==='price'?a.rentPerM2-b.rentPerM2:a.monthly-b.monthly);
}
const sampleRow = row => ({ district:row.district, grade:row.grade, segment:row.segment, area:row.area,
  rentPerM2:row.rentPerM2, monthly:row.monthly, checkedAt:row.checkedAt });
function summarizeList(rows, settings) {
  const prices=rows.map(row=>row.rentPerM2);
  const dates=rows.map(row=>row.checkedAt).sort();
  return { count:rows.length,districts:[...new Set(rows.map(row=>row.district))].sort(), price:settings.price,
    min:prices.length?Math.min(...prices):null,max:prices.length?Math.max(...prices):null,
    checkedFrom:dates[0]??null,checkedTo:dates.at(-1)??null,samples:rows.slice(0,3).map(sampleRow) };
}


export { ApiError, criteria, defaults, districts, effectiveRating, enumValue, fail, gradeBands, list, matchingSpaces,
  normalizeBuilding, normalizeFilters, normalizeId, normalizeSettings, normalizeSpace, now, numeric, priceNames,
  priceSegment, ratingFor, ratingStates, sampleCatalog, safeKey, string, summarizeList, today, typical, uuid, validDate, currentSpace };
