iOffice.mn — Vercel-д байршуулах заавар
=======================================

Энэ хавтсанд байгаа файлууд:
  index.html   — вэб сайт бүхэлдээ (нэг файл)
  vercel.json  — Vercel-ийн тохиргоо (аюулгүй байдлын header, кэш)
  README.txt   — энэ заавар (байршуулах шаардлагагүй)

ioffice.mn нь аль хэдийн Vercel дээр байрлаж, домэйн нь Vercel рүү заасан байгаа.
Тиймээс домэйн бүртгэгч дээр юу ч өөрчлөх шаардлагагүй.


А. Одоогийн Vercel төсөл GitHub-тэй холбогдсон бол
--------------------------------------------------
1. vercel.com → ioffice.mn төсөл → Settings → Git хэсгээс аль GitHub repo ашиглаж байгааг харна.
2. github.com дээр тэр repo-г нээнэ.
3. Add file → Upload files → index.html болон vercel.json-ийг чирж оруулна → Commit changes.
4. Vercel ~1 минутын дотор автоматаар шинэчилнэ. ioffice.mn-ийг нээж шалгана.

   Анхаар: repo дотор package.json, src/ гэх мэт олон файл байвал хуучин сайт нь
   "build" хийдэг апп байна. Тэгвэл Б аргыг ашиглана.


Б. Шинэ, цэвэр төсөл үүсгэх (хамгийн найдвартай)
------------------------------------------------
1. github.com дээр шинэ repo үүсгэнэ (жишээ нь: ioffice-site).
2. Add file → Upload files → index.html болон vercel.json-ийг оруулна → Commit.
3. vercel.com → Add New → Project → тэр repo-г Import → Framework: "Other" → Deploy.
4. ХУУЧИН төсөл → Settings → Domains → ioffice.mn, www.ioffice.mn-ийг устгана.
5. ШИНЭ төсөл → Settings → Domains → ioffice.mn, www.ioffice.mn-ийг нэмнэ.
6. Хэдэн минутын дараа ioffice.mn шинэ дизайнаар нээгдэнэ.


Буцаах хэрэгтэй бол
-------------------
Vercel → Deployments → өмнөх хувилбар → "Instant Rollback" (эсвэл "Promote to Production").


Анхаарах зүйлс
--------------
- Сайт одоогоор ТУРШИЛТЫН ГОРИМ-д байна: бүх тоо демо өгөгдөл, QPay болон имэйл холбогдоогүй.
- Бодит төлбөр авах, имэйлээр файл илгээх, админ нэвтрэлт нь сервер (backend) шаарддаг.
- Админ хэсэг: ioffice.mn/#admin (одоогоор нууц үггүй, өгөгдөл зөвхөн тухайн браузерт хадгалагдана).
- Зураг, фонт интернэтээс ачаалагдана (Unsplash, Google Fonts).
- Footer дахь info@ioffice.mn нь жишээ хаяг — бодит хаягаар солино уу.
