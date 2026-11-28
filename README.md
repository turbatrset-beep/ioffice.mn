# IOFFICE.MN — IBCS 2026

Vercel-д байрлуулах бие даасан статик MVP. Dependency шаардлагагүй.

## GitHub → Vercel
1. ZIP задлаад `ioffice-ibcs` хавтасны доторх бүх файлыг шинэ GitHub repository-ийн root-д байршуул.
2. Vercel → Add New → Project → Import Git Repository.
3. Framework Preset: Other. Root Directory: `./`. Build Command: `npm run build`. Output Directory: `public`.
4. Deploy. Эхлээд vercel.app туршилтын холбоос дээр шалга.
5. Одоо ажиллаж буй ioffice.mn домэйныг шууд шилжүүлэхгүй. Эх кодтой нэгтгэх эсвэл ratings.ioffice.mn гэх дэд домэйн ашиглах боломжтой.

## Local
`npm run dev` → http://localhost:3000

## Routes
/office-grades, /methodology, /admin/building-ratings, /market-reports

## Хязгаарлалт
Админ гэж нэрлэсэн хуудас нь нийтэд нээлттэй туршилтын тооцоолуур; authentication, сервер, database байхгүй. Ноорог зөвхөн localStorage-д хадгалагдана. Бодит мэдээлэл, зураг upload, Excel import, төлбөр, PDF, имэйл, нийтлэх эрхийн систем ороогүй. Эдгээрийг одоогийн сайтын эх код, database болон үйлчилгээтэй нэгтгэх шаардлагатай. Нууц эсвэл хувийн мэдээлэл оруулахгүй. Одоогийн домэйнд автоматаар ямар ч өөрчлөлт хийгээгүй.
